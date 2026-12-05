"""Public API readiness, immutable caches, verification and failure regressions."""

import json
import sqlite3
from unittest.mock import Mock

import pytest

from test_api_controls import api, uploaded, sample_zip, _assert_envelope


def test_board_cache_is_per_version_and_defensive(api, tmp_path, monkeypatch):
    appmod, _ = api
    path = tmp_path / "board.json"
    path.write_text('{"nodes": [{"id": "original"}]}')
    reader = Mock(wraps=appmod._read_json)
    monkeypatch.setattr(appmod, "_read_json", reader)
    first = appmod._board_data(path)
    first["nodes"][0]["id"] = "mutated"
    assert appmod._board_data(path)["nodes"][0]["id"] == "original"
    assert reader.call_count == 1
    path.write_text('{"nodes": []}')
    assert appmod._board_data(path) == {"nodes": []}
    assert reader.call_count == 2
    other = tmp_path / "v2" / "board.json"
    other.parent.mkdir()
    other.write_text('{"nodes": [{"id": "second"}]}')
    assert appmod._board_data(other)["nodes"][0]["id"] == "second"
    assert reader.call_count == 3  # a different version is parsed separately


@pytest.mark.parametrize("detail", [None, {}, {"../outside": "0" * 64}, {"board.json": "0" * 64}])
def test_audit_requires_exact_output_manifest(uploaded, detail):
    appmod, client, case_id = uploaded
    _, analysis = appmod._latest_dirs(case_id)
    with sqlite3.connect(analysis / "analysis.db") as con:
        if detail is None:
            con.execute("DELETE FROM audit_log WHERE action = 'outputs_written'")
        else:
            con.execute("UPDATE audit_log SET detail_json=? WHERE action='outputs_written'", (json.dumps(detail),))
    body = client.get(f"/cases/{case_id}/audit-chain").json()
    assert body["verified"] is False
    assert any("output hash manifest" in check["message"] and not check["ok"] for check in body["checks"])


def test_audit_rate_limit_precedes_verification(uploaded, monkeypatch):
    appmod, client, case_id = uploaded
    appmod.AUDIT_LIMITER = appmod._RateLimiter(1)
    calls = []
    real = appmod.verify_run

    def counting(*args, **kwargs):
        calls.append(1)
        return real(*args, **kwargs)

    monkeypatch.setattr(appmod, "verify_run", counting)
    assert client.get(f"/cases/{case_id}/audit-chain").status_code == 200
    _assert_envelope(client.get(f"/cases/{case_id}/audit-chain"), 429, "rate_limited")
    assert len(calls) == 1, "the rejected request must not start verification"


def test_failed_jobs_hide_current_and_historical_exception_text(api, monkeypatch):
    appmod, client = api
    root = appmod._cases() / "case"
    root.mkdir()
    appmod._write_json(root / "case.json", {})
    monkeypatch.setattr(appmod, "_llm_config", Mock(side_effect=RuntimeError("PRIVATE_MARKER /secret/path")))
    job_id = "a" * 32
    appmod._run_version(job_id, "case", 1, None)
    assert client.get(f"/status/{job_id}").json()["message"] == appmod.PUBLIC_JOB_FAILURE
    appmod._job(job_id, message="PRIVATE_MARKER /secret/path", trace="PRIVATE_MARKER")
    response = client.get(f"/status/{job_id}")
    assert "PRIVATE_MARKER" not in response.text


def test_trace_uses_latest_published_version(uploaded):
    appmod, client, case_id = uploaded
    root = appmod._cases() / case_id
    ingest, _ = appmod._latest_dirs(case_id)
    event = {"seq": 1, "type": "run_finished", "status": "ready"}
    (ingest / "trace.jsonl").write_text(json.dumps(event) + "\n")
    stale = root / "ingest" / "v999"
    stale.mkdir()
    (stale / "trace.jsonl").write_text(json.dumps({**event, "status": "failed"}) + "\n")
    assert client.get(f"/cases/{case_id}/trace").json()["status"] == "ready"


@pytest.mark.parametrize("job_status, has_events", [("processing", False), ("processing", True),
                                                   ("failed", False), ("failed", True)])
