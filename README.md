# Draftloom

> A workspace for shared ideas.

Draftloom is a lightweight collaborative document editor inspired by Google Docs, built for the Ajaia AI-Native Full Stack Developer assessment. It lets authenticated users create, format, autosave, import (`.txt` / `.md`), and share rich-text documents backed by MongoDB Atlas.

- **Live URL:** https://draftloom-7jfi.onrender.com
- **Repository:** https://github.com/AmannRawat/Draftloom

> **Render free-tier notice:** The hosted service spins down after inactivity. The first request after an idle period may take 30–60 seconds to wake up.

---

## Demo Accounts

| User | Email | Password |
| :--- | :--- | :--- |
| Aman | `aman@demo.com` | `DemoUser123!` |
| Mino | `mino@demo.com` | `DemoUser123!` |

Use both accounts (for example, one in a normal window and one in an incognito window) to test sharing, editing, and access revocation.

---

## Problem Solved

Small teams often need a straightforward place to draft formatted notes, bring in existing plain-text or Markdown files, and share editing access without the overhead of heavy document suites or complex permission systems. Draftloom focuses on the core workflow: reliable rich-text editing, serialized autosave, controlled sharing, and safe text/Markdown import.

---

## Implemented Features

- **Authentication:** JWT-based sign-in (`POST /api/auth/login`, `GET /api/auth/me`) with `bcryptjs` password hashing and protected React routes.
- **Document Management:** Create, list (`Owned by me` and `Shared with me`), rename, and owner-only delete with confirmation dialog.
- **Rich-Text Editor (Tiptap v3):** Bold, Italic, Underline, Strikethrough, text color palette, highlight color palette, left/center/right alignment, Normal text, Heading levels 1–3, bulleted and numbered lists, undo/redo, clear formatting, placeholder text, and live word count. Reactive toolbar state is driven by `useEditorState`.
- **Serialized Autosave & Manual Save:** Debounced (`800ms`) save queue covering both title and content, plus an explicit **Save** button beside **Export** and **Share** reusing the same queue. Prevents overlapping requests, shows `Unsaved`, `Saving`, `Saved`, and `Error` states with retry, warns on tab close with unsaved changes, and flushes pending edits before navigating back to the dashboard.
- **Document Sharing & Revocation:** Owners can view collaborators, grant access by registered email, and revoke access via **Remove access**. Atomic `$addToSet` / `$pull` updates prevent duplicates. Revoked users lose access on subsequent API calls and see a non-destructive access-revoked banner if the document is open.
- **File Import (`.txt` / `.md`):** Drag-and-drop or file picker modal supporting `.txt` and `.md` files up to **100 KB**. Files are processed in memory via Multer, validated, converted to Tiptap JSON (`marked.lexer` for Markdown with raw HTML kept as plain text), and saved as new documents owned by the uploader.
- **Document Export (`.md` & PDF):** Frontend-only **Export** dropdown in the editor header. **Export as Markdown** downloads the latest live editor content (including unsaved edits) as a safely named `.md` file; **Export as PDF** opens the browser print dialog with dedicated A4 `@media print` styles so users can choose **Save as PDF**.
- **Hardening:** Baseline HTTP security headers, `trust proxy` for Render, login/import rate limiting (`20 req / 15 min` per IP), strict production CORS, fail-fast production env validation, and route-level code splitting for the editor.

---

## Technology Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS 4, React Router 7, Tiptap v3 (`@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-placeholder`), Lucide React
- **Backend:** Node.js (`>=20.0.0`), Express 5, Mongoose 9, `bcryptjs`, `jsonwebtoken`, `multer`, `marked`, `cors`, `dotenv`
- **Database:** MongoDB Atlas
- **Testing:** Node.js built-in test runner (`node --test`)
- **Deployment:** Single-service Node web service on Render (`render.yaml`)

---

## Prerequisites

