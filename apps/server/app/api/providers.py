import uuid

import httpx
from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.db.models import GenerationTask, Model as ModelRow, Provider, ProviderSecret, RequestLog, Run, UsageLog
from app.db.session import get_db
from app.providers.base import ChatInput, ChatMessage
from app.providers.factory import create_chat_adapter
from app.services.model_registry import model_registry
from app.services.provider_secrets import (
    delete_local_provider_secret,
    get_provider_secret_source,
    set_local_provider_secret,
)

router = APIRouter()

ALLOWED_ADAPTERS = {"openai_compatible", "anthropic_compatible", "volcengine_seedance"}


class ProviderKeyInput(BaseModel):
    apiKey: str = Field(min_length=8, max_length=8192)


class CustomModelInput(BaseModel):
    id: str | None = None
    displayName: str = Field(min_length=1, max_length=128)
    providerModelName: str = Field(min_length=1, max_length=256)
    contextWindow: int | None = None
    maxOutputTokens: int | None = None


class CreateProviderInput(BaseModel):
    name: str = Field(min_length=1, max_length=128)
    baseUrl: str = Field(min_length=1, max_length=512)
    adapter: str = Field(min_length=1, max_length=64)
    metadata: dict | None = None
    models: list[CustomModelInput] = Field(default_factory=list)

    @field_validator("adapter")
    @classmethod
    def _check_adapter(cls, value: str) -> str:
        if value not in ALLOWED_ADAPTERS:
            raise ValueError(
                f"adapter must be one of {sorted(ALLOWED_ADAPTERS)}; got {value!r}"
            )
        return value


class UpdateProviderInput(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=128)
    baseUrl: str | None = Field(default=None, min_length=1, max_length=512)
    adapter: str | None = Field(default=None, min_length=1, max_length=64)
    enabled: bool | None = None
    metadata: dict | None = None

    @field_validator("adapter")
    @classmethod
    def _check_adapter(cls, value: str | None) -> str | None:
        if value is None:
            return value
        if value not in ALLOWED_ADAPTERS:
            raise ValueError(
                f"adapter must be one of {sorted(ALLOWED_ADAPTERS)}; got {value!r}"
            )
        return value


def _schema_id_for_adapter(adapter: str) -> str:
    if adapter == "anthropic_compatible":
        return "anthropic_chat_v1"
    # openai_compatible + volcengine_seedance both use the openai chat schema;
    # volcengine_seedance is generation-only, not chat.
    return "openai_chat_v1"


def _make_user_id(prefix: str) -> str:
    return f"user-{prefix}-{uuid.uuid4().hex[:12]}"


def _has_references(db: Session, *, provider_id: str | None = None, model_id: str | None = None) -> bool:
    for table, col in [
        (Run, "provider_id"),
        (Run, "model_id"),
        (GenerationTask, "provider_id"),
        (GenerationTask, "model_id"),
        (RequestLog, "provider_id"),
        (RequestLog, "model_id"),
        (UsageLog, "provider_id"),
        (UsageLog, "model_id"),
    ]:
        query = db.query(table)
        if model_id is not None and col == "model_id":
            query = query.filter(table.model_id == model_id)
        elif provider_id is not None and col == "provider_id":
            query = query.filter(table.provider_id == provider_id)
        else:
            continue
        if query.first() is not None:
            return True
    return False


def serialize_provider(provider: dict, db: Session | None = None) -> dict:
    secret_source = get_provider_secret_source(provider["id"], provider.get("envKey"), db=db)
    return {
        "id": provider["id"],
        "name": provider["name"],
        "authType": provider["authType"],
        "envKey": provider.get("envKey"),
        "adapter": provider["adapter"],
        "enabled": provider["enabled"],
        "configured": bool(secret_source),
        "keySource": secret_source,
        "baseUrl": provider.get("baseUrl", ""),
        "source": provider.get("source", "seed"),
        "metadata": {
            key: value
            for key, value in (provider.get("metadata") or {}).items()
            if key in {"protocols", "reservedForFutureVersion", "description", "homepage"}
        },
    }