def test_trace_follows_the_initial_import_until_a_run_is_published(api, job_status, has_events):
    appmod, client = api
    case_id = f"initial-{job_status}-{'events' if has_events else 'empty'}"
    root = appmod._cases() / case_id
    root.mkdir()
    job_id = "c" * 32
    appmod._write_json(root / "case.json", {"caseId": case_id, "versions": [], "latest": None, "jobId": job_id,
                                            "trace_job": {"id": job_id, "version": 1}})
    lines = []
    if has_events:
        lines.append({"seq": 1, "type": "run_started", "mode": "live" if job_status == "processing" else "replay"})
        if job_status == "failed":
            lines.append({"seq": 2, "type": "run_finished", "status": "failed"})
        (root / "ingest" / "v1").mkdir(parents=True)
        (root / "ingest" / "v1" / "trace.jsonl").write_text(
            "".join(json.dumps(event) + "\n" for event in lines))
    appmod._job(job_id, status=job_status, message="private /filesystem/path")

    body = client.get(f"/cases/{case_id}/trace").json()
    assert body["status"] == job_status
    assert [event["seq"] for event in body["events"]] == [event["seq"] for event in lines]
    assert body["next"] == (lines[-1]["seq"] if lines else 0)
    if job_status == "failed":
        assert body["message"] == appmod.PUBLIC_JOB_FAILURE
    else:
        assert "message" not in body
    assert client.get(f"/status/{job_id}").json()["status"] == job_status


def test_trace_keeps_the_published_run_when_a_later_import_runs_or_fails(uploaded):
    appmod, client, case_id = uploaded
    root = appmod._cases() / case_id
    before = client.get(f"/cases/{case_id}/trace").json()
    board_before = client.get(f"/cases/{case_id}").json()
    assert before["status"] == "ready" and before["events"]

    job_id = "b" * 32
    case_path = root / "case.json"
    meta = appmod._read_json(case_path)
    appmod._write_json(case_path, {**meta, "trace_job": {"id": job_id, "version": 2}})
    later = root / "ingest" / "v2"
    later.mkdir()
    (later / "trace.jsonl").write_text(
        '{"seq": 1, "type": "run_started", "mode": "live"}\n'
        '{"seq": 2, "type": "run_finished", "status": "failed"}\n')

    appmod._job(job_id, status="processing")
    processing = client.get(f"/cases/{case_id}/trace").json()
    assert processing == before, "a newer import must not replace the published board's replay"
    assert client.get(f"/status/{job_id}").json()["status"] == "processing"

    appmod._job(job_id, status="failed", message="private /filesystem/path")
    failed = client.get(f"/cases/{case_id}/trace").json()
    assert failed == before, "a failed later import must leave the published replay ready with its own events"
    assert "message" not in failed
    status = client.get(f"/status/{job_id}").json()
    assert status["status"] == "failed" and status["message"] == appmod.PUBLIC_JOB_FAILURE
    assert client.get(f"/cases/{case_id}").json() == board_before


def test_readiness_checks_data_and_snapshot(api, tmp_path, monkeypatch):
    appmod, client = api
    appmod.READ_ONLY = True
    monkeypatch.setattr(appmod.INVESTIGATOR.__class__, "live", lambda self: True)
    appmod.DEMO_SNAPSHOT = tmp_path / "missing.tar.gz"
    missing = client.get("/health")
    assert missing.status_code == 503
    body = missing.json()
    assert body["ok"] is False and body["readiness"]["demoSnapshot"] is False
    assert body["llmLive"] is False
    blocked = tmp_path / "not-a-directory"
    blocked.write_text("blocked")
    appmod.DATA = blocked
    inaccessible = client.get("/health")
    assert inaccessible.status_code == 503
    assert inaccessible.json()["readiness"]["dataAccessible"] is False


def test_lifespan_rejects_invalid_model_configuration(api, monkeypatch):
    import asyncio

    appmod, _ = api
    real = appmod.models.resolve

    def resolve(role):
        if role == "labels":
            raise ValueError("bad model setting")
        return real(role)

    monkeypatch.setattr(appmod.models, "resolve", resolve)

    async def enter():
        async with appmod._lifespan(appmod.app):
            pass

    with pytest.raises(ValueError, match="invalid model configuration for labels"):
        asyncio.run(enter())


def test_case_chat_services_are_bounded(api, monkeypatch):
    appmod, _ = api
    monkeypatch.setattr(appmod, "MAX_CASE_SERVICES", 2)
    for index in range(3):
        case_id = f"case-{index}"
        root = appmod._cases() / case_id
        root.mkdir()
        appmod._write_json(root / "case.json", {})
        appmod._case_chat_service(case_id)
    assert list(appmod._case_chat_services) == ["case-1", "case-2"]


@pytest.mark.parametrize("value", ["0", "-1", "nope", "1.5"])
def test_bad_upload_limit_has_actionable_error(api, monkeypatch, value):
    appmod, _ = api
    monkeypatch.setenv("MAPLETRACE_MAX_UPLOAD_MB", value)
    with pytest.raises(ValueError, match="MAPLETRACE_MAX_UPLOAD_MB must be a positive integer"):
        appmod._upload_limit()
