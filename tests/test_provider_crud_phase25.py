"""Phase 25 — Custom provider / model CRUD + ModelRegistry DB-first.

This phase introduces:
  - Alembic 0009: add `source` column to providers and models tables.
  - ModelRegistry runtime read from DB with TTL cache + invalidate().
  - 5 new endpoints:
      POST   /api/providers
      PATCH  /api/providers/{id}
      DELETE /api/providers/{id}
      POST   /api/providers/{id}/models
      DELETE /api/models/{id}
  - Seed protection: PATCH/DELETE on `source='seed'` returns 409.

Stage 1: ORM `source` column + migration (schema tests).
Stage 3: 5 new endpoints + seed protection + invalidation (smoke tests).

Self-contained SQLite fixture per CLAUDE.md (no Postgres / Redis).
"""

from __future__ import annotations

import sys
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

SERVER_ROOT = Path(__file__).resolve().parents[1] / "apps" / "server"
sys.path.insert(0, str(SERVER_ROOT))

from app.db import models as db_models  # noqa: E402
from app.db.session import get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.services.model_registry import model_registry  # noqa: E402


# ── Stage 1: schema + ORM source column ───────────────────────────────────


@pytest.fixture
def session_factory():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    db_models.Base.metadata.create_all(engine)
    Factory = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    yield Factory, engine
    engine.dispose()


def test_provider_table_has_source_column(session_factory) -> None:
    _, engine = session_factory
    columns = {col["name"]: col for col in inspect(engine).get_columns("providers")}
    assert "source" in columns, "providers.source column missing — Stage 1 not applied"
    col = columns["source"]
    assert col["nullable"] is False
    # SQLAlchemy reflects default as either string 'seed' or 'seed::varchar'
    default = (col.get("default") or "").strip("'\"")
    assert "seed" in default or default == "" or default is None


def test_model_table_has_source_column(session_factory) -> None:
    _, engine = session_factory
    columns = {col["name"]: col for col in inspect(engine).get_columns("models")}
    assert "source" in columns, "models.source column missing — Stage 1 not applied"
    col = columns["source"]
    assert col["nullable"] is False


def test_provider_default_source_is_seed(session_factory) -> None:
    Factory, _ = session_factory
    with Factory() as session:
        provider = db_models.Provider(
            id="probe-seed",
            name="Probe Seed",
            base_url="https://example.invalid",
            auth_type="bearer",
            adapter="openai_compatible",
            enabled=True,
        )
        session.add(provider)
        session.commit()
        session.refresh(provider)
        assert provider.source == "seed"


def test_provider_user_source_persists(session_factory) -> None:
    Factory, _ = session_factory
    with Factory() as session:
        provider = db_models.Provider(
            id="probe-user",
            name="Probe User",
            base_url="https://user.invalid",
            auth_type="bearer",
            adapter="openai_compatible",
            enabled=True,
            source="user",
        )
        session.add(provider)
        session.commit()
        session.refresh(provider)
        assert provider.source == "user"


def test_model_default_source_is_seed(session_factory) -> None:
    Factory, _ = session_factory
    with Factory() as session:
        provider = db_models.Provider(
            id="probe-prov",
            name="Probe Prov",
            base_url="https://example.invalid",
            auth_type="bearer",
            adapter="openai_compatible",
            enabled=True,
        )
        session.add(provider)
        session.flush()
        model = db_models.Model(
            id="probe-prov-model",
            provider_id=provider.id,
            official_model_name="probe",
            display_name="Probe",
            category="chat",
            runtime="chat",
            capabilities=[],
            input_types=["text"],
            output_types=["text"],
            task_types=["chat"],
            is_async=False,
            enabled=True,
        )
        session.add(model)
        session.commit()
        session.refresh(model)
        assert model.source == "seed"


# ── Stage 3: endpoint CRUD + seed protection + invalidation ─────────────


class _FakeRedis:
    def __init__(self, *args, **kwargs) -> None:
        pass

    @classmethod
    def from_url(cls, *args, **kwargs) -> _FakeRedis:
        return cls()

    def ping(self) -> None:
        return None

    def close(self) -> None:
        return None


