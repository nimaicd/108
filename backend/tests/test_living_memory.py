"""End-to-end backend tests for Living Memory API."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://knowledge-garden-1.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def s():
    sess = requests.Session()
    sess.headers.update({"Content-Type": "application/json"})
    return sess


# ---------- Bootstrap / Me ----------
class TestBootstrap:
    def test_bootstrap_shape(self, s):
        r = s.get(f"{API}/bootstrap")
        assert r.status_code == 200
        d = r.json()
        assert d["total"] >= 50
        assert d["counts"]["person"] >= 10
        assert d["counts"]["place"] >= 10
        assert d["counts"]["book"] >= 10
        assert d["featured_slug"]
        assert "person" in d["entity_types"]
        assert "verified" in d["confidence_levels"]

    def test_me(self, s):
        r = s.get(f"{API}/me")
        assert r.status_code == 200
        u = r.json()
        assert u["id"] == "user-aria-chen"
        assert u["name"] == "Aria Chen"
        assert isinstance(u["points"], int)
        assert isinstance(u["badges"], list)


# ---------- Entities ----------
class TestEntities:
    def test_list_all(self, s):
        r = s.get(f"{API}/entities", params={"limit": 200})
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) >= 50

    def test_filter_person(self, s):
        r = s.get(f"{API}/entities", params={"type": "person", "limit": 200})
        assert r.status_code == 200
        data = r.json()
        assert len(data) >= 10
        assert all(e["type"] == "person" for e in data)

    def test_entity_detail(self, s):
        r = s.get(f"{API}/entities/srila-prabhupada")
        assert r.status_code == 200
        d = r.json()
        assert d["entity"]["slug"] == "srila-prabhupada"
        assert isinstance(d["related_by_type"], dict)
        assert "person" in d["related_by_type"]
        assert "stories" in d and isinstance(d["stories"], list)
        assert "sources" in d and isinstance(d["sources"], list)
        assert "collections" in d and isinstance(d["collections"], list)
        assert "timeline" in d and isinstance(d["timeline"], list)

    def test_entity_graph(self, s):
        r = s.get(f"{API}/entities/srila-prabhupada/graph", params={"limit": 48})
        assert r.status_code == 200
        d = r.json()
        assert d["focus"]["slug"] == "srila-prabhupada"
        assert len(d["related"]) <= 48
        assert len(d["related"]) >= 10
        assert isinstance(d["relationships"], list)

    def test_entity_not_found(self, s):
        r = s.get(f"{API}/entities/this-does-not-exist-xyz")
        assert r.status_code == 404

    def test_create_entity_awards_points(self, s):
        before = s.get(f"{API}/me").json()
        payload = {
            "title": f"TEST_Entity_{uuid.uuid4().hex[:6]}",
            "type": "idea",
            "short_description": "t",
            "long_description": "t",
            "confidence_level": "likely",
            "tags": ["test"],
        }
        r = s.post(f"{API}/entities", json=payload)
        assert r.status_code == 200
        created = r.json()
        assert created["title"] == payload["title"]
        assert created["slug"].startswith("test-entity-") or "test" in created["slug"].lower()
        # verify persistence
        r2 = s.get(f"{API}/entities/{created['slug']}")
        assert r2.status_code == 200
        # points awarded
        after = s.get(f"{API}/me").json()
        assert after["points"] >= before["points"] + 10
        assert "Context Builder" in after["badges"]


# ---------- Collections ----------
class TestCollections:
    def test_list_collections(self, s):
        r = s.get(f"{API}/collections")
        assert r.status_code == 200
        cols = r.json()
        assert len(cols) >= 8
        for c in cols:
            assert "preview" in c
            assert "item_count" in c
            assert isinstance(c["preview"], list)

    def test_collection_detail(self, s):
        r = s.get(f"{API}/collections/lives-well-lived")
        assert r.status_code == 200
        d = r.json()
        assert d["collection"]["slug"] == "lives-well-lived"
        assert isinstance(d["entities"], list)
        assert len(d["entities"]) >= 1

    def test_create_collection(self, s):
        payload = {"title": f"TEST_Coll_{uuid.uuid4().hex[:6]}", "description": "t"}
        r = s.post(f"{API}/collections", json=payload)
        assert r.status_code == 200
        c = r.json()
        assert c["title"] == payload["title"]
        r2 = s.get(f"{API}/collections/{c['slug']}")
        assert r2.status_code == 200


# ---------- Stories / Sources / Contributions ----------
class TestContributions:
    def test_create_story(self, s):
        ent = s.get(f"{API}/entities", params={"type": "person", "limit": 1}).json()[0]
        before = s.get(f"{API}/me").json()
        payload = {"entity_id": ent["id"], "title": "TEST_story", "body": "my memory"}
        r = s.post(f"{API}/stories", json=payload)
        assert r.status_code == 200
        st = r.json()
        assert st["entity_id"] == ent["id"]
        after = s.get(f"{API}/me").json()
        assert after["points"] >= before["points"] + 7
        assert "Memory Keeper" in after["badges"]

    def test_create_source(self, s):
        ent = s.get(f"{API}/entities", params={"type": "book", "limit": 1}).json()[0]
        payload = {"title": "TEST_source", "url": "https://example.com", "entity_id": ent["id"]}
        r = s.post(f"{API}/sources", json=payload)
        assert r.status_code == 200
        src = r.json()
        assert src["title"] == payload["title"]
        # verify appears in entity's sources
        r2 = s.get(f"{API}/sources", params={"entity_id": ent["id"]})
        assert r2.status_code == 200
        assert any(x["id"] == src["id"] for x in r2.json())

    def test_create_contribution(self, s):
        payload = {"contribution_type": "story", "title": "TEST_contrib", "body": "body"}
        r = s.post(f"{API}/contributions", json=payload)
        assert r.status_code == 200
        c = r.json()
        assert c["status"] == "unverified"
        assert c["user_id"] == "user-aria-chen"

    def test_list_contributions_sorted(self, s):
        r = s.get(f"{API}/contributions")
        assert r.status_code == 200
        items = r.json()
        assert isinstance(items, list)
        # sort newest first
        dates = [x.get("created_at", "") for x in items]
        assert dates == sorted(dates, reverse=True)


# ---------- Search ----------
class TestSearch:
    def test_search_prabhupada(self, s):
        r = s.get(f"{API}/search", params={"q": "prabhupada"})
        assert r.status_code == 200
        d = r.json()
        assert d["total"] >= 1
        assert "grouped" in d
        assert "collections" in d

    def test_search_silent_spring(self, s):
        r = s.get(f"{API}/search", params={"q": "silent spring"})
        assert r.status_code == 200
        d = r.json()
        books = d["grouped"].get("book", [])
        assert any("silent spring" in b["title"].lower() for b in books)
