# Living Memory — PRD

## Original Problem Statement
Build "Living Memory" — a beautiful public-memory and knowledge-graph platform inspired by Wikipedia, Are.na, Pinterest, Letterboxd, FamilySearch, Mastodon, and the Apple Watch honeycomb interface. Mobile-first full-stack web app with a circular honeycomb visual explorer as the emotional hook.

## User Choices
**Phase 1**
- Auth (MVP): No auth, mock user "Aria Chen" — superseded in Phase 2
- Seed richness: Medium (~10-15 entities per type)
- Images: Mix — gradients for people, stock photos for places/books/events
- Contributions: Auto-publish as unverified

**Phase 2**
- Auth: **JWT email/password** (httpOnly cookies, samesite=lax, secure=true)
- Mock user → migrated to a system user "Living Memory Archive" (owns seeded data, not loginable)
- Edit permissions: Anyone signed-in can edit any entity; each edit is logged as a `correction` contribution (Wikipedia-style)
- Image uploads: Emergent object storage; public read via `/api/files/{path}`
- Bookmarks: Save any entity to your profile

## User Personas
- **Archivist / Librarian**: curates entities, adds sources, earns badges
- **Rabbit-hole Explorer**: follows links from honeycomb → entity → related → collection
- **Community Contributor**: submits stories, corrections, new entities

## Architecture
- **Frontend**: React 19 + React Router 7 + Tailwind + shadcn/ui + lucide-react. Fonts: Instrument Serif (display) + DM Sans (body). Honeycomb via CSS absolute positioning (no D3).
- **Backend**: FastAPI + Motor (async MongoDB) + bcrypt/PyJWT for auth + Emergent object storage for files. All routes under `/api`. CORS configured to allow credentials from explicit FRONTEND origin.
- **Data**: MongoDB collections — `entities`, `relationships`, `sources`, `entity_sources`, `stories`, `collections`, `collection_items`, `contributions`, `users`, `bookmarks`, `files`.

## What's Been Implemented
**Phase 1 (2026-02-XX)**: Honeycomb explorer, universal entity detail, inline story form, collections + new-collection modal, global diacritic-insensitive search, 5-type contribution wizard, profile w/ points + 7 badges. Responsive nav (sidebar + bottom tab). Archival design system. 17 backend tests.

**Phase 2 (2026-02-XX)**:
- JWT auth — register/login/logout/me/refresh with httpOnly cookies
- Migration: legacy `user-aria-chen` → `system-archive` system user that owns seeded data
- Per-entity edit modal (anyone signed-in) — auto-logs a `correction` contribution
- New-relationship modal on entity detail
- Bookmark/save toggle + Saved tab on Profile
- Emergent object storage upload + public file serving
- ImageUploader component used in entity edit
- Sidebar shows current user (avatar, name, points, sign-out) or sign-in CTA
- 401-aware auth gates on Save/Edit/Connect/Contribute/New-collection — redirect to `/login?next=...`
- Esc-to-close on modals
- 35 new backend tests; all green

## Backlog
### P1
- Forgot/reset password flow (token endpoint exists in playbook; UI not yet wired)
- Brute-force lockout (5-attempts/15-min)
- Collection item drag-and-drop reorder
- Pending-queue moderation (replace auto-publish for sensitive edits)

### P2
- PWA install + offline-first
- Public read-only API key for research consumers
- MongoDB Atlas Search (typo tolerance, ranking)
- Email verification on register
- Native mobile shell

## Health
- 35/35 Phase-2 backend tests green
- All Phase-2 frontend flows tested by testing_agent_v3
- No lint warnings (Python/JS)
- Server logs clean