@pytest.fixture
def client(monkeypatch):
    test_engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestSessionLocal = sessionmaker(bind=test_engine, autocommit=False, autoflush=False)

    import app.core.startup as startup_module
    import app.db.session as session_module
    import app.services.provider_secrets as provider_secrets_module

    monkeypatch.setattr(session_module, "engine", test_engine)
    monkeypatch.setattr(session_module, "SessionLocal", TestSessionLocal)
    monkeypatch.setattr(startup_module, "engine", test_engine)
    monkeypatch.setattr(startup_module, "SessionLocal", TestSessionLocal)
    monkeypatch.setattr(startup_module, "Redis", _FakeRedis)
    monkeypatch.setattr(startup_module, "sync_registry_to_db", lambda *a, **k: None)
    monkeypatch.setattr(provider_secrets_module, "SessionLocal", TestSessionLocal)
    model_registry.invalidate()

    def _get_db_override():
        db = TestSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _get_db_override
    db_models.Base.metadata.create_all(test_engine)

    # Seed minimal seed rows so the seed-protection tests have a target.
    with TestSessionLocal() as session:
        seed_provider = db_models.Provider(
            id="mimo",
            name="MiMo",
            base_url="https://api.mimo.invalid/v1",
            auth_type="bearer",
            env_key="MIMO_API_KEY",
            adapter="openai_compatible",
            enabled=True,
            source="seed",
            metadata_json={},
        )
        session.add(seed_provider)
        session.flush()
        seed_model = db_models.Model(
            id="mimo.mimo_v2_5_pro",
            provider_id="mimo",
            official_model_name="MiMo-V2.5-Pro",
            display_name="MiMo V2.5 Pro",
            category="chat",
            runtime="chat_completion",
            capabilities=["text"],
            input_types=["text"],
            output_types=["text"],
            task_types=["chat"],
            is_async=False,
            enabled=True,
            source="seed",
            metadata_json={"protocol": "openai_compatible", "providerModelName": "mimo-v2.5-pro"},
        )
        session.add(seed_model)
        session.commit()
    model_registry.invalidate()

    with TestClient(app) as c:
        yield c, TestSessionLocal

    app.dependency_overrides.clear()
    test_engine.dispose()
    model_registry.invalidate()


def _create_provider(c, *, name="Custom", base_url="https://example.com/v1", adapter="openai_compatible"):
    return c.post(
        "/api/providers",
        json={
            "name": name,
            "baseUrl": base_url,
            "adapter": adapter,
            "models": [
                {"displayName": "Custom-A", "providerModelName": "custom-a"},
                {"displayName": "Custom-B", "providerModelName": "custom-b"},
            ],
        },
    )


def test_create_custom_provider_appears_in_list(client):
    c, _ = client
    response = _create_provider(c)
    assert response.status_code == 201
    body = response.json()["data"]
    assert body["provider"]["source"] == "user"
    assert body["provider"]["baseUrl"] == "https://example.com/v1"
    assert len(body["models"]) == 2

    listing = c.get("/api/providers")
    assert listing.status_code == 200
    providers = listing.json()["data"]
    assert any(p["id"] == body["provider"]["id"] for p in providers)


def test_create_custom_models_appear_in_models_list(client):
    c, _ = client
    response = _create_provider(c)
    provider_id = response.json()["data"]["provider"]["id"]
    models = response.json()["data"]["models"]
    listing = c.get("/api/models")
    model_ids = {m["id"] for m in listing.json()["data"]}
    assert all(m["id"] in model_ids for m in models)
    assert all(m["provider"] == provider_id for m in listing.json()["data"]
               if m["id"] in {x["id"] for x in models})


