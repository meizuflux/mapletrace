# MapleTrace frontend

React + Vite evidence board for source-linked case review. Case data comes from the FastAPI backend in `../backend`, which ingests the ZIP and produces every case fact. A disposable mock adapter with fictional fixtures remains available; it does not read ZIP contents or perform analysis.

Setup, the demo path and Docker are in the [root README](../README.md).

## Adapters

`VITE_API_BASE_URL` selects the adapter (see `.env.example`):

- **Unset in development, or a base URL such as `/api`:** the live adapter. In development Vite proxies `/api` to `MAPLETRACE_API_URL` (default `http://127.0.0.1:8000`) and strips the prefix. Cases persist in `backend/data/`.
- **`mock`:** the fixture adapter. Use `make frontend-build-mock` for a standalone build. `make frontend-build` uses `/api` by default.

Chat follows `VITE_API_BASE_URL` (same-origin `/api` in development), or uses `VITE_CHAT_API_BASE_URL` verbatim when set.

Canonical, Open Graph and Twitter image URLs default to `https://mapletrace.work` in live builds. Set `VITE_SITE_ORIGIN` to another absolute origin for an alternative deployment; the mock build emits them only when it is set.

## Future roadmap

Planned next steps that build on the current board, insights and audit views:

- **Timeline view:** a dedicated timeline over `timeline`, also surfacing the board's `changes` and `overrides` data.
- **Investigator controls:** UI for investigator overrides and for adding evidence to a case (`POST /cases/{caseId}/overrides`, `POST /cases/{caseId}/evidence`), using the backend endpoints behind them.
