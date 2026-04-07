from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import auth, users, projects, scenes, frames, tasks, annotations

app = FastAPI(title="AnnoPlatform API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(projects.router)
app.include_router(scenes.router)
app.include_router(frames.router)
app.include_router(tasks.router)
app.include_router(annotations.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
