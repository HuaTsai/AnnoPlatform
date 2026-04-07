# AnnoPlatform Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a browser-based point cloud annotation platform for autonomous driving, with 3D bounding box labeling, keyframe interpolation, and task management for a small team.

**Architecture:** React + Three.js SPA frontend communicates with a FastAPI backend via REST API. PostgreSQL stores metadata and annotations. Point cloud (PCD) and image files are stored on the local filesystem. Docker Compose orchestrates all services.

**Tech Stack:** React 18, TypeScript, Three.js, FastAPI, SQLAlchemy, Alembic, PostgreSQL, JWT auth, Docker Compose

---

## File Structure

### Backend

```
backend/
├── Dockerfile
├── requirements.txt
├── alembic.ini
├── alembic/
│   ├── env.py
│   └── versions/
├── app/
│   ├── main.py                    # FastAPI app, CORS, router includes
│   ├── config.py                  # Settings via pydantic-settings
│   ├── database.py                # SQLAlchemy engine, session
│   ├── auth/
│   │   ├── dependencies.py        # get_current_user, role checkers
│   │   ├── jwt.py                 # JWT encode/decode
│   │   └── passwords.py           # hash/verify passwords
│   ├── models/
│   │   ├── user.py
│   │   ├── project.py
│   │   ├── scene.py
│   │   ├── frame.py
│   │   ├── task.py
│   │   └── annotation.py
│   ├── schemas/
│   │   ├── user.py
│   │   ├── project.py
│   │   ├── scene.py
│   │   ├── frame.py
│   │   ├── task.py
│   │   └── annotation.py
│   ├── routers/
│   │   ├── auth.py
│   │   ├── users.py
│   │   ├── projects.py
│   │   ├── scenes.py
│   │   ├── frames.py
│   │   ├── tasks.py
│   │   └── annotations.py
│   └── services/
│       ├── interpolation.py       # Linear interpolation logic
│       └── export.py              # JSON export generation
└── tests/
    ├── conftest.py                # DB fixtures, test client
    ├── test_auth.py
    ├── test_users.py
    ├── test_projects.py
    ├── test_scenes.py
    ├── test_tasks.py
    ├── test_annotations.py
    └── test_interpolation.py
```

### Frontend

```
frontend/
├── Dockerfile
├── package.json
├── tsconfig.json
├── vite.config.ts
├── index.html
├── src/
│   ├── main.tsx
│   ├── App.tsx                        # Router setup
│   ├── api/
│   │   └── client.ts                  # Axios instance + interceptors
│   ├── store/
│   │   ├── authStore.ts               # Zustand auth state
│   │   └── editorStore.ts             # Zustand editor state (annotations, active frame, tool)
│   ├── pages/
│   │   ├── LoginPage.tsx
│   │   ├── RegisterPage.tsx
│   │   ├── ProjectsPage.tsx
│   │   ├── ProjectDetailPage.tsx
│   │   ├── TasksPage.tsx
│   │   ├── AdminUsersPage.tsx
│   │   └── EditorPage.tsx
│   ├── components/
│   │   ├── Layout.tsx                 # Nav bar + page wrapper
│   │   ├── ProtectedRoute.tsx         # Auth guard
│   │   ├── Editor/
│   │   │   ├── Viewport.tsx           # Three.js canvas, point cloud rendering, box rendering
│   │   │   ├── ObjectList.tsx         # Right panel: object list with expandable details
│   │   │   ├── Toolbar.tsx            # Top toolbar: tool buttons + reference photo
│   │   │   ├── Timeline.tsx           # Bottom frame scrubber
│   │   │   ├── BoxControls.tsx        # Gizmo for move/rotate/scale on selected box
│   │   │   ├── ClassSelector.tsx      # Popup for selecting object class
│   │   │   └── ReferencePhoto.tsx     # Modal showing reference images
│   │   └── common/
│   │       └── LoadingSpinner.tsx
│   ├── hooks/
│   │   ├── useAuth.ts
│   │   └── useApi.ts
│   └── types/
│       └── index.ts                   # Shared TypeScript types
└── public/
```

### Root

```
AnnoPlatform/
├── docker-compose.yml
├── .env.example
├── docs/
└── storage/                           # Mounted volume for PCD/image files
```

---

## Task 1: Project Scaffolding + Docker Compose

**Files:**
- Create: `docker-compose.yml`
- Create: `.env.example`
- Create: `.gitignore`
- Create: `backend/Dockerfile`
- Create: `backend/requirements.txt`
- Create: `backend/app/main.py`
- Create: `backend/app/config.py`
- Create: `backend/app/database.py`
- Create: `frontend/Dockerfile`
- Create: `frontend/package.json`
- Create: `frontend/tsconfig.json`
- Create: `frontend/vite.config.ts`
- Create: `frontend/index.html`
- Create: `frontend/src/main.tsx`
- Create: `frontend/src/App.tsx`

- [ ] **Step 1: Create `.gitignore`**

```gitignore
__pycache__/
*.pyc
.env
node_modules/
dist/
storage/
.superpowers/
```

- [ ] **Step 2: Create `.env.example`**

```env
POSTGRES_USER=annoplatform
POSTGRES_PASSWORD=annoplatform_dev
POSTGRES_DB=annoplatform
DATABASE_URL=postgresql://annoplatform:annoplatform_dev@db:5432/annoplatform
SECRET_KEY=change-me-in-production
STORAGE_PATH=/app/storage
```

- [ ] **Step 3: Create `docker-compose.yml`**

```yaml
version: "3.8"

services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: ${POSTGRES_USER:-annoplatform}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-annoplatform_dev}
      POSTGRES_DB: ${POSTGRES_DB:-annoplatform}
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

  backend:
    build: ./backend
    ports:
      - "8000:8000"
    environment:
      DATABASE_URL: ${DATABASE_URL:-postgresql://annoplatform:annoplatform_dev@db:5432/annoplatform}
      SECRET_KEY: ${SECRET_KEY:-change-me-in-production}
      STORAGE_PATH: /app/storage
    volumes:
      - ./backend/app:/app/app
      - ./storage:/app/storage
    depends_on:
      - db

  frontend:
    build: ./frontend
    ports:
      - "5173:5173"
    volumes:
      - ./frontend/src:/app/src
    depends_on:
      - backend

volumes:
  pgdata:
```

- [ ] **Step 4: Create `backend/requirements.txt`**

```
fastapi==0.115.0
uvicorn[standard]==0.30.0
sqlalchemy==2.0.35
psycopg2-binary==2.9.9
alembic==1.13.2
pydantic-settings==2.5.2
python-jose[cryptography]==3.3.0
passlib[bcrypt]==1.7.4
python-multipart==0.0.12
pytest==8.3.3
httpx==0.27.2
```

- [ ] **Step 5: Create `backend/Dockerfile`**

```dockerfile
FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
```

- [ ] **Step 6: Create `backend/app/config.py`**

```python
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql://annoplatform:annoplatform_dev@db:5432/annoplatform"
    secret_key: str = "change-me-in-production"
    storage_path: str = "/app/storage"
    access_token_expire_minutes: int = 1440  # 24 hours


settings = Settings()
```

- [ ] **Step 7: Create `backend/app/database.py`**

```python
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import settings

engine = create_engine(settings.database_url)
SessionLocal = sessionmaker(bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

- [ ] **Step 8: Create `backend/app/main.py`**

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="AnnoPlatform API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok"}
```

- [ ] **Step 9: Create frontend scaffolding**

```bash
cd frontend
npm create vite@latest . -- --template react-ts
npm install axios react-router-dom zustand three @types/three
```

Replace `frontend/src/App.tsx`:

```tsx
import { BrowserRouter, Routes, Route } from "react-router-dom";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<div>AnnoPlatform</div>} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
```

- [ ] **Step 10: Verify Docker Compose starts all services**

Run: `docker compose up --build`

Expected:
- PostgreSQL running on port 5432
- Backend responds at `http://localhost:8000/api/health` with `{"status":"ok"}`
- Frontend responds at `http://localhost:5173`

- [ ] **Step 11: Commit**

```bash
git add -A
git commit -m "feat: project scaffolding with Docker Compose"
```

---

## Task 2: Database Models + Alembic Migrations

**Files:**
- Create: `backend/alembic.ini`
- Create: `backend/alembic/env.py`
- Create: `backend/app/models/user.py`
- Create: `backend/app/models/project.py`
- Create: `backend/app/models/scene.py`
- Create: `backend/app/models/frame.py`
- Create: `backend/app/models/task.py`
- Create: `backend/app/models/annotation.py`

- [ ] **Step 1: Initialize Alembic**

```bash
cd backend
alembic init alembic
```

- [ ] **Step 2: Configure `backend/alembic.ini`**

Set `sqlalchemy.url` to empty (we'll use env.py to read from config):

```ini
# In alembic.ini, set:
sqlalchemy.url =
```

- [ ] **Step 3: Edit `backend/alembic/env.py`**

```python
from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

from app.config import settings
from app.database import Base

# Import all models so Base.metadata is populated
from app.models import user, project, scene, frame, task, annotation  # noqa: F401

config = context.config
config.set_main_option("sqlalchemy.url", settings.database_url)

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline():
    url = config.get_main_option("sqlalchemy.url")
    context.configure(url=url, target_metadata=target_metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online():
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
```

- [ ] **Step 4: Create `backend/app/models/user.py`**

```python
import uuid

from sqlalchemy import String, Enum as SAEnum, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
import enum

from app.database import Base


class UserRole(str, enum.Enum):
    admin = "admin"
    developer = "developer"
    annotator = "annotator"


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    username: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[UserRole] = mapped_column(SAEnum(UserRole), default=UserRole.annotator)
    created_at: Mapped[str] = mapped_column(server_default=func.now())
    updated_at: Mapped[str] = mapped_column(server_default=func.now(), onupdate=func.now())
```

- [ ] **Step 5: Create `backend/app/models/project.py`**

```python
import uuid

from sqlalchemy import String, ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(String(2000), default="")
    created_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    object_classes: Mapped[dict] = mapped_column(JSONB, default=list)
    created_at: Mapped[str] = mapped_column(server_default=func.now())
    updated_at: Mapped[str] = mapped_column(server_default=func.now(), onupdate=func.now())
```

- [ ] **Step 6: Create `backend/app/models/scene.py`**

```python
import uuid

from sqlalchemy import String, Integer, ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Scene(Base):
    __tablename__ = "scenes"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("projects.id"))
    name: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(String(2000), default="")
    frame_count: Mapped[int] = mapped_column(Integer, default=0)
    uploaded_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    created_at: Mapped[str] = mapped_column(server_default=func.now())
```

- [ ] **Step 7: Create `backend/app/models/frame.py`**

```python
import uuid

from sqlalchemy import Integer, String, ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Frame(Base):
    __tablename__ = "frames"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scene_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("scenes.id"))
    frame_index: Mapped[int] = mapped_column(Integer, index=True)
    pcd_file_path: Mapped[str] = mapped_column(String(500))
    image_file_paths: Mapped[list] = mapped_column(JSONB, default=list)
    created_at: Mapped[str] = mapped_column(server_default=func.now())
```

- [ ] **Step 8: Create `backend/app/models/task.py`**

```python
import uuid
from typing import Optional

from sqlalchemy import String, ForeignKey, Enum as SAEnum, func
from sqlalchemy.dialects.postgresql import UUID, TIMESTAMP
from sqlalchemy.orm import Mapped, mapped_column
import enum

from app.database import Base


class TaskStatus(str, enum.Enum):
    available = "available"
    in_progress = "in_progress"
    completed = "completed"
    reviewing = "reviewing"


class Task(Base):
    __tablename__ = "tasks"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scene_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("scenes.id"))
    status: Mapped[TaskStatus] = mapped_column(SAEnum(TaskStatus), default=TaskStatus.available)
    assigned_to: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    claimed_at: Mapped[Optional[str]] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    completed_at: Mapped[Optional[str]] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    created_at: Mapped[str] = mapped_column(server_default=func.now())
```

- [ ] **Step 9: Create `backend/app/models/annotation.py`**

```python
import uuid

from sqlalchemy import String, Integer, ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Annotation(Base):
    __tablename__ = "annotations"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    frame_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("frames.id"))
    tracking_id: Mapped[str] = mapped_column(String(100), index=True)
    object_class_id: Mapped[str] = mapped_column(String(100))
    position: Mapped[dict] = mapped_column(JSONB)  # {x, y, z}
    dimensions: Mapped[dict] = mapped_column(JSONB)  # {l, w, h}
    rotation: Mapped[dict] = mapped_column(JSONB)  # {yaw}
    points_count: Mapped[int] = mapped_column(Integer, default=0)
    created_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    created_at: Mapped[str] = mapped_column(server_default=func.now())
    updated_at: Mapped[str] = mapped_column(server_default=func.now(), onupdate=func.now())
```

- [ ] **Step 10: Generate and run migration**

```bash
cd backend
alembic revision --autogenerate -m "initial schema"
alembic upgrade head
```

Verify tables exist:

```bash
docker compose exec db psql -U annoplatform -d annoplatform -c "\dt"
```

Expected: tables `users`, `projects`, `scenes`, `frames`, `tasks`, `annotations`

- [ ] **Step 11: Commit**

```bash
git add -A
git commit -m "feat: database models and initial migration"
```

---

## Task 3: Auth Module (JWT + Password Hashing)

**Files:**
- Create: `backend/app/auth/passwords.py`
- Create: `backend/app/auth/jwt.py`
- Create: `backend/app/auth/dependencies.py`
- Create: `backend/app/schemas/user.py`
- Create: `backend/app/routers/auth.py`
- Create: `backend/tests/conftest.py`
- Create: `backend/tests/test_auth.py`
- Modify: `backend/app/main.py`

- [ ] **Step 1: Create `backend/app/auth/passwords.py`**

```python
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)
```

- [ ] **Step 2: Create `backend/app/auth/jwt.py`**

```python
from datetime import datetime, timedelta, timezone

from jose import JWTError, jwt

from app.config import settings

ALGORITHM = "HS256"


def create_access_token(subject: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    return jwt.encode({"sub": subject, "exp": expire}, settings.secret_key, algorithm=ALGORITHM)


def decode_access_token(token: str) -> str | None:
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[ALGORITHM])
        return payload.get("sub")
    except JWTError:
        return None
```

- [ ] **Step 3: Create `backend/app/auth/dependencies.py`**

```python
import uuid

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.auth.jwt import decode_access_token
from app.database import get_db
from app.models.user import User, UserRole

bearer_scheme = HTTPBearer()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    user_id = decode_access_token(credentials.credentials)
    if user_id is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    user = db.get(User, uuid.UUID(user_id))
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user


def require_role(*roles: UserRole):
    def checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
        return user
    return checker
```

- [ ] **Step 4: Create `backend/app/schemas/user.py`**

```python
import uuid

from pydantic import BaseModel, EmailStr


class UserRegister(BaseModel):
    username: str
    email: str
    password: str


class UserLogin(BaseModel):
    username: str
    password: str


class UserOut(BaseModel):
    id: uuid.UUID
    username: str
    email: str
    role: str

    model_config = {"from_attributes": True}


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
```

- [ ] **Step 5: Create `backend/app/routers/auth.py`**

```python
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.auth.jwt import create_access_token
from app.auth.passwords import hash_password, verify_password
from app.database import get_db
from app.models.user import User
from app.schemas.user import UserRegister, UserLogin, UserOut, TokenOut

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
def register(body: UserRegister, db: Session = Depends(get_db)):
    existing = db.execute(
        select(User).where((User.username == body.username) | (User.email == body.email))
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Username or email already exists")
    user = User(
        username=body.username,
        email=body.email,
        password_hash=hash_password(body.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(str(user.id))
    return TokenOut(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=TokenOut)
def login(body: UserLogin, db: Session = Depends(get_db)):
    user = db.execute(select(User).where(User.username == body.username)).scalar_one_or_none()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_access_token(str(user.id))
    return TokenOut(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user
```

- [ ] **Step 6: Register router in `backend/app/main.py`**

Add to `main.py` after CORS middleware:

```python
from app.routers import auth

app.include_router(auth.router)
```

- [ ] **Step 7: Create `backend/tests/conftest.py`**

```python
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, StaticPool
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app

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
    return client.post("/api/auth/register", json={
        "username": username, "email": email, "password": password,
    })


def auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}
```

- [ ] **Step 8: Write `backend/tests/test_auth.py`**

```python
from tests.conftest import register_user, auth_header


def test_register_returns_token(client):
    resp = register_user(client)
    assert resp.status_code == 201
    data = resp.json()
    assert "access_token" in data
    assert data["user"]["username"] == "testuser"


def test_register_duplicate_username(client):
    register_user(client)
    resp = register_user(client, email="other@example.com")
    assert resp.status_code == 409


def test_login_success(client):
    register_user(client)
    resp = client.post("/api/auth/login", json={"username": "testuser", "password": "testpass123"})
    assert resp.status_code == 200
    assert "access_token" in resp.json()


def test_login_wrong_password(client):
    register_user(client)
    resp = client.post("/api/auth/login", json={"username": "testuser", "password": "wrong"})
    assert resp.status_code == 401


def test_me_with_valid_token(client):
    token = register_user(client).json()["access_token"]
    resp = client.get("/api/auth/me", headers=auth_header(token))
    assert resp.status_code == 200
    assert resp.json()["username"] == "testuser"


def test_me_without_token(client):
    resp = client.get("/api/auth/me")
    assert resp.status_code == 403
```

- [ ] **Step 9: Run tests**

Run: `cd backend && python -m pytest tests/test_auth.py -v`

Expected: all 6 tests PASS

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "feat: auth module with JWT register/login/me"
```

---

## Task 4: Users Router (Admin)

**Files:**
- Create: `backend/app/routers/users.py`
- Create: `backend/tests/test_users.py`
- Modify: `backend/app/main.py`

- [ ] **Step 1: Create `backend/app/routers/users.py`**

```python
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.dependencies import require_role
from app.database import get_db
from app.models.user import User, UserRole
from app.schemas.user import UserOut

router = APIRouter(prefix="/api/users", tags=["users"])


class UserUpdate(BaseModel):
    role: str | None = None


@router.get("", response_model=list[UserOut])
def list_users(
    db: Session = Depends(get_db),
    _: User = Depends(require_role(UserRole.admin)),
):
    return db.execute(select(User)).scalars().all()


@router.patch("/{user_id}", response_model=UserOut)
def update_user(
    user_id: str,
    body: UserUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_role(UserRole.admin)),
):
    import uuid as _uuid
    user = db.get(User, _uuid.UUID(user_id))
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if body.role:
        user.role = UserRole(body.role)
    db.commit()
    db.refresh(user)
    return user
