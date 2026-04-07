import io
from app.models.user import UserRole
from tests.conftest import register_user, auth_header


def _setup(db, client):
    resp = register_user(client, username="dev", email="dev@test.com")
    token = resp.json()["access_token"]
    from app.models.user import User
    user = db.query(User).filter_by(username="dev").one()
    user.role = UserRole.developer
    db.commit()
    headers = auth_header(token)
    project = client.post("/api/projects", json={"name": "test"}, headers=headers).json()
    return token, project["id"]


def test_upload_scene_and_list_frames(client, db, tmp_path, monkeypatch):
    import app.routers.scenes as scenes_module
    monkeypatch.setattr(scenes_module.settings, "storage_path", str(tmp_path))

    token, project_id = _setup(db, client)
    headers = auth_header(token)
    pcd_content = b"fake pcd data"
    files = [
        ("pcd_files", ("frame_000.pcd", io.BytesIO(pcd_content), "application/octet-stream")),
        ("pcd_files", ("frame_001.pcd", io.BytesIO(pcd_content), "application/octet-stream")),
    ]
    resp = client.post(f"/api/projects/{project_id}/scenes", data={"name": "test_scene"}, files=files, headers=headers)
    assert resp.status_code == 201
    scene = resp.json()
    assert scene["frame_count"] == 2

    resp = client.get(f"/api/scenes/{scene['id']}/frames", headers=headers)
    assert resp.status_code == 200
    frames = resp.json()
    assert len(frames) == 2
    assert frames[0]["frame_index"] == 0
    assert frames[1]["frame_index"] == 1
