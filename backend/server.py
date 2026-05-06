"""Living Memory — a public memory & knowledge-graph API."""
from fastapi import FastAPI, APIRouter, HTTPException, Query
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import re
import uuid
import logging
import unicodedata
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone

from seed_data import SEED


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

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

# -------------------------- Models --------------------------

def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

def new_id() -> str:
    return str(uuid.uuid4())

def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s[:80]


def fold(text: str) -> str:
    """ASCII-fold text: strip diacritics so 'Prabhupāda' → 'prabhupada'."""
    if not text:
        return ""
    nfkd = unicodedata.normalize("NFKD", text)
    ascii_only = "".join(c for c in nfkd if not unicodedata.combining(c))
    return ascii_only.lower()


def entity_search_text(e: dict) -> str:
    parts = [
        e.get("title", ""),
        e.get("short_description", ""),
        e.get("long_description", ""),
        " ".join(e.get("tags", []) or []),
        e.get("type", ""),
    ]
    return fold(" ".join(p for p in parts if p))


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
    contribution_type: str  # entity | story | source | correction | relationship
    entity_id: Optional[str] = None
    title: str = ""
    body: str = ""
    source_url: Optional[str] = None
    confidence_level: str = "unknown"
    status: str = "unverified"  # auto-published per MVP
    created_at: str = Field(default_factory=now_iso)


class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    email: str
    avatar_url: Optional[str] = None
    bio: str = ""
    points: int = 0
    badges: List[str] = []
    created_at: str = Field(default_factory=now_iso)


# -------------------------- Helpers --------------------------

async def strip(coll: str, filter_: Dict = None, limit: int = 1000) -> List[Dict]:
    cur = db[coll].find(filter_ or {}, {"_id": 0}).limit(limit)
    return await cur.to_list(length=limit)


async def fetch_entity_by_slug(slug: str) -> Optional[Dict]:
    return await db.entities.find_one({"slug": slug}, {"_id": 0})


async def fetch_entity_by_id(eid: str) -> Optional[Dict]:
    return await db.entities.find_one({"id": eid}, {"_id": 0})


async def award_points(user_id: str, points: int, badge: Optional[str] = None):
    update = {"$inc": {"points": points}}
    if badge:
        update["$addToSet"] = {"badges": badge}
    await db.users.update_one({"id": user_id}, update)


# -------------------------- Seeding --------------------------

MOCK_USER_ID = "user-aria-chen"