```

- [ ] **Step 2: Register router in `backend/app/main.py`**

```python
from app.routers import auth, users

app.include_router(auth.router)
app.include_router(users.router)
```

- [ ] **Step 3: Write `backend/tests/test_users.py`**

```python
from app.models.user import UserRole
from tests.conftest import register_user, auth_header


def _make_admin(db, client):
    resp = register_user(client, username="admin", email="admin@test.com")
    token = resp.json()["access_token"]
    user = db.query(__import__("app.models.user", fromlist=["User"]).User).filter_by(username="admin").one()
    user.role = UserRole.admin
    db.commit()
    return token


def test_list_users_as_admin(client, db):
    admin_token = _make_admin(db, client)
    register_user(client, username="user2", email="user2@test.com")
    resp = client.get("/api/users", headers=auth_header(admin_token))
    assert resp.status_code == 200
    assert len(resp.json()) == 2


def test_list_users_as_annotator_forbidden(client):
    token = register_user(client).json()["access_token"]
    resp = client.get("/api/users", headers=auth_header(token))
    assert resp.status_code == 403


def test_update_user_role(client, db):
    admin_token = _make_admin(db, client)
    user_resp = register_user(client, username="user2", email="user2@test.com")
    user_id = user_resp.json()["user"]["id"]
    resp = client.patch(f"/api/users/{user_id}", json={"role": "developer"}, headers=auth_header(admin_token))
    assert resp.status_code == 200
    assert resp.json()["role"] == "developer"
```

- [ ] **Step 4: Run tests**

Run: `cd backend && python -m pytest tests/test_users.py -v`

Expected: all 3 tests PASS

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: admin users endpoint (list, update role)"
```

---

## Task 5: Projects CRUD

**Files:**
- Create: `backend/app/schemas/project.py`
- Create: `backend/app/routers/projects.py`
- Create: `backend/tests/test_projects.py`
- Modify: `backend/app/main.py`

- [ ] **Step 1: Create `backend/app/schemas/project.py`**

```python
import uuid

from pydantic import BaseModel


class ObjectClassDef(BaseModel):
    id: str
    name: str
    color: str


class ProjectCreate(BaseModel):
    name: str
    description: str = ""
    object_classes: list[ObjectClassDef] = []


class ProjectUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    object_classes: list[ObjectClassDef] | None = None


class ProjectOut(BaseModel):
    id: uuid.UUID
    name: str
    description: str
    created_by: uuid.UUID
    object_classes: list[ObjectClassDef]

    model_config = {"from_attributes": True}
```

- [ ] **Step 2: Create `backend/app/routers/projects.py`**

```python
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user, require_role
from app.database import get_db
from app.models.project import Project
from app.models.user import User, UserRole
from app.schemas.project import ProjectCreate, ProjectUpdate, ProjectOut

router = APIRouter(prefix="/api/projects", tags=["projects"])


@router.get("", response_model=list[ProjectOut])
def list_projects(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.execute(select(Project)).scalars().all()


@router.post("", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(
    body: ProjectCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_role(UserRole.admin, UserRole.developer)),
):
    project = Project(
        name=body.name,
        description=body.description,
        created_by=user.id,
        object_classes=[c.model_dump() for c in body.object_classes],
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.get("/{project_id}", response_model=ProjectOut)
def get_project(project_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.patch("/{project_id}", response_model=ProjectOut)
def update_project(
    project_id: uuid.UUID,
    body: ProjectUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_role(UserRole.admin, UserRole.developer)),
):
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if body.name is not None:
        project.name = body.name
    if body.description is not None:
        project.description = body.description
    if body.object_classes is not None:
        project.object_classes = [c.model_dump() for c in body.object_classes]
    db.commit()
    db.refresh(project)
    return project


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(require_role(UserRole.admin, UserRole.developer)),
):
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    db.delete(project)
    db.commit()
```

- [ ] **Step 3: Register router in `backend/app/main.py`**

```python
from app.routers import auth, users, projects

app.include_router(projects.router)
```

- [ ] **Step 4: Write `backend/tests/test_projects.py`**

```python
from app.models.user import UserRole
from tests.conftest import register_user, auth_header


def _dev_token(db, client):
    resp = register_user(client, username="dev", email="dev@test.com")
    token = resp.json()["access_token"]
    from app.models.user import User
    user = db.query(User).filter_by(username="dev").one()
    user.role = UserRole.developer
    db.commit()
    return token


def test_create_and_list_projects(client, db):
    token = _dev_token(db, client)
    headers = auth_header(token)
    resp = client.post("/api/projects", json={
        "name": "自駕標註",
        "object_classes": [{"id": "cls_1", "name": "Car", "color": "#4fc3f7"}],
    }, headers=headers)
    assert resp.status_code == 201
    project_id = resp.json()["id"]

    resp = client.get("/api/projects", headers=headers)
    assert resp.status_code == 200
    assert len(resp.json()) == 1

    resp = client.get(f"/api/projects/{project_id}", headers=headers)
    assert resp.status_code == 200
    assert resp.json()["name"] == "自駕標註"
    assert len(resp.json()["object_classes"]) == 1


def test_update_project(client, db):
    token = _dev_token(db, client)
    headers = auth_header(token)
    project_id = client.post("/api/projects", json={"name": "old"}, headers=headers).json()["id"]
    resp = client.patch(f"/api/projects/{project_id}", json={"name": "new"}, headers=headers)
    assert resp.status_code == 200
    assert resp.json()["name"] == "new"


def test_delete_project(client, db):
    token = _dev_token(db, client)
    headers = auth_header(token)
    project_id = client.post("/api/projects", json={"name": "tmp"}, headers=headers).json()["id"]
    resp = client.delete(f"/api/projects/{project_id}", headers=headers)
    assert resp.status_code == 204


def test_annotator_cannot_create_project(client):
    token = register_user(client).json()["access_token"]
    resp = client.post("/api/projects", json={"name": "x"}, headers=auth_header(token))
    assert resp.status_code == 403
```

- [ ] **Step 5: Run tests**

Run: `cd backend && python -m pytest tests/test_projects.py -v`

Expected: all 4 tests PASS

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: projects CRUD with role-based access"
```

---

## Task 6: Scenes + Frames (Upload)

**Files:**
- Create: `backend/app/schemas/scene.py`
- Create: `backend/app/schemas/frame.py`
- Create: `backend/app/routers/scenes.py`
- Create: `backend/app/routers/frames.py`
- Create: `backend/tests/test_scenes.py`
- Modify: `backend/app/main.py`

- [ ] **Step 1: Create `backend/app/schemas/scene.py`**

```python
import uuid

from pydantic import BaseModel


class SceneOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    name: str
    description: str
    frame_count: int
    uploaded_by: uuid.UUID

    model_config = {"from_attributes": True}
```

- [ ] **Step 2: Create `backend/app/schemas/frame.py`**

```python
import uuid

from pydantic import BaseModel


class FrameOut(BaseModel):
    id: uuid.UUID
    scene_id: uuid.UUID
    frame_index: int
    pcd_file_path: str
    image_file_paths: list[str]

    model_config = {"from_attributes": True}
```

- [ ] **Step 3: Create `backend/app/routers/scenes.py`**

Scene upload accepts a multipart form: a JSON metadata field + multiple PCD files + multiple image files. The router creates the Scene, Frame records, and saves files to storage.

```python
import json
import os
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.dependencies import require_role
from app.config import settings
from app.database import get_db
from app.models.frame import Frame
from app.models.scene import Scene
from app.models.task import Task
from app.models.user import User, UserRole
from app.schemas.scene import SceneOut

router = APIRouter(tags=["scenes"])


@router.post("/api/projects/{project_id}/scenes", response_model=SceneOut, status_code=status.HTTP_201_CREATED)
async def upload_scene(
    project_id: uuid.UUID,
    name: str = Form(...),
    description: str = Form(""),
    pcd_files: list[UploadFile] = File(...),
    image_files: list[UploadFile] = File(default=[]),
    db: Session = Depends(get_db),
    user: User = Depends(require_role(UserRole.admin, UserRole.developer)),
):
    scene = Scene(
        project_id=project_id,
        name=name,
        description=description,
        frame_count=len(pcd_files),
        uploaded_by=user.id,
    )
    db.add(scene)
    db.flush()

    scene_dir = os.path.join(settings.storage_path, "projects", str(project_id), str(scene.id))
    pcds_dir = os.path.join(scene_dir, "pcds")
    images_dir = os.path.join(scene_dir, "images")
    os.makedirs(pcds_dir, exist_ok=True)
    os.makedirs(images_dir, exist_ok=True)

    # Sort PCD files by filename to ensure correct frame order
    sorted_pcds = sorted(pcd_files, key=lambda f: f.filename)

    for idx, pcd_file in enumerate(sorted_pcds):
        filename = pcd_file.filename
        pcd_path = os.path.join(pcds_dir, filename)
        content = await pcd_file.read()
        with open(pcd_path, "wb") as f:
            f.write(content)

        # Find matching images by frame index pattern (e.g., frame_000 matches cam_front_000)
        frame_num = f"{idx:03d}"
        matched_images = []
        for img_file in image_files:
            if frame_num in img_file.filename:
                img_path = os.path.join(images_dir, img_file.filename)
                img_content = await img_file.read()
                with open(img_path, "wb") as f:
                    f.write(img_content)
                matched_images.append(f"images/{img_file.filename}")

        frame = Frame(
            scene_id=scene.id,
            frame_index=idx,
            pcd_file_path=f"pcds/{filename}",
            image_file_paths=matched_images,
        )
        db.add(frame)

    # Auto-create task for this scene
    task = Task(scene_id=scene.id)
    db.add(task)

    db.commit()
    db.refresh(scene)
    return scene


@router.get("/api/projects/{project_id}/scenes", response_model=list[SceneOut])
def list_scenes(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(require_role(UserRole.admin, UserRole.developer)),
):
    return db.execute(select(Scene).where(Scene.project_id == project_id)).scalars().all()


@router.get("/api/scenes/{scene_id}", response_model=SceneOut)
def get_scene(scene_id: uuid.UUID, db: Session = Depends(get_db), _=Depends(require_role(UserRole.admin, UserRole.developer, UserRole.annotator))):
    scene = db.get(Scene, scene_id)
    if not scene:
        raise HTTPException(status_code=404, detail="Scene not found")
    return scene


