<p align="center">
  <a href="https://mapletrace.work">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="frontend/public/mapletrace-mark.svg">
      <source media="(prefers-color-scheme: light)" srcset=".github/assets/mapletrace-logo-tile.svg">
      <img alt="MapleTrace" src=".github/assets/mapletrace-logo-tile.svg" width="200">
    </picture>
  </a>
</p>

<h1 align="center">MapleTrace</h1>

<p align="center">
  <a href="https://github.com/meizuflux/mapletrace/actions/workflows/ci.yml"><img alt="CI status" src="https://github.com/meizuflux/mapletrace/actions/workflows/ci.yml/badge.svg"></a>
</p>

<p align="center">
  <strong>Evidence, connected. Reasoning, defensible.</strong><br>
  Turn a ZIP of mixed case evidence into an inspectable evidence board where every thread cites the exact file and row it came from.
</p>

<p align="center">
  <a href="https://mapletrace.work"><strong>Try the live demo at mapletrace.work &rarr;</strong></a>
</p>

<p align="center">
  <a href="#the-three-minute-demo">Demo walkthrough</a> &middot;
  <a href="#how-it-works">How it works</a> &middot;
  <a href="#what-makes-it-different">What makes it different</a> &middot;
  <a href="#quick-start">Quick start</a> &middot;
  <a href="#docs">Docs</a>
</p>

<p align="center">
  57 files &middot; 5,630 records &middot; 14 kinds of evidence &middot; every claim cites its source file and row
</p>

<p align="center">
  React/TypeScript frontend &middot; FastAPI/Python backend &middot; SQLite &middot; classical ML &middot; optional AI agent
</p>

> [!NOTE]
> MapleTrace is a portfolio showcase built at HackPrinceton Fall 2026. All case data is fictional. The public site offers a read-only replay of the Kestrel case with recorded chat answers and access to the cited evidence. See the [deployment notes](scripts/README.md).


<img src=".github/assets/landing-hero.png" alt="The MapleTrace landing page: Evidence, connected. Reasoning, defensible, with the Explore the demo case button and an example contradiction between a statement and a badge record." width="100%">

<img src=".github/assets/evidence-board-key-finding.png" alt="The Kestrel evidence board in story view with the Analysis dock open on the Key finding: an interview statement — At home, a quiet night — checked against 33 cited records, with supporting evidence and possible reasons." width="100%">

<img src=".github/assets/raw-evidence-cited-row.png" alt="Raw evidence showing badge_bldg_e.csv with its SHA-256 manifest check, the citation EV-070 event_id=BDG-000614 resolving to row 615, and that row highlighted in the table." width="100%">

## What it is

Investigations drown in heterogeneous evidence: badge logs, phone exports, location history, CCTV, photos, emails, interview transcripts and lab reports, each with its own format, clock and time zone. MapleTrace ingests the whole bundle without altering it, normalizes every record to UTC with explicit uncertainty, and builds an evidence board of people, devices, events, places and statements.

Rules, classical machine learning and an AI agent then point out contradictions, gaps and the evidence worth requesting next. Every card, thread and insight links back to its original source, observed facts stay visibly separate from inference, and a hash-chained audit trail records every step.

## The three-minute demo

The demo case is **Kestrel**: a fictional theft of an unreleased GPU engineering sample from a secure cabinet at a fictional chip company. It has 57 files across 14 modalities (access logs, CDRs, location history, calendar, photos, CCTV video, emails, interviews, written statements, DNA and lab reports).

