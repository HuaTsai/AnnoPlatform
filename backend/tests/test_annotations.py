import io
from app.models.user import UserRole
from tests.conftest import register_user, auth_header

def _setup_with_frame(db, client, monkeypatch, tmp_path):
    """Create project + scene + frame, return (token, frame_id)."""
    import app.routers.scenes as scenes_module
    monkeypatch.setattr(scenes_module.settings, "storage_path", str(tmp_path))

    resp = register_user(client, username="dev", email="dev@test.com")
    token = resp.json()["access_token"]
    from app.models.user import User
    user = db.query(User).filter_by(username="dev").one()
    user.role = UserRole.developer
    db.commit()
    headers = auth_header(token)
    project_id = client.post("/api/projects", json={"name": "p"}, headers=headers).json()["id"]
    pcd = io.BytesIO(b"fake")
    scene = client.post(f"/api/projects/{project_id}/scenes", data={"name": "s"}, files=[("pcd_files", ("frame_000.pcd", pcd, "application/octet-stream"))], headers=headers).json()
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

def test_create_and_list_annotations(client, db, monkeypatch, tmp_path):
    token, frame_id = _setup_with_frame(db, client, monkeypatch, tmp_path)
    headers = auth_header(token)
    resp = client.post(f"/api/frames/{frame_id}/annotations", json=ANNOTATION_BODY, headers=headers)
    assert resp.status_code == 201
    assert resp.json()["tracking_id"] == "T-001"
    resp = client.get(f"/api/frames/{frame_id}/annotations", headers=headers)
    assert len(resp.json()) == 1

def test_update_annotation(client, db, monkeypatch, tmp_path):
    token, frame_id = _setup_with_frame(db, client, monkeypatch, tmp_path)
    headers = auth_header(token)
    ann_id = client.post(f"/api/frames/{frame_id}/annotations", json=ANNOTATION_BODY, headers=headers).json()["id"]
    resp = client.patch(f"/api/annotations/{ann_id}", json={"position": {"x": 9, "y": 9, "z": 9}}, headers=headers)
    assert resp.status_code == 200
    assert resp.json()["position"]["x"] == 9.0

def test_delete_annotation(client, db, monkeypatch, tmp_path):
    token, frame_id = _setup_with_frame(db, client, monkeypatch, tmp_path)
    headers = auth_header(token)
    ann_id = client.post(f"/api/frames/{frame_id}/annotations", json=ANNOTATION_BODY, headers=headers).json()["id"]
    resp = client.delete(f"/api/annotations/{ann_id}", headers=headers)
    assert resp.status_code == 204
    resp = client.get(f"/api/frames/{frame_id}/annotations", headers=headers)
    assert len(resp.json()) == 0
