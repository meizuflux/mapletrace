"""Upload publication regressions: member timestamps and evidence accepted only by a successful run."""

import io
import zipfile

from test_api_controls import api, sample_zip, uploaded


def _zip_bytes(member: str = "notes.txt", payload: bytes = b"hello", date_time=(2001, 2, 3, 4, 5, 6)) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        info = zipfile.ZipInfo(member, date_time=date_time)
        info.compress_type = zipfile.ZIP_DEFLATED
        archive.writestr(info, payload)
    return buffer.getvalue()


def _job_status(client, job_id: str) -> dict:
    return client.get(f"/status/{job_id}").json()


def test_failed_added_evidence_is_not_retained_and_retry_omits_it(uploaded, monkeypatch):
    appmod, client, case_id = uploaded
    case_dir = appmod._cases() / case_id
    before = [upload["stored"] for upload in appmod._read_json(case_dir / "case.json")["uploads"]]
    calls = []
    real_combine = appmod._combined_zip

    def fail_only_v2(case_path, uploads, version):
        calls.append((version, [upload["stored"] for upload in uploads]))
        if version == 2:
            raise RuntimeError("deterministic ingestion failure")
        return real_combine(case_path, uploads, version)

    monkeypatch.setattr(appmod, "_combined_zip", fail_only_v2)
    first = client.post(f"/cases/{case_id}/evidence",
                        files={"file": ("bad.zip", _zip_bytes("bad.txt", b"bad"), "application/zip")})
    assert first.status_code == 200, first.text
    first_job = _job_status(client, first.json()["jobId"])
    assert first_job["status"] == "failed"
    failed = calls[0][1][-1]
    assert calls[0][0] == 2 and failed not in before

    meta = appmod._read_json(case_dir / "case.json")
    assert [upload["stored"] for upload in meta["uploads"]] == before
    assert not meta.get("pending_uploads"), "a failed candidate is not left staged for later retries"

    retry = client.post(f"/cases/{case_id}/evidence",
                        files={"file": ("good.zip", _zip_bytes("good.txt", b"good"), "application/zip")})
    assert retry.status_code == 200, retry.text
    retry_job = _job_status(client, retry.json()["jobId"])
    assert retry_job["status"] == "ready"
    retry_stored = calls[-1][1][-1]
    assert calls[-1][0] == 3
    assert calls[-1][1] == [*before, retry_stored], "the retry sees accepted evidence plus its own input only"
    assert failed not in calls[-1][1]

    meta = appmod._read_json(case_dir / "case.json")
    assert [upload["stored"] for upload in meta["uploads"]] == [*before, retry_stored]
    assert failed not in [upload["stored"] for upload in meta["uploads"]]
    assert meta["versions"][meta["latest"]]["version"] == 3


def test_failed_first_upload_retries_without_the_failed_original(api, monkeypatch):
    appmod, client = api
    calls = []
    real_combine = appmod._combined_zip

    def fail_only_first(case_path, uploads, version):
        calls.append((version, [upload["stored"] for upload in uploads]))
        if version == 1:
            raise RuntimeError("deterministic ingestion failure")
        return real_combine(case_path, uploads, version)

    monkeypatch.setattr(appmod, "_combined_zip", fail_only_first)
    first = client.post("/upload", files={"file": ("first.zip", _zip_bytes("first.txt"), "application/zip")})
    assert first.status_code == 200, first.text
    case_id = first.json()["caseId"]
    assert _job_status(client, first.json()["jobId"])["status"] == "failed"

    case_dir = appmod._cases() / case_id
    meta = appmod._read_json(case_dir / "case.json")
    assert meta["uploads"] == [] and not meta.get("pending_uploads")

    retry = client.post(f"/cases/{case_id}/evidence",
                        files={"file": ("retry.zip", _zip_bytes("retry.txt"), "application/zip")})
    assert retry.status_code == 200, retry.text
    assert _job_status(client, retry.json()["jobId"])["status"] == "ready"
    retry_stored = calls[-1][1][-1]
    assert calls[-1] == (2, [retry_stored]), "the failed upload_1.zip is omitted from the retry"
    meta = appmod._read_json(case_dir / "case.json")
    assert [upload["stored"] for upload in meta["uploads"]] == [retry_stored]
    assert meta["versions"][meta["latest"]]["version"] == 2


def test_late_older_version_cannot_remove_newer_accepted_uploads(api, tmp_path):
    """Publication is monotonic in evidence version: a slow earlier job can add, never replace, newer evidence."""
    appmod, _ = api
    case_dir = tmp_path / "case"
    (case_dir / "analysis" / "v2").mkdir(parents=True)
    (case_dir / "analysis" / "v3").mkdir()
    uploads = [{"stored": name} for name in ("upload_1.zip", "upload_2.zip", "upload_3.zip")]
    appmod._write_json(case_dir / "case.json", {
        "caseId": "case", "uploads": [uploads[0]], "pending_uploads": [{"stored": "upload_2.zip", "version": 2},
                                                                         {"stored": "upload_3.zip", "version": 3}],
        "versions": [{"version": 1}], "latest": 0})

    appmod._publish_version(case_dir, 3, [uploads[0], uploads[2]],
                            {"out_dir": str(case_dir / "analysis" / "v3"), "changes": 0})
    appmod._publish_version(case_dir, 2, [uploads[0], uploads[1]],
                            {"out_dir": str(case_dir / "analysis" / "v2"), "changes": 0})

    meta = appmod._read_json(case_dir / "case.json")
    assert [upload["stored"] for upload in meta["uploads"]] == ["upload_1.zip", "upload_3.zip", "upload_2.zip"]
    assert [version["version"] for version in meta["versions"]] == [1, 3, 2]
    assert meta["versions"][meta["latest"]]["version"] == 3
    assert not meta.get("pending_uploads")
