# InstruNet Frontend (Vite + React)

This folder now follows the requested architecture (`src/components`, `src/pages`, `src/services`, `src/context`, `src/hooks`, `src/utils`, `src/routes`).

Legacy static prototype is preserved in `public/legacy/`.

## Run

```powershell
cd frontend
npm install
npm run dev
```

## Environment

Set these in `frontend/.env`:

```env
# Optional: defaults to http://localhost:8000/api when empty
VITE_API_BASE_URL=

# Required for Google Sign-In button to work
VITE_GOOGLE_CLIENT_ID=
```

## Auth

- Username + password login/signup (stored on backend SQLite DB)
- Google Sign-In (requires `VITE_GOOGLE_CLIENT_ID` + backend `GOOGLE_CLIENT_ID`)
- Forgot password flow:
  - Request link: `/forgot`
  - Reset page: `/reset?token=...`

## Pages

- Dashboard tabs: Overview, Live, Batch, Timeline, History
- History is fetched from backend (`/api/history`) and requires being logged in