async def ensure_seed():
    existing = await db.entities.count_documents({})
    if existing > 0:
        return
    logger.info("Seeding Living Memory database...")

    # Mock user
    await db.users.insert_one({
        "id": MOCK_USER_ID,
        "name": "Aria Chen",
        "email": "aria@livingmemory.app",
        "avatar_url": None,
        "bio": "Librarian of small stories. Walking the rabbit holes of the people I'll never meet.",
        "points": 184,
        "badges": ["Source Finder", "Memory Keeper", "Rabbit Hole Explorer"],
        "created_at": now_iso(),
    })

    # Entities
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
            created_by=MOCK_USER_ID,
        )
        doc = e.model_dump()
        doc["search_text"] = entity_search_text(doc)
        await db.entities.insert_one(doc)
        entity_by_key[item["key"]] = doc

    # Relationships
    for s_key, t_key, rtype, desc in SEED["relationships"]:
        src = entity_by_key.get(s_key)
        tgt = entity_by_key.get(t_key)
        if not src or not tgt:
            continue
        r = Relationship(
            source_entity_id=src["id"],
            target_entity_id=tgt["id"],
            relationship_type=rtype,
            description=desc,
            created_by=MOCK_USER_ID,
        )
        await db.relationships.insert_one(r.model_dump())

    # Sources
    source_by_key: Dict[str, Dict] = {}
    for item in SEED["sources"]:
        s = Source(
            title=item["title"],
            url=item.get("url"),
            citation_text=item.get("citation", ""),
            source_type=item.get("source_type", "book"),
            author=item.get("author"),
            publication_date=item.get("publication_date"),
            reliability_level=item.get("reliability", "likely"),
            created_by=MOCK_USER_ID,
        )
        doc = s.model_dump()
        await db.sources.insert_one(doc)
        source_by_key[item["key"]] = doc

    # Entity <-> Sources
    for e_key, s_key, note in SEED["entity_sources"]:
        e = entity_by_key.get(e_key)
        s = source_by_key.get(s_key)
        if not e or not s:
            continue
        es = EntitySource(entity_id=e["id"], source_id=s["id"], note=note)
        await db.entity_sources.insert_one(es.model_dump())

    # Stories
    for item in SEED["stories"]:
        e = entity_by_key.get(item["entity"])
        if not e:
            continue
        st = Story(
            entity_id=e["id"],
            title=item["title"],
            body=item["body"],
            story_type=item.get("story_type", "reflection"),
            confidence_level=item.get("confidence", "personal_reflection"),
            created_by=MOCK_USER_ID,
        )
        await db.stories.insert_one(st.model_dump())

    # Collections
    collection_by_key: Dict[str, Dict] = {}
    for item in SEED["collections"]:
        c = Collection(
            title=item["title"],
            slug=slugify(item["title"]),
            description=item.get("description", ""),
            image_url=item.get("image"),
            gradient=item.get("gradient"),
            created_by=MOCK_USER_ID,
        )
        doc = c.model_dump()
        await db.collections.insert_one(doc)
        collection_by_key[item["key"]] = doc

        for pos, e_key in enumerate(item.get("items", [])):
            e = entity_by_key.get(e_key)
            if not e:
                continue
            ci = CollectionItem(
                collection_id=doc["id"],
                entity_id=e["id"],
                position=pos,
            )
            await db.collection_items.insert_one(ci.model_dump())

    logger.info(
        "Seed complete: %d entities, %d relationships, %d collections",
        len(entity_by_key), len(SEED["relationships"]), len(collection_by_key),
    )


# -------------------------- Routes --------------------------

@api.get("/")
async def root():
    return {"app": "Living Memory", "status": "ok"}


@api.get("/me")
async def get_me():
    user = await db.users.find_one({"id": MOCK_USER_ID}, {"_id": 0})
    return user


@api.get("/bootstrap")
async def bootstrap():
    """One call to warm up the home explorer."""
    total = await db.entities.count_documents({})
    counts = {}
    for t in ENTITY_TYPES:
        counts[t] = await db.entities.count_documents({"type": t})
    featured = await db.entities.find_one(
        {"slug": "srila-prabhupada"}, {"_id": 0}
    ) or await db.entities.find_one({"type": "person"}, {"_id": 0})
    return {
        "total": total,
        "counts": counts,
        "featured_slug": featured["slug"] if featured else None,
        "entity_types": ENTITY_TYPES,
        "confidence_levels": CONFIDENCE_LEVELS,
    }


@api.get("/entities")
async def list_entities(
    type: Optional[str] = None,
    q: Optional[str] = None,
    limit: int = 200,
):
    filt: Dict[str, Any] = {}
    if type and type != "all":
        filt["type"] = type
    if q:
        folded = re.escape(fold(q))
        filt["search_text"] = {"$regex": folded, "$options": "i"}
    items = await db.entities.find(filt, {"_id": 0, "search_text": 0}).limit(limit).to_list(length=limit)
    return items


@api.get("/entities/{slug}")
async def get_entity(slug: str):
    e = await fetch_entity_by_slug(slug)
    if not e:
        raise HTTPException(404, "Entity not found")

    # relationships (both directions)
    rels = await strip("relationships", {
        "$or": [
            {"source_entity_id": e["id"]},
            {"target_entity_id": e["id"]},
        ]
    })
    related_ids = list({
        (r["target_entity_id"] if r["source_entity_id"] == e["id"] else r["source_entity_id"])
        for r in rels
    })
    related_entities = await strip("entities", {"id": {"$in": related_ids}})

    # group related by type
    related_by_type: Dict[str, List] = {t: [] for t in ENTITY_TYPES}
    for r in related_entities:
        related_by_type.setdefault(r["type"], []).append(r)

    # stories on this entity
    stories = await strip("stories", {"entity_id": e["id"]})

    # sources linked via entity_sources
    es_links = await strip("entity_sources", {"entity_id": e["id"]})
    source_ids = [x["source_id"] for x in es_links]
    sources = await strip("sources", {"id": {"$in": source_ids}})

    # collections containing this entity
    ci = await strip("collection_items", {"entity_id": e["id"]})
    col_ids = [c["collection_id"] for c in ci]
    collections = await strip("collections", {"id": {"$in": col_ids}})

    # timeline: events related to this entity with start_date
    timeline = [
        r for r in related_entities
        if r["type"] == "event" and r.get("start_date")
    ]
    timeline.sort(key=lambda x: x.get("start_date") or "")

    return {
        "entity": e,
        "related_by_type": related_by_type,
        "related": related_entities,
        "relationships": rels,
        "stories": stories,
        "sources": sources,
        "collections": collections,
        "timeline": timeline,
    }


