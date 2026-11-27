# AGENTS.md

## Project
- React 19 + Vite 8 SPA in JavaScript/JSX with hash navigation in `src/App.jsx`.
- `src/api.js` calls same-origin `/api` routes; Vite forwards them to `BACKEND_URL` (defaults to `http://localhost:8080`). Backend setup is in `README.md`.
- With the current backend, refresh tokens rotate and are kept in memory; voting and proposals use `/api/queue/voting-target`, not the playback plan's break ID.
- User-facing copy is Polish (`<html lang="pl">`); keep new UI text in Polish.

## Commands
Uses npm; `package-lock.json` is committed.
- `npm run dev` — Vite dev server
- `npm run build` — production build to `dist/` (gitignored)
- `npm run lint` — ESLint over `.js`/`.jsx`; excludes `dist/` and the local `schoolmusic-backend (old)/` snapshot
- `npm run preview` — serve the built app

There is no test runner, typecheck script, or CI. Do not invent `npm test`; verify changes with `lint` + `build`.

Windows quirk: if `npm` fails with a PowerShell execution-policy error (`npm.ps1` blocked), use `npm.cmd run <script>`.

## Structure / entrypoints
- `index.html` → `src/main.jsx` (`createRoot` + `StrictMode`) → `src/App.jsx`.
- Desktop styles live in `src/App.css` (from 768 px); mobile styles live in `src/Mobile.css` and use a separate high-contrast preference. Mobile Radio displays `topTracks` from `/api/system/status`, not the desktop playback plan.
- `public/` and `src/assets/` are empty. Put unprocessed static files in `public/`, imported assets in `src/assets/`.

## Conventions
- ES modules (`"type": "module"`); components in `.jsx`; relative imports (no path aliases configured).
- ESLint enables `react-hooks` and `react-refresh` (`allowConstantExport` is on); exporting non-component functions from a component file trips the fast-refresh rule.
