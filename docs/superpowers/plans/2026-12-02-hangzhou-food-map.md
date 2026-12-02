# Hangzhou Food Map V1 Implementation Plan

> **For agentic workers:** Execute tasks in order. Keep the design brief as the source of truth.

**Goal:** Build a public Hangzhou food map with anonymous browsing and email-authenticated contributions, moderation, and admin review.

**Architecture:** pnpm monorepo with React/Vite web, Fastify API, shared Zod contracts, PostgreSQL/PostGIS, S3-compatible storage, and Docker Compose.

**Tech Stack:** TypeScript, React, Vite, React Router, TanStack Query, MapLibre, AMap JS API, Fastify, Drizzle ORM, PostgreSQL/PostGIS, Argon2id, Vitest, Playwright.

## Global Constraints

- Only Hangzhou is supported in V1.
- Public read, authenticated write.
- Categories: restaurant, snack, cafe, dessert.
- AMap POI search is backend-proxied; missing POIs can be manually pinned.
- All user text and images must enter a moderation state before public display.
- Production secrets never enter the repository.
- Preserve an accessible, responsive UI with no fake controls.

---

### Task 1: Monorepo scaffold and test tooling

**Files:** create root package files, workspace config, TypeScript config, Docker Compose, env example, README, web/api/shared package manifests.

- [ ] Create pnpm workspace and shared TypeScript configuration.
- [ ] Add PostgreSQL/PostGIS and MinIO Docker services.
- [ ] Add Vitest, ESLint, formatting, and scripts.
- [ ] Verify `pnpm install`, `pnpm typecheck`, and `docker compose config`.

### Task 2: Shared domain contracts and validation

**Files:** `packages/shared/src/*`, `packages/shared/src/*.test.ts`.

- [ ] Write failing tests for category/status enums, email, password, place, review and comment schemas.
- [ ] Implement Zod contracts.
- [ ] Run tests and typecheck.

### Task 3: Database schema, migration and seed

**Files:** `apps/api/src/db/*`, `apps/api/drizzle/*`, `apps/api/src/db/seed.ts`.

- [ ] Define users, sessions, places, reviews, images, comments, favorites, reports, moderation events and penalties.
- [ ] Add PostGIS geography point and indexes.
- [ ] Generate and apply migrations.
- [ ] Seed realistic Hangzhou demo places and demo accounts.
- [ ] Verify tables, indexes and seed counts with SQL readback.

### Task 4: Authentication API

**Files:** `apps/api/src/auth/*`, route tests.

- [ ] Write failing tests for registration, duplicate email, login, bad password, logout and protected access.
- [ ] Implement Argon2id hashing, opaque database sessions, cookies and current-user endpoint.
- [ ] Add login/register rate limits.
- [ ] Run tests.

### Task 5: Places, POI proxy and map query API

**Files:** `apps/api/src/places/*`, `apps/api/src/poi/*`.

- [ ] Write failing tests for bounding-box query, category filtering, place creation and duplicate detection.
- [ ] Implement AMap POI proxy with server-side key and safe fallback.
- [ ] Implement manual place creation and moderation status.
- [ ] Verify map query and detail responses.

### Task 6: Reviews, comments, favorites and uploads

**Files:** `apps/api/src/reviews/*`, `apps/api/src/comments/*`, `apps/api/src/favorites/*`, `apps/api/src/uploads/*`.

- [ ] Write failing tests for ownership, one review per user/place, comment creation, favorites and presigned upload validation.
- [ ] Implement routes and ownership checks.
- [ ] Integrate S3 presigning with MIME and size constraints.
- [ ] Run tests.

### Task 7: Moderation and admin API

**Files:** `apps/api/src/moderation/*`, `apps/api/src/admin/*`.

- [ ] Write failing tests for rule findings, AI response parsing, fail-closed behavior, warnings and admin authorization.
- [ ] Implement rule engine, OpenAI-compatible moderation adapter, policy engine and audit events.
- [ ] Implement admin queues and moderation actions.
- [ ] Run tests.

### Task 8: Frontend foundations and app shell

**Files:** `apps/web/src/*`.

- [ ] Build design tokens, typography, icon primitives and responsive app shell.
- [ ] Implement API client, query provider and auth context.
- [ ] Implement map route with AMap primary and MapLibre fallback.
- [ ] Verify build and responsive shell.

### Task 9: Public discovery and place details

**Files:** `apps/web/src/features/places/*`.

- [ ] Implement filters, map markers, place list and search.
- [ ] Implement detail drawer/page with reviews, comments, ratings and gallery.
- [ ] Verify anonymous browsing workflow.

### Task 10: Auth and contribution workflows

**Files:** `apps/web/src/features/auth/*`, `apps/web/src/features/contributions/*`.

- [ ] Implement register/login screens and session handling.
- [ ] Implement AMap POI search, manual pin, place submission and review composer.
- [ ] Implement comment, favorite and upload flows.
- [ ] Verify end-to-end contribution workflow.

### Task 11: Moderation status, profile and admin UI

**Files:** `apps/web/src/features/profile/*`, `apps/web/src/features/admin/*`.

- [ ] Implement profile contributions, warnings and appeal entry.
- [ ] Implement admin moderation queues and actions.
- [ ] Verify role-gated access.

### Task 12: Full verification and handoff

**Files:** README, env example, deployment notes.

- [ ] Run unit/integration tests, typecheck and production build.
- [ ] Start the full stack and exercise browser workflows.
- [ ] Capture and inspect desktop and mobile screenshots.
- [ ] Document environment setup and deployment.
- [ ] Commit remaining changes.

## Self-review

- Public browsing and login-gated writes are covered by Tasks 4, 8, 9 and 10.
- AMap search plus manual pin is covered by Tasks 5 and 10.
- AI moderation with fail-closed behavior and admin review is covered by Task 7.
- Image storage and moderation are covered by Tasks 6 and 7.
- Responsive UI and browser verification are covered by Tasks 8 through 12.
