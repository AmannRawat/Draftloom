# AI-Assisted Development Workflow

Draftloom was built using a structured, phased AI-native workflow rather than a single unreviewed prompt. Code generation, testing, and refactoring were AI-assisted, with the developer retaining ownership of scope, environment setup, deployment, live QA, and final review.

---

## Roles & Tools

- **ChatGPT:** Requirements analysis, architecture planning, phased implementation prompts, report review, scope prioritization, and debugging guidance.
- **Antigravity:** Repository inspection, code implementation, automated test authoring, dependency audits, refactoring, and targeted fixes.
- **Developer (Aman Rawat):** Scope decisions, directing each phase, configuring MongoDB Atlas and Render environments, running deployment, performing manual live testing, and reporting UI bugs.

---

## Phased Process

Each phase followed a consistent loop:

```text
Requirements -> Architecture -> Implementation -> Verification -> Review -> Next Phase
```

1. **Reconnaissance:** Inspected the workspace and verified available Node.js, Git, and Docker tooling, along with missing local MongoDB, before writing any code.
2. **Phase 1 — Foundation:** Initialized Git, scaffolded `client/` and `server/`, configured Express 5, Mongoose, `/api/health`, centralized error handling, and production static serving.
3. **Phase 2 — Database & Auth:** Added the `User` model, `bcryptjs` hashing, JWT login/session routes, reusable auth middleware, idempotent demo seeding, and frontend login/protected routing.
4. **Phase 3 — Documents & Dashboard:** Added the `Document` model, centralized `documentAccess.js` helpers, CRUD API with explicit PATCH allowlist, dashboard UI, and `/documents/:id` route.
5. **Phase 4 — Editor & Autosave:** Integrated Tiptap v3, formatting toolbar, word count, hardened backend Tiptap JSON validation, and serialized debounced autosave.
6. **Phase 5 — Sharing & Migration:** Added atomic `$addToSet`/`$pull` sharing endpoints, `ShareDialog`, revoked-access autosave handling, editor layout fix, and idempotent `Rahul` → `Mino` user migration preserving `ObjectId`.
7. **Phase 6 — File Import:** Added Multer memory-storage import (`POST /api/documents/import`, `.txt`/`.md`, `100 KB`), safe `marked.lexer` conversion, and drag-and-drop import dialog.
8. **Phase 7 — Engineering Audit:** Upgraded Mongoose to resolve critical advisories, tightened production CORS, added fail-fast env validation, rate limiting, security headers, and route-level code splitting.
9. **Phase 8 — Deployment Prep:** Configured `render.yaml`, `trust proxy`, `0.0.0.0` binding, reproducible `npm ci` build flags, and Git hygiene checks.
10. **Visual Polish, Live QA Fixes & Editor Refinements:** Rebranded from `DocSpace` to `Draftloom` with warm editorial CSS tokens and SVG favicon; fixed Tiptap v3 toolbar toggle reactivity and **Remove access** wording after live testing on Render; added frontend-only Markdown & print-to-PDF export, a manual **Save** button reusing the serialized autosave queue, and strikethrough, text color, highlight, and left/center/right alignment with backend attribute allowlists.

---

## Where AI Output Was Corrected or Constrained

