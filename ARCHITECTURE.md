# Architecture

This document outlines the architecture of Draftloom and explains the key technical decisions made for a time-boxed full-stack assessment.

---

## High-Level Architecture

```mermaid
flowchart LR
  Browser["React 19 + Vite SPA\n(Tiptap v3 + Tailwind v4)"]
  Express["Express 5 Server\n(Auth, Documents, Share, Import,\nStatic client/dist)"]
  Atlas["MongoDB Atlas\n(Users & Documents)"]

  Browser -- "HTTPS / Same-origin JSON & FormData\n(Authorization: Bearer JWT)" --> Express
  Express -- "Mongoose 9\n(TLS)" --> Atlas
```

In production on Render, a single Node.js web service runs Express 5. Express serves the REST API under `/api/*` and the compiled React SPA from `client/dist/` for all non-API GET routes, including direct navigation to `/documents/:id`.

---

## Project Structure

```text
/
├── client/                        # React + Vite + Tailwind CSS v4 frontend
│   ├── public/favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── editor/            # EditorToolbar, RichTextEditor, SaveStatusIndicator, ShareDialog
│   │   │   ├── AppHeader.jsx
│   │   │   ├── BrandLogo.jsx
│   │   │   ├── ConfirmDialog.jsx
│   │   │   ├── DocumentCard.jsx
│   │   │   ├── ImportDocumentDialog.jsx
│   │   │   ├── ProtectedRoute.jsx
│   │   │   └── RenameDialog.jsx
│   │   ├── context/AuthContext.jsx
│   │   ├── hooks/
│   │   │   ├── useDocumentAutosave.js
│   │   │   └── useDocuments.js
│   │   ├── pages/                 # LoginPage, DashboardPage, DocumentEditorPage (lazy)
│   │   ├── services/              # api.js, documentsApi.js
│   │   └── utils/formatDate.js
│   └── vite.config.js
├── server/                        # Express 5 + Mongoose 9 backend
│   ├── src/
│   │   ├── config/                # env.js, db.js
│   │   ├── controllers/           # authController.js, documentController.js
│   │   ├── middleware/            # authMiddleware, errorHandler, rateLimit, securityHeaders, uploadMiddleware
│   │   ├── models/                # User.js, Document.js
│   │   ├── routes/                # health.js, authRoutes.js, documentRoutes.js
│   │   ├── scripts/               # seedUsers.js, migrateRahulToMino.js
│   │   ├── services/              # authService.js, documentService.js
│   │   └── utils/                 # AppError, documentAccess, importToTiptap, validateTiptapContent
│   └── tests/                     # auth, documents, import, sharing (node:test)
├── .env.example
├── render.yaml
└── package.json
```

---

## Data Models

### `User` (`server/src/models/User.js`)
- `name`: `String`, required, trimmed, max 100 chars
- `email`: `String`, required, unique, lowercase, trimmed, indexed
- `passwordHash`: `String`, required, `select: false` (also stripped in `toJSON`)
- `timestamps`: `createdAt`, `updatedAt`

### `Document` (`server/src/models/Document.js`)
- `title`: `String`, required, trimmed, max 150 chars, default `"Untitled Document"`
- `content`: `Mixed` storing Tiptap JSON (`{ type: "doc", content: [{ type: "paragraph" }] }` default)
- `owner`: `ObjectId` ref `User`, required, indexed
- `sharedWith`: `[ObjectId]` ref `User`, default `[]`, indexed
- `timestamps`: `createdAt`, `updatedAt`

Dashboard listings (`GET /api/documents`) omit `content` via `.select('-content')` and partition documents into `owned` and `shared` sorted by `updatedAt` descending.

---

## API Summary