@router.get("")
async def list_providers(db: Session = Depends(get_db)):
    return {"data": [serialize_provider(provider, db=db) for provider in model_registry.providers]}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_provider(input_data: CreateProviderInput, db: Session = Depends(get_db)):
    provider_id = _make_user_id("p")
    runtime = "generation" if input_data.adapter == "volcengine_seedance" else "chat"
    schema_id = _schema_id_for_adapter(input_data.adapter)
    provider = Provider(
        id=provider_id,
        name=input_data.name,
        base_url=input_data.baseUrl,
        auth_type="bearer",
        env_key=None,
        adapter=input_data.adapter,
        enabled=True,
        source="user",
        metadata_json=input_data.metadata or {},
    )
    db.add(provider)
    db.flush()

    created_models: list[ModelRow] = []
    for m in input_data.models:
        model_id = m.id or _make_user_id("m")
        if db.get(ModelRow, model_id) is not None:
            raise AppError(
                "MODEL_ID_DUPLICATE",
                f"Model id already exists: {model_id}",
                status_code=409,
            )
        model = ModelRow(
            id=model_id,
            provider_id=provider_id,
            official_model_name=m.providerModelName,
            display_name=m.displayName,
            category="custom",
            runtime=runtime,
            capabilities=["text"],
            input_types=["text"],
            output_types=["text"],
            task_types=["chat"] if runtime == "chat" else ["generation"],
            context_window=m.contextWindow,
            params_schema_id=schema_id,
            is_async=(runtime != "chat"),
            enabled=True,
            source="user",
            metadata_json={"protocol": input_data.adapter, "providerModelName": m.providerModelName},
        )
        db.add(model)
        created_models.append(model)

    db.commit()
    model_registry.invalidate()
    fresh = {
        "id": provider.id,
        "name": provider.name,
        "baseUrl": provider.base_url,
        "authType": provider.auth_type,
        "envKey": provider.env_key,
        "adapter": provider.adapter,
        "enabled": provider.enabled,
        "source": provider.source,
        "metadata": provider.metadata_json or {},
    }
    return {
        "data": {
            "provider": serialize_provider(fresh, db=db),
            "models": [
                {
                    "id": m.id,
                    "displayName": m.display_name,
                    "providerModelName": m.official_model_name,
                }
                for m in created_models
            ],
        }
    }


@router.patch("/{provider_id}")
async def update_provider(
    provider_id: str, input_data: UpdateProviderInput, db: Session = Depends(get_db)
):
    provider = db.get(Provider, provider_id)
    if provider is None:
        raise AppError("PROVIDER_NOT_FOUND", f"Provider not found: {provider_id}", 404)
    if provider.source != "user":
        raise AppError(
            "PROVIDER_SEED_PROTECTED",
            "Seed providers cannot be modified. Create a custom provider instead.",
            status_code=409,
        )

    if input_data.name is not None:
        provider.name = input_data.name
    if input_data.baseUrl is not None:
        provider.base_url = input_data.baseUrl
    if input_data.adapter is not None:
        provider.adapter = input_data.adapter
    if input_data.enabled is not None:
        provider.enabled = input_data.enabled
    if input_data.metadata is not None:
        provider.metadata_json = input_data.metadata

    db.commit()
    model_registry.invalidate()
    fresh = {
        "id": provider.id,
        "name": provider.name,
        "baseUrl": provider.base_url,
        "authType": provider.auth_type,
        "envKey": provider.env_key,
        "adapter": provider.adapter,
        "enabled": provider.enabled,
        "source": provider.source,
        "metadata": provider.metadata_json or {},
    }
    return {"data": serialize_provider(fresh, db=db)}


