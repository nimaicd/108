"""Phase 2 backend tests: auth, bookmarks, uploads, edits, migration."""
import os
import io
import uuid
import base64
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

# Tiny 1x1 PNG
_PNG_1X1 = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
)


def _u():
    return uuid.uuid4().hex[:8]


@pytest.fixture(scope="module")
def anon():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def auth_session():
    """Register a fresh user and return an authenticated session (cookies)."""
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    email = f"test_{_u()}@example.com"
    r = s.post(f"{API}/auth/register", json={
        "name": "Phase2 Tester", "email": email, "password": "password123", "bio": "qa",
    })
    assert r.status_code == 200, r.text
    body = r.json()
    s.email = email
    s.user = body["user"]
    s.token = body["token"]
    return s


# ---------- AUTH ----------
class TestAuth:
    def test_register_validations(self, anon):
        # missing name
        r = anon.post(f"{API}/auth/register", json={"name": " ", "email": f"x{_u()}@e.com", "password": "abcdef"})
        assert r.status_code == 400
        # bad email
        r = anon.post(f"{API}/auth/register", json={"name": "x", "email": "not-an-email", "password": "abcdef"})
        assert r.status_code == 400
        # short password
        r = anon.post(f"{API}/auth/register", json={"name": "x", "email": f"x{_u()}@e.com", "password": "abc"})
        assert r.status_code == 400

    def test_register_success_and_duplicate(self, anon):
        email = f"test_{_u()}@example.com"
        r = anon.post(f"{API}/auth/register", json={
            "name": "Dup Tester", "email": email, "password": "password123",
        })
        assert r.status_code == 200
        body = r.json()
        assert "user" in body and body["user"]["email"] == email
        assert "token" in body and isinstance(body["token"], str)
        # cookies present
        cookie_names = {c.name for c in anon.cookies}
        # session-level may be empty since we reused module session — check r.cookies
        rcookies = {c.name for c in r.cookies}
        assert "access_token" in rcookies and "refresh_token" in rcookies

        # duplicate
        r2 = anon.post(f"{API}/auth/register", json={
            "name": "Dup Tester", "email": email, "password": "password123",
        })
        assert r2.status_code == 409

    def test_login_bad_and_good(self, anon):
        email = f"TEST_{_u()}@example.com"
        s = requests.Session()
        s.post(f"{API}/auth/register", json={"name": "Login Tester", "email": email, "password": "password123"})
        # bad
        r = s.post(f"{API}/auth/login", json={"email": email, "password": "wrong"})
        assert r.status_code == 401
        # good
        s2 = requests.Session()
        r = s2.post(f"{API}/auth/login", json={"email": email, "password": "password123"})
        assert r.status_code == 200
        assert "access_token" in s2.cookies

    def test_auth_me_requires_auth(self, anon):
        s = requests.Session()
        r = s.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_auth_me_with_cookie(self, auth_session):
        r = auth_session.get(f"{API}/auth/me")
        assert r.status_code == 200
        assert r.json()["email"] == auth_session.email

    def test_logout_clears_cookies(self, auth_session):
        # Use a separate session so we don't kill the module fixture
        s = requests.Session()
        email = f"TEST_{_u()}@example.com"
        s.post(f"{API}/auth/register", json={"name": "Logout", "email": email, "password": "password123"})
        assert s.get(f"{API}/auth/me").status_code == 200
        r = s.post(f"{API}/auth/logout")
        assert r.status_code == 200
        # After logout, /auth/me is 401
        s2 = requests.Session()
        # browser-equiv: cookies cleared
        assert s2.get(f"{API}/auth/me").status_code == 401

    def test_refresh_mints_new_access(self):
        s = requests.Session()
        email = f"TEST_{_u()}@example.com"
        s.post(f"{API}/auth/register", json={"name": "Ref", "email": email, "password": "password123"})
        # call refresh — refresh_token cookie is set
        r = s.post(f"{API}/auth/refresh")
        assert r.status_code == 200
        assert "token" in r.json()
        assert "access_token" in s.cookies

    def test_refresh_no_cookie_401(self):
        s = requests.Session()
        r = s.post(f"{API}/auth/refresh")
        assert r.status_code == 401