| Method & Path | Auth | Access | Notes |
| :--- | :--- | :--- | :--- |
| `GET /api/health` | Public | — | Returns `status` (`ok` / `degraded`), `environment`, `database` readiness, `timestamp` |
| `POST /api/auth/login` | Public | Rate-limited | Verifies email/password via `bcryptjs`, returns JWT + safe user |
| `GET /api/auth/me` | Bearer JWT | Authenticated | Returns current user profile (no `passwordHash`) |
| `POST /api/documents` | Bearer JWT | Authenticated | Creates doc owned by `req.user.id` |
| `POST /api/documents/import` | Bearer JWT | Rate-limited | `multipart/form-data` (`file`); `.txt`/`.md`, max `100 KB`; registered before `/:id` |
| `GET /api/documents` | Bearer JWT | Authenticated | Returns `{ owned, shared }` metadata without `content` |
| `GET /api/documents/:id` | Bearer JWT | Owner or shared | Returns full document including `content` |
| `PATCH /api/documents/:id` | Bearer JWT | Owner or shared | Explicit allowlist: `title` and `content` only (`owner`/`sharedWith` ignored) |
| `DELETE /api/documents/:id` | Bearer JWT | Owner only | Permanently removes document |
| `GET /api/documents/:id/shares` | Bearer JWT | Owner only | Lists `{ owner, sharedWith }` without sensitive fields |
| `POST /api/documents/:id/share` | Bearer JWT | Owner only | Body `{ email }`; atomic `$addToSet`, rejects self/missing/duplicate |
| `DELETE /api/documents/:id/share/:userId` | Bearer JWT | Owner only | Atomic `$pull` revokes access immediately |

---

## Key Workflows

### Authentication & Authorization
1. User signs in via `POST /api/auth/login`. The backend verifies the password against `passwordHash` using `bcryptjs.compare` and signs a JWT using `JWT_SECRET` (`JWT_EXPIRES_IN` defaults to `7d` in `env.js`, `.env.example`, and `render.yaml`, and can be overridden in deployment).
2. The frontend stores the token in `localStorage` and attaches `Authorization: Bearer <token>` via `client/src/services/api.js`.
3. `authMiddleware.js` validates the token, handles expiration distinctly (`401`), and loads the current user without `passwordHash`.
4. All document permission checks are centralized in `server/src/utils/documentAccess.js`:
   - **Read / Edit:** owner or in `sharedWith`
   - **Delete / Manage sharing:** owner only
5. `PATCH /api/documents/:id` enforces an explicit allowlist (`title`, `content`) so clients cannot modify `owner` or `sharedWith` directly.

### Tiptap JSON Representation & Toolbar Reactivity
- Document content is stored as structured Tiptap JSON rather than raw HTML, avoiding arbitrary HTML storage and XSS risks.
- `server/src/utils/validateTiptapContent.js` validates structure, `512 KB` max serialized size, max nesting depth (`25`), max node count (`20,000`), allowlisted node/mark types (`bold`, `italic`, `underline`, `strike`, `code`, `textStyle`, `highlight`), heading levels `1–3`, and strict attribute allowlists for:
  - `textStyle.attrs.color` (predefined 6-color hex palette)
  - `highlight.attrs.color` (predefined 5-color hex palette)
  - `paragraph` / `heading` `attrs.textAlign` (`left`, `center`, `right`)
  Arbitrary CSS values and non-allowlisted colors or alignments are rejected with `400`.
- `@tiptap/starter-kit` `3.35.4` already bundles `Underline` and `Strike`; `@tiptap/extension-text-style` bundles both `TextStyle` and `Color`. None are registered twice.
- `EditorToolbar.jsx` subscribes via `useEditorState` because Tiptap v3 does not re-render React on transactions by default, and uses `onMouseDown={(e) => e.preventDefault()}` so toolbar clicks (including color/highlight palettes and alignment controls) keep ProseMirror focus and `storedMarks` intact.

### Serialized Autosave & Failure Recovery (`useDocumentAutosave.js`)
- Title and content edits share one debounced (`800ms`) save queue so they cannot race.
- The visible **Save** button in the editor header calls `autosave.saveNow()` to flush the same serialized queue rather than maintaining a separate request pipeline. It disables when already saved, while saving, or when access has been revoked.
- `hydrate(doc)` records the initial snapshot without firing an unnecessary save.
- Pending refs are cleared right before dispatching `PATCH`, so edits typed while a request is in flight remain queued and trigger a follow-up save.
- `activeDocIdRef` guards against stale responses after navigating to another document.
- On network errors, the failed snapshot is restored (unless superseded) and `Error` + `Retry` is shown without losing editor content.
- On `401`/`403` (access revoked mid-session), autosave stops retrying, flags `accessRevoked`, preserves unsaved content locally in memory, and displays a warning banner instead of a misleading `Saved` status.
- Unsaved editor changes are retained in memory while the tab remains open, but may be lost if the browser crashes or closes before saving completes.

