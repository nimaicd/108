"""Living Memory — a public memory & knowledge-graph API."""
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

from fastapi import FastAPI, APIRouter, HTTPException, Query, Depends, Response, UploadFile, File, Request
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import re
import io
import uuid
import logging
import unicodedata
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone

from seed_data import SEED
from auth import (
    hash_password, verify_password, is_valid_email,
    create_access_token, create_refresh_token,
    set_auth_cookies, clear_auth_cookies,
    make_get_current_user, make_get_optional_user,
)
from storage_service import (
    init_storage, put_object, get_object, upload_path_for,
    MIME_BY_EXT, ALLOWED_IMAGE_EXTS, MAX_UPLOAD_BYTES,
)


mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI(title="Living Memory API")
api = APIRouter(prefix="/api")

ENTITY_TYPES = [
    "person", "place", "book", "event",
    "object", "idea", "story", "source", "collection",
]
CONFIDENCE_LEVELS = [
    "verified", "likely", "oral_testimony",
    "disputed", "personal_reflection", "unknown",
]

SYSTEM_USER_ID = "system-archive"
LEGACY_MOCK_USER_ID = "user-aria-chen"

get_current_user = make_get_current_user(db)
get_optional_user = make_get_optional_user(db)


# -------------------------- Helpers --------------------------

def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s[:80]


def fold(text: str) -> str:
    if not text:
        return ""
    nfkd = unicodedata.normalize("NFKD", text)
    return "".join(c for c in nfkd if not unicodedata.combining(c)).lower()


def entity_search_text(e: dict) -> str:
    parts = [
        e.get("title", ""),
        e.get("short_description", ""),
        e.get("long_description", ""),
        " ".join(e.get("tags", []) or []),
        e.get("type", ""),
    ]
    return fold(" ".join(p for p in parts if p))


def public_user(u: dict) -> dict:
    if not u:
        return None
    return {
        "id": u["id"],
        "name": u.get("name"),
        "email": u.get("email"),
        "avatar_url": u.get("avatar_url"),
        "bio": u.get("bio", ""),
        "points": u.get("points", 0),
        "badges": u.get("badges", []),
        "created_at": u.get("created_at"),
    }


# -------------------------- Models --------------------------