@api.get("/entities/{slug}/graph")
async def entity_graph(slug: str, limit: int = 48):
    """Return focus entity + a ranked list of related entities for the honeycomb."""
    focus = await fetch_entity_by_slug(slug)
    if not focus:
        raise HTTPException(404, "Entity not found")

    rels = await strip("relationships", {
        "$or": [
            {"source_entity_id": focus["id"]},
            {"target_entity_id": focus["id"]},
        ]
    })
    related_ids_ordered: List[str] = []
    seen = set()
    for r in rels:
        other = r["target_entity_id"] if r["source_entity_id"] == focus["id"] else r["source_entity_id"]
        if other not in seen:
            seen.add(other)
            related_ids_ordered.append(other)

    related = await strip("entities", {"id": {"$in": related_ids_ordered}})
    by_id = {r["id"]: r for r in related}
    ranked = [by_id[i] for i in related_ids_ordered if i in by_id]

    # fill remaining slots with other entities (prefer same-type first)
    if len(ranked) < limit:
        existing_ids = {focus["id"], *[r["id"] for r in ranked]}
        fill_needed = limit - len(ranked)
        fillers = await strip("entities",
                              {"id": {"$nin": list(existing_ids)},
                               "type": focus["type"]}, limit=fill_needed)
        ranked.extend(fillers)
    if len(ranked) < limit:
        existing_ids = {focus["id"], *[r["id"] for r in ranked]}
        fill_needed = limit - len(ranked)
        more = await strip("entities", {"id": {"$nin": list(existing_ids)}}, limit=fill_needed)
        ranked.extend(more)

    return {
        "focus": focus,
        "related": ranked[:limit],
        "relationships": rels,
    }


@api.post("/entities", response_model=Entity)
async def create_entity(payload: EntityCreate):
    e = Entity(
        **payload.model_dump(),
        slug=slugify(payload.title + "-" + uuid.uuid4().hex[:6]),
        created_by=MOCK_USER_ID,
    )
    await db.entities.insert_one(e.model_dump())
    await award_points(MOCK_USER_ID, 10, "Context Builder")
    return e


@api.post("/relationships", response_model=Relationship)
async def create_relationship(r: Relationship):
    r.id = new_id()
    r.created_at = now_iso()
    r.created_by = MOCK_USER_ID
    await db.relationships.insert_one(r.model_dump())
    await award_points(MOCK_USER_ID, 6, "Bridge Builder")
    return r


# ---- Collections ----

@api.get("/collections")
async def list_collections():
    cols = await strip("collections")
    # attach item counts & first 4 cover items (for preview tiles)
    for c in cols:
        items = await strip("collection_items", {"collection_id": c["id"]}, limit=8)
        eids = [i["entity_id"] for i in items[:4]]
        preview = await strip("entities", {"id": {"$in": eids}})
        c["preview"] = preview
        c["item_count"] = await db.collection_items.count_documents({"collection_id": c["id"]})
    return cols