### Safe TXT & Markdown Import Pipeline
1. `uploadMiddleware.js` accepts a single `file` field into `multer.memoryStorage()` (`100 KB` limit) and validates extension (`.txt`/`.md`) and legitimate browser MIME variations.
2. `importToTiptap.js` derives a safe title via `path.basename` (never used as a filesystem path), checks the buffer for empty content / null bytes / control characters, and converts:
   - **TXT:** blank-line paragraphs and `hardBreak` nodes for single line breaks.
   - **Markdown:** `marked.lexer` AST tokens mapped directly into Tiptap JSON; embedded raw HTML and unsupported tokens are emitted strictly as plain text.
3. The converted JSON passes through the same `createDocument` service and `validateTiptapDocument` checks as normal documents.

### Frontend-Only Document Export (Markdown & Print-to-PDF)
- Both export formats run strictly in the browser with zero new dependencies, zero backend endpoints, and no changes to saved documents or permissions.
- **Markdown (`.md`):** `client/src/utils/exportDocument.js` serializes the latest live Tiptap JSON (including edits awaiting autosave) via a ref exposed from `RichTextEditor`. Standard Markdown syntax is emitted for paragraphs, headings H1–H3, bold, italic, strikethrough, inline code, code blocks, lists, blockquotes, horizontal rules, and hard breaks. Underline uses inline `<u>...</u>` HTML (note: re-importing preserves it safely as plain text because the importer never parses raw HTML). Text color, highlight color, and text alignment have no standard Markdown equivalent and are omitted from `.md` output. Downloads use a temporary `Blob` + object URL revoked afterward.
- **PDF (`.pdf`):** Calls browser-native `window.print()` with dedicated A4 `@media print` styles in `client/src/index.css` that hide application chrome (`.no-print`), remove card borders/shadows, prevent clipping, and show the document title once. Temporarily sets `document.title` as the browser's suggested filename and restores it after printing.
- Export is available to owners and authorized shared users, and disabled if `accessRevoked` is detected.

### Route-Level Code Splitting
- `client/src/App.jsx` lazy-loads `DocumentEditorPage` with `React.lazy` and `Suspense`, keeping the initial bundle (`dist/assets/index-*.js`) around `291 kB` (`92 kB` gzipped) while loading the editor/Tiptap chunk (`~441 kB`, `~140 kB` gzipped) only when opening a document.

### Production Hardening
- `app.set('trust proxy', 1)` in production ensures Render's reverse proxy forwards client IPs to `rateLimit.js`.
- `server/src/index.js` validates required production env vars (`MONGO_URI`, `JWT_SECRET`) and fails fast if missing/placeholder.
- `applyDevDnsOverride()` in `server/src/config/db.js` is strictly disabled when `NODE_ENV === 'production'`.
- `securityHeaders.js` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, and disables `x-powered-by`.

---

## Key Architectural Trade-Offs

- **Seeded authentication instead of full registration:** Avoids email verification, password reset flows, and abuse handling within a time-boxed assessment while allowing immediate two-user review (`aman@demo.com` and `mino@demo.com`).
- **Single-service Render deployment instead of split Vercel + Render:** Eliminates cross-origin cookie/CORS configuration and simplifies deployment into one `render.yaml` Blueprint. Trade-off: Render free-tier instances cold-start after inactivity.
- **MongoDB for structured rich-text documents:** Tiptap JSON maps naturally to flexible document storage with indexed `owner` and `sharedWith` arrays.
- **In-memory file conversion instead of permanent file storage:** Satisfies `.txt` and `.md` import without adding S3, Cloudinary, or GridFS dependencies and avoids losing files on ephemeral container restarts. Trade-off: original uploaded files are not retained.
- **Last-write-wins instead of WebSocket/CRDT collaboration:** Reliable REST autosave + atomic sharing keeps the system easy to reason about and verify in the available time. Real-time multi-cursor editing (e.g., Yjs) is left as future work.
- **Modular monolith instead of microservices:** Clean separation across routes, controllers, services, models, middleware, and utils inside one backend keeps deployment, testing, and debugging straightforward.