- **Removed redundant Tiptap Underline package:** After inspecting the installed `@tiptap/starter-kit@3.35.4`, we found it already bundled `@tiptap/extension-underline`. Removing the duplicate direct dependency avoided Tiptap duplicate-extension warnings.
- **Avoided unnecessary architecture complexity:** Kept the app as a single-service modular monolith with REST + debounced autosave instead of introducing microservices, separate Vercel/Render hosts, or a WebSocket/CRDT server (e.g., Yjs).
- **Fixed Windows MongoDB SRV DNS failure (`querySrv ECONNREFUSED`):** Diagnosed that Node.js `v24.16.0` on Windows saw loopback-only DNS (`127.0.0.1`). Implemented a development-only DNS fallback (`8.8.8.8`, `8.8.4.4`, configurable via `DNS_SERVERS`) that stays strictly disabled in production.
- **Fixed editor toolbar spacing:** Replaced stacked container padding and a redundant `sticky top-16` wrapper with a compact title header merged directly above the toolbar inside the document card.
- **Controlled Mongoose upgrade instead of `npm audit fix --force`:** Investigated critical dependency advisories in `mongoose@8.24.15` / `mongodb@6.20.0`, checked API compatibility with Mongoose 9 first, then upgraded cleanly to `mongoose@9.14.2` and re-ran all tests and live Atlas smoke checks.
- **Reduced initial bundle size:** After Rollup warned on a `>500 kB` main bundle (`731 kB`), lazy-loaded `DocumentEditorPage` with `React.lazy` and `Suspense`, splitting the main chunk down to `~291 kB` (`~92 kB` gzipped).
- **Resolved Render deployment configuration issues:**
  - The default Yarn build command failed because client dependencies were not installed.
  - Missing `NODE_ENV=production` caused the deployed root route to return `404` instead of serving the built React SPA.
  - Both were resolved through deployment configuration: setting `NODE_ENV=production` and using `npm ci --prefix server --omit=dev && npm ci --prefix client --include=dev && npm run build` so Vite and Tailwind build dependencies are installed even in production builds, alongside `app.set('trust proxy', 1)`.
- **Rebranded generic UI to Draftloom:** Replaced the initial blue-and-white `DocSpace` styling with centralized Tailwind v4 `@theme` tokens (forest green `#204D3B`, warm canvas `#F5F3ED`, clay `#C77B52`), Lucide `Feather` logo mark, and matching SVG favicon.
- **Fixed stale toolbar toggle states after live QA:** Manual testing on the deployed Render app caught inconsistent Bold/Italic/Underline toggles on collapsed cursors. Because Tiptap v3 defaults `shouldRerenderOnTransaction` to `false`, `EditorToolbar.jsx` was updated to use `useEditorState` and `onMouseDown={(e) => e.preventDefault()}`. Also renamed the Share dialog button from `Remove` to `Remove access`.

---

## Verification

### Automated Checks
- **Unit & API tests (`npm test`):** `29 passed, 0 failed` across 5 suites (`auth.test.js`: 6, `documents.test.js`: 9, `import.test.js`: 6, `sharing.test.js`: 5, `export.test.js`: 3) using Node's built-in test runner and in-memory fake models (no real Atlas credentials used in tests). Includes backend validation for allowlisted text color, highlight, strikethrough, and alignment attributes. These automated tests do **not** verify frontend UI rendering, print preview layout, or interactive toolbar behavior, which are verified manually in the browser.
- **Production build (`npm run build`):** Verified clean Vite build with route-level code splitting (`index` chunk `~291 kB`, lazy `DocumentEditorPage` chunk `~441 kB`).
- **Dependency audits (`npm audit`):** Reported **0 vulnerabilities** in both `server/` and `client/` at the time of the audit (after upgrading to `mongoose@9.14.2`).
- **Production startup check:** Confirmed `server/src/index.js` exits with code `1` when `NODE_ENV=production` and `MONGO_URI` / `JWT_SECRET` are missing.

### Live API & Database Smoke Tests
- Ran end-to-end scripted checks against MongoDB Atlas covering login (`Aman` and `Mino`), document creation, listing isolation, renaming, formatted Tiptap persistence, sharing, non-owner denial (`403`), access revocation, TXT/MD import, and cleanup of temporary smoke-test documents.
- Verified `GET /api/health`, security headers (`x-powered-by` disabled, `nosniff`, `DENY`), direct SPA route `/documents/:id`, and JSON `404` on unknown `/api/*` routes.

### Manual Testing (Developer)
- Verified deployed application flows on Render (`https://draftloom-7jfi.onrender.com`), including login, rich-text formatting toggles, autosave, document sharing, and access revocation — which directly surfaced the Tiptap v3 toolbar reactivity bug and `Remove` → `Remove access` wording improvement.

