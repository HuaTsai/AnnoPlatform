import io
from app.models.user import UserRole
from tests.conftest import register_user, auth_header

def _setup_with_scene(db, client, monkeypatch, tmp_path):
    """Create developer + project + scene (auto-creates task). Return (annotator_token, task_id)."""
    import app.routers.scenes as scenes_module
    monkeypatch.setattr(scenes_module.settings, "storage_path", str(tmp_path))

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

    resp = register_user(client, username="ann", email="ann@test.com")
    ann_token = resp.json()["access_token"]
    tasks = client.get("/api/tasks/available", headers=auth_header(ann_token)).json()
    return ann_token, tasks[0]["id"]

def test_claim_and_complete_task(client, db, monkeypatch, tmp_path):
    ann_token, task_id = _setup_with_scene(db, client, monkeypatch, tmp_path)
    headers = auth_header(ann_token)
    resp = client.post(f"/api/tasks/{task_id}/claim", headers=headers)
    assert resp.status_code == 200
    assert resp.json()["status"] == "in_progress"
    resp = client.get("/api/tasks/mine", headers=headers)
    assert len(resp.json()) == 1
    resp = client.post(f"/api/tasks/{task_id}/complete", headers=headers)
    assert resp.status_code == 200
    assert resp.json()["status"] == "completed"

def test_claim_already_claimed(client, db, monkeypatch, tmp_path):
    ann_token, task_id = _setup_with_scene(db, client, monkeypatch, tmp_path)
    client.post(f"/api/tasks/{task_id}/claim", headers=auth_header(ann_token))
    resp2 = register_user(client, username="ann2", email="ann2@test.com")
    token2 = resp2.json()["access_token"]
    resp = client.post(f"/api/tasks/{task_id}/claim", headers=auth_header(token2))
    assert resp.status_code == 409

def test_release_task(client, db, monkeypatch, tmp_path):
    ann_token, task_id = _setup_with_scene(db, client, monkeypatch, tmp_path)
    headers = auth_header(ann_token)
    client.post(f"/api/tasks/{task_id}/claim", headers=headers)
    resp = client.post(f"/api/tasks/{task_id}/release", headers=headers)
    assert resp.status_code == 200
    assert resp.json()["status"] == "available"
