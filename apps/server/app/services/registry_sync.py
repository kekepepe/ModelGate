from sqlalchemy.orm import Session

from app.db.models import Model, ParamSchema, Provider
from app.services.model_registry import ModelRegistry


def sync_registry_to_db(registry: ModelRegistry, db: Session) -> None:
    # NOTE: We iterate `_seed_providers` / `_seed_models` (raw JSON), not
    # `registry.providers` / `registry.models` (which is DB-first after Stage 2
    # and would re-read what we're about to upsert).  This function is the
    # single source-of-truth for what seed data the DB should contain.
    #
    # We intentionally do NOT delete stale seed rows here: FK references from
    # `runs` / `request_logs` / `usage_logs` would block the delete and
    # pruning historical data is a separate concern. To remove an obsolete seed
    # model: disable it in configs/*.json + manually clean the row.

    for provider in registry._seed_providers:
        record = db.get(Provider, provider["id"])
        values = {
            "name": provider["name"],
            "base_url": provider["baseUrl"],
            "auth_type": provider["authType"],
            "env_key": provider.get("envKey"),
            "adapter": provider["adapter"],
            "enabled": provider["enabled"],
            "source": "seed",
            "metadata_json": provider.get("metadata", {}),
        }
        if record is None:
            db.add(Provider(id=provider["id"], **values))
        else:
            for key, value in values.items():
                setattr(record, key, value)

    for schema in registry.param_schemas:
        record = db.get(ParamSchema, schema["id"])
        values = {
            "name": schema["name"],
            "schema_json": schema,
        }
        if record is None:
            db.add(ParamSchema(id=schema["id"], **values))
        else:
            for key, value in values.items():
                setattr(record, key, value)

    db.flush()

    for model in registry._seed_models:
        record = db.get(Model, model["id"])
        # metadata_json carries adapterConfig + maxOutputTokens (a top-level JSON
        # field with no dedicated DB column).  We embed it here so that
        # _read_models_from_db() can reconstruct the original dict shape.
        model_metadata = dict(model.get("adapterConfig") or {})
        if "maxOutputTokens" in model:
            model_metadata["maxOutputTokens"] = model["maxOutputTokens"]
        values = {
            "provider_id": model["provider"],
            "official_model_name": model["officialModelName"],
            "display_name": model["displayName"],
            "category": model["category"],
            "runtime": model["runtime"],
            "capabilities": model["capabilities"],
            "input_types": model["inputTypes"],
            "output_types": model["outputTypes"],
            "task_types": model["taskTypes"],
            "context_window": model.get("contextWindow"),
            "params_schema_id": model.get("paramsSchema"),
            "is_async": model["async"],
            "enabled": model["enabled"],
            "source": "seed",
            "metadata_json": model_metadata,
        }
        if record is None:
            db.add(Model(id=model["id"], **values))
        else:
            for key, value in values.items():
                setattr(record, key, value)

    db.commit()
    registry.invalidate()
