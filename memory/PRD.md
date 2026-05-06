# Living Memory — PRD

## Original Problem Statement
"Living Memory" — a beautiful public-memory and knowledge-graph platform inspired by Wikipedia, Are.na, Pinterest, Letterboxd, FamilySearch, Mastodon, and the Apple Watch honeycomb interface. Mobile-first full-stack web app with a circular honeycomb visual explorer as the emotional hook.

## User Choices
**Phase 1**
- Auth: No auth (mock user) — superseded
- Seed richness: Medium
- Images: Mix of gradients (people) and stock photos (places/books/events)
- Contributions: Auto-publish as unverified

**Phase 2**
- Auth: JWT email/password (httpOnly cookies)
- Seeded data owned by system user "Living Memory Archive"
- Edits: Anyone signed-in can edit any entity (logged as `correction` contribution)
- Images: Emergent object storage, served via /api/files/{path}
- Bookmarks: Save any entity to your profile

**Phase 3**
- Drag-and-drop reorder collection items (anyone signed in; Edit-mode toggle)

**Phase 4 (mobile-first explorer redesign)**
- No top chrome on the explorer (no info card, no filter chips at top)
- Two-tap zoom UX:
  - Zoom 0 (initial): focus circle enlarged, only title visible (no blurb)
  - Zoom 1 (after first tap): blurb (short_description) + "TAP TO OPEN" pill appear inside the focus circle; surrounding circles are its related people/places/events/books
  - Zoom 2 (second tap on selected focus): navigate to /entity/:slug detail page
- Tapping a non-focus circle pivots focus to it AND directly enters zoom-1 (blurb shown)
- Filters live in a floating bottom-right pill that opens a Sheet (any of 9 entity types + clear)
- Drift button reshuffles to a random entity at zoom-0
- Same edge-to-edge minimal style on mobile and desktop
- Tighter ring orbits (0.92 / 1.42 / 1.86 / 2.22 × focus size) — bubbly, organic packing

## Architecture
- **Frontend**: React 19 + React Router 7 + Tailwind + shadcn/ui + lucide-react + @dnd-kit. Fonts: Instrument Serif + DM Sans. Honeycomb via CSS absolute positioning.
- **Backend**: FastAPI + Motor (async MongoDB) + bcrypt/PyJWT for auth + Emergent object storage. Routes under `/api`.

## What's Been Implemented (cumulative)
- Honeycomb explorer with two-tap zoom UX
- Universal entity detail (timeline, stories, sources, related, collections)
- Inline story form, edit modal, new-relationship modal, bookmark toggle
- Image upload (Emergent object storage) on entity edit
- Collections list/detail + new-collection modal + drag-and-drop reorder (Edit-mode toggle)
- Global diacritic-insensitive search
- 5-type contribution wizard
- Profile with reputation, 7 badges, three tabs (Contributions / Saved / Collections)
- JWT auth (register/login/logout/me/refresh, httpOnly cookies, samesite=lax, secure)
- Migrated seed data to system user "Living Memory Archive"
- Responsive nav (sidebar + mobile bottom tab)
- Archival design system (sage / brass / parchment / paper-texture overlay)

## Backlog
### P1
- Forgot/reset-password UI flow
- Brute-force lockout (5 attempts / 15 min)
- Pending-queue moderation for sensitive edits
- Email verification on register
- Refactor server.py into routers (auth/entities/collections/uploads)

### P2
- PWA install + offline-first
- "Suggest order" for collections (chronological / alphabetical / point-density)
- Public read-only API key for research
- Atlas Search (typo tolerance)
- Native mobile shell

## Health
- All Phase-4 tests green (19/19 frontend)
- All Phase-3 tests green (6 backend + UI)
- All Phase-2 tests green (35 backend + UI)
- All Phase-1 tests green (17 backend)
- No lint warnings; server logs clean