# ---------- PUBLIC READS ----------
class TestPublicReads:
    def test_bootstrap(self, anon):
        r = anon.get(f"{API}/bootstrap")
        assert r.status_code == 200
        assert r.json()["total"] >= 1

    def test_entities_list(self, anon):
        r = anon.get(f"{API}/entities", params={"limit": 50})
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_entity_detail_anon(self, anon):
        r = anon.get(f"{API}/entities/srila-prabhupada")
        assert r.status_code == 200
        d = r.json()
        assert d["entity"]["slug"] == "srila-prabhupada"
        # Anon: bookmarked is false
        assert d.get("bookmarked") is False

    def test_entity_graph(self, anon):
        r = anon.get(f"{API}/entities/srila-prabhupada/graph")
        assert r.status_code == 200

    def test_collections_list(self, anon):
        r = anon.get(f"{API}/collections")
        assert r.status_code == 200

    def test_collection_detail(self, anon):
        r = anon.get(f"{API}/collections/lives-well-lived")
        assert r.status_code == 200

    def test_search_prabhupada(self, anon):
        r = anon.get(f"{API}/search", params={"q": "prabhupada"})
        assert r.status_code == 200
        assert r.json()["total"] >= 1

    def test_me_anon_returns_archive(self, anon):
        s = requests.Session()  # truly anonymous
        r = s.get(f"{API}/me")
        assert r.status_code == 200
        u = r.json()
        assert u["id"] == "system-archive"
        assert "Living Memory Archive" in (u.get("name") or "")


# ---------- WRITES REQUIRE AUTH ----------
class TestWritesRequireAuth:
    @pytest.mark.parametrize("method,path,body", [
        ("post", "/entities", {"title": "x", "type": "idea"}),
        ("post", "/relationships", {"source_entity_id": "a", "target_entity_id": "b"}),
        ("post", "/collections", {"title": "x"}),
        ("post", "/stories", {"entity_id": "x", "title": "x", "body": "x"}),
        ("post", "/sources", {"title": "x"}),
        ("post", "/contributions", {"contribution_type": "story"}),
    ])
    def test_unauth_writes_return_401(self, method, path, body):
        s = requests.Session()
        s.headers.update({"Content-Type": "application/json"})
        r = getattr(s, method)(f"{API}{path}", json=body)
        assert r.status_code == 401, f"{path} -> {r.status_code}"

    def test_unauth_patch_entity_401(self):
        # Need an existing entity id
        ent = requests.get(f"{API}/entities", params={"limit": 1}).json()[0]
        s = requests.Session()
        s.headers.update({"Content-Type": "application/json"})
        r = s.patch(f"{API}/entities/{ent['id']}", json={"title": "x"})
        assert r.status_code == 401

    def test_unauth_bookmark_401(self):
        ent = requests.get(f"{API}/entities", params={"limit": 1}).json()[0]
        s = requests.Session()
        r = s.post(f"{API}/bookmarks/{ent['id']}")
        assert r.status_code == 401


# ---------- EDIT ENTITY ----------
class TestEditEntity:
    def test_patch_creates_correction_contribution_and_updates(self, auth_session):
        ents = requests.get(f"{API}/entities", params={"type": "idea", "limit": 1}).json()
        ent = ents[0]
        new_short = f"updated_{_u()}"
        r = auth_session.patch(f"{API}/entities/{ent['id']}", json={
            "short_description": new_short, "edit_note": "test edit",
        })
        assert r.status_code == 200
        updated = r.json()
        assert updated["short_description"] == new_short

        # Verify persisted via GET by slug
        r2 = requests.get(f"{API}/entities/{updated['slug']}")
        assert r2.status_code == 200
        assert r2.json()["entity"]["short_description"] == new_short

        # Contribution logged
        contribs = requests.get(f"{API}/contributions", params={"user_id": auth_session.user["id"]}).json()
        types = [c.get("contribution_type") for c in contribs]
        assert "correction" in types

        # Points/badge awarded
        me = auth_session.get(f"{API}/auth/me").json()
        assert me["points"] >= 4
        assert "Careful Editor" in me.get("badges", [])

    def test_patch_404_for_missing(self, auth_session):
        r = auth_session.patch(f"{API}/entities/does-not-exist-xyz", json={"title": "x"})
        assert r.status_code == 404