def test_put_key_then_test_returns_known_status(client):
    c, _ = client
    response = _create_provider(c, base_url="https://mock.invalid/v1")
    provider_id = response.json()["data"]["provider"]["id"]

    set_resp = c.put(f"/api/providers/{provider_id}/key", json={"apiKey": "sk-fake-key-1234567890"})
    assert set_resp.status_code == 200
    assert set_resp.json()["data"]["configured"] is True

    # Test endpoint should NOT return no_chat_model — our custom provider has 2 chat models.
    from app.providers.openai_compatible import OpenAICompatibleAdapter
    from app.providers.base import ChatOutput

    async def fake_chat(self, input_data):  # noqa: ARG001
        return ChatOutput(
            content="pong",
            finish_reason="stop",
            usage={"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2},
            raw={},
        )

    with patch.object(OpenAICompatibleAdapter, "chat", fake_chat):
        test_resp = c.post(f"/api/providers/{provider_id}/test")
    assert test_resp.status_code == 200
    status = test_resp.json()["data"]["status"]
    assert status in {"ok", "auth_failed", "unreachable", "forbidden", "rate_limited",
                       "timeout", "bad_request", "server_error", "request_error",
                       "config_error", "error"}


def test_patch_seed_provider_returns_409(client):
    c, _ = client
    # `mimo` is a seed provider — try PATCHing it; should 409
    response = c.patch("/api/providers/mimo", json={"name": "Renamed"})
    assert response.status_code == 409
    assert response.json()["error"]["type"] == "PROVIDER_SEED_PROTECTED"


def test_patch_user_provider_updates_fields(client):
    c, _ = client
    response = _create_provider(c)
    provider_id = response.json()["data"]["provider"]["id"]
    patch_resp = c.patch(
        f"/api/providers/{provider_id}",
        json={"name": "Renamed Custom", "baseUrl": "https://new.example/v1"},
    )
    assert patch_resp.status_code == 200
    body = patch_resp.json()["data"]
    assert body["name"] == "Renamed Custom"
    assert body["baseUrl"] == "https://new.example/v1"


def test_delete_user_provider_with_no_usage_returns_204(client):
    c, _ = client
    response = _create_provider(c)
    provider_id = response.json()["data"]["provider"]["id"]
    del_resp = c.delete(f"/api/providers/{provider_id}")
    assert del_resp.status_code == 204

    # Provider should be gone
    listing = c.get("/api/providers")
    assert all(p["id"] != provider_id for p in listing.json()["data"])


def test_delete_seed_provider_returns_409(client):
    c, _ = client
    response = c.delete("/api/providers/mimo")
    assert response.status_code == 409
    assert response.json()["error"]["type"] == "PROVIDER_SEED_PROTECTED"


def test_post_models_to_user_provider(client):
    c, _ = client
    response = _create_provider(c)
    provider_id = response.json()["data"]["provider"]["id"]
    add_resp = c.post(
        f"/api/providers/{provider_id}/models",
        json=[{"displayName": "Custom-C", "providerModelName": "custom-c"}],
    )
    assert add_resp.status_code == 201
    assert len(add_resp.json()["data"]) == 1


def test_delete_user_model_returns_204(client):
    c, _ = client
    response = _create_provider(c)
    models = response.json()["data"]["models"]
    model_id = models[0]["id"]
    del_resp = c.delete(f"/api/models/{model_id}")
    assert del_resp.status_code == 204
    assert all(m["id"] != model_id for m in c.get("/api/models").json()["data"])


def test_delete_seed_model_returns_409(client):
    c, _ = client
    response = c.delete("/api/models/mimo.mimo_v2_5_pro")
    assert response.status_code == 409
    assert response.json()["error"]["type"] == "MODEL_SEED_PROTECTED"


def test_create_provider_rejects_unknown_adapter(client):
    c, _ = client
    response = c.post(
        "/api/providers",
        json={
            "name": "Bad",
            "baseUrl": "https://example.com/v1",
            "adapter": "totally_bogus",
            "models": [],
        },
    )
    assert response.status_code == 422


def test_provider_invalidate_called_after_create(client):
    c, _ = client
    # First create caches a read of providers (empty list)
    c.get("/api/providers")
    # Now create a new provider; the endpoint should invalidate so the next
    # GET /api/providers returns the new one without waiting for TTL.
    response = _create_provider(c)
    provider_id = response.json()["data"]["provider"]["id"]
    listing = c.get("/api/providers")
    assert any(p["id"] == provider_id for p in listing.json()["data"])
