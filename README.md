<p align="center">
  <a href="https://mapletrace.work">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="frontend/public/mapletrace-mark.svg">
      <img alt="MapleTrace" src=".github/assets/mapletrace-logo-tile.svg" width="80">
    </picture>
  </a>
</p>

<h1 align="center">MapleTrace</h1>

<p align="center">
  Turn a ZIP of case evidence into an interactive board. Trace an interview claim to the records that support or challenge it.
</p>

<p align="center">
  <a href="https://mapletrace.work"><strong>Explore the live demo →</strong></a> ·
  <a href="#quick-start">Run locally</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#docs">Docs</a>
</p>

<p align="center">
  57 files · 5,630 records · 14 kinds of evidence · No API key required
</p>

[![Kestrel story view with the Key finding panel showing Richard Halvorsen’s statement, a location record and a badge event.](.github/assets/evidence-board-key-finding.png)](https://mapletrace.work)

## Why MapleTrace?

Richard Halvorsen says he spent a quiet night at home. At 9:36 p.m., a reader logged his badge at the garage elevator lobby. **Who used it?** MapleTrace connects interviews, access logs, messages, location history and media so you can check the records and decide what to request next.

- **Inspect a source.** Follow a thread to the original file and jump to the cited row, line or page.
- **Weigh competing explanations.** Solid lines show observations. Dashed lines distinguish claims and inferences. A shared badge or a clock discrepancy could explain a conflict.
- **Verify the evidence.** Check file hashes against the manifest and inspect the hash chain from ingestion through analysis.
- **Replay the investigation.** The demo includes recorded model responses and cited chat answers. You can explore it without sending a new request to a model provider.

## The three-minute demo

An unreleased GPU prototype disappeared from a secure cabinet. The public demo replays **Kestrel**, a fictional, read-only case. Uploads and live model calls are disabled.

1. **Find the contradiction.** At [mapletrace.work](https://mapletrace.work), choose **Explore the demo case**. Watch the board take shape or skip to **Key finding**.
2. **Check the record.** Select a thread, read the cited excerpt and open **Raw evidence** to see the highlighted record in context.
3. **Decide what to request.** Compare **Gaps** with **Next evidence**. Ask a suggested chat question to see which observations support the answer and what remains unknown.

<details>
<summary>See a badge event traced to row 615 of the original CSV</summary>

![Raw evidence view highlighting event BDG-000614 in badge_bldg_e.csv with its manifest check.](.github/assets/raw-evidence-cited-row.png)

</details>

## Quick start

Install [Bun](https://bun.sh/) 1.4.4, [uv](https://docs.astral.sh/uv/), Python 3.12 and Make. From the repository root, run

```sh
make frontend-install
make backend-install
make dev
```

Open [localhost:5173](http://localhost:5173) and choose **Explore the demo case**. The app opens a saved analysis. To run the ingestion pipeline yourself, keep the local API running and use `make backend-seed-kestrel` in a second terminal. This submits the bundled ZIP to the API even though the demo UI disables uploads.

<details>
<summary>Run with Docker Compose</summary>

With Docker running and port 5173 free, run `make docker-up` and open [localhost:5173](http://localhost:5173). Use `make docker-logs` to follow both services. Run `make docker-down` to stop them. The named volume retains case data.

</details>

<details>
<summary>Run tests and checks</summary>

```sh
make policy-test
make frontend-test
make frontend-build
make backend-typecheck
make backend-test
```

Install ffmpeg for the video tests. Run `make help` for all targets, including design hook setup and case regeneration.

</details>

## Architecture

```mermaid
flowchart TD
    A[Case ZIP] --> B[Hash and parse files]
    B --> C[(SQLite records and source locations)]
    C --> D[Deterministic rules]
    C --> E[Classical ML]
    D --> F[Optional AI investigator]
    E -. Leads .-> F
    D --> G[Verify citations and hashes]
    E --> G
    F --> G
    G --> H[FastAPI]
    H --> I[Interactive evidence board]
```

The rules compare statements with recorded events. Classical ML identifies patterns worth investigating, such as unusual travel days. The optional investigator uses read-only tools to explore those leads. Reviewers can inspect the sources behind each finding and see where the analysis relied on a time zone assumption.

Ingestion, rules and ML run locally without credentials. Live AI analysis and free-form chat can incur provider charges. See [model configuration](backend/README.md#choosing-models) and [measured costs](backend/LLM_COSTS.md).

**Stack** · React, TypeScript, React Flow, TanStack Query and Vite on the frontend. Python, FastAPI, SQLite, scikit-learn and optional LangChain Deep Agents on the backend.

## Docs

| Task | Guide |
| --- | --- |
| Configure the workspace | [Frontend adapters](frontend/README.md) · [Design system](frontend/DESIGN.md) |
| Analyze a ZIP or configure the API | [Backend guide](backend/README.md) |
| Inspect or reproduce the case | [Kestrel files](cases/kestrel/README.md) · [Generator](generator/README.md) · [Known limitations](generator/EVALUATION.md) |
| Deploy and restore backups | [Operations guide](scripts/README.md) |
| Contribute | [Product goals](SPEC.md) · [Contributor safeguards](AGENTS.md) |

## Team and license

Built at [HackPrinceton](https://www.hackprinceton.com/) Fall 2026 by [Ryan](https://github.com/meizuflux), [Sujay Korada](https://github.com/crazycoder8), [KleefBellevue](https://github.com/KleefBellevue) and [Crazycoder612](https://github.com/Crazycoder612).

All case data is fictional. Any resemblance to real people or organizations is coincidental.

[MIT License](LICENSE) · [![CI status](https://github.com/meizuflux/mapletrace/actions/workflows/ci.yml/badge.svg)](https://github.com/meizuflux/mapletrace/actions/workflows/ci.yml)
