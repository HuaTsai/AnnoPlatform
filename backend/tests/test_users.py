from app.models.user import UserRole
from tests.conftest import register_user, auth_header


def _make_admin(db, client):
    resp = register_user(client, username="admin", email="admin@test.com")
    token = resp.json()["access_token"]
    from app.models.user import User
    user = db.query(User).filter_by(username="admin").one()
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
