import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, StaticPool
from sqlalchemy.orm import sessionmaker

# Patch PostgreSQL-specific dialect types to use SQLite-compatible equivalents
# before any models are imported.
from sqlalchemy import types as sa_types
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, JSONB as PG_JSONB

# Make PostgreSQL UUID work with SQLite by storing as String
class _SQLiteUUID(sa_types.TypeDecorator):
    impl = sa_types.String(36)
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        return str(value)

    def process_result_value(self, value, dialect):
        import uuid
        if value is None:
            return None
        return uuid.UUID(value)

# Make PostgreSQL JSONB work with SQLite using JSON
class _SQLiteJSONB(sa_types.TypeDecorator):
    impl = sa_types.JSON
    cache_ok = True

# Patch the PostgreSQL types to use SQLite-compatible implementations
# We need to patch __init_subclass__ or override process_bind_param on existing types.
# Easiest: replace the class-level _type_affinity and coerce_compared_value by
# monkey-patching the dialect mapping. Instead, we use event-based approach:
# Override the compile behaviour by replacing module-level symbols used by models.

import sqlalchemy.dialects.postgresql as pg_dialect

# Store originals
_orig_uuid = pg_dialect.UUID
_orig_jsonb = pg_dialect.JSONB

# Replace with SQLite-compatible versions in the dialect module
pg_dialect.UUID = _SQLiteUUID
pg_dialect.JSONB = _SQLiteJSONB

# Now import the app modules (which will use the patched types)
from app.database import Base, get_db
from app.main import app

# Restore originals after import (optional, but clean)
pg_dialect.UUID = _orig_uuid
pg_dialect.JSONB = _orig_jsonb

engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
TestSession = sessionmaker(bind=engine)


@pytest.fixture(autouse=True)
def db():
    Base.metadata.create_all(bind=engine)
    session = TestSession()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db):
    def override_get_db():
        yield db
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def register_user(client, username="testuser", email="test@example.com", password="testpass123"):
    return client.post("/api/auth/register", json={"username": username, "email": email, "password": password})


def auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}