class Entity(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    title: str
    slug: str
    type: str
    short_description: str = ""
    long_description: str = ""
    image_url: Optional[str] = None
    gradient: Optional[List[str]] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    confidence_level: str = "likely"
    tags: List[str] = []
    created_by: Optional[str] = None
    created_at: str = Field(default_factory=now_iso)
    updated_at: str = Field(default_factory=now_iso)


class EntityCreate(BaseModel):
    title: str
    type: str
    short_description: str = ""
    long_description: str = ""
    image_url: Optional[str] = None
    gradient: Optional[List[str]] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    confidence_level: str = "likely"
    tags: List[str] = []


class EntityPatch(BaseModel):
    title: Optional[str] = None
    short_description: Optional[str] = None
    long_description: Optional[str] = None
    image_url: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    confidence_level: Optional[str] = None
    tags: Optional[List[str]] = None
    edit_note: Optional[str] = ""


class Relationship(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    source_entity_id: str
    target_entity_id: str
    relationship_type: str = "related_to"
    description: str = ""
    confidence_level: str = "likely"
    created_by: Optional[str] = None
    created_at: str = Field(default_factory=now_iso)


class RelationshipCreate(BaseModel):
    source_entity_id: str
    target_entity_id: str
    relationship_type: str = "related_to"
    description: str = ""
    confidence_level: str = "likely"


class Source(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    title: str
    url: Optional[str] = None
    citation_text: str = ""
    source_type: str = "article"
    author: Optional[str] = None
    publication_date: Optional[str] = None
    reliability_level: str = "likely"
    created_by: Optional[str] = None
    created_at: str = Field(default_factory=now_iso)


class EntitySource(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    entity_id: str
    source_id: str
    note: str = ""
    created_at: str = Field(default_factory=now_iso)


class Story(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    entity_id: str
    title: str
    body: str
    story_type: str = "reflection"
    confidence_level: str = "personal_reflection"
    source_id: Optional[str] = None
    created_by: Optional[str] = None
    created_at: str = Field(default_factory=now_iso)


class Collection(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    title: str
    slug: str
    description: str = ""
    image_url: Optional[str] = None
    gradient: Optional[List[str]] = None
    created_by: Optional[str] = None
    created_at: str = Field(default_factory=now_iso)


class CollectionItem(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    collection_id: str
    entity_id: str
    note: str = ""
    position: int = 0
    created_at: str = Field(default_factory=now_iso)


class Contribution(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    user_id: str
    contribution_type: str
    entity_id: Optional[str] = None
    title: str = ""
    body: str = ""
    source_url: Optional[str] = None
    confidence_level: str = "unknown"
    status: str = "unverified"
    created_at: str = Field(default_factory=now_iso)


class RegisterIn(BaseModel):
    name: str
    email: str
    password: str
    bio: str = ""


class LoginIn(BaseModel):
    email: str
    password: str


# -------------------------- Db helpers --------------------------

async def strip(coll: str, filter_: Dict = None, limit: int = 1000, projection: Dict = None) -> List[Dict]:
    proj = {"_id": 0}
    if projection:
        proj.update(projection)
    cur = db[coll].find(filter_ or {}, proj).limit(limit)
    return await cur.to_list(length=limit)


async def fetch_entity_by_slug(slug: str) -> Optional[Dict]:
    return await db.entities.find_one({"slug": slug}, {"_id": 0, "search_text": 0})


async def fetch_entity_by_id(eid: str) -> Optional[Dict]:
    return await db.entities.find_one({"id": eid}, {"_id": 0, "search_text": 0})


async def award_points(user_id: str, points: int, badge: Optional[str] = None):
    if not user_id or user_id == SYSTEM_USER_ID:
        return
    update: Dict[str, Any] = {"$inc": {"points": points}}
    if badge:
        update["$addToSet"] = {"badges": badge}
    await db.users.update_one({"id": user_id}, update)


# -------------------------- Seeding & migration --------------------------

async def ensure_seed():
    existing = await db.entities.count_documents({})
    if existing > 0:
        return
    logger.info("Seeding Living Memory database...")

    await db.users.insert_one({
        "id": SYSTEM_USER_ID,
        "name": "Living Memory Archive",
        "email": "archive@livingmemory.app",
        "avatar_url": None,
        "bio": "The keeper of this living library. New entries are welcomed.",
        "points": 0,
        "badges": [],
        "is_system": True,
        "created_at": now_iso(),
    })

    entity_by_key: Dict[str, Dict] = {}
    for item in SEED["entities"]:
        e = Entity(
            title=item["title"],
            slug=slugify(item.get("slug") or item["title"]),
            type=item["type"],
            short_description=item.get("short", ""),
            long_description=item.get("long", ""),
            image_url=item.get("image"),
            gradient=item.get("gradient"),
            start_date=item.get("start"),
            end_date=item.get("end"),
            confidence_level=item.get("confidence", "likely"),
            tags=item.get("tags", []),
            created_by=SYSTEM_USER_ID,
        )
        doc = e.model_dump()
        doc["search_text"] = entity_search_text(doc)
        await db.entities.insert_one(doc)
        entity_by_key[item["key"]] = doc

    for s_key, t_key, rtype, desc in SEED["relationships"]:
        src = entity_by_key.get(s_key)
        tgt = entity_by_key.get(t_key)
        if not src or not tgt:
            continue
        r = Relationship(
            source_entity_id=src["id"], target_entity_id=tgt["id"],
            relationship_type=rtype, description=desc,
            created_by=SYSTEM_USER_ID,
        )
        await db.relationships.insert_one(r.model_dump())

    source_by_key: Dict[str, Dict] = {}
    for item in SEED["sources"]:
        s = Source(
            title=item["title"], url=item.get("url"),
            citation_text=item.get("citation", ""),
            source_type=item.get("source_type", "book"),
            author=item.get("author"),
            publication_date=item.get("publication_date"),
            reliability_level=item.get("reliability", "likely"),
            created_by=SYSTEM_USER_ID,
        )
        doc = s.model_dump()
        await db.sources.insert_one(doc)
        source_by_key[item["key"]] = doc

    for e_key, s_key, note in SEED["entity_sources"]:
        e = entity_by_key.get(e_key)
        s = source_by_key.get(s_key)
        if not e or not s:
            continue
        await db.entity_sources.insert_one(
            EntitySource(entity_id=e["id"], source_id=s["id"], note=note).model_dump()
        )

    for item in SEED["stories"]:
        e = entity_by_key.get(item["entity"])
        if not e:
            continue
        await db.stories.insert_one(
            Story(
                entity_id=e["id"], title=item["title"], body=item["body"],
                story_type=item.get("story_type", "reflection"),
                confidence_level=item.get("confidence", "personal_reflection"),
                created_by=SYSTEM_USER_ID,
            ).model_dump()
        )

    for item in SEED["collections"]:
        c = Collection(
            title=item["title"], slug=slugify(item["title"]),
            description=item.get("description", ""),
            image_url=item.get("image"), gradient=item.get("gradient"),
            created_by=SYSTEM_USER_ID,
        )
        doc = c.model_dump()
        await db.collections.insert_one(doc)
        for pos, e_key in enumerate(item.get("items", [])):
            e = entity_by_key.get(e_key)
            if not e:
                continue
            await db.collection_items.insert_one(
                CollectionItem(collection_id=doc["id"], entity_id=e["id"], position=pos).model_dump()
            )

    logger.info("Seed complete: %d entities", len(entity_by_key))


async def migrate_legacy_user():
    """Rename legacy 'Aria Chen' mock user → system archive, update created_by everywhere."""
    legacy = await db.users.find_one({"id": LEGACY_MOCK_USER_ID})
    if not legacy:
        return
    # Make sure system user exists
    sys = await db.users.find_one({"id": SYSTEM_USER_ID})
    if not sys:
        await db.users.insert_one({
            "id": SYSTEM_USER_ID, "name": "Living Memory Archive",
            "email": "archive@livingmemory.app",
            "avatar_url": None, "bio": "The keeper of this living library.",
            "points": 0, "badges": [], "is_system": True,
            "created_at": now_iso(),
        })
    # Reassign all created_by/user_id references
    for coll in ["entities", "relationships", "sources", "entity_sources",
                 "stories", "collections", "collection_items"]:
        await db[coll].update_many({"created_by": LEGACY_MOCK_USER_ID},
                                   {"$set": {"created_by": SYSTEM_USER_ID}})
    await db.contributions.update_many({"user_id": LEGACY_MOCK_USER_ID},
                                       {"$set": {"user_id": SYSTEM_USER_ID}})
    await db.users.delete_one({"id": LEGACY_MOCK_USER_ID})
    logger.info("Migrated legacy user → system-archive")


async def ensure_indexes():
    await db.users.create_index("email", unique=True, sparse=True)
    await db.users.create_index("id", unique=True)
    await db.entities.create_index("slug", unique=True)
    await db.bookmarks.create_index([("user_id", 1), ("entity_id", 1)], unique=True)


# -------------------------- Auth routes --------------------------

@api.post("/auth/register")
async def register(payload: RegisterIn, response: Response):
    name = payload.name.strip()
    email = payload.email.strip().lower()
    if not name:
        raise HTTPException(400, "Name is required")
    if not is_valid_email(email):
        raise HTTPException(400, "A valid email is required")
    if len(payload.password) < 6:
        raise HTTPException(400, "Password must be at least 6 characters")
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(409, "An account with that email already exists")

    uid = new_id()
    user_doc = {
        "id": uid, "name": name, "email": email,
        "password_hash": hash_password(payload.password),
        "avatar_url": None, "bio": payload.bio.strip(),
        "points": 0, "badges": [], "is_system": False,
        "created_at": now_iso(),
    }
    await db.users.insert_one(user_doc)

    access = create_access_token(uid, email)
    refresh = create_refresh_token(uid)
    set_auth_cookies(response, access, refresh)
    return {"user": public_user(user_doc), "token": access}


@api.post("/auth/login")
async def login(payload: LoginIn, response: Response):
    email = (payload.email or "").strip().lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(401, "Email or password is incorrect")
    uid = user["id"]
    access = create_access_token(uid, email)
    refresh = create_refresh_token(uid)
    set_auth_cookies(response, access, refresh)
    return {"user": public_user(user), "token": access}


@api.post("/auth/logout")
async def logout(response: Response):
    clear_auth_cookies(response)
    return {"ok": True}


@api.get("/auth/me")
async def auth_me(user=Depends(get_current_user)):
    return public_user(user)


@api.post("/auth/refresh")
async def refresh_token(request: Request, response: Response):
    tok = request.cookies.get("refresh_token")
    if not tok:
        raise HTTPException(401, "No refresh token")
    import jwt as _jwt
    try:
        payload = _jwt.decode(tok, os.environ["JWT_SECRET"], algorithms=["HS256"])
        if payload.get("type") != "refresh":
            raise HTTPException(401, "Invalid token type")
    except _jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid refresh token")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(401, "User not found")
    access = create_access_token(user["id"], user["email"])
    new_refresh = create_refresh_token(user["id"])
    set_auth_cookies(response, access, new_refresh)
    return {"user": public_user(user), "token": access}


# -------------------------- Public reads --------------------------

@api.get("/")
async def root():
    return {"app": "Living Memory", "status": "ok"}


@api.get("/me")
async def me_or_archive(user=Depends(get_optional_user)):
    """Public-facing 'whoami': returns the signed-in user, or the system archive as a graceful fallback."""
    if user:
        return public_user(user)
    sys = await db.users.find_one({"id": SYSTEM_USER_ID}, {"_id": 0, "password_hash": 0})
    return public_user(sys) if sys else None


@api.get("/bootstrap")
async def bootstrap():
    total = await db.entities.count_documents({})
    counts = {t: await db.entities.count_documents({"type": t}) for t in ENTITY_TYPES}
    featured = await db.entities.find_one({"slug": "srila-prabhupada"}, {"_id": 0, "search_text": 0})
    if not featured:
        featured = await db.entities.find_one({"type": "person"}, {"_id": 0, "search_text": 0})
    return {
        "total": total, "counts": counts,
        "featured_slug": featured["slug"] if featured else None,
        "entity_types": ENTITY_TYPES,
        "confidence_levels": CONFIDENCE_LEVELS,
    }


@api.get("/entities")
async def list_entities(type: Optional[str] = None, q: Optional[str] = None, limit: int = 200):
    filt: Dict[str, Any] = {}
    if type and type != "all":
        filt["type"] = type
    if q:
        filt["search_text"] = {"$regex": re.escape(fold(q)), "$options": "i"}
    return await db.entities.find(filt, {"_id": 0, "search_text": 0}).limit(limit).to_list(length=limit)


@api.get("/entities/{slug}")
async def get_entity(slug: str, user=Depends(get_optional_user)):
    e = await fetch_entity_by_slug(slug)
    if not e:
        raise HTTPException(404, "Entity not found")

    rels = await strip("relationships", {
        "$or": [{"source_entity_id": e["id"]}, {"target_entity_id": e["id"]}]
    })
    related_ids = list({
        (r["target_entity_id"] if r["source_entity_id"] == e["id"] else r["source_entity_id"])
        for r in rels
    })
    related_entities = await db.entities.find(
        {"id": {"$in": related_ids}}, {"_id": 0, "search_text": 0}
    ).to_list(length=500)
    related_by_type: Dict[str, List] = {t: [] for t in ENTITY_TYPES}
    for r in related_entities:
        related_by_type.setdefault(r["type"], []).append(r)

    stories = await strip("stories", {"entity_id": e["id"]})
    es_links = await strip("entity_sources", {"entity_id": e["id"]})
    sources = await strip("sources", {"id": {"$in": [x["source_id"] for x in es_links]}})
    ci = await strip("collection_items", {"entity_id": e["id"]})
    collections = await strip("collections", {"id": {"$in": [c["collection_id"] for c in ci]}})

    timeline = sorted(
        [r for r in related_entities if r["type"] == "event" and r.get("start_date")],
        key=lambda x: x.get("start_date") or ""
    )

    bookmarked = False
    if user:
        bookmarked = await db.bookmarks.find_one({"user_id": user["id"], "entity_id": e["id"]}) is not None

    return {
        "entity": e, "related_by_type": related_by_type,
        "related": related_entities, "relationships": rels,
        "stories": stories, "sources": sources, "collections": collections,
        "timeline": timeline, "bookmarked": bookmarked,
    }


@api.get("/entities/{slug}/graph")
async def entity_graph(slug: str, limit: int = 48):
    focus = await fetch_entity_by_slug(slug)
    if not focus:
        raise HTTPException(404, "Entity not found")
    rels = await strip("relationships", {
        "$or": [{"source_entity_id": focus["id"]}, {"target_entity_id": focus["id"]}]
    })
    related_ids_ordered: List[str] = []
    seen = set()
    for r in rels:
        other = r["target_entity_id"] if r["source_entity_id"] == focus["id"] else r["source_entity_id"]
        if other not in seen:
            seen.add(other)
            related_ids_ordered.append(other)

    related = await db.entities.find(
        {"id": {"$in": related_ids_ordered}}, {"_id": 0, "search_text": 0}
    ).to_list(length=500)
    by_id = {r["id"]: r for r in related}
    ranked = [by_id[i] for i in related_ids_ordered if i in by_id]

    if len(ranked) < limit:
        existing_ids = {focus["id"], *[r["id"] for r in ranked]}
        fillers = await db.entities.find(
            {"id": {"$nin": list(existing_ids)}, "type": focus["type"]},
            {"_id": 0, "search_text": 0}
        ).limit(limit - len(ranked)).to_list(length=limit)
        ranked.extend(fillers)
    if len(ranked) < limit:
        existing_ids = {focus["id"], *[r["id"] for r in ranked]}
        more = await db.entities.find(
            {"id": {"$nin": list(existing_ids)}}, {"_id": 0, "search_text": 0}
        ).limit(limit - len(ranked)).to_list(length=limit)
        ranked.extend(more)

    return {"focus": focus, "related": ranked[:limit], "relationships": rels}


# -------------------------- Authenticated writes --------------------------

@api.post("/entities", response_model=Entity)
async def create_entity(payload: EntityCreate, user=Depends(get_current_user)):
    e = Entity(
        **payload.model_dump(),
        slug=slugify(payload.title + "-" + uuid.uuid4().hex[:6]),
        created_by=user["id"],
    )
    doc = e.model_dump()
    doc["search_text"] = entity_search_text(doc)
    await db.entities.insert_one(doc)
    await award_points(user["id"], 10, "Context Builder")
    return e


@api.patch("/entities/{eid}")
async def edit_entity(eid: str, payload: EntityPatch, user=Depends(get_current_user)):
    e = await fetch_entity_by_id(eid)
    if not e:
        raise HTTPException(404, "Entity not found")
    updates = {k: v for k, v in payload.model_dump(exclude={"edit_note"}).items() if v is not None}
    if not updates:
        return e
    updates["updated_at"] = now_iso()
    merged = {**e, **updates}
    updates["search_text"] = entity_search_text(merged)
    await db.entities.update_one({"id": eid}, {"$set": updates})

    # Log this edit as a contribution
    note = (payload.edit_note or "").strip() or "Edited entity"
    await db.contributions.insert_one(Contribution(
        user_id=user["id"], contribution_type="correction",
        entity_id=eid, title=f"Edit: {merged['title']}",
        body=note, status="unverified",
    ).model_dump())
    await award_points(user["id"], 4, "Careful Editor")
    return await fetch_entity_by_id(eid)


@api.post("/relationships")
async def create_relationship(payload: RelationshipCreate, user=Depends(get_current_user)):
    if payload.source_entity_id == payload.target_entity_id:
        raise HTTPException(400, "An entity cannot relate to itself")
    src = await fetch_entity_by_id(payload.source_entity_id)
    tgt = await fetch_entity_by_id(payload.target_entity_id)
    if not src or not tgt:
        raise HTTPException(404, "Entity not found")
    r = Relationship(
        source_entity_id=src["id"], target_entity_id=tgt["id"],
        relationship_type=payload.relationship_type or "related_to",
        description=payload.description, confidence_level=payload.confidence_level,
        created_by=user["id"],
    )
    await db.relationships.insert_one(r.model_dump())
    await award_points(user["id"], 6, "Bridge Builder")
    return r


@api.get("/collections")
async def list_collections():
    cols = await strip("collections")
    for c in cols:
        items = await strip("collection_items", {"collection_id": c["id"]}, limit=8)
        eids = [i["entity_id"] for i in items[:4]]
        c["preview"] = await db.entities.find(
            {"id": {"$in": eids}}, {"_id": 0, "search_text": 0}
        ).to_list(length=10)
        c["item_count"] = await db.collection_items.count_documents({"collection_id": c["id"]})
    return cols


@api.get("/collections/{slug}")
async def get_collection(slug: str):
    c = await db.collections.find_one({"slug": slug}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Collection not found")
    items = sorted(await strip("collection_items", {"collection_id": c["id"]}),
                   key=lambda x: x.get("position", 0))
    eids = [i["entity_id"] for i in items]
    entities = await db.entities.find(
        {"id": {"$in": eids}}, {"_id": 0, "search_text": 0}
    ).to_list(length=500)
    order = {eid: i for i, eid in enumerate(eids)}
    entities.sort(key=lambda x: order.get(x["id"], 99999))
    return {"collection": c, "entities": entities, "items": items}


class CollectionCreate(BaseModel):
    title: str
    description: str = ""
    gradient: Optional[List[str]] = None


@api.post("/collections")
async def create_collection(payload: CollectionCreate, user=Depends(get_current_user)):
    c = Collection(
        title=payload.title,
        slug=slugify(payload.title + "-" + uuid.uuid4().hex[:4]),
        description=payload.description, gradient=payload.gradient,
        created_by=user["id"],
    )
    await db.collections.insert_one(c.model_dump())
    await award_points(user["id"], 8, "Community Curator")
    return c


class CollectionItemAdd(BaseModel):
    entity_id: str
    note: str = ""


class CollectionReorder(BaseModel):
    entity_ids: List[str]


@api.post("/collections/{cid}/items")
async def add_collection_item(cid: str, payload: CollectionItemAdd, user=Depends(get_current_user)):
    c = await db.collections.find_one({"id": cid}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Collection not found")
    pos = await db.collection_items.count_documents({"collection_id": cid})
    item = CollectionItem(collection_id=cid, entity_id=payload.entity_id, note=payload.note, position=pos)
    await db.collection_items.insert_one(item.model_dump())
    return item


@api.patch("/collections/{cid}/reorder")
async def reorder_collection(cid: str, payload: CollectionReorder, user=Depends(get_current_user)):
    c = await db.collections.find_one({"id": cid}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Collection not found")
    items = await strip("collection_items", {"collection_id": cid})
    items_by_eid = {i["entity_id"]: i for i in items}
    # Apply new positions only for entities that are actually in this collection;
    # ignore unknown ids; keep any not-listed entities at the end of the list.
    listed = [eid for eid in payload.entity_ids if eid in items_by_eid]
    rest = [i["entity_id"] for i in items if i["entity_id"] not in set(listed)]
    new_order = listed + rest
    for pos, eid in enumerate(new_order):
        item = items_by_eid[eid]
        await db.collection_items.update_one(
            {"id": item["id"]}, {"$set": {"position": pos}}
        )
    return {"ok": True, "count": len(new_order)}


@api.get("/stories")
async def list_stories(entity_id: Optional[str] = None, limit: int = 100):
    f = {"entity_id": entity_id} if entity_id else {}
    return await strip("stories", f, limit=limit)


class StoryCreate(BaseModel):
    entity_id: str
    title: str
    body: str
    story_type: str = "reflection"
    confidence_level: str = "personal_reflection"


@api.post("/stories", response_model=Story)
async def create_story(payload: StoryCreate, user=Depends(get_current_user)):
    s = Story(**payload.model_dump(), created_by=user["id"])
    await db.stories.insert_one(s.model_dump())
    await award_points(user["id"], 7, "Memory Keeper")
    return s


@api.get("/sources")
async def list_sources(entity_id: Optional[str] = None, limit: int = 200):
    if entity_id:
        es = await strip("entity_sources", {"entity_id": entity_id})
        sids = [e["source_id"] for e in es]
        return await strip("sources", {"id": {"$in": sids}}, limit=limit)
    return await strip("sources", limit=limit)


class SourceCreate(BaseModel):
    title: str
    url: Optional[str] = None
    citation_text: str = ""
    source_type: str = "article"
    author: Optional[str] = None
    publication_date: Optional[str] = None
    reliability_level: str = "likely"
    entity_id: Optional[str] = None


@api.post("/sources", response_model=Source)
async def create_source(payload: SourceCreate, user=Depends(get_current_user)):
    s = Source(
        title=payload.title, url=payload.url, citation_text=payload.citation_text,
        source_type=payload.source_type, author=payload.author,
        publication_date=payload.publication_date,
        reliability_level=payload.reliability_level,
        created_by=user["id"],
    )
    await db.sources.insert_one(s.model_dump())
    if payload.entity_id:
        await db.entity_sources.insert_one(EntitySource(
            entity_id=payload.entity_id, source_id=s.id
        ).model_dump())
    await award_points(user["id"], 9, "Source Finder")
    return s


class ContributionCreate(BaseModel):
    contribution_type: str
    title: str = ""
    body: str = ""
    entity_id: Optional[str] = None
    source_url: Optional[str] = None
    confidence_level: str = "unknown"


@api.post("/contributions", response_model=Contribution)
async def create_contribution(payload: ContributionCreate, user=Depends(get_current_user)):
    c = Contribution(
        user_id=user["id"], contribution_type=payload.contribution_type,
        title=payload.title, body=payload.body,
        entity_id=payload.entity_id, source_url=payload.source_url,
        confidence_level=payload.confidence_level, status="unverified",
    )
    await db.contributions.insert_one(c.model_dump())
    await award_points(user["id"], 5, "Careful Editor")
    return c


@api.get("/contributions")
async def list_contributions(user_id: Optional[str] = None, limit: int = 100):
    f = {"user_id": user_id} if user_id else {}
    items = await strip("contributions", f, limit=limit)
    items.sort(key=lambda x: x.get("created_at") or "", reverse=True)
    return items


# -------- Bookmarks (saved entities) --------

@api.post("/bookmarks/{eid}")
async def add_bookmark(eid: str, user=Depends(get_current_user)):
    e = await fetch_entity_by_id(eid)
    if not e:
        raise HTTPException(404, "Entity not found")
    try:
        await db.bookmarks.insert_one({
            "id": new_id(), "user_id": user["id"], "entity_id": eid,
            "created_at": now_iso(),
        })
    except Exception:
        pass  # already bookmarked
    return {"ok": True, "bookmarked": True}


@api.delete("/bookmarks/{eid}")
async def remove_bookmark(eid: str, user=Depends(get_current_user)):
    await db.bookmarks.delete_one({"user_id": user["id"], "entity_id": eid})
    return {"ok": True, "bookmarked": False}


@api.get("/me/saved")
async def my_saved(user=Depends(get_current_user)):
    bms = await strip("bookmarks", {"user_id": user["id"]})
    bms.sort(key=lambda x: x.get("created_at") or "", reverse=True)
    eids = [b["entity_id"] for b in bms]
    entities = await db.entities.find(
        {"id": {"$in": eids}}, {"_id": 0, "search_text": 0}
    ).to_list(length=500)
    order = {eid: i for i, eid in enumerate(eids)}
    entities.sort(key=lambda x: order.get(x["id"], 99999))
    return entities


# -------- Search --------

@api.get("/search")
async def search(q: str = Query(..., min_length=1)):
    folded = re.escape(fold(q))
    entities = await db.entities.find(
        {"search_text": {"$regex": folded, "$options": "i"}},
        {"_id": 0, "search_text": 0},
    ).limit(100).to_list(length=100)
    grouped: Dict[str, List] = {t: [] for t in ENTITY_TYPES}
    for e in entities:
        grouped.setdefault(e["type"], []).append(e)
    plain = {"$regex": re.escape(q), "$options": "i"}
    collections = await strip("collections",
                              {"$or": [{"title": plain}, {"description": plain}]}, limit=50)
    return {"query": q, "grouped": grouped, "collections": collections, "total": len(entities)}


# -------- Uploads --------

@api.post("/upload")
async def upload(file: UploadFile = File(...), user=Depends(get_current_user)):
    ext = (file.filename or "").rsplit(".", 1)[-1].lower() if "." in (file.filename or "") else ""
    if ext not in ALLOWED_IMAGE_EXTS:
        raise HTTPException(400, f"Unsupported file type. Allowed: {sorted(ALLOWED_IMAGE_EXTS)}")
    data = await file.read()
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "File too large (max 5 MB)")
    content_type = MIME_BY_EXT.get(ext, file.content_type or "application/octet-stream")
    path = upload_path_for(user["id"], ext)
    try:
        result = put_object(path, data, content_type)
    except Exception as e:
        logger.exception("Upload failed: %s", e)
        raise HTTPException(502, "Upload service unavailable")

    canonical = result.get("path", path)
    rec = {
        "id": new_id(),
        "owner_id": user["id"],
        "storage_path": canonical,
        "original_filename": file.filename,
        "content_type": content_type,
        "size": len(data),
        "is_deleted": False,
        "created_at": now_iso(),
    }
    await db.files.insert_one(rec)
    return {
        "id": rec["id"],
        "url": f"/api/files/{canonical}",
        "storage_path": canonical,
        "size": len(data),
    }


@api.get("/files/{path:path}")
async def serve_file(path: str):
    rec = await db.files.find_one({"storage_path": path, "is_deleted": False}, {"_id": 0})
    try:
        data, ct = get_object(path)
    except Exception as e:
        logger.warning("Object not found: %s (%s)", path, e)
        raise HTTPException(404, "File not found")
    media_type = (rec.get("content_type") if rec else None) or ct or "application/octet-stream"
    return StreamingResponse(io.BytesIO(data), media_type=media_type, headers={
        "Cache-Control": "public, max-age=86400",
    })


# -------------------------- Lifecycle --------------------------

app.include_router(api)

allowed_origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins or ["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s - %(message)s")
logger = logging.getLogger("living_memory")


@app.on_event("startup")
async def on_startup():
    try:
        await ensure_indexes()
        await ensure_seed()
        await migrate_legacy_user()
        # Backfill search_text for entities missing it
        cursor = db.entities.find({"search_text": {"$exists": False}}, {"_id": 0})
        async for doc in cursor:
            await db.entities.update_one(
                {"id": doc["id"]}, {"$set": {"search_text": entity_search_text(doc)}})
        try:
            init_storage()
        except Exception as e:
            logger.warning("Object storage not initialized at boot: %s", e)
    except Exception as e:
        logger.exception("Startup failed: %s", e)


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
