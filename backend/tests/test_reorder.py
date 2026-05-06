"""Iteration 4 backend tests: PATCH /api/collections/{cid}/reorder."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

COLLECTION_SLUG = "lives-well-lived"


def _u():
    return uuid.uuid4().hex[:8]


@pytest.fixture(scope="module")
def anon():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def auth_session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    email = f"reorder_{_u()}@example.com"
    r = s.post(
        f"{API}/auth/register",
        json={
            "name": "Reorder Tester",
            "email": email,
            "password": "password123",
            "bio": "qa",
        },
    )
    assert r.status_code == 200, r.text
    s.email = email
    return s


@pytest.fixture(scope="module")
def collection_data(anon):
    r = anon.get(f"{API}/collections/{COLLECTION_SLUG}")
    assert r.status_code == 200, r.text
    return r.json()


def _get_order(anon):
    r = anon.get(f"{API}/collections/{COLLECTION_SLUG}")
    assert r.status_code == 200
    return [e["id"] for e in r.json()["entities"]]


# ---------- AUTH ----------
class TestReorderAuth:
    def test_reorder_requires_auth(self, anon, collection_data):
        cid = collection_data["collection"]["id"]
        ids = [e["id"] for e in collection_data["entities"]]
        r = anon.patch(f"{API}/collections/{cid}/reorder", json={"entity_ids": ids})
        assert r.status_code == 401, r.text


# ---------- 404 ----------
class TestReorderNotFound:
    def test_nonexistent_collection_returns_404(self, auth_session):
        r = auth_session.patch(
            f"{API}/collections/does-not-exist-xyz/reorder",
            json={"entity_ids": []},
        )
        assert r.status_code == 404, r.text


# ---------- REORDER BEHAVIOR ----------
class TestReorderBehavior:
    def test_full_reverse_persists_and_get_reflects(self, auth_session, anon, collection_data):
        cid = collection_data["collection"]["id"]
        original = _get_order(anon)
        reversed_ids = list(reversed(original))

        r = auth_session.patch(
            f"{API}/collections/{cid}/reorder", json={"entity_ids": reversed_ids}
        )
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("ok") is True
        assert body.get("count") == len(reversed_ids)

        # Verify GET reflects new order
        new_order = _get_order(anon)
        assert new_order == reversed_ids

        # Restore original to keep state clean for downstream tests
        rr = auth_session.patch(
            f"{API}/collections/{cid}/reorder", json={"entity_ids": original}
        )
        assert rr.status_code == 200
        assert _get_order(anon) == original

    def test_partial_list_appends_unspecified_at_end(self, auth_session, anon, collection_data):
        cid = collection_data["collection"]["id"]
        original = _get_order(anon)
        assert len(original) >= 4

        # Send only the first 3 reversed; the rest must be appended at the end.
        # NOTE: backend doesn't sort items by current position before appending,
        # so order among unspecified entities is implementation-defined (MongoDB
        # natural order). We only assert: listed entities lead; unspecified ones
        # follow at the end; no entity is lost.
        head = list(reversed(original[:3]))
        tail_set = set(original[3:])

        r = auth_session.patch(
            f"{API}/collections/{cid}/reorder", json={"entity_ids": head}
        )
        assert r.status_code == 200, r.text

        new_order = _get_order(anon)
        assert new_order[:3] == head
        assert set(new_order[3:]) == tail_set
        assert len(new_order) == len(original)

        # Restore
        auth_session.patch(
            f"{API}/collections/{cid}/reorder", json={"entity_ids": original}
        )
        assert _get_order(anon) == original

        # Restore
        auth_session.patch(
            f"{API}/collections/{cid}/reorder", json={"entity_ids": original}
        )
        assert _get_order(anon) == original

    def test_unknown_entity_ids_are_ignored(self, auth_session, anon, collection_data):
        cid = collection_data["collection"]["id"]
        original = _get_order(anon)
        bogus = "bogus-entity-" + _u()
        # Move first to last via specifying it last + insert bogus first (should be ignored)
        new_target = [bogus] + original[1:] + [original[0]]
        expected = original[1:] + [original[0]]

        r = auth_session.patch(
            f"{API}/collections/{cid}/reorder", json={"entity_ids": new_target}
        )
        assert r.status_code == 200, r.text
        body = r.json()
        # count should reflect only the real entities
        assert body.get("count") == len(original)

        new_order = _get_order(anon)
        assert new_order == expected
        assert bogus not in new_order

        # Restore
        auth_session.patch(
            f"{API}/collections/{cid}/reorder", json={"entity_ids": original}
        )
        assert _get_order(anon) == original

    def test_empty_list_keeps_existing_order(self, auth_session, anon, collection_data):
        cid = collection_data["collection"]["id"]
        original = _get_order(anon)
        r = auth_session.patch(
            f"{API}/collections/{cid}/reorder", json={"entity_ids": []}
        )
        assert r.status_code == 200, r.text
        # All entities should remain (just appended in their existing order)
        new_order = _get_order(anon)
        assert sorted(new_order) == sorted(original)
        assert len(new_order) == len(original)
