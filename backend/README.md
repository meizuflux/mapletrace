# MapleTrace backend

Three packages take an uploaded case `.zip` all the way to a cited investigation board:

```
upload.zip ──► mapletrace_ingest ──► case.db ──► mapletrace_reason ──► board.json / analysis.json ──► mapletrace_api ──► frontend
              (ingest, parse,      (immutable    (timeline, links, contradictions,       (FastAPI: upload, status,
               clean, audit)        evidence)     explanations, gaps, next steps,          case, sources, overrides,
                                                  insights, verification)                 new evidence)
```

- **`mapletrace_ingest`:** turns the ZIP into `case.db`. Every row traces back to the exact file and line, row, page or JSON path it came from.
- **`mapletrace_reason`:** the logical reasoning pipeline. It uses traditional ML and rules, plus an optional LangChain deep-agent investigator.
- **`mapletrace_api`:** the HTTP service the frontend calls.

The backend owns case data in `case.db`, `board.json`, and `analysis.json`. The frontend adapter maps those outputs to `CaseData`.

## Quick start

Requires [uv](https://docs.astral.sh/uv/) and Python 3.11.4+ (3.12 pinned in `.python-version`); the snapshot restore in `/demo` uses `tarfile`'s `filter="data"` extraction guard, which Python added in 3.12 and backported to 3.11.4, 3.10.12, 3.9.17 and 3.8.17. The backend is a uv project: dependencies live in `pyproject.toml` (test tools in the `dev` group) and are locked in `uv.lock`. From the repository root, `make backend-install` runs `uv sync --locked` into `backend/.venv`, and `make backend-test`, `make backend-ingest-kestrel`, `make backend-analyze-kestrel` and `make backend-serve` run the steps below. `make dev` also starts the frontend.

By hand, from `backend/` (`uv run` uses the locked environment; the `python -m ...` commands below work the same with `uv run` in front, or with `.venv` activated):

```sh
uv sync                                                     # install from uv.lock (dev group included)
uv run python -m mapletrace_ingest ingest ../cases/kestrel/kestrel_case_upload.zip --out runs/kestrel
uv run python -m mapletrace_reason analyze runs/kestrel     # writes runs/kestrel/analysis/v1/{board,analysis,graph}.json
uv run uvicorn mapletrace_api.app:app --port 8000           # then POST /upload, GET /cases/{id}
uv run python -m mapletrace_ingest verify runs/kestrel      # re-check evidence hashes, DB hash, audit chain
uv run pytest -q                                            # testpaths = tests
uv add <package>                                            # add a dependency (uv add --dev for test tools); commit uv.lock
```

Options for `ingest`:
- `--tz America/Los_Angeles`: time zone for timestamps that don't specify one. Defaults to UTC, or to the time zone named in a submitted manifest.
- `--dayfirst`: read `03/04/2026` as 3 April.
- `--country-code`: country code for local phone numbers.
- `--overwrite`: replace a previous run. It refuses to delete any folder that isn't a previous run.

From Python (as `POST /upload` does):

```python
from mapletrace_ingest.pipeline import ingest_zip
report = ingest_zip("upload.zip", "data/jobs/<job_id>", timezone="America/Los_Angeles")
```

## Output

```
runs/kestrel/
  case.db               SQLite database (schema below)
  evidence/             read-only working copies of every file (nested archives and email attachments included)
  ingest_report.json    coverage report: counts, key entities, manifest check, gaps, per-file decisions
  ingest_summary.md     the same report, human-readable
  run_manifest.json     database SHA-256 + audit-chain head, for `verify`
```

## Results on the Kestrel case

All 57 files parse: about 5,600 records, 5,339 of them timestamped. All 56 `MANIFEST.csv` hashes match.

- **Time basis:** each file's `time_basis` is applied. UTC files stay UTC, and local wall-time files are read as `America/Los_Angeles`. Ortega's "around 11:30 at night" on "Saturday 10/17" resolves to 23:30 PDT.
- **Evidence IDs:** files carry their manifest evidence ID (e.g. `EV-071`), so citations can use `{evidence_id, locator}`.
- **Transcripts:** turns keep the document's own line numbers as `locator.doc_line`, and speakers resolve to full names ("REYES" → "Det. Ana Reyes").
- **Phone exports:** attributed to their custodian, with direction resolving sender and recipient.
- **Calendar and location:** the calendar yields 224 events, and the semantic location history yields 509 visits and movements, with low-confidence items flagged.

The Kestrel ZIP is exercised by `tests/test_formats.py`, `tests/test_reason.py`, `tests/test_ml.py`, `tests/test_media.py`, `tests/test_vision.py`, and `tests/test_label_llm.py`. Demo install and chat are covered by `tests/test_demo_install.py`, `tests/test_api_controls.py`, and `tests/test_chat.py`. The committed-snapshot smoke test in `tests/test_api_controls.py` installs Kestrel, checks the audit chain and trace, and replays all four recorded answers.

## Sample case

`python examples/make_sample_case.py` builds a small fictional case, `examples/harbor_street_case.zip`, used by the tests. Kestrel remains the main demo case.

---

# Reasoning pipeline (`mapletrace_reason`)

```sh
python -m mapletrace_reason analyze runs/kestrel                                   # deterministic, no API key needed
python -m mapletrace_reason analyze runs/kestrel --llm                             # + LLM claim extraction and deep-agent investigator
python -m mapletrace_reason analyze runs/kestrel_v2 --previous runs/kestrel/analysis   # after new evidence: what changed
python -m mapletrace_reason override runs/kestrel <stable_key> dismiss --note "reader under repair"
```

`case.db` is opened read-only. Each run writes a new version, `runs/<case>/analysis/vN/`, containing:
- **`board.json`:** the frontend `CaseData`, plus extra fields.
- **`analysis.json`:** every item with full detail.
- **`graph.json`:** nodes and edges.
- **`analysis.db`:** an items table and an audit log that continues the ingestion audit chain without a break.

## LLM layer (`--llm`)

Set the API key of the configured provider (`ANTHROPIC_API_KEY` for the default) in your environment; never commit it. With `--llm`:
- **Claim extraction:** `claude-sonnet-5-5` by default (see [Choosing models](#choosing-models); `--model` on the CLI) extracts claims from each statement and interview using structured output (`method="json_schema"`, since Sonnet 5.5 rejects forced tool use). Every claim must cite a sentence ID from that document; invented IDs are discarded.
- **Investigator:** a deepagents agent (`deepagents` 0.7.x) gets read-only tools (`list_explanations`, `list_open_questions`, `list_ml_signals`, `search_records`, `get_record`) and two guarded writers:
  - `record_insight` rejects insights without valid record IDs, and downgrades "high" to "medium" with fewer than three independent sources.
  - `answer_question` can mark a gap partially resolved, never resolved.
- **Verifier subagent:** the investigator's model (`--verifier-model` on the CLI) checks citations.
- **Audit:** every model call and tool call is written to the audit log.
- **Sandboxing:** the agent runs in deepagents' in-memory sandbox, with no file system or shell access.
- **Labelling:** agent output is marked `generated_by: agent:<model>` and `inferred`.

### Choosing models

Each LLM role reads its own setting, a provider-qualified model string that LangChain's `init_chat_model` dispatches (`mapletrace_reason/models.py`):

| Role | Setting | Default | Used for |
|---|---|---|---|
| investigator | `MAPLETRACE_INVESTIGATOR_MODEL` (legacy `MAPLETRACE_LLM_MODEL`) | `anthropic:claude-sonnet-5-5` | Import-time claim extraction, the investigator agent and its verifier |
| chat | `MAPLETRACE_CHAT_MODEL` | the investigator's model | Case chat |
| vision | `MAPLETRACE_VISION_MODEL` | the investigator's model | Photo and video descriptions |
| labels | `MAPLETRACE_LABELS_MODEL` | `anthropic:claude-haiku-5-5` | Readable label annotation |

- **Switching provider** is only a setting, for example `MAPLETRACE_INVESTIGATOR_MODEL=google_genai:gemini-3-pro` with `GOOGLE_API_KEY` (or `GEMINI_API_KEY`). `langchain-anthropic` and `langchain-google-genai` are installed by default (deepagents already depends on the Google package, so listing it changes no installed package or tool schema). Another provider needs its LangChain package, installed ad hoc (`uv pip install langchain-openai`) rather than added to the lock. Bare names keep working: `gemini-...` means Google, `gpt-...` OpenAI, anything else Anthropic.
- **Chat may differ from import:** the chat model is independent of the model that analysed the case, because chat reads the finished analysis, not the model's history.
- **Live versus replay** follows the role's provider: `/health` `llmLive` and `analysis_mode=live` need the investigator's key, chat records only with the chat model's key, and `needs_api_key` errors name the variable to set. `/health` `models` lists each role's `provider:model` and whether it could call its provider (never a key); chat status adds `modelId`, and LLM runs record `models` in the trace's `run_started`.
- **Caches:** request keys contain the model class and name, so answers recorded with one model never replay for another: switching a role's model makes its cache miss (record again, billed) while the other roles still replay. Anthropic models are recorded under their plain name, so the committed caches, made with the defaults, still hit. Only Anthropic and OpenAI models receive the `reasoning_effort` setting; other providers use their own default.

### Cached LLM results

One deep analysis of Kestrel costs about $1.30 with `claude-sonnet-5-5`; replays are free. [LLM_COSTS.md](LLM_COSTS.md) has the breakdown and the chat estimate.

Model calls cost money, so responses are recorded per uploaded archive in `backend/llm_cache/<archive sha256>.jsonl`, keyed by a hash of each request. These files are committed.
- **Replay:** an upload whose archive matches a cache file replays it automatically, even without the `llm` flag. It needs no API key and never calls the API: a miss raises before any request is sent, the failed call is logged, and the deterministic analysis continues.
- **Damaged recordings:** a truncated or malformed JSONL line is skipped and counted as `corrupt` in the cache statistics; intact entries around it still replay, the lost response stays a strict `CacheMiss`, and a new recording starts on a fresh line.
- **Record:** `--llm` (CLI) or `llm=true` (upload) reuses cached responses and records the ones it lacks. Those calls are billed.
- **CLI:** `--llm-cache record|replay|off` (default `record`).
- **Demo snapshot:** `backend/demo/kestrel.tar.gz` holds the finished Kestrel case, including the replayed LLM results. `POST /demo` installs it as case `kestrel-demo`, which is instant and makes no model calls, and writes the snapshot's SHA-256 to `demo_snapshot.sha256` in the case folder. It reinstalls when that hash no longer matches the committed snapshot or a version lacks its `trace.jsonl` (installs from before the run trace never replayed), carrying `overrides.jsonl` over and re-applying it. The snapshot omits the uploaded ZIP; `POST /demo` restores it from `cases/kestrel/` after checking its hash.
- **Rebuilding:** `make backend-llm-record` makes one billed run that records responses for the Kestrel ZIP. `make backend-demo-snapshot` rebuilds the snapshot by replaying the cache, and refuses if any response is missing. Both go through the same code path as `POST /upload`, so their requests match later uploads of the same archive.
- **When to re-record:** changing prompts, tools, model settings or anything in the analysis that the model sees changes the request hashes, so record again and rebuild the snapshot. The names, docstrings (whitespace included) and outputs of the tools in `llm.read_tools` are part of the request, and chat uses the same tools, so editing them invalidates both caches.

## API (`mapletrace_api`)

```sh
uvicorn mapletrace_api.app:app --port 8000      # CORS allows localhost:5173 and 127.0.0.1:5173 (MAPLETRACE_CORS to change)
```

When several records share a locator label, `viewer.py` uses `split_by_excerpt` to identify the cited record on the `/view` route and exposes other matching ranges separately. The frozen Kestrel snapshot keeps its original analysis record IDs.

**Abuse controls.** Because the public deployment has no accounts, the API bounds expensive work by default:

- `MAPLETRACE_READ_ONLY` (`1`/`0`, default `0`): the strict public-demo switch. When on, every analyst mutation (`POST /upload`, `POST /cases/{id}/evidence`, `POST /cases/{id}/overrides`) returns `403 read_only`, the API docs (`/docs`, `/redoc`, `/openapi.json`) do not exist and return the ordinary `404 not_found`, and chat is replay-only even when a provider key is configured (an uncached question returns `403 replay_only`). `POST /demo`, every GET and recorded Kestrel answers keep working. The Vultr deployment sets it to `1`; local development leaves it off. It is read at process start, so a change needs a restart.
- `MAPLETRACE_ALLOW_UPLOADS` (`1`/`0`, default `1`): when `0`, every `POST /upload` and `POST /cases/{id}/evidence` returns `403 uploads_disabled`, whatever the analysis mode. `POST /demo` and every read route keep working, so a public deployment can serve the committed Kestrel demo and its recorded answers without accepting new data. The Vultr deployment sets it to `0`.
- `MAPLETRACE_ALLOW_LIVE` (`1`/`0`, default `1`): when `0`, uploads with `analysis_mode=live` or `llm=true` and changes to a live-analysis case return `403 live_disabled`. Recorded chat remains available. Uncached questions return `403 replay_only`. The Vultr deployment sets it to `0`.
- `MAPLETRACE_API_TOKEN` (optional): when set, mutating endpoints (`/upload`, `/cases/{id}/chat`, `/cases/{id}/evidence`, `/cases/{id}/overrides`) require `Authorization: Bearer <token>`. `POST /demo` stays public so the demo entry point keeps working.
- `MAPLETRACE_CHAT_RATE_LIMIT_PER_MIN` (default 60), `MAPLETRACE_UPLOAD_RATE_LIMIT_PER_MIN` (default 30) and `MAPLETRACE_DEMO_RATE_LIMIT_PER_MIN` (default 12): per-client sliding windows; `0` disables a limit and an exceeded limit returns `429 rate_limited`. The public deployment uses 6/10/6. Limits are in-process, so they reset on restart and do not span replicas.
- `MAPLETRACE_AUDIT_RATE_LIMIT_PER_MIN` (default 6) applies the same per-client policy to audit verification.
- `MAPLETRACE_TRUST_PROXY` (default `0`): with a known reverse proxy, take the client address from the last `X-Forwarded-For` hop. The Vultr compose enables it because Caddy is the only public entry point.
- `GET /health` adds `policy: {readOnly, uploads, liveUploads, liveChat, tokenRequired, chatRateLimitPerMinute, uploadRateLimitPerMinute}` (never keys); its `llmLive` is true only when a key is configured *and* live work is allowed.
- `GET /status/{jobId}` returns the run summary without `out_dir`; no absolute server paths are exposed.

With `MAPLETRACE_ALLOW_UPLOADS=0`, existing cases stay readable: the allow flags bound new data, writes and model cost, not read access. Keep only fictional data on a public instance.

## Not done yet
- **Content analysis:** OCR and speech-to-text. See [Media and labels](#media-and-labels) for the available vision annotations.
- **Cleaning rules from the plan:** reader clock drift correction, plate edit distance, message noise classifier, RFID single misses.
- **Scorer:** an evaluation against the locally generated answer key (`make data-truth`).
- **Not parsed yet:** XLSX, phone backup SQLite databases, disk images. They're hashed and listed as `unsupported`.

## Media and labels

Use ffmpeg for video frames. PyAV changes the replay cache keys. The billed targets `make backend-vision-record`, `make backend-label-record` and `make backend-chat-record` record descriptions, card labels and suggested answers respectively.