1. **Open the case.** On [mapletrace.work](https://mapletrace.work), press **Explore demo case**. It opens a finished analysis from a committed snapshot, so it is instant and makes no model calls.
2. **Watch the run replay.** The board starts empty and grows as the recorded run plays back: files are hashed and parsed, then rules, ML and the agent add their findings. A HUD shows each stage, with 1x, 10x and 50x speeds, pause and skip.
3. **Read the key finding.** The board opens on a compact story of the leading key event and the cards around it. The **Key finding** tab shows a contradiction: one person's statement that he was "at home, a quiet night" against dozens of location and access records from the same window. It lists several possible reasons (a shared credential, a time-zone assumption, a phone away from its owner, or an untrue statement as one option among them) and a note that this is not proof.
4. **Inspect a source.** Click any thread label or card arrow. The review dock shows the cited excerpts, and **Raw evidence** opens the original file scrolled to the highlighted row or line.
5. **Review gaps and next evidence.** The **Gaps** and **Next evidence** tabs list the questions the data cannot answer (who was physically at the cabinet, who uses an unnamed phone number) and rank the evidence to request: CCTV export for the window, DNA and fingerprints, carrier location records, a phone extraction. Selecting one pans to the relevant cluster.
6. **Ask the case.** The chat answers suggested questions with cited observations, inference and unknowns kept apart, replaying the agent's tool calls.
7. **Check the audit trail.** **Audit trail** re-verifies the evidence hashes, the database hash and the hash chain from ingestion through analysis.

## How it works

```mermaid
flowchart LR
  zip[Case ZIP] --> ingest

  subgraph backend[Python backend]
    ingest["Ingest<br/>safe extraction, SHA-256,<br/>manifest check, parsers"] --> db[("case.db<br/>records with locators,<br/>UTC times, entities")]
    db --> ml["Classical ML signals<br/>DBSCAN, IsolationForest,<br/>TF-IDF + logistic regression,<br/>agglomerative clustering"]
    db --> rules["Rules<br/>findings, key events, timeline,<br/>claims, contradictions,<br/>explanations, gaps, next steps"]
    rules --> agent["AI investigator (optional)<br/>deepagents + LLM,<br/>read-only tools, cited insights"]
    ml -.->|leads only| agent
    agent --> verify["Verification<br/>citations resolve,<br/>hashes match"]
    rules --> verify
    ml --> verify
    verify --> out[("analysis/vN<br/>board.json, analysis.json,<br/>graph.json, analysis.db")]
    audit[["Hash-chained audit log"]]
    ingest -.-> audit
    verify -.-> audit
  end

  out --> api[FastAPI] --> web["React board<br/>story, gaps, insights,<br/>sources, chat, audit"]
```

## Where it's useful

The demo case is a corporate theft, but nothing in the pipeline is specific to policing. MapleTrace fits anyone who must reconcile many sources and defend each conclusion:

- **Investigators** (corporate security, insurance fraud, law enforcement) building a timeline from logs, phones and statements.
- **Journalists** cross-checking leaked documents, public records and interviews.
- **Compliance and incident-response teams** reconstructing who accessed what, and when, across badge, workstation and system logs.
- **Auditors and lawyers** who need every claim traced to a document, page or row.

## What makes it different

| | |
| --- | --- |
| **Source inspection** | In Kestrel, each card, thread, gap and insight opens its cited record, such as `EV-071 seq=40162`. On other uploads, a request to recover an unreadable file can have no record to cite. |
| **Observed and inferred stay apart** | Certainty comes from the backend, not styling guesses: observed threads are solid, inferences long-dashed, claims short-dashed. Insights list cited observations separately from the inference drawn from them. |
| **Contradictions never conclude someone lied** | Each contradiction offers several possible reasons, with an untrue statement as only one of them. Explanations may return "insufficient evidence", and a gap is never treated as proof. |
| **Evidence is never altered** | Read-only copies, SHA-256 hashes checked against the manifest, and a hash-chained audit log that `verify` re-checks end to end. |
| **Honest about time** | Every timestamp is UTC with an uncertainty window and a flag for each assumption; human-reported times are kept as asserted, not recorded. |
| **Works without an API key** | Ingestion, rules and ML are deterministic. The AI layer only adds cited claims and insights on top. |
| **Recorded replays** | Model responses are committed per archive hash, so the demo and the Kestrel upload replay the full run, agent included, at no cost. Replay timing is labelled as recorded or estimated. |
| **Bias safeguards** | Protected attributes (such as an ID's issuing country or nationality) are never model features and never returned by the API. The Kestrel case contains a deliberate bias trap to test this. ML learns only from the case's own evidence, never from an answer key, and the repository holds none. |

## Quick start

Requires Bun 1.4.4, [uv](https://docs.astral.sh/uv/) and Python 3.12. From the repository root:

```sh
make frontend-install
make backend-install     # uv sync: backend/.venv from backend/uv.lock
make dev                 # API on 127.0.0.1:8000 and Vite on 127.0.0.1:5173
```

Open [localhost:5173](http://localhost:5173) and press **Explore demo case**. It opens the prepared Kestrel case instantly from a committed snapshot (`POST /demo`), including its recorded LLM results, with no API key. ZIP uploads are switched off in the UI for the demo (`UPLOADS_ENABLED` in `frontend/src/config.ts`); to ingest Kestrel from the command line, run `make backend-seed-kestrel`, which replays the recorded LLM responses. Set `ANTHROPIC_API_KEY` (or the configured provider's key; see `backend/README.md`) only for new LLM analyses and free-typed chat questions.

`make help` lists every target. The main checks:

```sh
make frontend-test       # Vitest suite
make frontend-build      # type-check and build into frontend/dist/
make backend-test        # pytest, including a full Kestrel ingestion
make data-verify         # rebuild the case and check every file hash
```

Codex design hooks use the bundled Impeccable engine, which is never downloaded inside the five-second edit hook. Run `make hooks-setup` once per machine to install the pinned, checksum-verified engine; `make hooks-test` covers hook routing.

Text, CSV and JSON output is byte-stable, while ZIP, JPEG and MP4 bytes depend on the host and ffmpeg build. A `make data-verify` hash mismatch on another machine can therefore be platform drift rather than corruption; see [generator/EVALUATION.md](generator/EVALUATION.md) (P1 item 1).

The pipeline also runs from the command line, from `backend/`:

```sh
uv run python -m mapletrace_ingest ingest ../cases/kestrel/kestrel_case_upload.zip --out runs/kestrel
uv run python -m mapletrace_reason analyze runs/kestrel     # deterministic, no API key
uv run python -m mapletrace_ingest verify runs/kestrel      # re-check hashes and the audit chain
```

### Docker

Optional, and not needed for development. Requires Docker with Compose and a running daemon. Stop anything else on port 5173 first.

```sh
make docker-up                 # docker compose up --build -d
make docker-logs               # follow logs
make docker-down               # stop; case data is kept
```

Open [localhost:5173](http://localhost:5173). `compose.yaml` runs two services:

- **`backend`:** FastAPI on port 8000 inside the Compose network only, built from the repository root with `backend/Dockerfile` and run as a non-root user. The root `.dockerignore` is an allowlist (backend code, `backend/demo/`, `backend/llm_cache/` and the Kestrel upload ZIP).
- **`frontend`:** the production build with `VITE_API_BASE_URL=/api`, served by Caddy on `127.0.0.1:5173`. Caddy strips the `/api/` prefix and accepts request bodies up to 105 MiB, leaving room for multipart headers around the backend's 100 MiB file limit. It starts once the backend is healthy.

Kestrel uses the checked-in analysis snapshot and chat cache so the demo and its four recorded questions replay deterministically with no API keys. Case data lives in the `mapletrace-data` volume at `/data`; it survives `make docker-down` and is removed by `docker compose down -v`.

Compose reads the optional `ANTHROPIC_API_KEY` and `GOOGLE_API_KEY` and the per-role model settings from your shell or a git-ignored root `.env`. See [Choosing models](backend/README.md#choosing-models).

For a mock-only frontend without a backend: `docker build --build-arg VITE_API_BASE_URL=mock -t mapletrace-mock frontend`, then `docker run --rm -p 127.0.0.1:5173:80 mapletrace-mock`.

The production deployment at [mapletrace.work](https://mapletrace.work) runs the same images on a Vultr VM as a public, read-only Kestrel replay: uploads, billed model requests, investigator overrides and the API docs are off, and only the demo, its recorded answers and reads remain. See [scripts/README.md](scripts/README.md) for the deployment policy.

## Docs

| File | Purpose |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Contributor safeguards |
| [SPEC.md](SPEC.md) | Product specification (changes need user and team approval) |
| [frontend/README.md](frontend/README.md) | Frontend development, adapters, routes and structure |
| [frontend/DESIGN.md](frontend/DESIGN.md) | Design system: brand, tokens, board colours and components |
| [backend/README.md](backend/README.md) | Local analysis, model configuration and API controls |
| [backend/LLM_COSTS.md](backend/LLM_COSTS.md) | Measured cost of the LLM analysis and case chat |
| [generator/README.md](generator/README.md) | Case generator and the rules for changing it |
| [generator/EVALUATION.md](generator/EVALUATION.md) | Known consistency issues in the generated case |
| [cases/kestrel/README.md](cases/kestrel/README.md) | The Kestrel case contents (generated) |
| [scripts/README.md](scripts/README.md) | Vultr deployment, backups and operations |

## Fictional data

Every person, company, phone number (555-01xx), licence plate, address, domain (`.example`) and record in this repository and on the live demo is invented. Any resemblance to real people or organizations is coincidental. The Kestrel case is generated deterministically by [`generator/`](generator/README.md); its answer key is not in the repository and is never shown to the model.

## HackPrinceton Fall 2026

MapleTrace was originally built at [HackPrinceton](https://www.hackprinceton.com/) Fall 2026 and is now presented as a portfolio project.

**Team**

- Ryan ([@meizuflux](https://github.com/meizuflux))
- [Sujay Korada](https://github.com/crazycoder8)
- [KleefBellevue](https://github.com/KleefBellevue)
- [Crazycoder612](https://github.com/Crazycoder612)

## License

This project is licensed under the MIT License — see [LICENSE](LICENSE).