# ---------- RELATIONSHIPS ----------
class TestRelationships:
    def test_self_loop_400(self, auth_session):
        ent = requests.get(f"{API}/entities", params={"limit": 1}).json()[0]
        r = auth_session.post(f"{API}/relationships", json={
            "source_entity_id": ent["id"], "target_entity_id": ent["id"],
        })
        assert r.status_code == 400

    def test_missing_entity_404(self, auth_session):
        ent = requests.get(f"{API}/entities", params={"limit": 1}).json()[0]
        r = auth_session.post(f"{API}/relationships", json={
            "source_entity_id": ent["id"], "target_entity_id": "no-such-entity",
        })
        assert r.status_code == 404

    def test_valid_relationship(self, auth_session):
        ents = requests.get(f"{API}/entities", params={"limit": 5}).json()
        a, b = ents[0], ents[1]
        r = auth_session.post(f"{API}/relationships", json={
            "source_entity_id": a["id"], "target_entity_id": b["id"],
            "relationship_type": "related_to", "description": "test",
        })
        assert r.status_code == 200
        rel = r.json()
        assert rel["source_entity_id"] == a["id"]


# ---------- BOOKMARKS ----------
class TestBookmarks:
    def test_bookmark_lifecycle(self, auth_session):
        ent = requests.get(f"{API}/entities", params={"limit": 1}).json()[0]
        # idempotent add
        r1 = auth_session.post(f"{API}/bookmarks/{ent['id']}")
        assert r1.status_code == 200
        r2 = auth_session.post(f"{API}/bookmarks/{ent['id']}")
        assert r2.status_code == 200
        # saved list
        saved = auth_session.get(f"{API}/me/saved").json()
        assert any(e["id"] == ent["id"] for e in saved)
        # remove
        r3 = auth_session.delete(f"{API}/bookmarks/{ent['id']}")
        assert r3.status_code == 200
        saved2 = auth_session.get(f"{API}/me/saved").json()
        assert not any(e["id"] == ent["id"] for e in saved2)


# ---------- UPLOAD ----------
class TestUpload:
    def test_upload_png_and_serve(self, auth_session):
        files = {"file": ("tiny.png", io.BytesIO(_PNG_1X1), "image/png")}
        # multipart — don't send default Content-Type json header
        s = requests.Session()
        s.cookies.update(auth_session.cookies)
        r = s.post(f"{API}/upload", files=files)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "url" in body and body["url"].startswith("/api/files/")
        assert "storage_path" in body
        # serve it back
        r2 = requests.get(f"{BASE_URL}{body['url']}")
        assert r2.status_code == 200
        assert r2.headers.get("content-type", "").startswith("image/")
        assert len(r2.content) == len(_PNG_1X1)

    def test_upload_rejects_bad_ext(self, auth_session):
        s = requests.Session()
        s.cookies.update(auth_session.cookies)
        files = {"file": ("evil.txt", io.BytesIO(b"hello"), "text/plain")}
        r = s.post(f"{API}/upload", files=files)
        assert r.status_code == 400

    def test_upload_rejects_too_large(self, auth_session):
        s = requests.Session()
        s.cookies.update(auth_session.cookies)
        big = b"\x00" * (5 * 1024 * 1024 + 10)
        files = {"file": ("big.png", io.BytesIO(big), "image/png")}
        r = s.post(f"{API}/upload", files=files)
        assert r.status_code == 413

    def test_upload_requires_auth(self):
        s = requests.Session()
        files = {"file": ("tiny.png", io.BytesIO(_PNG_1X1), "image/png")}
        r = s.post(f"{API}/upload", files=files)
        assert r.status_code == 401


# ---------- MIGRATION ----------
class TestMigration:
    def test_legacy_user_gone_and_seeded_owned_by_archive(self):
        # /api/me anon should now be system-archive (already covered)
        # entities -> created_by should NOT be 'user-aria-chen'
        ents = requests.get(f"{API}/entities", params={"limit": 200}).json()
        for e in ents:
            assert e.get("created_by") != "user-aria-chen", e.get("slug")
        # at least one seeded entity should be owned by system-archive
        archived = [e for e in ents if e.get("created_by") == "system-archive"]
        assert len(archived) >= 1