@router.delete("/api/scenes/{scene_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_scene(scene_id: uuid.UUID, db: Session = Depends(get_db), _=Depends(require_role(UserRole.admin, UserRole.developer))):
    scene = db.get(Scene, scene_id)
    if not scene:
        raise HTTPException(status_code=404, detail="Scene not found")
    db.delete(scene)
    db.commit()
```

- [ ] **Step 4: Create `backend/app/routers/frames.py`**

```python
import os
import uuid

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.config import settings
from app.database import get_db
from app.models.frame import Frame
from app.models.scene import Scene
from app.models.user import User
from app.schemas.frame import FrameOut

router = APIRouter(tags=["frames"])


@router.get("/api/scenes/{scene_id}/frames", response_model=list[FrameOut])
def list_frames(scene_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    frames = db.execute(
        select(Frame).where(Frame.scene_id == scene_id).order_by(Frame.frame_index)
    ).scalars().all()
    return frames


@router.get("/api/frames/{frame_id}/pcd")
def get_pcd(frame_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    frame = db.get(Frame, frame_id)
    if not frame:
        raise HTTPException(status_code=404, detail="Frame not found")
    scene = db.get(Scene, frame.scene_id)
    file_path = os.path.join(
        settings.storage_path, "projects", str(scene.project_id), str(scene.id), frame.pcd_file_path
    )
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="PCD file not found")
    return FileResponse(file_path, media_type="application/octet-stream")


@router.get("/api/frames/{frame_id}/images")
def get_images(frame_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    frame = db.get(Frame, frame_id)
    if not frame:
        raise HTTPException(status_code=404, detail="Frame not found")
    return frame.image_file_paths
```

- [ ] **Step 5: Register routers in `backend/app/main.py`**

```python
from app.routers import auth, users, projects, scenes, frames

app.include_router(scenes.router)
app.include_router(frames.router)
```

- [ ] **Step 6: Write `backend/tests/test_scenes.py`**

```python
import io

from app.models.user import UserRole
from tests.conftest import register_user, auth_header


def _setup(db, client):
    """Create a developer and a project, return (token, project_id)."""
    resp = register_user(client, username="dev", email="dev@test.com")
    token = resp.json()["access_token"]
    from app.models.user import User
    user = db.query(User).filter_by(username="dev").one()
    user.role = UserRole.developer
    db.commit()
    headers = auth_header(token)
    project = client.post("/api/projects", json={"name": "test"}, headers=headers).json()
    return token, project["id"]


def test_upload_scene_and_list_frames(client, db, tmp_path):
    token, project_id = _setup(db, client)
    headers = auth_header(token)

    # Create fake PCD files
    pcd_content = b"fake pcd data"
    files = [
        ("pcd_files", ("frame_000.pcd", io.BytesIO(pcd_content), "application/octet-stream")),
        ("pcd_files", ("frame_001.pcd", io.BytesIO(pcd_content), "application/octet-stream")),
    ]
    resp = client.post(
        f"/api/projects/{project_id}/scenes",
        data={"name": "test_scene"},
        files=files,
        headers=headers,
    )
    assert resp.status_code == 201
    scene = resp.json()
    assert scene["frame_count"] == 2

    # List frames
    resp = client.get(f"/api/scenes/{scene['id']}/frames", headers=headers)
    assert resp.status_code == 200
    frames = resp.json()
    assert len(frames) == 2
    assert frames[0]["frame_index"] == 0
    assert frames[1]["frame_index"] == 1
```

- [ ] **Step 7: Run tests**

Run: `cd backend && python -m pytest tests/test_scenes.py -v`

Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: scene upload with PCD/image files and frame listing"
```

---

## Task 7: Tasks Module (Pool + Claim)

**Files:**
- Create: `backend/app/schemas/task.py`
- Create: `backend/app/routers/tasks.py`
- Create: `backend/tests/test_tasks.py`
- Modify: `backend/app/main.py`

- [ ] **Step 1: Create `backend/app/schemas/task.py`**

```python
import uuid
from typing import Optional

from pydantic import BaseModel


class TaskOut(BaseModel):
    id: uuid.UUID
    scene_id: uuid.UUID
    status: str
    assigned_to: Optional[uuid.UUID]

    model_config = {"from_attributes": True}
```

- [ ] **Step 2: Create `backend/app/routers/tasks.py`**

```python
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.database import get_db
from app.models.task import Task, TaskStatus
from app.models.user import User
from app.schemas.task import TaskOut

router = APIRouter(prefix="/api/tasks", tags=["tasks"])


@router.get("/available", response_model=list[TaskOut])
def available_tasks(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    tasks = db.execute(select(Task).where(Task.status == TaskStatus.available)).scalars().all()
    return tasks


@router.get("/mine", response_model=list[TaskOut])
def my_tasks(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    tasks = db.execute(
        select(Task).where(Task.assigned_to == user.id, Task.status == TaskStatus.in_progress)
    ).scalars().all()
    return tasks


@router.post("/{task_id}/claim", response_model=TaskOut)
def claim_task(task_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task.status != TaskStatus.available:
        raise HTTPException(status_code=409, detail="Task not available")
    task.status = TaskStatus.in_progress
    task.assigned_to = user.id
    task.claimed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(task)
    return task


@router.post("/{task_id}/release", response_model=TaskOut)
def release_task(task_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task.assigned_to != user.id:
        raise HTTPException(status_code=403, detail="Not your task")
    task.status = TaskStatus.available
    task.assigned_to = None
    task.claimed_at = None
    db.commit()
    db.refresh(task)
    return task


@router.post("/{task_id}/complete", response_model=TaskOut)
def complete_task(task_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task.assigned_to != user.id:
        raise HTTPException(status_code=403, detail="Not your task")
    task.status = TaskStatus.completed
    task.completed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(task)
    return task
```

- [ ] **Step 3: Register router in `backend/app/main.py`**

```python
from app.routers import auth, users, projects, scenes, frames, tasks

app.include_router(tasks.router)
```

- [ ] **Step 4: Write `backend/tests/test_tasks.py`**

```python
import io

from app.models.user import UserRole
from tests.conftest import register_user, auth_header


def _setup_with_scene(db, client):
    """Create developer + project + scene (which auto-creates a task). Return (annotator_token, task_id)."""
    # Developer creates project + scene
    resp = register_user(client, username="dev", email="dev@test.com")
    dev_token = resp.json()["access_token"]
    from app.models.user import User
    user = db.query(User).filter_by(username="dev").one()
    user.role = UserRole.developer
    db.commit()
    headers = auth_header(dev_token)
    project_id = client.post("/api/projects", json={"name": "p"}, headers=headers).json()["id"]
    pcd = io.BytesIO(b"fake")
    client.post(f"/api/projects/{project_id}/scenes", data={"name": "s"}, files=[("pcd_files", ("f.pcd", pcd, "application/octet-stream"))], headers=headers)

    # Annotator
    resp = register_user(client, username="ann", email="ann@test.com")
    ann_token = resp.json()["access_token"]

    # Get available task
    tasks = client.get("/api/tasks/available", headers=auth_header(ann_token)).json()
    return ann_token, tasks[0]["id"]


def test_claim_and_complete_task(client, db):
    ann_token, task_id = _setup_with_scene(db, client)
    headers = auth_header(ann_token)

    resp = client.post(f"/api/tasks/{task_id}/claim", headers=headers)
    assert resp.status_code == 200
    assert resp.json()["status"] == "in_progress"

    resp = client.get("/api/tasks/mine", headers=headers)
    assert len(resp.json()) == 1

    resp = client.post(f"/api/tasks/{task_id}/complete", headers=headers)
    assert resp.status_code == 200
    assert resp.json()["status"] == "completed"


def test_claim_already_claimed(client, db):
    ann_token, task_id = _setup_with_scene(db, client)
    headers = auth_header(ann_token)
    client.post(f"/api/tasks/{task_id}/claim", headers=headers)

    # Another user tries to claim
    resp2 = register_user(client, username="ann2", email="ann2@test.com")
    token2 = resp2.json()["access_token"]
    resp = client.post(f"/api/tasks/{task_id}/claim", headers=auth_header(token2))
    assert resp.status_code == 409


def test_release_task(client, db):
    ann_token, task_id = _setup_with_scene(db, client)
    headers = auth_header(ann_token)
    client.post(f"/api/tasks/{task_id}/claim", headers=headers)
    resp = client.post(f"/api/tasks/{task_id}/release", headers=headers)
    assert resp.status_code == 200
    assert resp.json()["status"] == "available"
```

- [ ] **Step 5: Run tests**

Run: `cd backend && python -m pytest tests/test_tasks.py -v`

Expected: all 3 tests PASS

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: task pool with claim/release/complete"
```

---

## Task 8: Annotations CRUD

**Files:**
- Create: `backend/app/schemas/annotation.py`
- Create: `backend/app/routers/annotations.py`
- Create: `backend/tests/test_annotations.py`
- Modify: `backend/app/main.py`

- [ ] **Step 1: Create `backend/app/schemas/annotation.py`**

```python
import uuid

from pydantic import BaseModel


class Position(BaseModel):
    x: float
    y: float
    z: float


class Dimensions(BaseModel):
    l: float
    w: float
    h: float


class Rotation(BaseModel):
    yaw: float


class AnnotationCreate(BaseModel):
    tracking_id: str
    object_class_id: str
    position: Position
    dimensions: Dimensions
    rotation: Rotation
    points_count: int = 0


class AnnotationUpdate(BaseModel):
    position: Position | None = None
    dimensions: Dimensions | None = None
    rotation: Rotation | None = None
    object_class_id: str | None = None
    points_count: int | None = None


class AnnotationOut(BaseModel):
    id: uuid.UUID
    frame_id: uuid.UUID
    tracking_id: str
    object_class_id: str
    position: Position
    dimensions: Dimensions
    rotation: Rotation
    points_count: int
    created_by: uuid.UUID

    model_config = {"from_attributes": True}
```

- [ ] **Step 2: Create `backend/app/routers/annotations.py`**

```python
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.database import get_db
from app.models.annotation import Annotation
from app.models.user import User
from app.schemas.annotation import AnnotationCreate, AnnotationUpdate, AnnotationOut

router = APIRouter(tags=["annotations"])


@router.get("/api/frames/{frame_id}/annotations", response_model=list[AnnotationOut])
def list_annotations(frame_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.execute(select(Annotation).where(Annotation.frame_id == frame_id)).scalars().all()


@router.post("/api/frames/{frame_id}/annotations", response_model=AnnotationOut, status_code=status.HTTP_201_CREATED)
def create_annotation(
    frame_id: uuid.UUID,
    body: AnnotationCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    annotation = Annotation(
        frame_id=frame_id,
        tracking_id=body.tracking_id,
        object_class_id=body.object_class_id,
        position=body.position.model_dump(),
        dimensions=body.dimensions.model_dump(),
        rotation=body.rotation.model_dump(),
        points_count=body.points_count,
        created_by=user.id,
    )
    db.add(annotation)
    db.commit()
    db.refresh(annotation)
    return annotation


@router.patch("/api/annotations/{annotation_id}", response_model=AnnotationOut)
def update_annotation(
    annotation_id: uuid.UUID,
    body: AnnotationUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    ann = db.get(Annotation, annotation_id)
    if not ann:
        raise HTTPException(status_code=404, detail="Annotation not found")
    if body.position is not None:
        ann.position = body.position.model_dump()
    if body.dimensions is not None:
        ann.dimensions = body.dimensions.model_dump()
    if body.rotation is not None:
        ann.rotation = body.rotation.model_dump()
    if body.object_class_id is not None:
        ann.object_class_id = body.object_class_id
    if body.points_count is not None:
        ann.points_count = body.points_count
    db.commit()
    db.refresh(ann)
    return ann


@router.delete("/api/annotations/{annotation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_annotation(
    annotation_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    ann = db.get(Annotation, annotation_id)
    if not ann:
        raise HTTPException(status_code=404, detail="Annotation not found")
    db.delete(ann)
    db.commit()
```

- [ ] **Step 3: Register router in `backend/app/main.py`**

```python
from app.routers import auth, users, projects, scenes, frames, tasks, annotations

app.include_router(annotations.router)
```

- [ ] **Step 4: Write `backend/tests/test_annotations.py`**

```python
import io

from app.models.user import UserRole
from tests.conftest import register_user, auth_header


def _setup_with_frame(db, client):
    """Create project + scene + frame, return (token, frame_id)."""
    resp = register_user(client, username="dev", email="dev@test.com")
    token = resp.json()["access_token"]
    from app.models.user import User
    user = db.query(User).filter_by(username="dev").one()
    user.role = UserRole.developer
    db.commit()
    headers = auth_header(token)

    project_id = client.post("/api/projects", json={"name": "p"}, headers=headers).json()["id"]
    pcd = io.BytesIO(b"fake")
    scene = client.post(
        f"/api/projects/{project_id}/scenes",
        data={"name": "s"},
        files=[("pcd_files", ("frame_000.pcd", pcd, "application/octet-stream"))],
        headers=headers,
    ).json()
    frames = client.get(f"/api/scenes/{scene['id']}/frames", headers=headers).json()
    return token, frames[0]["id"]


ANNOTATION_BODY = {
    "tracking_id": "T-001",
    "object_class_id": "cls_1",
    "position": {"x": 1.0, "y": 2.0, "z": 3.0},
    "dimensions": {"l": 4.5, "w": 1.8, "h": 1.5},
    "rotation": {"yaw": 0.5},
    "points_count": 100,
}


def test_create_and_list_annotations(client, db):
    token, frame_id = _setup_with_frame(db, client)
    headers = auth_header(token)

    resp = client.post(f"/api/frames/{frame_id}/annotations", json=ANNOTATION_BODY, headers=headers)
    assert resp.status_code == 201
    assert resp.json()["tracking_id"] == "T-001"

    resp = client.get(f"/api/frames/{frame_id}/annotations", headers=headers)
    assert len(resp.json()) == 1


def test_update_annotation(client, db):
    token, frame_id = _setup_with_frame(db, client)
    headers = auth_header(token)
    ann_id = client.post(f"/api/frames/{frame_id}/annotations", json=ANNOTATION_BODY, headers=headers).json()["id"]

    resp = client.patch(f"/api/annotations/{ann_id}", json={"position": {"x": 9, "y": 9, "z": 9}}, headers=headers)
    assert resp.status_code == 200
    assert resp.json()["position"]["x"] == 9.0


def test_delete_annotation(client, db):
    token, frame_id = _setup_with_frame(db, client)
    headers = auth_header(token)
    ann_id = client.post(f"/api/frames/{frame_id}/annotations", json=ANNOTATION_BODY, headers=headers).json()["id"]

    resp = client.delete(f"/api/annotations/{ann_id}", headers=headers)
    assert resp.status_code == 204

    resp = client.get(f"/api/frames/{frame_id}/annotations", headers=headers)
    assert len(resp.json()) == 0
```

- [ ] **Step 5: Run tests**

Run: `cd backend && python -m pytest tests/test_annotations.py -v`

Expected: all 3 tests PASS

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: annotations CRUD"
```

---

## Task 9: Interpolation Service

**Files:**
- Create: `backend/app/services/interpolation.py`
- Create: `backend/tests/test_interpolation.py`
- Modify: `backend/app/routers/annotations.py`

- [ ] **Step 1: Write `backend/tests/test_interpolation.py`**

```python
from app.services.interpolation import interpolate_keyframes


def test_interpolate_position():
    kf_start = {
        "position": {"x": 0.0, "y": 0.0, "z": 0.0},
        "dimensions": {"l": 4.0, "w": 2.0, "h": 1.5},
        "rotation": {"yaw": 0.0},
    }
    kf_end = {
        "position": {"x": 10.0, "y": 0.0, "z": 0.0},
        "dimensions": {"l": 4.0, "w": 2.0, "h": 1.5},
        "rotation": {"yaw": 1.0},
    }
    results = interpolate_keyframes(kf_start, kf_end, start_index=0, end_index=4)
    # Should produce frames 1, 2, 3 (between 0 and 4)
    assert len(results) == 3
    assert results[0]["frame_offset"] == 1
    assert results[1]["frame_offset"] == 2
    assert results[2]["frame_offset"] == 3
    # Frame 2 is midpoint
    assert abs(results[1]["position"]["x"] - 5.0) < 0.001
    assert abs(results[1]["rotation"]["yaw"] - 0.5) < 0.001


def test_interpolate_adjacent_frames():
    kf_start = {"position": {"x": 0, "y": 0, "z": 0}, "dimensions": {"l": 1, "w": 1, "h": 1}, "rotation": {"yaw": 0}}
    kf_end = {"position": {"x": 1, "y": 0, "z": 0}, "dimensions": {"l": 1, "w": 1, "h": 1}, "rotation": {"yaw": 0}}
    results = interpolate_keyframes(kf_start, kf_end, start_index=0, end_index=1)
    # No frames between 0 and 1
    assert len(results) == 0
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && python -m pytest tests/test_interpolation.py -v`

Expected: FAIL (module not found)

- [ ] **Step 3: Create `backend/app/services/interpolation.py`**

```python
def _lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def interpolate_keyframes(
    kf_start: dict,
    kf_end: dict,
    start_index: int,
    end_index: int,
) -> list[dict]:
    """
    Linearly interpolate between two keyframes.
    Returns a list of dicts for intermediate frames (exclusive of start and end).
    Each dict has: frame_offset, position, dimensions, rotation.
    """
    count = end_index - start_index
    if count <= 1:
        return []

    results = []
    for i in range(1, count):
        t = i / count
        results.append({
            "frame_offset": start_index + i,
            "position": {
                "x": _lerp(kf_start["position"]["x"], kf_end["position"]["x"], t),
                "y": _lerp(kf_start["position"]["y"], kf_end["position"]["y"], t),
                "z": _lerp(kf_start["position"]["z"], kf_end["position"]["z"], t),
            },
            "dimensions": {
                "l": _lerp(kf_start["dimensions"]["l"], kf_end["dimensions"]["l"], t),
                "w": _lerp(kf_start["dimensions"]["w"], kf_end["dimensions"]["w"], t),
                "h": _lerp(kf_start["dimensions"]["h"], kf_end["dimensions"]["h"], t),
            },
            "rotation": {
                "yaw": _lerp(kf_start["rotation"]["yaw"], kf_end["rotation"]["yaw"], t),
            },
        })
    return results
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend && python -m pytest tests/test_interpolation.py -v`

Expected: all 2 tests PASS

- [ ] **Step 5: Add interpolate endpoint to `backend/app/routers/annotations.py`**

Add at the bottom of the file:

```python
from app.models.frame import Frame
from app.models.scene import Scene
from app.services.interpolation import interpolate_keyframes
from pydantic import BaseModel


class InterpolateRequest(BaseModel):
    tracking_id: str
    start_frame_index: int
    end_frame_index: int


@router.post("/api/scenes/{scene_id}/interpolate", response_model=list[AnnotationOut])
def interpolate(
    scene_id: uuid.UUID,
    body: InterpolateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    # Get all frames for the scene ordered by index
    frames = db.execute(
        select(Frame).where(Frame.scene_id == scene_id).order_by(Frame.frame_index)
    ).scalars().all()
    frame_by_index = {f.frame_index: f for f in frames}

    start_frame = frame_by_index.get(body.start_frame_index)
    end_frame = frame_by_index.get(body.end_frame_index)
    if not start_frame or not end_frame:
        raise HTTPException(status_code=404, detail="Frame not found")

    # Get keyframe annotations
    start_ann = db.execute(
        select(Annotation).where(
            Annotation.frame_id == start_frame.id,
            Annotation.tracking_id == body.tracking_id,
        )
    ).scalar_one_or_none()
    end_ann = db.execute(
        select(Annotation).where(
            Annotation.frame_id == end_frame.id,
            Annotation.tracking_id == body.tracking_id,
        )
    ).scalar_one_or_none()

    if not start_ann or not end_ann:
        raise HTTPException(status_code=404, detail="Keyframe annotations not found")

    interpolated = interpolate_keyframes(
        kf_start={"position": start_ann.position, "dimensions": start_ann.dimensions, "rotation": start_ann.rotation},
        kf_end={"position": end_ann.position, "dimensions": end_ann.dimensions, "rotation": end_ann.rotation},
        start_index=body.start_frame_index,
        end_index=body.end_frame_index,
    )

    created = []
    for item in interpolated:
        frame = frame_by_index.get(item["frame_offset"])
        if not frame:
            continue
        # Delete existing annotation for this tracking_id on this frame
        existing = db.execute(
            select(Annotation).where(
                Annotation.frame_id == frame.id,
                Annotation.tracking_id == body.tracking_id,
            )
        ).scalar_one_or_none()
        if existing:
            db.delete(existing)

        ann = Annotation(
            frame_id=frame.id,
            tracking_id=body.tracking_id,
            object_class_id=start_ann.object_class_id,
            position=item["position"],
            dimensions=item["dimensions"],
            rotation=item["rotation"],
            points_count=0,  # Will be computed by frontend
            created_by=user.id,
        )
        db.add(ann)
        created.append(ann)

    db.commit()
    for ann in created:
        db.refresh(ann)
    return created
```

- [ ] **Step 6: Run all backend tests**

Run: `cd backend && python -m pytest -v`

Expected: all tests PASS

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: interpolation service and endpoint"
```

---

## Task 10: Export Service

**Files:**
- Create: `backend/app/services/export.py`
- Modify: `backend/app/routers/annotations.py`

- [ ] **Step 1: Create `backend/app/services/export.py`**

```python
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.annotation import Annotation
from app.models.frame import Frame
from app.models.project import Project
from app.models.scene import Scene


def build_export_json(scene_id: uuid.UUID, db: Session) -> dict:
    scene = db.get(Scene, scene_id)
    project = db.get(Project, scene.project_id)

    frames = db.execute(
        select(Frame).where(Frame.scene_id == scene_id).order_by(Frame.frame_index)
    ).scalars().all()

    frames_data = []
    for frame in frames:
        annotations = db.execute(
            select(Annotation).where(Annotation.frame_id == frame.id)
        ).scalars().all()

        frames_data.append({
            "pcd_file": frame.pcd_file_path,
            "image_files": frame.image_file_paths,
            "annotations": [
                {
                    "tracking_id": ann.tracking_id,
                    "object_class": next(
                        (c["name"] for c in project.object_classes if c["id"] == ann.object_class_id),
                        ann.object_class_id,
                    ),
                    "position": ann.position,
                    "dimensions": ann.dimensions,
                    "rotation": ann.rotation,
                    "points_count": ann.points_count,
                }
                for ann in annotations
            ],
        })

    return {
        "scene": scene.name,
        "project": project.name,
        "object_classes": project.object_classes,
        "frames": frames_data,
    }
```

- [ ] **Step 2: Add export endpoint to `backend/app/routers/annotations.py`**

Add at the bottom:

```python
import json as json_lib
import os

from fastapi.responses import JSONResponse

from app.config import settings
from app.models.scene import Scene
from app.services.export import build_export_json


@router.get("/api/scenes/{scene_id}/export")
def export_scene(
    scene_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    scene = db.get(Scene, scene_id)
    if not scene:
        raise HTTPException(status_code=404, detail="Scene not found")
    data = build_export_json(scene_id, db)

    # Also save to storage
    scene_dir = os.path.join(settings.storage_path, "projects", str(scene.project_id), str(scene.id))
    os.makedirs(scene_dir, exist_ok=True)
    with open(os.path.join(scene_dir, "annotations.json"), "w") as f:
        json_lib.dump(data, f, indent=2, ensure_ascii=False)

    return JSONResponse(content=data)
```

- [ ] **Step 3: Run all backend tests**

Run: `cd backend && python -m pytest -v`

Expected: all tests PASS

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: annotation export to JSON"
```

---

## Task 11: Frontend Foundation (Auth + Routing + API Client)

**Files:**
- Create: `frontend/src/types/index.ts`
- Create: `frontend/src/api/client.ts`
- Create: `frontend/src/store/authStore.ts`
- Create: `frontend/src/hooks/useAuth.ts`
- Create: `frontend/src/components/Layout.tsx`
- Create: `frontend/src/components/ProtectedRoute.tsx`
- Create: `frontend/src/pages/LoginPage.tsx`
- Create: `frontend/src/pages/RegisterPage.tsx`
- Modify: `frontend/src/App.tsx`

- [ ] **Step 1: Create `frontend/src/types/index.ts`**

```typescript
export interface User {
  id: string;
  username: string;
  email: string;
  role: "admin" | "developer" | "annotator";
}

export interface ObjectClass {
  id: string;
  name: string;
  color: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  created_by: string;
  object_classes: ObjectClass[];
}

export interface Scene {
  id: string;
  project_id: string;
  name: string;
  description: string;
  frame_count: number;
  uploaded_by: string;
}

export interface Frame {
  id: string;
  scene_id: string;
  frame_index: number;
  pcd_file_path: string;
  image_file_paths: string[];
}

export interface Task {
  id: string;
  scene_id: string;
  status: "available" | "in_progress" | "completed" | "reviewing";
  assigned_to: string | null;
}

export interface Position {
  x: number;
  y: number;
  z: number;
}

export interface Dimensions {
  l: number;
  w: number;
  h: number;
}

export interface Rotation {
  yaw: number;
}

export interface Annotation {
  id: string;
  frame_id: string;
  tracking_id: string;
  object_class_id: string;
  position: Position;
  dimensions: Dimensions;
  rotation: Rotation;
  points_count: number;
  created_by: string;
}
```

- [ ] **Step 2: Create `frontend/src/api/client.ts`**

```typescript
import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:8000",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default api;
```

- [ ] **Step 3: Create `frontend/src/store/authStore.ts`**

```typescript
import { create } from "zustand";
import type { User } from "../types";

interface AuthState {
  user: User | null;
  token: string | null;
  setAuth: (user: User, token: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem("token"),
  setAuth: (user, token) => {
    localStorage.setItem("token", token);
    set({ user, token });
  },
  logout: () => {
    localStorage.removeItem("token");
    set({ user: null, token: null });
  },
}));
```

- [ ] **Step 4: Create `frontend/src/components/ProtectedRoute.tsx`**

```tsx
import { Navigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((s) => s.token);
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
```

- [ ] **Step 5: Create `frontend/src/pages/LoginPage.tsx`**

```tsx
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/client";
import { useAuthStore } from "../store/authStore";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { data } = await api.post("/api/auth/login", { username, password });
      setAuth(data.user, data.access_token);
      navigate("/");
    } catch {
      setError("Invalid credentials");
    }
  };

  return (
    <div style={{ maxWidth: 400, margin: "100px auto", padding: 24 }}>
      <h1>AnnoPlatform</h1>
      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: 12 }}>
          <input
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            style={{ width: "100%", padding: 8 }}
          />
        </div>
        <div style={{ marginBottom: 12 }}>
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ width: "100%", padding: 8 }}
          />
        </div>
        {error && <p style={{ color: "red" }}>{error}</p>}
        <button type="submit" style={{ width: "100%", padding: 8 }}>Login</button>
      </form>
      <p style={{ marginTop: 12 }}>
        No account? <Link to="/register">Register</Link>
      </p>
    </div>
  );
}
```

- [ ] **Step 6: Create `frontend/src/pages/RegisterPage.tsx`**

```tsx
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/client";
import { useAuthStore } from "../store/authStore";

export default function RegisterPage() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { data } = await api.post("/api/auth/register", { username, email, password });
      setAuth(data.user, data.access_token);
      navigate("/");
    } catch {
      setError("Registration failed");
    }
  };

  return (
    <div style={{ maxWidth: 400, margin: "100px auto", padding: 24 }}>
      <h1>Register</h1>
      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: 12 }}>
          <input placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} style={{ width: "100%", padding: 8 }} />
        </div>
        <div style={{ marginBottom: 12 }}>
          <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} style={{ width: "100%", padding: 8 }} />
        </div>
        <div style={{ marginBottom: 12 }}>
          <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ width: "100%", padding: 8 }} />
        </div>
        {error && <p style={{ color: "red" }}>{error}</p>}
        <button type="submit" style={{ width: "100%", padding: 8 }}>Register</button>
      </form>
      <p style={{ marginTop: 12 }}>
        Have an account? <Link to="/login">Login</Link>
      </p>
    </div>
  );
}
```

- [ ] **Step 7: Create `frontend/src/components/Layout.tsx`**

```tsx
import { Link, Outlet, useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";

export default function Layout() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div>
      <nav style={{ display: "flex", gap: 16, padding: "12px 24px", background: "#1a1a2e", color: "#fff", alignItems: "center" }}>
        <Link to="/" style={{ color: "#4fc3f7", fontWeight: 600, textDecoration: "none" }}>AnnoPlatform</Link>
        <Link to="/projects" style={{ color: "#aaa", textDecoration: "none" }}>Projects</Link>
        <Link to="/tasks" style={{ color: "#aaa", textDecoration: "none" }}>Tasks</Link>
        {user?.role === "admin" && <Link to="/admin/users" style={{ color: "#aaa", textDecoration: "none" }}>Users</Link>}
        <div style={{ flex: 1 }} />
        <span style={{ color: "#888" }}>{user?.username} ({user?.role})</span>
        <button onClick={handleLogout} style={{ background: "none", border: "1px solid #555", color: "#aaa", padding: "4px 12px", cursor: "pointer" }}>Logout</button>
      </nav>
      <Outlet />
    </div>
  );
}
```

- [ ] **Step 8: Update `frontend/src/App.tsx`**

```tsx
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useEffect } from "react";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import { useAuthStore } from "./store/authStore";
import api from "./api/client";

function App() {
  const { token, setAuth } = useAuthStore();

  useEffect(() => {
    if (token) {
      api.get("/api/auth/me").then(({ data }) => {
        setAuth(data, token);
      });
    }
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<Navigate to="/projects" replace />} />
          <Route path="projects" element={<div>Projects (Task 12)</div>} />
          <Route path="projects/:projectId" element={<div>Project Detail (Task 12)</div>} />
          <Route path="tasks" element={<div>Tasks (Task 13)</div>} />
          <Route path="admin/users" element={<div>Admin Users (Task 12)</div>} />
          <Route path="editor/:sceneId" element={<div>Editor (Task 14+)</div>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
```

- [ ] **Step 9: Verify in browser**

Run: `docker compose up`

- Open `http://localhost:5173` → redirected to `/login`
- Register a user → redirected to `/projects` with nav bar showing username
- Refresh page → still logged in (token in localStorage)

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "feat: frontend auth, routing, layout"
```

---

## Task 12: Frontend Pages (Projects, Tasks, Admin)

**Files:**
- Create: `frontend/src/pages/ProjectsPage.tsx`
- Create: `frontend/src/pages/ProjectDetailPage.tsx`
- Create: `frontend/src/pages/TasksPage.tsx`
- Create: `frontend/src/pages/AdminUsersPage.tsx`
- Modify: `frontend/src/App.tsx`

- [ ] **Step 1: Create `frontend/src/pages/ProjectsPage.tsx`**

```tsx
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import { useAuthStore } from "../store/authStore";
import type { Project } from "../types";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [name, setName] = useState("");
  const user = useAuthStore((s) => s.user);
  const canCreate = user?.role === "admin" || user?.role === "developer";

  useEffect(() => {
    api.get("/api/projects").then(({ data }) => setProjects(data));
  }, []);

  const handleCreate = async () => {
    if (!name.trim()) return;
    const { data } = await api.post("/api/projects", { name });
    setProjects([...projects, data]);
    setName("");
  };

  return (
    <div style={{ padding: 24 }}>
      <h2>Projects</h2>
      {canCreate && (
        <div style={{ marginBottom: 16, display: "flex", gap: 8 }}>
          <input placeholder="Project name" value={name} onChange={(e) => setName(e.target.value)} style={{ padding: 8 }} />
          <button onClick={handleCreate} style={{ padding: "8px 16px" }}>Create</button>
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {projects.map((p) => (
          <Link key={p.id} to={`/projects/${p.id}`} style={{ padding: 16, background: "#1e1e3a", borderRadius: 8, color: "#ccc", textDecoration: "none" }}>
            <strong>{p.name}</strong>
            <span style={{ marginLeft: 12, color: "#666" }}>{p.object_classes.length} classes</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create `frontend/src/pages/ProjectDetailPage.tsx`**

```tsx
import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import api from "../api/client";
import { useAuthStore } from "../store/authStore";
import type { Project, Scene, ObjectClass } from "../types";

export default function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [newClassName, setNewClassName] = useState("");
  const [newClassColor, setNewClassColor] = useState("#4fc3f7");
  const user = useAuthStore((s) => s.user);
  const canEdit = user?.role === "admin" || user?.role === "developer";

  useEffect(() => {
    api.get(`/api/projects/${projectId}`).then(({ data }) => setProject(data));
    api.get(`/api/projects/${projectId}/scenes`).then(({ data }) => setScenes(data));
  }, [projectId]);

  const handleAddClass = async () => {
    if (!project || !newClassName.trim()) return;
    const newClass: ObjectClass = { id: `cls_${Date.now()}`, name: newClassName, color: newClassColor };
    const updated = [...project.object_classes, newClass];
    const { data } = await api.patch(`/api/projects/${projectId}`, { object_classes: updated });
    setProject(data);
    setNewClassName("");
  };

  const handleUploadScene = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    const formData = new FormData();
    formData.append("name", `scene_${Date.now()}`);
    Array.from(files).forEach((f) => {
      if (f.name.endsWith(".pcd")) formData.append("pcd_files", f);
      else formData.append("image_files", f);
    });
    const { data } = await api.post(`/api/projects/${projectId}/scenes`, formData);
    setScenes([...scenes, data]);
    e.target.value = "";
  };

  if (!project) return <div style={{ padding: 24 }}>Loading...</div>;

  return (
    <div style={{ padding: 24 }}>
      <h2>{project.name}</h2>

      {canEdit && (
        <section style={{ marginBottom: 24 }}>
          <h3>Object Classes</h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            {project.object_classes.map((c) => (
              <span key={c.id} style={{ padding: "4px 12px", background: c.color + "22", border: `1px solid ${c.color}`, borderRadius: 4, color: c.color }}>
                {c.name}
              </span>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <input placeholder="Class name" value={newClassName} onChange={(e) => setNewClassName(e.target.value)} style={{ padding: 8 }} />
            <input type="color" value={newClassColor} onChange={(e) => setNewClassColor(e.target.value)} />
            <button onClick={handleAddClass} style={{ padding: "8px 16px" }}>Add Class</button>
          </div>
        </section>
      )}

      <section>
        <h3>Scenes</h3>
        {canEdit && (
          <div style={{ marginBottom: 12 }}>
            <label style={{ padding: "8px 16px", background: "#2a2a4a", borderRadius: 4, cursor: "pointer", color: "#aaa" }}>
              Upload Scene (select PCD + image files)
              <input type="file" multiple onChange={handleUploadScene} style={{ display: "none" }} />
            </label>
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {scenes.map((s) => (
            <div key={s.id} style={{ padding: 16, background: "#1e1e3a", borderRadius: 8, color: "#ccc", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <strong>{s.name}</strong>
                <span style={{ marginLeft: 12, color: "#666" }}>{s.frame_count} frames</span>
              </div>
              <Link to={`/editor/${s.id}`} style={{ padding: "6px 16px", background: "#4fc3f7", color: "#000", borderRadius: 4, textDecoration: "none" }}>
                Open Editor
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
```

- [ ] **Step 3: Create `frontend/src/pages/TasksPage.tsx`**

```tsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import type { Task } from "../types";

export default function TasksPage() {
  const [available, setAvailable] = useState<Task[]>([]);
  const [mine, setMine] = useState<Task[]>([]);
  const navigate = useNavigate();

  const refresh = () => {
    api.get("/api/tasks/available").then(({ data }) => setAvailable(data));
    api.get("/api/tasks/mine").then(({ data }) => setMine(data));
  };

  useEffect(refresh, []);

  const handleClaim = async (taskId: string, sceneId: string) => {
    await api.post(`/api/tasks/${taskId}/claim`);
    navigate(`/editor/${sceneId}`);
  };

  const handleRelease = async (taskId: string) => {
    await api.post(`/api/tasks/${taskId}/release`);
    refresh();
  };

  return (
    <div style={{ padding: 24 }}>
      <h2>My Tasks</h2>
      {mine.length === 0 && <p style={{ color: "#666" }}>No active tasks</p>}
      {mine.map((t) => (
        <div key={t.id} style={{ padding: 16, background: "#1e1e3a", borderRadius: 8, color: "#ccc", marginBottom: 8, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>Scene: {t.scene_id}</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => navigate(`/editor/${t.scene_id}`)} style={{ padding: "6px 16px", background: "#4fc3f7", color: "#000", border: "none", borderRadius: 4, cursor: "pointer" }}>Continue</button>
            <button onClick={() => handleRelease(t.id)} style={{ padding: "6px 16px", background: "#ff504020", color: "#ff5040", border: "1px solid #ff5040", borderRadius: 4, cursor: "pointer" }}>Release</button>
          </div>
        </div>
      ))}

      <h2 style={{ marginTop: 32 }}>Available Tasks</h2>
      {available.length === 0 && <p style={{ color: "#666" }}>No tasks available</p>}
      {available.map((t) => (
        <div key={t.id} style={{ padding: 16, background: "#1e1e3a", borderRadius: 8, color: "#ccc", marginBottom: 8, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>Scene: {t.scene_id}</span>
          <button onClick={() => handleClaim(t.id, t.scene_id)} style={{ padding: "6px 16px", background: "#66bb6a", color: "#000", border: "none", borderRadius: 4, cursor: "pointer" }}>Claim</button>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Create `frontend/src/pages/AdminUsersPage.tsx`**

```tsx
import { useEffect, useState } from "react";
import api from "../api/client";
import type { User } from "../types";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => {
    api.get("/api/users").then(({ data }) => setUsers(data));
  }, []);

  const handleRoleChange = async (userId: string, role: string) => {
    const { data } = await api.patch(`/api/users/${userId}`, { role });
    setUsers(users.map((u) => (u.id === userId ? data : u)));
  };

  return (
    <div style={{ padding: 24 }}>
      <h2>User Management</h2>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ borderBottom: "1px solid #333", color: "#888" }}>
            <th style={{ textAlign: "left", padding: 8 }}>Username</th>
            <th style={{ textAlign: "left", padding: 8 }}>Email</th>
            <th style={{ textAlign: "left", padding: 8 }}>Role</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} style={{ borderBottom: "1px solid #222", color: "#ccc" }}>
              <td style={{ padding: 8 }}>{u.username}</td>
              <td style={{ padding: 8 }}>{u.email}</td>
              <td style={{ padding: 8 }}>
                <select value={u.role} onChange={(e) => handleRoleChange(u.id, e.target.value)} style={{ padding: 4, background: "#2a2a4a", color: "#ccc", border: "1px solid #444", borderRadius: 4 }}>
                  <option value="admin">admin</option>
                  <option value="developer">developer</option>
                  <option value="annotator">annotator</option>
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

- [ ] **Step 5: Update `frontend/src/App.tsx` routes to use actual page components**

Replace the placeholder elements:

```tsx
import ProjectsPage from "./pages/ProjectsPage";
import ProjectDetailPage from "./pages/ProjectDetailPage";
import TasksPage from "./pages/TasksPage";
import AdminUsersPage from "./pages/AdminUsersPage";

// In Routes:
<Route path="projects" element={<ProjectsPage />} />
<Route path="projects/:projectId" element={<ProjectDetailPage />} />
<Route path="tasks" element={<TasksPage />} />
<Route path="admin/users" element={<AdminUsersPage />} />
```

- [ ] **Step 6: Verify in browser**

- Create project, add object classes with colors
- Upload PCD files to create a scene
- See scene in project detail with "Open Editor" button
- Tasks page shows available tasks, claim works

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: frontend projects, tasks, admin pages"
```

---

## Task 13: Editor Page + Zustand Store

**Files:**
- Create: `frontend/src/store/editorStore.ts`
- Create: `frontend/src/pages/EditorPage.tsx`
- Modify: `frontend/src/App.tsx`

- [ ] **Step 1: Create `frontend/src/store/editorStore.ts`**

```typescript
import { create } from "zustand";
import type { Annotation, Frame, ObjectClass } from "../types";

export type Tool = "select" | "boxSelect" | "move" | "rotate" | "scale";

interface EditorState {
  sceneId: string | null;
  frames: Frame[];
  currentFrameIndex: number;
  annotations: Map<string, Annotation[]>; // frameId -> annotations
  objectClasses: ObjectClass[];
  selectedAnnotationId: string | null;
  activeTool: Tool;
  trackingIdFocus: string | null; // For ghost box display

  setScene: (sceneId: string, frames: Frame[], objectClasses: ObjectClass[]) => void;
  setCurrentFrameIndex: (index: number) => void;
  setAnnotationsForFrame: (frameId: string, annotations: Annotation[]) => void;
  addAnnotation: (frameId: string, annotation: Annotation) => void;
  updateAnnotation: (frameId: string, annotation: Annotation) => void;
  removeAnnotation: (frameId: string, annotationId: string) => void;
  selectAnnotation: (id: string | null) => void;
  setActiveTool: (tool: Tool) => void;
  setTrackingIdFocus: (id: string | null) => void;
  getCurrentFrame: () => Frame | null;
  getAnnotationsForCurrentFrame: () => Annotation[];
}

export const useEditorStore = create<EditorState>((set, get) => ({
  sceneId: null,
  frames: [],
  currentFrameIndex: 0,
  annotations: new Map(),
  objectClasses: [],
  selectedAnnotationId: null,
  activeTool: "select",
  trackingIdFocus: null,

  setScene: (sceneId, frames, objectClasses) => set({ sceneId, frames, objectClasses, currentFrameIndex: 0, annotations: new Map(), selectedAnnotationId: null }),
  setCurrentFrameIndex: (index) => set({ currentFrameIndex: index, selectedAnnotationId: null }),
  setAnnotationsForFrame: (frameId, annotations) => set((state) => {
    const map = new Map(state.annotations);
    map.set(frameId, annotations);
    return { annotations: map };
  }),
  addAnnotation: (frameId, annotation) => set((state) => {
    const map = new Map(state.annotations);
    const existing = map.get(frameId) || [];
    map.set(frameId, [...existing, annotation]);
    return { annotations: map };
  }),
  updateAnnotation: (frameId, annotation) => set((state) => {
    const map = new Map(state.annotations);
    const existing = map.get(frameId) || [];
    map.set(frameId, existing.map((a) => (a.id === annotation.id ? annotation : a)));
    return { annotations: map };
  }),
  removeAnnotation: (frameId, annotationId) => set((state) => {
    const map = new Map(state.annotations);
    const existing = map.get(frameId) || [];
    map.set(frameId, existing.filter((a) => a.id !== annotationId));
    return { annotations: map, selectedAnnotationId: state.selectedAnnotationId === annotationId ? null : state.selectedAnnotationId };
  }),
  selectAnnotation: (id) => set({ selectedAnnotationId: id }),
  setActiveTool: (tool) => set({ activeTool: tool }),
  setTrackingIdFocus: (id) => set({ trackingIdFocus: id }),
  getCurrentFrame: () => {
    const { frames, currentFrameIndex } = get();
    return frames[currentFrameIndex] || null;
  },
  getAnnotationsForCurrentFrame: () => {
    const frame = get().getCurrentFrame();
    if (!frame) return [];
    return get().annotations.get(frame.id) || [];
  },
}));
```

- [ ] **Step 2: Create `frontend/src/pages/EditorPage.tsx`**

Scaffold with data loading — 3D viewport comes in Task 14.

```tsx
import { useEffect } from "react";
import { useParams } from "react-router-dom";
import api from "../api/client";
import { useEditorStore } from "../store/editorStore";
import type { Frame, Annotation } from "../types";

export default function EditorPage() {
  const { sceneId } = useParams<{ sceneId: string }>();
  const { setScene, setAnnotationsForFrame, frames, currentFrameIndex, setCurrentFrameIndex, getCurrentFrame } = useEditorStore();

  // Load scene data
  useEffect(() => {
    if (!sceneId) return;
    (async () => {
      const sceneResp = await api.get(`/api/scenes/${sceneId}`);
      const projectResp = await api.get(`/api/projects/${sceneResp.data.project_id}`);
      const framesResp = await api.get(`/api/scenes/${sceneId}/frames`);
      setScene(sceneId, framesResp.data, projectResp.data.object_classes);
    })();
  }, [sceneId]);

  // Load annotations when frame changes
  const currentFrame = getCurrentFrame();
  useEffect(() => {
    if (!currentFrame) return;
    api.get(`/api/frames/${currentFrame.id}/annotations`).then(({ data }) => {
      setAnnotationsForFrame(currentFrame.id, data);
    });
  }, [currentFrame?.id]);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 48px)" }}>
      {/* Toolbar placeholder */}
      <div style={{ background: "#1a1a2e", padding: "8px 16px", borderBottom: "1px solid #333", color: "#aaa" }}>
        Toolbar (Task 14)
      </div>

      <div style={{ flex: 1, display: "flex" }}>
        {/* 3D Viewport placeholder */}
        <div style={{ flex: 1, background: "#0a0a1a", display: "flex", alignItems: "center", justifyContent: "center", color: "#333" }}>
          3D Viewport — Frame {currentFrameIndex} / {frames.length}
        </div>

        {/* Object list placeholder */}
        <div style={{ width: 260, background: "#1a1a2e", borderLeft: "1px solid #333", color: "#aaa", padding: 8 }}>
          Object List (Task 16)
        </div>
      </div>

      {/* Timeline placeholder */}
      <div style={{ background: "#1a1a2e", padding: "8px 16px", borderTop: "1px solid #333", color: "#aaa" }}>
        Frame {currentFrameIndex + 1} / {frames.length}
        <input
          type="range"
          min={0}
          max={Math.max(0, frames.length - 1)}
          value={currentFrameIndex}
          onChange={(e) => setCurrentFrameIndex(Number(e.target.value))}
          style={{ marginLeft: 16, width: 300 }}
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Update `frontend/src/App.tsx` to use EditorPage**

```tsx
import EditorPage from "./pages/EditorPage";

// In routes:
<Route path="editor/:sceneId" element={<EditorPage />} />
```

- [ ] **Step 4: Verify in browser**

- Navigate to editor via project → scene → "Open Editor"
- Frame slider changes frame index
- No errors in console

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: editor page with zustand store and data loading"
```

---

## Task 14: 3D Viewport — Point Cloud Rendering

**Files:**
- Create: `frontend/src/components/Editor/Viewport.tsx`
- Modify: `frontend/src/pages/EditorPage.tsx`

- [ ] **Step 1: Create `frontend/src/components/Editor/Viewport.tsx`**

This component renders the point cloud using Three.js `Points` with `BufferGeometry`. PCD files are parsed client-side (ASCII and binary PCD support).

```tsx
import { useEffect, useRef, useCallback } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { useEditorStore } from "../../store/editorStore";
import api from "../../api/client";

function parsePCD(buffer: ArrayBuffer): { positions: Float32Array; colors: Float32Array | null } {
  const textDecoder = new TextDecoder();
  const headerEnd = new Uint8Array(buffer).indexOf(10, new Uint8Array(buffer).indexOf(10, new Uint8Array(buffer).indexOf(10)));

  // Find header boundary: look for "DATA" line
  const text = textDecoder.decode(buffer);
  const lines = text.split("\n");
  let dataLineIdx = 0;
  let dataType = "ascii";
  let pointCount = 0;
  const fields: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith("FIELDS")) fields.push(...line.split(/\s+/).slice(1));
    if (line.startsWith("POINTS")) pointCount = parseInt(line.split(/\s+/)[1]);
    if (line.startsWith("DATA")) {
      dataType = line.split(/\s+/)[1];
      dataLineIdx = i;
      break;
    }
  }

  const positions = new Float32Array(pointCount * 3);

  if (dataType === "ascii") {
    for (let i = 0; i < pointCount; i++) {
      const parts = lines[dataLineIdx + 1 + i]?.trim().split(/\s+/);
      if (!parts || parts.length < 3) continue;
      positions[i * 3] = parseFloat(parts[0]);
      positions[i * 3 + 1] = parseFloat(parts[1]);
      positions[i * 3 + 2] = parseFloat(parts[2]);
    }
  } else {
    // Binary PCD: header is ASCII, data starts after "DATA binary\n"
    const headerStr = lines.slice(0, dataLineIdx + 1).join("\n") + "\n";
    const headerBytes = new TextEncoder().encode(headerStr).length;
    const dataView = new DataView(buffer, headerBytes);
    const stride = fields.length * 4; // Assume all float32
    for (let i = 0; i < pointCount; i++) {
      positions[i * 3] = dataView.getFloat32(i * stride, true);
      positions[i * 3 + 1] = dataView.getFloat32(i * stride + 4, true);
      positions[i * 3 + 2] = dataView.getFloat32(i * stride + 8, true);
    }
  }

  return { positions, colors: null };
}

export default function Viewport() {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const pointsRef = useRef<THREE.Points | null>(null);
  const frameIdRef = useRef<string | null>(null);

  const getCurrentFrame = useEditorStore((s) => s.getCurrentFrame);
  const currentFrame = getCurrentFrame();

  // Initialize Three.js
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a1a);

    const camera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, 1000);
    camera.position.set(0, -20, 15);
    camera.up.set(0, 0, 1);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    // Grid helper on XY plane
    const grid = new THREE.GridHelper(100, 100, 0x222222, 0x111111);
    grid.rotation.x = Math.PI / 2;
    scene.add(grid);

    sceneRef.current = scene;
    cameraRef.current = camera;
    rendererRef.current = renderer;
    controlsRef.current = controls;

    const animate = () => {
      requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  // Load point cloud when frame changes
  useEffect(() => {
    if (!currentFrame || !sceneRef.current) return;
    if (frameIdRef.current === currentFrame.id) return;
    frameIdRef.current = currentFrame.id;

    (async () => {
      const resp = await api.get(`/api/frames/${currentFrame.id}/pcd`, { responseType: "arraybuffer" });
      const { positions } = parsePCD(resp.data);

      // Remove old points
      if (pointsRef.current) {
        sceneRef.current!.remove(pointsRef.current);
        pointsRef.current.geometry.dispose();
        (pointsRef.current.material as THREE.Material).dispose();
      }

      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

      // Color by height (z value)
      const colors = new Float32Array(positions.length);
      let minZ = Infinity, maxZ = -Infinity;
      for (let i = 2; i < positions.length; i += 3) {
        minZ = Math.min(minZ, positions[i]);
        maxZ = Math.max(maxZ, positions[i]);
      }
      const range = maxZ - minZ || 1;
      const color = new THREE.Color();
      for (let i = 0; i < positions.length / 3; i++) {
        const t = (positions[i * 3 + 2] - minZ) / range;
        color.setHSL(0.3 - t * 0.3, 0.8, 0.4 + t * 0.3);
        colors[i * 3] = color.r;
        colors[i * 3 + 1] = color.g;
        colors[i * 3 + 2] = color.b;
      }
      geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

      const material = new THREE.PointsMaterial({ size: 0.05, vertexColors: true, sizeAttenuation: true });
      const points = new THREE.Points(geometry, material);

      sceneRef.current!.add(points);
      pointsRef.current = points;
    })();
  }, [currentFrame?.id]);

  return <div ref={containerRef} style={{ width: "100%", height: "100%" }} />;
}
```

- [ ] **Step 2: Integrate Viewport into `frontend/src/pages/EditorPage.tsx`**

Replace the 3D viewport placeholder:

```tsx
import Viewport from "../components/Editor/Viewport";

// Replace the placeholder div:
<Viewport />
```

- [ ] **Step 3: Verify in browser**

- Open editor for a scene with uploaded PCD files
- Point cloud renders in 3D viewport
- Orbit controls work (right-click rotate, scroll zoom, middle-click pan)
- Switching frames loads new point cloud

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: 3D viewport with PCD point cloud rendering"
```

---

## Task 15: 3D Bounding Box Rendering + Selection

**Files:**
- Modify: `frontend/src/components/Editor/Viewport.tsx`

- [ ] **Step 1: Add box rendering to Viewport**

Add a `useEffect` that syncs annotations to Three.js box meshes. Add after the point cloud loading effect in `Viewport.tsx`:

```tsx
const boxGroupRef = useRef<THREE.Group>(new THREE.Group());
const getAnnotationsForCurrentFrame = useEditorStore((s) => s.getAnnotationsForCurrentFrame);
const objectClasses = useEditorStore((s) => s.objectClasses);
const selectedAnnotationId = useEditorStore((s) => s.selectedAnnotationId);
const selectAnnotation = useEditorStore((s) => s.selectAnnotation);
const annotations = getAnnotationsForCurrentFrame();

// Add box group to scene on init
useEffect(() => {
  if (sceneRef.current) {
    sceneRef.current.add(boxGroupRef.current);
  }
}, []);

// Sync annotation boxes
useEffect(() => {
  const group = boxGroupRef.current;
  // Clear old boxes
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
    }
  }

  for (const ann of annotations) {
    const classColor = objectClasses.find((c) => c.id === ann.object_class_id)?.color || "#ffffff";
    const color = new THREE.Color(classColor);
    const isSelected = ann.id === selectedAnnotationId;

    // Wireframe box
    const geometry = new THREE.BoxGeometry(ann.dimensions.l, ann.dimensions.w, ann.dimensions.h);
    const edges = new THREE.EdgesGeometry(geometry);
    const material = new THREE.LineBasicMaterial({ color, linewidth: isSelected ? 2 : 1 });
    const wireframe = new THREE.LineSegments(edges, material);

    wireframe.position.set(ann.position.x, ann.position.y, ann.position.z);
    wireframe.rotation.z = ann.rotation.yaw;
    wireframe.userData = { annotationId: ann.id };

    // Add corner spheres for selected box
    if (isSelected) {
      const corners = [
        [-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5],
        [-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [0.5, 0.5, 0.5],
      ];
      for (const [cx, cy, cz] of corners) {
        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(0.15),
          new THREE.MeshBasicMaterial({ color })
        );
        sphere.position.set(cx * ann.dimensions.l, cy * ann.dimensions.w, cz * ann.dimensions.h);
        wireframe.add(sphere);
      }
    }

    group.add(wireframe);
    geometry.dispose();
  }
}, [annotations, selectedAnnotationId, objectClasses]);
```

- [ ] **Step 2: Add click-to-select**

Add raycaster click handler in the init `useEffect`:

```tsx
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

const handleClick = (event: MouseEvent) => {
  const rect = container.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  // Check intersection with box wireframes
  const intersects = raycaster.intersectObjects(boxGroupRef.current.children, true);
  if (intersects.length > 0) {
    let obj = intersects[0].object;
    while (obj.parent && !obj.userData.annotationId) obj = obj.parent as THREE.Object3D;
    if (obj.userData.annotationId) {
      useEditorStore.getState().selectAnnotation(obj.userData.annotationId);
      return;
    }
  }
  useEditorStore.getState().selectAnnotation(null);
};
container.addEventListener("click", handleClick);

// In cleanup:
// container.removeEventListener("click", handleClick);
```

- [ ] **Step 3: Verify in browser**

- Create annotations via API (or wait for Task 16 which adds UI creation)
- Boxes render as colored wireframes matching class color
- Clicking a box selects it (corner spheres appear)
- Clicking empty space deselects

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: 3D bounding box rendering and click selection"
```

---

## Task 16: Toolbar + Object List + Box Select Tool

**Files:**
- Create: `frontend/src/components/Editor/Toolbar.tsx`
- Create: `frontend/src/components/Editor/ObjectList.tsx`
- Create: `frontend/src/components/Editor/ClassSelector.tsx`
- Modify: `frontend/src/pages/EditorPage.tsx`
- Modify: `frontend/src/components/Editor/Viewport.tsx`

- [ ] **Step 1: Create `frontend/src/components/Editor/Toolbar.tsx`**

```tsx
import { useEditorStore, type Tool } from "../../store/editorStore";

const tools: { id: Tool; label: string; key: string }[] = [
  { id: "select", label: "Select", key: "V" },
  { id: "boxSelect", label: "Box Select", key: "B" },
  { id: "move", label: "Move", key: "G" },
  { id: "rotate", label: "Rotate", key: "R" },
  { id: "scale", label: "Scale", key: "S" },
];

export default function Toolbar() {
  const activeTool = useEditorStore((s) => s.activeTool);
  const setActiveTool = useEditorStore((s) => s.setActiveTool);

  return (
    <div style={{ background: "#1a1a2e", padding: "6px 16px", borderBottom: "1px solid #333", display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ color: "#4fc3f7", fontWeight: 600, marginRight: 16 }}>AnnoPlatform</span>
      {tools.map((t) => (
        <button
          key={t.id}
          onClick={() => setActiveTool(t.id)}
          style={{
            padding: "4px 12px",
            background: activeTool === t.id ? "#4fc3f7" : "#2a2a4a",
            color: activeTool === t.id ? "#000" : "#aaa",
            border: "none",
            borderRadius: 4,
            cursor: "pointer",
            fontSize: 12,
          }}
        >
          {t.label} ({t.key})
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Create `frontend/src/components/Editor/ClassSelector.tsx`**

```tsx
import { useEditorStore } from "../../store/editorStore";

interface Props {
  onSelect: (classId: string) => void;
  onCancel: () => void;
}

export default function ClassSelector({ onSelect, onCancel }: Props) {
  const objectClasses = useEditorStore((s) => s.objectClasses);

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }} onClick={onCancel}>
      <div style={{ background: "#1a1a2e", borderRadius: 8, padding: 16, minWidth: 200 }} onClick={(e) => e.stopPropagation()}>
        <h3 style={{ color: "#ccc", marginTop: 0 }}>Select Object Class</h3>
        {objectClasses.map((c) => (
          <button
            key={c.id}
            onClick={() => onSelect(c.id)}
            style={{ display: "block", width: "100%", padding: "8px 12px", marginBottom: 4, background: c.color + "22", border: `1px solid ${c.color}`, borderRadius: 4, color: c.color, cursor: "pointer", textAlign: "left" }}
          >
            {c.name}
          </button>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create `frontend/src/components/Editor/ObjectList.tsx`**

```tsx
import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import api from "../../api/client";
import type { Annotation } from "../../types";

export default function ObjectList() {
  const annotations = useEditorStore((s) => s.getAnnotationsForCurrentFrame)();
  const objectClasses = useEditorStore((s) => s.objectClasses);
  const selectedAnnotationId = useEditorStore((s) => s.selectedAnnotationId);
  const selectAnnotation = useEditorStore((s) => s.selectAnnotation);
  const removeAnnotation = useEditorStore((s) => s.removeAnnotation);
  const setTrackingIdFocus = useEditorStore((s) => s.setTrackingIdFocus);
  const getCurrentFrame = useEditorStore((s) => s.getCurrentFrame);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const handleSelect = (ann: Annotation) => {
    selectAnnotation(ann.id);
    setTrackingIdFocus(ann.tracking_id);
  };

  const handleDelete = async (ann: Annotation) => {
    await api.delete(`/api/annotations/${ann.id}`);
    const frame = getCurrentFrame();
    if (frame) removeAnnotation(frame.id, ann.id);
  };

  const getClassName = (classId: string) => objectClasses.find((c) => c.id === classId)?.name || classId;
  const getClassColor = (classId: string) => objectClasses.find((c) => c.id === classId)?.color || "#fff";

  return (
    <div style={{ width: 260, background: "#1a1a2e", borderLeft: "1px solid #333", display: "flex", flexDirection: "column", flexShrink: 0 }}>
      <div style={{ padding: "8px 10px", borderBottom: "1px solid #333", color: "#888", fontSize: 10, textTransform: "uppercase", letterSpacing: 1 }}>
        Objects ({annotations.length})
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: 4 }}>
        {annotations.map((ann) => {
          const color = getClassColor(ann.object_class_id);
          const isSelected = ann.id === selectedAnnotationId;
          const isExpanded = expandedId === ann.id;

          return (
            <div
              key={ann.id}
              style={{
                background: isSelected ? "#2a2a4a" : "#1e1e3a",
                borderRadius: 6,
                marginBottom: 4,
                borderLeft: `3px solid ${color}`,
                cursor: "pointer",
              }}
            >
              <div
                onClick={() => { handleSelect(ann); setExpandedId(isExpanded ? null : ann.id); }}
                style={{ padding: "8px 10px", display: "flex", justifyContent: "space-between", alignItems: "center" }}
              >
                <div>
                  <span style={{ color, fontSize: 12, fontWeight: 600 }}>{getClassName(ann.object_class_id)}</span>
                  <span style={{ color: "#555", fontSize: 10, marginLeft: 6 }}>{ann.tracking_id.slice(0, 8)}</span>
                </div>
                <span style={{ color: "#666", fontSize: 10 }}>{isExpanded ? "▾" : "▸"}</span>
              </div>

              {isExpanded && (
                <div style={{ padding: "0 10px 10px", borderTop: "1px solid #333" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, marginTop: 6, fontSize: 10 }}>
                    <div>
                      <div style={{ color: "#666" }}>Position</div>
                      <div style={{ color: "#aaa", background: "#0a0a1a", padding: "3px 6px", borderRadius: 3, marginTop: 2 }}>
                        {ann.position.x.toFixed(1)}, {ann.position.y.toFixed(1)}, {ann.position.z.toFixed(1)}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: "#666" }}>Dimensions</div>
                      <div style={{ color: "#aaa", background: "#0a0a1a", padding: "3px 6px", borderRadius: 3, marginTop: 2 }}>
                        {ann.dimensions.l.toFixed(1)} x {ann.dimensions.w.toFixed(1)} x {ann.dimensions.h.toFixed(1)}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: "#666" }}>Yaw</div>
                      <div style={{ color: "#aaa", background: "#0a0a1a", padding: "3px 6px", borderRadius: 3, marginTop: 2 }}>
                        {(ann.rotation.yaw * 180 / Math.PI).toFixed(1)}°
                      </div>
                    </div>
                    <div>
                      <div style={{ color: "#666" }}>Points</div>
                      <div style={{ color: "#aaa", background: "#0a0a1a", padding: "3px 6px", borderRadius: 3, marginTop: 2 }}>
                        {ann.points_count}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDelete(ann); }}
                    style={{ marginTop: 8, width: "100%", padding: "4px", background: "#ff504020", color: "#ff5040", border: "1px solid #ff504050", borderRadius: 4, cursor: "pointer", fontSize: 10 }}
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Add box select tool to Viewport**

Add a 2D selection rectangle that, on mouse up, creates a bounding box from selected points. Add inside the `Viewport` component:

```tsx
const [showClassSelector, setShowClassSelector] = useState(false);
const pendingBoxRef = useRef<{ min: THREE.Vector3; max: THREE.Vector3 } | null>(null);

// Box select: drag rectangle to select points, compute bounding box
// This is handled via pointer events on the container
const selectionStartRef = useRef<{ x: number; y: number } | null>(null);
const selectionRectRef = useRef<HTMLDivElement | null>(null);

const handlePointerDown = useCallback((e: React.PointerEvent) => {
  if (useEditorStore.getState().activeTool !== "boxSelect") return;
  if (e.button !== 0) return;
  selectionStartRef.current = { x: e.clientX, y: e.clientY };
  controlsRef.current!.enabled = false;
}, []);

const handlePointerMove = useCallback((e: React.PointerEvent) => {
  if (!selectionStartRef.current || !selectionRectRef.current) return;
  const rect = selectionRectRef.current;
  const sx = Math.min(selectionStartRef.current.x, e.clientX);
  const sy = Math.min(selectionStartRef.current.y, e.clientY);
  const sw = Math.abs(e.clientX - selectionStartRef.current.x);
  const sh = Math.abs(e.clientY - selectionStartRef.current.y);
  rect.style.display = "block";
  rect.style.left = `${sx}px`;
  rect.style.top = `${sy}px`;
  rect.style.width = `${sw}px`;
  rect.style.height = `${sh}px`;
}, []);

const handlePointerUp = useCallback((e: React.PointerEvent) => {
  if (!selectionStartRef.current) return;
  controlsRef.current!.enabled = true;
  if (selectionRectRef.current) selectionRectRef.current.style.display = "none";

  const container = containerRef.current!;
  const rect = container.getBoundingClientRect();
  const camera = cameraRef.current!;

  // Compute screen-space rectangle
  const x1 = ((Math.min(selectionStartRef.current.x, e.clientX) - rect.left) / rect.width) * 2 - 1;
  const y1 = -((Math.min(selectionStartRef.current.y, e.clientY) - rect.top) / rect.height) * 2 + 1;
  const x2 = ((Math.max(selectionStartRef.current.x, e.clientX) - rect.left) / rect.width) * 2 - 1;
  const y2 = -((Math.max(selectionStartRef.current.y, e.clientY) - rect.top) / rect.height) * 2 + 1;

  selectionStartRef.current = null;

  // Project each point to screen and check if inside rectangle
  if (!pointsRef.current) return;
  const posAttr = pointsRef.current.geometry.getAttribute("position");
  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  const projected = new THREE.Vector3();
  let count = 0;

  for (let i = 0; i < posAttr.count; i++) {
    projected.set(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
    projected.project(camera);
    if (projected.x >= x1 && projected.x <= x2 && projected.y >= y2 && projected.y <= y1) {
      min.min(new THREE.Vector3(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i)));
      max.max(new THREE.Vector3(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i)));
      count++;
    }
  }

  if (count < 3) return; // Need at least a few points

  pendingBoxRef.current = { min, max };
  setShowClassSelector(true);
}, []);

const handleClassSelected = async (classId: string) => {
  setShowClassSelector(false);
  const box = pendingBoxRef.current;
  if (!box) return;
  const frame = useEditorStore.getState().getCurrentFrame();
  if (!frame) return;

  const center = new THREE.Vector3().addVectors(box.min, box.max).multiplyScalar(0.5);
  const size = new THREE.Vector3().subVectors(box.max, box.min);
  const trackingId = crypto.randomUUID().slice(0, 8);

  const body = {
    tracking_id: trackingId,
    object_class_id: classId,
    position: { x: center.x, y: center.y, z: center.z },
    dimensions: { l: size.x, w: size.y, h: size.z },
    rotation: { yaw: 0 },
    points_count: 0, // Will compute properly later
  };

  const { data } = await api.post(`/api/frames/${frame.id}/annotations`, body);
  useEditorStore.getState().addAnnotation(frame.id, data);
  useEditorStore.getState().selectAnnotation(data.id);
  useEditorStore.getState().setTrackingIdFocus(data.tracking_id);
  pendingBoxRef.current = null;
};
```

Add to the JSX return:

```tsx
return (
  <>
    <div
      ref={containerRef}
      style={{ width: "100%", height: "100%", position: "relative" }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    />
    <div
      ref={selectionRectRef}
      style={{ display: "none", position: "fixed", border: "1px solid #4fc3f7", background: "rgba(79,195,247,0.1)", pointerEvents: "none", zIndex: 100 }}
    />
    {showClassSelector && <ClassSelector onSelect={handleClassSelected} onCancel={() => setShowClassSelector(false)} />}
  </>
);
```

- [ ] **Step 5: Integrate Toolbar and ObjectList into EditorPage**

```tsx
import Toolbar from "../components/Editor/Toolbar";
import ObjectList from "../components/Editor/ObjectList";

// In JSX:
<Toolbar />
// ...
<ObjectList />
```

- [ ] **Step 6: Add keyboard shortcuts**

Add to EditorPage's `useEffect`:

```tsx
useEffect(() => {
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement) return;
    const store = useEditorStore.getState();
    switch (e.key.toLowerCase()) {
      case "b": store.setActiveTool("boxSelect"); break;
      case "v": store.setActiveTool("select"); break;
      case "g": store.setActiveTool("move"); break;
      case "r": store.setActiveTool("rotate"); break;
      case "s": if (!e.ctrlKey) store.setActiveTool("scale"); break;
      case "n": store.setCurrentFrameIndex(Math.min(store.currentFrameIndex + 1, store.frames.length - 1)); break;
      case "p": store.setCurrentFrameIndex(Math.max(store.currentFrameIndex - 1, 0)); break;
      case "delete": {
        const selected = store.selectedAnnotationId;
        const frame = store.getCurrentFrame();
        if (selected && frame) {
          api.delete(`/api/annotations/${selected}`);
          store.removeAnnotation(frame.id, selected);
        }
        break;
      }
    }
    if (e.ctrlKey && e.key === "s") {
      e.preventDefault();
      // Annotations are auto-saved via API, this is a no-op confirmation
    }
  };
  window.addEventListener("keydown", handleKeyDown);
  return () => window.removeEventListener("keydown", handleKeyDown);
}, []);
```

- [ ] **Step 7: Verify in browser**

- Box select tool: drag to select points, class popup appears, creates box
- Object list shows created annotations with expandable details
- Keyboard shortcuts work (B, V, N, P, Delete)
- Clicking box in viewport selects it in list and vice versa

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: toolbar, object list, box select tool with class selector"
```

---

## Task 17: Box Transform Controls (Move/Rotate/Scale)

**Files:**
- Create: `frontend/src/components/Editor/BoxControls.tsx`
- Modify: `frontend/src/components/Editor/Viewport.tsx`

- [ ] **Step 1: Create `frontend/src/components/Editor/BoxControls.tsx`**

This uses Three.js `TransformControls` to handle move/rotate/scale on the selected box.

```tsx
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { useEditorStore } from "../../store/editorStore";
import api from "../../api/client";

interface Props {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  orbitControls: OrbitControls;
  boxGroup: THREE.Group;
}

export default function BoxControlsManager({ scene, camera, renderer, orbitControls, boxGroup }: Props) {
  const controlsRef = useRef<TransformControls | null>(null);

  const activeTool = useEditorStore((s) => s.activeTool);
  const selectedAnnotationId = useEditorStore((s) => s.selectedAnnotationId);
  const annotations = useEditorStore((s) => s.getAnnotationsForCurrentFrame)();

  useEffect(() => {
    const controls = new TransformControls(camera, renderer.domElement);
    controls.addEventListener("dragging-changed", (event) => {
      orbitControls.enabled = !event.value;
    });

    controls.addEventListener("objectChange", () => {
      const obj = controls.object;
      if (!obj?.userData.annotationId) return;
      const ann = annotations.find((a) => a.id === obj.userData.annotationId);
      if (!ann) return;

      const updated = { ...ann };
      updated.position = { x: obj.position.x, y: obj.position.y, z: obj.position.z };
      updated.rotation = { yaw: obj.rotation.z };
      if (obj instanceof THREE.LineSegments) {
        // Scale is tricky with line segments — track via bounding
        const scale = obj.scale;
        updated.dimensions = {
          l: ann.dimensions.l * scale.x,
          w: ann.dimensions.w * scale.y,
          h: ann.dimensions.h * scale.z,
        };
      }

      const frame = useEditorStore.getState().getCurrentFrame();
      if (frame) useEditorStore.getState().updateAnnotation(frame.id, updated);
    });

    controls.addEventListener("mouseUp", () => {
      const obj = controls.object;
      if (!obj?.userData.annotationId) return;
      const ann = annotations.find((a) => a.id === obj.userData.annotationId);
      if (!ann) return;

      // Persist to backend
      api.patch(`/api/annotations/${ann.id}`, {
        position: { x: obj.position.x, y: obj.position.y, z: obj.position.z },
        rotation: { yaw: obj.rotation.z },
      });
    });

    scene.add(controls.getHelper());
    controlsRef.current = controls;

    return () => {
      controls.dispose();
      scene.remove(controls.getHelper());
    };
  }, []);

  // Update mode based on active tool
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (activeTool === "move") controls.setMode("translate");
    else if (activeTool === "rotate") controls.setMode("rotate");
    else if (activeTool === "scale") controls.setMode("scale");
  }, [activeTool]);

  // Attach/detach from selected box
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (!selectedAnnotationId || !["move", "rotate", "scale"].includes(activeTool)) {
      controls.detach();
      return;
    }

    const box = boxGroup.children.find((c) => c.userData.annotationId === selectedAnnotationId);
    if (box) controls.attach(box);
    else controls.detach();
  }, [selectedAnnotationId, activeTool, annotations]);

  return null;
}
```

- [ ] **Step 2: Integrate BoxControlsManager into Viewport**

After Three.js init, expose scene/camera/renderer/controls refs and render the manager:

```tsx
// At the end of Viewport component, after the container div:
{sceneRef.current && cameraRef.current && rendererRef.current && controlsRef.current && (
  <BoxControlsManager
    scene={sceneRef.current}
    camera={cameraRef.current}
    renderer={rendererRef.current}
    orbitControls={controlsRef.current}
    boxGroup={boxGroupRef.current}
  />
)}
```

- [ ] **Step 3: Verify in browser**

- Select a box, switch to move tool (G) → translate gizmo appears
- Drag to move box, position updates in object list
- Rotate tool (R) → rotation gizmo, adjusts yaw
- Scale tool (S) → scale gizmo, adjusts dimensions
- Changes persist to backend on mouse up

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: box transform controls (move, rotate, scale)"
```

---

## Task 18: Timeline + Ghost Box + Interpolation

**Files:**
- Create: `frontend/src/components/Editor/Timeline.tsx`
- Modify: `frontend/src/components/Editor/Viewport.tsx`
- Modify: `frontend/src/pages/EditorPage.tsx`

- [ ] **Step 1: Create `frontend/src/components/Editor/Timeline.tsx`**

```tsx
import { useEditorStore } from "../../store/editorStore";
import api from "../../api/client";

export default function Timeline() {
  const frames = useEditorStore((s) => s.frames);
  const currentFrameIndex = useEditorStore((s) => s.currentFrameIndex);
  const setCurrentFrameIndex = useEditorStore((s) => s.setCurrentFrameIndex);
  const annotations = useEditorStore((s) => s.annotations);
  const sceneId = useEditorStore((s) => s.sceneId);
  const trackingIdFocus = useEditorStore((s) => s.trackingIdFocus);

  // Determine which frames have annotations
  const annotatedFrameIndices = new Set<number>();
  frames.forEach((f, idx) => {
    const anns = annotations.get(f.id);
    if (anns && anns.length > 0) annotatedFrameIndices.add(idx);
  });

  const handleInterpolate = async () => {
    if (!sceneId || !trackingIdFocus) return;

    // Find the two keyframes: the nearest annotated frames before and after (or at) currentFrameIndex with this tracking_id
    let startIdx = -1;
    let endIdx = -1;

    for (let i = currentFrameIndex; i >= 0; i--) {
      const frame = frames[i];
      const anns = annotations.get(frame.id) || [];
      if (anns.some((a) => a.tracking_id === trackingIdFocus)) {
        startIdx = i;
        break;
      }
    }
    for (let i = currentFrameIndex; i < frames.length; i++) {
      const frame = frames[i];
      const anns = annotations.get(frame.id) || [];
      if (anns.some((a) => a.tracking_id === trackingIdFocus)) {
        endIdx = i;
        break;
      }
    }

    if (startIdx === -1 || endIdx === -1 || startIdx === endIdx) return;

    const { data } = await api.post(`/api/scenes/${sceneId}/interpolate`, {
      tracking_id: trackingIdFocus,
      start_frame_index: startIdx,
      end_frame_index: endIdx,
    });

    // Update store with interpolated annotations
    for (const ann of data) {
      const frame = frames.find((f) => f.id === ann.frame_id);
      if (frame) {
        useEditorStore.getState().addAnnotation(frame.id, ann);
      }
    }
  };

  return (
    <div style={{ background: "#1a1a2e", padding: "8px 16px", borderTop: "1px solid #333", display: "flex", alignItems: "center", gap: 12 }}>
      <button
        onClick={() => setCurrentFrameIndex(Math.max(0, currentFrameIndex - 1))}
        style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer", fontSize: 16 }}
      >
        ◀
      </button>

      <span style={{ color: "#ccc", fontSize: 12, minWidth: 90 }}>
        Frame {currentFrameIndex + 1} / {frames.length}
      </span>

      <div style={{ flex: 1, position: "relative", height: 20, display: "flex", alignItems: "center" }}>
        <input
          type="range"
          min={0}
          max={Math.max(0, frames.length - 1)}
          value={currentFrameIndex}
          onChange={(e) => setCurrentFrameIndex(Number(e.target.value))}
          style={{ width: "100%", accentColor: "#4fc3f7" }}
        />
        {/* Annotated frame markers */}
        {frames.length > 1 && Array.from(annotatedFrameIndices).map((idx) => (
          <div
            key={idx}
            style={{
              position: "absolute",
              left: `${(idx / (frames.length - 1)) * 100}%`,
              top: -2,
              width: 3,
              height: 12,
              background: "#66bb6a",
              borderRadius: 1,
              pointerEvents: "none",
            }}
          />
        ))}
      </div>

      <button
        onClick={() => setCurrentFrameIndex(Math.min(frames.length - 1, currentFrameIndex + 1))}
        style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer", fontSize: 16 }}
      >
        ▶
      </button>

      <div style={{ width: 1, height: 16, background: "#333" }} />

      {trackingIdFocus && (
        <button
          onClick={handleInterpolate}
          style={{ padding: "4px 12px", background: "#66bb6a", color: "#000", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 11 }}
        >
          Interpolate ({trackingIdFocus.slice(0, 8)})
        </button>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Add ghost box rendering to Viewport**

When on a frame that doesn't have the focused tracking_id but a neighboring frame does, show a dashed wireframe box. Add to the box rendering `useEffect` in `Viewport.tsx`:

```tsx
const trackingIdFocus = useEditorStore((s) => s.trackingIdFocus);
const allAnnotations = useEditorStore((s) => s.annotations);
const currentFrameIndex = useEditorStore((s) => s.currentFrameIndex);
const frames = useEditorStore((s) => s.frames);
const addAnnotation = useEditorStore((s) => s.addAnnotation);

// Ghost box: find nearest annotation with the focused tracking ID
useEffect(() => {
  // Remove existing ghosts
  const existingGhosts = boxGroupRef.current.children.filter((c) => c.userData.isGhost);
  existingGhosts.forEach((g) => boxGroupRef.current.remove(g));

  if (!trackingIdFocus || !currentFrame) return;

  // Check if current frame already has this tracking ID
  const currentAnns = annotations;
  if (currentAnns.some((a) => a.tracking_id === trackingIdFocus)) return;

  // Search backward for nearest frame with this tracking ID
  let ghostAnn: Annotation | null = null;
  for (let i = currentFrameIndex - 1; i >= 0; i--) {
    const frame = frames[i];
    const anns = allAnnotations.get(frame.id) || [];
    const found = anns.find((a) => a.tracking_id === trackingIdFocus);
    if (found) { ghostAnn = found; break; }
  }

  if (!ghostAnn) return;

  const classColor = objectClasses.find((c) => c.id === ghostAnn!.object_class_id)?.color || "#ffffff";
  const geometry = new THREE.BoxGeometry(ghostAnn.dimensions.l, ghostAnn.dimensions.w, ghostAnn.dimensions.h);
  const edges = new THREE.EdgesGeometry(geometry);
  const material = new THREE.LineDashedMaterial({ color: new THREE.Color(classColor), dashSize: 0.3, gapSize: 0.2, opacity: 0.5, transparent: true });
  const wireframe = new THREE.LineSegments(edges, material);
  wireframe.computeLineDistances();
  wireframe.position.set(ghostAnn.position.x, ghostAnn.position.y, ghostAnn.position.z);
  wireframe.rotation.z = ghostAnn.rotation.yaw;
  wireframe.userData = { isGhost: true, trackingId: ghostAnn.tracking_id, sourceAnnotation: ghostAnn };

  boxGroupRef.current.add(wireframe);
  geometry.dispose();
}, [trackingIdFocus, currentFrameIndex, annotations]);
```

- [ ] **Step 3: Add double-click on ghost box to create annotation**

Add in Viewport's init `useEffect`:

```tsx
const handleDblClick = async (event: MouseEvent) => {
  const rect = container.getBoundingClientRect();
  const mouse = new THREE.Vector2(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(mouse, camera);

  const ghosts = boxGroupRef.current.children.filter((c) => c.userData.isGhost);
  const intersects = raycaster.intersectObjects(ghosts, true);
  if (intersects.length === 0) return;

  let obj = intersects[0].object;
  while (obj.parent && !obj.userData.isGhost) obj = obj.parent as THREE.Object3D;
  const source = obj.userData.sourceAnnotation;
  if (!source) return;

  const frame = useEditorStore.getState().getCurrentFrame();
  if (!frame) return;

  const body = {
    tracking_id: source.tracking_id,
    object_class_id: source.object_class_id,
    position: source.position,
    dimensions: source.dimensions,
    rotation: source.rotation,
    points_count: 0,
  };
  const { data } = await api.post(`/api/frames/${frame.id}/annotations`, body);
  useEditorStore.getState().addAnnotation(frame.id, data);
  useEditorStore.getState().selectAnnotation(data.id);
};
container.addEventListener("dblclick", handleDblClick);

// In cleanup:
// container.removeEventListener("dblclick", handleDblClick);
```

- [ ] **Step 4: Integrate Timeline into EditorPage**

Replace the timeline placeholder:

```tsx
import Timeline from "../components/Editor/Timeline";

// In JSX:
<Timeline />
```

- [ ] **Step 5: Verify in browser**

Full keyframe interpolation workflow:
1. On frame 0, box-select and create a Car annotation
2. Press N five times to go to frame 5 — ghost dashed box appears
3. Double-click ghost box → creates annotation at frame 5
4. Adjust box position to match car's new position
5. Click "Interpolate" button → frames 1-4 get auto-generated annotations
6. Scrub timeline to verify intermediate frames have boxes at interpolated positions

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: timeline, ghost box preview, keyframe interpolation"
```

---

## Task 19: Reference Photo Modal

**Files:**
- Create: `frontend/src/components/Editor/ReferencePhoto.tsx`
- Modify: `frontend/src/components/Editor/Toolbar.tsx`

- [ ] **Step 1: Create `frontend/src/components/Editor/ReferencePhoto.tsx`**

```tsx
import { useEffect, useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import api from "../../api/client";

interface Props {
  onClose: () => void;
}

export default function ReferencePhoto({ onClose }: Props) {
  const getCurrentFrame = useEditorStore((s) => s.getCurrentFrame);
  const frame = getCurrentFrame();
  const [imageUrls, setImageUrls] = useState<string[]>([]);

  useEffect(() => {
    if (!frame || frame.image_file_paths.length === 0) return;
    // Images are served relative to the frame — use the images endpoint
    api.get(`/api/frames/${frame.id}/images`).then(({ data }) => {
      // data is an array of relative paths; construct URLs
      // For now, we'll fetch each image as blob
      setImageUrls(data.map((_: string, i: number) => `/api/frames/${frame.id}/images`));
    });
  }, [frame?.id]);

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }} onClick={onClose}>
      <div style={{ background: "#1a1a2e", borderRadius: 8, padding: 16, maxWidth: "80vw", maxHeight: "80vh", overflow: "auto" }} onClick={(e) => e.stopPropagation()}>
        <h3 style={{ color: "#ccc", marginTop: 0 }}>Reference Photos — Frame {frame?.frame_index}</h3>
        {frame?.image_file_paths.length === 0 && <p style={{ color: "#666" }}>No images for this frame</p>}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {frame?.image_file_paths.map((path, i) => (
            <img
              key={i}
              src={`http://localhost:8000/api/frames/${frame.id}/image/${i}`}
              alt={path}
              style={{ maxWidth: 600, maxHeight: 400, borderRadius: 4 }}
              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
            />
          ))}
        </div>
        <button onClick={onClose} style={{ marginTop: 12, padding: "6px 16px", background: "#2a2a4a", color: "#aaa", border: "none", borderRadius: 4, cursor: "pointer" }}>Close</button>
      </div>
    </div>
  );
}
```

Note: This requires adding an individual image endpoint to the backend. Add to `backend/app/routers/frames.py`:

```python
@router.get("/api/frames/{frame_id}/image/{image_index}")
def get_image(frame_id: uuid.UUID, image_index: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    frame = db.get(Frame, frame_id)
    if not frame:
        raise HTTPException(status_code=404, detail="Frame not found")
    if image_index >= len(frame.image_file_paths):
        raise HTTPException(status_code=404, detail="Image not found")
    scene = db.get(Scene, frame.scene_id)
    file_path = os.path.join(
        settings.storage_path, "projects", str(scene.project_id), str(scene.id), frame.image_file_paths[image_index]
    )
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Image file not found")
    return FileResponse(file_path)
```

- [ ] **Step 2: Add photo button to Toolbar**

```tsx
import { useState } from "react";
import ReferencePhoto from "./ReferencePhoto";

// Inside Toolbar component:
const [showPhotos, setShowPhotos] = useState(false);

// Add to JSX after the tool buttons:
<div style={{ flex: 1 }} />
<button onClick={() => setShowPhotos(true)} style={{ padding: "4px 12px", background: "#2a2a4a", color: "#aaa", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 12 }}>
  📷 Photos
</button>
{showPhotos && <ReferencePhoto onClose={() => setShowPhotos(false)} />}
```

- [ ] **Step 3: Verify in browser**

- Click "Photos" button in toolbar
- Modal shows reference images for current frame
- Closing modal returns to editor

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: reference photo modal"
```

---

## Task 20: Points Count Computation + Save

**Files:**
- Modify: `frontend/src/components/Editor/Viewport.tsx`

- [ ] **Step 1: Add points_count computation**

Add a utility function in Viewport that counts how many points fall inside a given 3D box. Call it after creating or adjusting an annotation.

```tsx
function countPointsInBox(
  positions: THREE.BufferAttribute,
  center: THREE.Vector3,
  dims: { l: number; w: number; h: number },
  yaw: number,
): number {
  const cosY = Math.cos(-yaw);
  const sinY = Math.sin(-yaw);
  const halfL = dims.l / 2;
  const halfW = dims.w / 2;
  const halfH = dims.h / 2;
  let count = 0;

  for (let i = 0; i < positions.count; i++) {
    // Translate to box center
    let dx = positions.getX(i) - center.x;
    let dy = positions.getY(i) - center.y;
    const dz = positions.getZ(i) - center.z;

    // Rotate by -yaw to align with box axes
    const rx = dx * cosY - dy * sinY;
    const ry = dx * sinY + dy * cosY;

    if (Math.abs(rx) <= halfL && Math.abs(ry) <= halfW && Math.abs(dz) <= halfH) {
      count++;
    }
  }
  return count;
}
```

After creating a box (in `handleClassSelected`), compute and update:

```tsx
// After api.post to create annotation:
if (pointsRef.current) {
  const posAttr = pointsRef.current.geometry.getAttribute("position") as THREE.BufferAttribute;
  const pts = countPointsInBox(posAttr, center, { l: size.x, w: size.y, h: size.z }, 0);
  await api.patch(`/api/annotations/${data.id}`, { points_count: pts });
  data.points_count = pts;
}
```

Similarly, after transform control mouse up, recompute points_count and send to backend.

- [ ] **Step 2: Verify**

- Create a box around some points
- Check object list shows correct points_count
- Adjust box, points_count updates

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: compute and persist points_count for annotations"
```

---

## Task 21: Final Integration + Docker Production Build

**Files:**
- Modify: `frontend/Dockerfile`
- Modify: `docker-compose.yml`

- [ ] **Step 1: Update `frontend/Dockerfile` for production**

```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

- [ ] **Step 2: Create `frontend/nginx.conf`**

```nginx
server {
    listen 80;
    root /usr/share/nginx/html;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://backend:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        client_max_body_size 500M;
    }
}
```

- [ ] **Step 3: Update `docker-compose.yml` with production profile**

Add a production override:

```yaml
# In docker-compose.yml, update frontend service:
  frontend:
    build: ./frontend
    ports:
      - "80:80"
    depends_on:
      - backend
```

- [ ] **Step 4: Update `frontend/src/api/client.ts` for production**

```typescript
const api = axios.create({
  baseURL: window.location.hostname === "localhost" && window.location.port === "5173"
    ? "http://localhost:8000"
    : "",  // In production, nginx proxies /api/ to backend
});
```

- [ ] **Step 5: Build and verify production setup**

```bash
docker compose up --build
```

- Open `http://localhost` (port 80)
- Full flow: register → create project → add classes → upload scene → claim task → open editor → annotate → interpolate → export

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: production Docker build with nginx"
```

---

## Summary

| Task | Description | Dependencies |
|------|-------------|-------------|
| 1 | Project scaffolding + Docker Compose | — |
| 2 | Database models + Alembic migrations | 1 |
| 3 | Auth module (JWT) | 2 |
| 4 | Users router (admin) | 3 |
| 5 | Projects CRUD | 3 |
| 6 | Scenes + Frames (upload) | 5 |
| 7 | Tasks module (pool + claim) | 6 |
| 8 | Annotations CRUD | 6 |
| 9 | Interpolation service | 8 |
| 10 | Export service | 8 |
| 11 | Frontend foundation (auth + routing) | 3 |
| 12 | Frontend pages (projects, tasks, admin) | 11 |
| 13 | Editor page + Zustand store | 12 |
| 14 | 3D viewport — point cloud rendering | 13 |
| 15 | 3D bounding box rendering + selection | 14 |
| 16 | Toolbar + object list + box select | 15 |
| 17 | Box transform controls | 16 |
| 18 | Timeline + ghost box + interpolation | 17 |
| 19 | Reference photo modal | 16 |
| 20 | Points count computation | 16 |
| 21 | Production Docker build | 18, 19, 20 |

Backend tasks (1-10) and frontend tasks (11-20) can be partially parallelized: tasks 11-12 can start once task 3 is done, while tasks 4-10 continue in parallel.