- Node.js `>=20.0.0` (verified on `v24.16.0`)
- npm
- A MongoDB Atlas cluster URI (or reachable MongoDB instance)

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```
   *(Runs `npm install --prefix server && npm install --prefix client`.)*

2. **Configure environment variables:**
   Copy `.env.example` to `.env` in the repository root and set your values:
   ```bash
   PORT=5000
   NODE_ENV=development
   MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<dbname>?retryWrites=true&w=majority
   CLIENT_URL=http://localhost:5173
   JWT_SECRET=replace-with-a-long-random-secret
   JWT_EXPIRES_IN=7d
   # Optional override for seeded demo users (defaults to DemoUser123!)
   # DEMO_USER_PASSWORD=DemoUser123!
   # Optional dev-only DNS override for Windows querySrv ECONNREFUSED issues
   # DNS_SERVERS=8.8.8.8,8.8.4.4
   ```

3. **Seed demo accounts (idempotent):**
   ```bash
   npm run seed
   ```
   Creates `aman@demo.com` and `mino@demo.com` using `$setOnInsert`, so re-running never duplicates users or overwrites existing passwords/documents.

4. **Start backend and frontend in separate terminals:**
   ```bash
   # Terminal 1 — Express API (port 5000, uses node --watch)
   npm run dev:server

   # Terminal 2 — Vite dev server (port 5173, proxies /api to :5000)
   npm run dev:client
   ```

---

## Automated Tests

```bash
npm test
```
Runs `node --test tests/*.test.js` inside `server/` (29 tests across 5 suites: Auth, Documents, Document Import, Document Sharing, and Markdown Export Serializer). Tests inject in-memory fake models and do not connect to MongoDB Atlas.

---

## Production Build & Single-Service Run

```bash
npm run build
NODE_ENV=production npm start
```
On Windows PowerShell:
```powershell
npm run build
$env:NODE_ENV="production"; npm start
```

### Render Deployment (`render.yaml`)

- **Root Directory:** `.`
- **Node Version:** `22.14.0`
- **Build Command:** `npm ci --prefix server --omit=dev && npm ci --prefix client --include=dev && npm run build`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`
- **Required Env Vars:** `NODE_ENV=production`, `NODE_VERSION=22.14.0`, `MONGO_URI`, `JWT_SECRET` *(plus optional `JWT_EXPIRES_IN`, defaulting to `7d` in `server/src/config/env.js`, `.env.example`, and `render.yaml`)*

`--include=dev` is required when installing `client/` on Render because `vite`, `@tailwindcss/vite`, and `@vitejs/plugin-react` are needed for the build even when `NODE_ENV=production`.

---

## Supported Import Formats

- **Formats:** Plain text (`.txt`) and Markdown (`.md`)
- **Maximum size:** `100 KB` (`100 * 1024` bytes)
- **Processing:** Converted in memory only; original uploaded files are never stored on disk or in external object storage.
- **Markdown support:** Headings (levels 1–3), paragraphs, bold, italic, strikethrough, inline code, bullet and ordered lists, blockquotes, code blocks, horizontal rules, and hard breaks. Embedded HTML and unsupported constructs are kept safely as plain text.

---

## Known Limitations

- **No real-time collaborative editing:** Simultaneous edits by two users follow **last-write-wins** persistence via debounced autosave (`800ms`).
- **No self-service registration:** Demo accounts are seeded via `npm run seed`.
- **Single access tier for collaborators:** Shared users can edit title and content; only owners can delete documents or manage sharing. There is no viewer-only role.
- **Import/export limitations:** Import supports `.txt` and `.md` only (max `100 KB`); no PDF/DOCX import or permanent file attachments. Markdown export serializes underline as inline `<u>...</u>` HTML (which re-imports as plain text because the importer treats raw HTML strictly as text) and omits text color, highlight, and text alignment (which standard Markdown does not represent). PDF export uses browser-native print-to-PDF rather than automatic server-side file generation.
- **In-memory rate limiting:** Counters are stored per process and reset on server restart, which is suitable for a single Render instance.
- **Crash recovery:** Sudden browser closure or power loss cannot guarantee recovery of unsent in-memory edits.
