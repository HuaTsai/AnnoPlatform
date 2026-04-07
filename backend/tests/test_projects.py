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
    resp = client.post("/api/projects", json={"name": "自駕標註", "object_classes": [{"id": "cls_1", "name": "Car", "color": "#4fc3f7"}]}, headers=headers)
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
