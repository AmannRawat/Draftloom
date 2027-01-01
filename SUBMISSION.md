# Assessment Submission — Draftloom

- **Project Name:** Draftloom (*A workspace for shared ideas.*)
- **Candidate:** Aman Rawat
- **Live Application:** https://draftloom-7jfi.onrender.com
- **GitHub Repository:** https://github.com/AmannRawat/Draftloom
- **Walkthrough Video:** See [VIDEO_URL.txt](./VIDEO_URL.txt) *(placeholder until recorded)*

---

## Demo Credentials

| User | Email | Password |
| :--- | :--- | :--- |
| Aman | `aman@demo.com` | `DemoUser123!` |
| Mino | `mino@demo.com` | `DemoUser123!` |

> **Cold-start note:** The Render free-tier web service may take 30–60 seconds to respond after a period of inactivity.

---

## Reviewer Quick Start

1. Open https://draftloom-7jfi.onrender.com and sign in as **Aman** (`aman@demo.com` / `DemoUser123!`).
2. Click **+ New Document**, enter a title, and test rich-text formatting (Bold, Italic, Underline, Headings 1–3, Bullet/Numbered lists, Undo/Redo, Clear formatting).
3. Watch the save status indicator transition to **Saved**, then refresh the page to confirm persistence.
4. Click **Share**, add `mino@demo.com`, and verify Mino appears in **People with access**.
5. In an incognito window, sign in as **Mino** (`mino@demo.com` / `DemoUser123!`), open the document from **Shared with me**, edit it, and confirm Aman sees the saved changes.
6. As Aman, click **Remove access** next to Mino, then verify Mino can no longer open or save changes to the document.
7. From the dashboard, click **Import document** and upload a `.txt` or `.md` file (up to 100 KB) to verify automatic conversion into a new editable document.

---

## Deliverable Inventory

- **Documentation:**
  - [README.md](./README.md) — Overview, setup, commands, env vars, deployment, and limitations
  - [ARCHITECTURE.md](./ARCHITECTURE.md) — System diagram, data models, API contracts, key workflows, and trade-offs
  - [AI_WORKFLOW.md](./AI_WORKFLOW.md) — Phased AI-assisted workflow, corrections, and verification breakdown
  - [SUBMISSION.md](./SUBMISSION.md) — This submission summary
  - [VIDEO_URL.txt](./VIDEO_URL.txt) — Walkthrough video URL placeholder
- **Application & Deployment:**
  - `client/` — React 19 + Vite 6 + Tailwind CSS 4 + Tiptap v3 frontend
  - `server/` — Express 5 + Mongoose 9 API server with automated tests (`server/tests/`)
  - `render.yaml` — Single-service Render Blueprint configuration
  - `.env.example` — Documented environment variable template

---

## Implemented Functionality

- JWT + `bcryptjs` authentication with protected routes and idempotent demo seeding
- Document CRUD (`Owned by me` and `Shared with me` dashboard views)
- Tiptap v3 rich-text editor with reactive toolbar (`useEditorState`), strikethrough, allowlisted text color & highlight palettes, left/center/right alignment, word count, and placeholder
- Serialized debounced autosave (`800ms`) and manual **Save** button reusing the same queue, with failure recovery and access-revocation handling
- Owner-only sharing and revocation using atomic MongoDB updates (`$addToSet` / `$pull`)
- Safe in-memory `.txt` and `.md` import (`<= 100 KB`) converted to validated Tiptap JSON
- Frontend-only **Export** menu: Markdown (`.md`) download from latest live editor state and browser-native print-to-PDF (`@media print`, A4 layout, color-adjust enabled for highlights/text color)
- Security headers, rate limiting on login/import, strict production CORS, fail-fast env checks, and route-level code splitting
- 29 automated tests passing (26 backend/API + 3 Markdown export serializer tests); `npm audit` reported 0 vulnerabilities in both packages at audit time

---

## Known Limitations

- Simultaneous edits by two users use **last-write-wins** persistence (no real-time WebSocket/CRDT sync).
- No self-service user registration, password reset, or email invitations.
- Single collaborator permission level (shared users can edit title and content; only owners can delete or manage sharing).
- File import supports `.txt` and `.md` up to `100 KB` only; original files are not permanently stored.
- Markdown export serializes underline as inline `<u>...</u>` HTML (which re-imports as plain text) and omits text color, highlight, and text alignment (no standard Markdown syntax).
- Automated tests cover backend/API and Markdown serializer logic; frontend UI rendering, print preview layout, and toolbar toggle behavior are verified manually in the browser.
- Unsaved editor changes are retained in memory while the tab is open, but may be lost if the browser crashes or closes before saving completes.

---

## What I Would Improve With Another 2–4 Hours

- **Frontend integration & E2E tests:** Add Playwright or React Testing Library coverage for toolbar toggles, autosave retries, sharing dialogs, access revocation, and drag-and-drop imports.
- **Autosave reliability:** Add local draft buffering (e.g., `localStorage` recovery prompt) and explicit conflict detection using a document version number.
- **Version history:** Store lightweight document snapshots so users can inspect and restore earlier revisions.
- **Longer-term improvement — full CRDT collaboration:** Real-time multi-cursor editing and automatic merge resolution (e.g., WebSockets + Yjs) would be a larger architectural phase beyond a 2–4 hour pass.

