# Draftloom

> A workspace for shared ideas.

A lightweight collaborative document editor built with React, Vite, Tailwind CSS, Tiptap, Express, and MongoDB (Mongoose).

## Structure

- `client/` — React + Vite + Tailwind CSS frontend
- `server/` — Express + Mongoose API server (also serves `client/dist/` when `NODE_ENV=production`)

## Local Setup

1. Copy `.env.example` to `.env` and fill in your MongoDB Atlas `MONGO_URI` and a strong `JWT_SECRET`.
2. Install dependencies:
   ```bash
   npm run install:all
   ```
3. Start backend (terminal 1):
   ```bash
   npm run dev:server
   ```
4. Start frontend (terminal 2):
   ```bash
   npm run dev:client
   ```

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

## Seed Demo Users

After setting `MONGO_URI` and `JWT_SECRET` in `.env`, run the repeatable seed script:

```bash
npm run seed
```

Demo accounts:
- **Aman** — `aman@demo.com`
- **Mino** — `mino@demo.com`
- **Password:** `DemoUser123!` (or set `DEMO_USER_PASSWORD` in `.env`)

## Tests

```bash
npm test
```

## Runtime & Requirements

- Node.js `>= 20.0.0` (verified on `v24.16.0`)
- MongoDB Atlas (or reachable MongoDB instance)

## Known Limitations

- **No real-time collaborative editing:** Two users editing the exact same document simultaneously follow **last-write-wins** persistence via debounced autosave (`800ms`).
- **Ephemeral import only:** `.txt` and `.md` files (max `100 KB`) are converted in memory into Tiptap JSON; original files are not stored on disk or external storage.

## Health Check

`GET /api/health` returns server status (`ok` when DB is connected, `degraded` otherwise), environment, database connection state, and timestamp.