@router.delete("/{provider_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_provider(provider_id: str, db: Session = Depends(get_db)):
    provider = db.get(Provider, provider_id)
    if provider is None:
        raise AppError("PROVIDER_NOT_FOUND", f"Provider not found: {provider_id}", 404)
    if provider.source != "user":
        raise AppError(
            "PROVIDER_SEED_PROTECTED",
            "Seed providers cannot be deleted.",
            status_code=409,
        )
    if _has_references(db, provider_id=provider_id):
        raise AppError(
            "PROVIDER_IN_USE",
            "Provider has historical runs / logs; cannot delete.",
            status_code=409,
        )

    db.query(ModelRow).filter(
        ModelRow.provider_id == provider_id, ModelRow.source == "user"
    ).delete(synchronize_session=False)
    db.query(ProviderSecret).filter(ProviderSecret.provider_id == provider_id).delete(
        synchronize_session=False
    )
    db.delete(provider)
    db.commit()
    model_registry.invalidate()
    return None


@router.post("/{provider_id}/models", status_code=status.HTTP_201_CREATED)
async def create_provider_models(
    provider_id: str, models: list[CustomModelInput], db: Session = Depends(get_db)
):
    if not models:
        raise AppError("PROVIDER_MODELS_EMPTY", "At least one model is required.", 422)
    provider = db.get(Provider, provider_id)
    if provider is None:
        raise AppError("PROVIDER_NOT_FOUND", f"Provider not found: {provider_id}", 404)
    if provider.source != "user":
        raise AppError(
            "PROVIDER_SEED_PROTECTED",
            "Cannot add models to a seed provider. Create a custom provider instead.",
            status_code=409,
        )
    runtime = "generation" if provider.adapter == "volcengine_seedance" else "chat"
    schema_id = _schema_id_for_adapter(provider.adapter)

    created: list[ModelRow] = []
    for m in models:
        model_id = m.id or _make_user_id("m")
        if db.get(ModelRow, model_id) is not None:
            raise AppError(
                "MODEL_ID_DUPLICATE",
                f"Model id already exists: {model_id}",
                status_code=409,
            )
        row = ModelRow(
            id=model_id,
            provider_id=provider_id,
            official_model_name=m.providerModelName,
            display_name=m.displayName,
            category="custom",
            runtime=runtime,
            capabilities=["text"],
            input_types=["text"],
            output_types=["text"],
            task_types=["chat"] if runtime == "chat" else ["generation"],
            context_window=m.contextWindow,
            params_schema_id=schema_id,
            is_async=(runtime != "chat"),
            enabled=True,
            source="user",
            metadata_json={
                "protocol": provider.adapter,
                "providerModelName": m.providerModelName,
            },
        )
        db.add(row)
        created.append(row)

    db.commit()
    model_registry.invalidate()
    return {
        "data": [
            {"id": m.id, "displayName": m.display_name, "providerModelName": m.official_model_name}
            for m in created
        ]
    }


@router.put("/{provider_id}/key")
async def update_provider_key(
    provider_id: str, input_data: ProviderKeyInput, db: Session = Depends(get_db)
):
    provider = model_registry.get_provider(provider_id)
    if provider.get("authType") != "bearer":
        raise AppError(
            "PROVIDER_KEY_UNSUPPORTED", "This provider does not support bearer API keys.", 400
        )
    secret = input_data.apiKey.strip()
    if len(secret) < 8:
        raise AppError("PROVIDER_KEY_INVALID", "Provider API key is too short.", 422)
    set_local_provider_secret(provider_id, secret, db)
    return {"data": serialize_provider(provider, db=db)}


@router.delete("/{provider_id}/key")
async def clear_provider_key(provider_id: str, db: Session = Depends(get_db)):
    provider = model_registry.get_provider(provider_id)
    delete_local_provider_secret(provider_id, db)
    return {"data": serialize_provider(provider, db=db)}


@router.post("/{provider_id}/test")
async def test_provider_connection(provider_id: str, db: Session = Depends(get_db)):
    """Probe provider with a minimal chat request.

    Picks the first enabled chat-runtime model registered for the provider
    and issues a 1-token completion. Categorizes the outcome into a stable
    result vocabulary the UI renders directly.
    """
    provider = model_registry.get_provider(provider_id)

    chat_model = _pick_probe_model(provider_id)
    if not chat_model:
        # Check if this is a generation-only provider (e.g. Volcengine Seedance)
        gen_result = await _try_generation_probe(provider_id, provider, db)
        if gen_result is not None:
            return {"data": gen_result}
        return {
            "data": {
                "providerId": provider_id,
                "status": "no_chat_model",
                "message": "No enabled chat model for this provider.",
            }
        }

    try:
        adapter = create_chat_adapter(provider=provider, model=chat_model)
    except AppError as exc:
        # Missing key, forbidden base URL, unsupported protocol, etc.
        status = "missing_key" if exc.error_type == "PROVIDER_AUTH_MISSING" else "config_error"
        return {
            "data": {
                "providerId": provider_id,
                "status": status,
                "errorType": exc.error_type,
                "message": exc.message,
            }
        }

    provider_model_name = (chat_model.get("adapterConfig") or {}).get(
        "providerModelName"
    ) or chat_model.get("officialModelName")
    chat_input = ChatInput(
        provider_id=provider_id,
        model_id=chat_model["id"],
        provider_model_name=provider_model_name,
        task_type="chat",
        messages=[ChatMessage(role="user", content="ping")],
        params={"max_tokens": 1},
        adapter_config=chat_model.get("adapterConfig") or {},
        request_id="probe",
        timeout_seconds=15,
    )

    try:
        await adapter.chat(chat_input)
    except AppError as exc:
        return {
            "data": {
                "providerId": provider_id,
                "status": _classify_probe_error(exc.error_type),
                "errorType": exc.error_type,
                "message": exc.message,
                "modelId": chat_model["id"],
            }
        }
    except Exception as exc:
        return {
            "data": {
                "providerId": provider_id,
                "status": "error",
                "errorType": type(exc).__name__,
                "message": str(exc)[:500],
                "modelId": chat_model["id"],
            }
        }

    return {
        "data": {
            "providerId": provider_id,
            "status": "ok",
            "message": "Connected",
            "modelId": chat_model["id"],
        }
    }


async def _try_generation_probe(
    provider_id: str,
    provider: dict,
    db: Session,
) -> dict | None:
    """Attempt a GET-based probe for generation-only providers (e.g. Volcengine Seedance).

    Returns a result dict if the provider is generation-only, or None if it has
    chat-capable models (in which case the normal chat probe path applies).
    """
    # Only attempt for providers that have generation models but no chat models
    has_generation = any(
        m.get("provider") == provider_id
        and m.get("enabled")
        and m.get("runtime") not in {"chat", "chat_completion"}
        for m in model_registry.models
    )
    if not has_generation:
        return None

    # Check adapter type — only volcengine_seedance supports GET probe
    adapter_type = provider.get("adapter")
    if adapter_type != "volcengine_seedance":
        return None

    # Get API key
    secret_source = get_provider_secret_source(provider_id, provider.get("envKey"), db=db)
    if not secret_source:
        return {
            "providerId": provider_id,
            "status": "missing_key",
            "errorType": "PROVIDER_AUTH_MISSING",
            "message": "No API key configured for this provider.",
        }

    from app.services.provider_secrets import get_provider_secret

    api_key = get_provider_secret(provider_id, provider.get("envKey"), db=db)
    if not api_key:
        return {
            "providerId": provider_id,
            "status": "missing_key",
            "errorType": "PROVIDER_AUTH_MISSING",
            "message": "No API key configured for this provider.",
        }

    base_url = provider.get("baseUrl", "")
    if not base_url:
        return {
            "providerId": provider_id,
            "status": "config_error",
            "errorType": "PROVIDER_BAD_REQUEST",
            "message": "Provider base URL is not configured.",
        }

    # GET probe: use a fake task id — 404 means auth passed and endpoint is reachable
    probe_url = f"{base_url.rstrip('/')}/contents/generations/tasks/__modelgate_probe__"
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.get(
                probe_url,
                headers={"Authorization": f"Bearer {api_key}"},
            )
    except httpx.TimeoutException:
        return {
            "providerId": provider_id,
            "status": "timeout",
            "errorType": "PROVIDER_TIMEOUT",
            "message": "Provider did not respond in time.",
        }
    except httpx.ConnectError:
        return {
            "providerId": provider_id,
            "status": "unreachable",
            "errorType": "PROVIDER_CONNECT_ERROR",
            "message": "Cannot reach provider endpoint.",
        }
    except Exception as exc:
        return {
            "providerId": provider_id,
            "status": "error",
            "errorType": type(exc).__name__,
            "message": str(exc)[:500],
        }

    status_code = response.status_code
    if status_code == 401:
        return {
            "providerId": provider_id,
            "status": "auth_failed",
            "errorType": "PROVIDER_AUTH_FAILED",
            "message": "API key rejected by provider.",
        }
    if status_code == 403:
        return {
            "providerId": provider_id,
            "status": "forbidden",
            "errorType": "PROVIDER_FORBIDDEN",
            "message": "Provider denied access.",
        }
    if status_code == 404:
        # 404 = expected: auth passed, endpoint reachable, task doesn't exist
        return {
            "providerId": provider_id,
            "status": "ok",
            "message": "Connected (generation endpoint reachable).",
        }
    if status_code == 429:
        return {
            "providerId": provider_id,
            "status": "rate_limited",
            "errorType": "PROVIDER_RATE_LIMITED",
            "message": "Provider rate limit hit.",
        }
    if status_code >= 500:
        return {
            "providerId": provider_id,
            "status": "server_error",
            "errorType": "PROVIDER_SERVER_ERROR",
            "message": f"Provider returned HTTP {status_code}.",
        }
    # Any other status — treat as ok (auth passed)
    return {
        "providerId": provider_id,
        "status": "ok",
        "message": f"Connected (HTTP {status_code}).",
    }


def _pick_probe_model(provider_id: str) -> dict | None:
    for model in model_registry.models:
        if model.get("provider") != provider_id:
            continue
        if not model.get("enabled"):
            continue
        if model.get("runtime") not in {"chat", "chat_completion"}:
            continue
        return model
    return None


def _classify_probe_error(error_type: str) -> str:
    mapping = {
        "PROVIDER_AUTH_FAILED": "auth_failed",
        "PROVIDER_AUTH_MISSING": "missing_key",
        "PROVIDER_FORBIDDEN": "forbidden",
        "PROVIDER_RATE_LIMITED": "rate_limited",
        "PROVIDER_TIMEOUT": "timeout",
        "PROVIDER_CONNECT_ERROR": "unreachable",
        "PROVIDER_BAD_REQUEST": "bad_request",
        "PROVIDER_SERVER_ERROR": "server_error",
        "PROVIDER_REQUEST_ERROR": "request_error",
    }
    return mapping.get(error_type, "error")
