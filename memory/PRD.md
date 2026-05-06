# Living Memory — PRD

## Original Problem Statement
Build "Living Memory" — a beautiful public-memory and knowledge-graph platform inspired by Wikipedia, Are.na, Pinterest, Letterboxd, FamilySearch, Mastodon, and the Apple Watch honeycomb interface. It should help people collect, connect, preserve, and explore meaningful knowledge about People, Places, Books, Events, Objects, Ideas, Stories, Sources, and Collections. Mobile-first full-stack web app with a circular honeycomb visual explorer as the emotional hook.

## User Choices (gathered via ask_human)
- Authentication: **No auth for MVP** — single mock user "Aria Chen"
- Seed richness: **Medium** (~10-15 entities per type)
- Images: **Mix** — gradients for people, stock photos for places/books/events
- Contributions: **Auto-publish as unverified**
- Scope: Defer badges UI detail, include basic search

## User Personas
- **Archivist / Librarian**: curates entities, adds sources, earns "Source Finder" / "Memory Keeper" badges
- **Rabbit-hole Explorer**: follows links from honeycomb → entity → related → collection
- **Community Contributor**: submits stories, corrections, and new entities

## Architecture
- **Frontend**: React 19 + React Router 7 + Tailwind CSS + shadcn/ui + lucide-react. Fonts: Instrument Serif (display) + DM Sans (body). Honeycomb rendered with CSS absolute positioning (no D3 dependency).
- **Backend**: FastAPI + Motor (async MongoDB). Pydantic models. All routes prefixed `/api`. CORS via middleware.
- **Data**: MongoDB collections — `entities`, `relationships`, `sources`, `entity_sources`, `stories`, `collections`, `collection_items`, `contributions`, `users`.
- **Seed**: 58 entities across 9 types, 63 relationships, 10 sources, 8 stories, 8 collections. Seeded once on startup if DB empty.

## What's Been Implemented (2026-02-XX)
- Honeycomb circle explorer with ring ratios 1.00 / 0.72 / 0.52 / 0.37 / 0.27
- Universal entity detail page (timeline, stories, sources, related, collections, CTA)
- Inline "Add a story" form
- Collections list + detail + "New collection" modal
- Global search (grouped by type, diacritic-insensitive via ASCII-folded `search_text`)
- 5-type contribution wizard (entity / story / source / relationship / correction)
- Profile page (points, 7 badges, contributions, created collections)
- Responsive nav shell: desktop sidebar + mobile bottom tab
- Archival design system (sage, brass, parchment palette; paper texture overlay)
- 17-test backend regression suite

## Backlog (P0 → P2)
### P0 (next)
- Real auth (JWT or Emergent Google Auth) so contributors are distinct people
- Per-entity edit (not just contribute-new)
- Image uploads for user-added entities (object storage)

### P1
- Relationship editor UI (pick two entities + type + description)
- Collection item reordering / drag-and-drop
- "Saved entities" on profile (currently only contributions + collections)
- Pending-queue moderation flow (replace auto-publish once community exists)

### P2
- PWA install + offline-first
- Public read-only API for research use
- Full-text search with typo tolerance (MongoDB Atlas Search or Meilisearch)
- Native mobile shell

## Health
- 17/17 backend tests green
- All frontend flows tested by testing_agent_v3
- No runtime errors; responsive desktop + mobile