@api.get("/collections/{slug}")
async def get_collection(slug: str):
    c = await db.collections.find_one({"slug": slug}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Collection not found")
    items = await strip("collection_items", {"collection_id": c["id"]})
    items.sort(key=lambda x: x.get("position", 0))
    eids = [i["entity_id"] for i in items]
    entities = await strip("entities", {"id": {"$in": eids}})
    # preserve order from items
    order = {eid: i for i, eid in enumerate(eids)}
    entities.sort(key=lambda x: order.get(x["id"], 99999))
    return {"collection": c, "entities": entities, "items": items}


class CollectionCreate(BaseModel):
    title: str
    description: str = ""
    gradient: Optional[List[str]] = None


@api.post("/collections")
async def create_collection(payload: CollectionCreate):
    c = Collection(
        title=payload.title,
        slug=slugify(payload.title + "-" + uuid.uuid4().hex[:4]),
        description=payload.description,
        gradient=payload.gradient,
        created_by=MOCK_USER_ID,
    )
    await db.collections.insert_one(c.model_dump())
    await award_points(MOCK_USER_ID, 8, "Community Curator")
    return c


# ---- Stories ----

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
async def create_story(payload: StoryCreate):
    s = Story(**payload.model_dump(), created_by=MOCK_USER_ID)
    await db.stories.insert_one(s.model_dump())
    await award_points(MOCK_USER_ID, 7, "Memory Keeper")
    return s


# ---- Sources ----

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
async def create_source(payload: SourceCreate):
    s = Source(
        title=payload.title, url=payload.url, citation_text=payload.citation_text,
        source_type=payload.source_type, author=payload.author,
        publication_date=payload.publication_date,
        reliability_level=payload.reliability_level,
        created_by=MOCK_USER_ID,
    )
    await db.sources.insert_one(s.model_dump())
    if payload.entity_id:
        es = EntitySource(entity_id=payload.entity_id, source_id=s.id)
        await db.entity_sources.insert_one(es.model_dump())
    await award_points(MOCK_USER_ID, 9, "Source Finder")
    return s


# ---- Contributions ----

class ContributionCreate(BaseModel):
    contribution_type: str
    title: str = ""
    body: str = ""
    entity_id: Optional[str] = None
    source_url: Optional[str] = None
    confidence_level: str = "unknown"


@api.post("/contributions", response_model=Contribution)
async def create_contribution(payload: ContributionCreate):
    c = Contribution(
        user_id=MOCK_USER_ID,
        contribution_type=payload.contribution_type,
        title=payload.title,
        body=payload.body,
        entity_id=payload.entity_id,
        source_url=payload.source_url,
        confidence_level=payload.confidence_level,
        status="unverified",  # auto-publish per MVP
    )
    await db.contributions.insert_one(c.model_dump())
    await award_points(MOCK_USER_ID, 5, "Careful Editor")
    return c


@api.get("/contributions")
async def list_contributions(user_id: Optional[str] = None, limit: int = 100):
    f = {"user_id": user_id} if user_id else {}
    items = await strip("contributions", f, limit=limit)
    items.sort(key=lambda x: x.get("created_at") or "", reverse=True)
    return items


# ---- Search ----

@api.get("/search")
async def search(q: str = Query(..., min_length=1)):
    folded = re.escape(fold(q))
    # entities: diacritic-insensitive
    entities = await db.entities.find(
        {"search_text": {"$regex": folded, "$options": "i"}},
        {"_id": 0, "search_text": 0},
    ).limit(100).to_list(length=100)

    grouped: Dict[str, List] = {t: [] for t in ENTITY_TYPES}
    for e in entities:
        grouped.setdefault(e["type"], []).append(e)

    # collections: simple case-insensitive match (titles are plain ASCII)
    plain = {"$regex": re.escape(q), "$options": "i"}
    collections = await strip(
        "collections",
        {"$or": [{"title": plain}, {"description": plain}]},
        limit=50,
    )
    return {"query": q, "grouped": grouped, "collections": collections, "total": len(entities)}


# -------------------------- Lifecycle --------------------------

app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s - %(message)s")
logger = logging.getLogger("living_memory")


@app.on_event("startup")
async def on_startup():
    try:
        await ensure_seed()
        # Backfill search_text for entities that were seeded before the field existed
        cursor = db.entities.find({"search_text": {"$exists": False}}, {"_id": 0})
        async for doc in cursor:
            await db.entities.update_one(
                {"id": doc["id"]},
                {"$set": {"search_text": entity_search_text(doc)}},
            )
    except Exception as e:
        logger.exception("Startup failed: %s", e)


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
