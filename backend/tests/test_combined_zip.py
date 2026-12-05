"""Combined evidence archives keep their source members' timestamps and safe paths."""

import zipfile

from test_api_controls import api


def test_combined_zip_preserves_member_timestamps(api, tmp_path):
    """Two ordinary uploads keep the timestamps of their members instead of the 1980 ZIP default."""
    appmod, _ = api
    uploads = tmp_path / "uploads"
    uploads.mkdir()
    dates = {"first.zip": (1999, 1, 2, 3, 4, 6), "second.zip": (2020, 12, 31, 23, 59, 58)}
    for name, date_time in dates.items():
        with zipfile.ZipFile(uploads / name, "w") as archive:
            info = zipfile.ZipInfo("folder/notes.txt", date_time=date_time)
            info.compress_type = zipfile.ZIP_DEFLATED
            archive.writestr(info, b"hello")

    result = appmod._combined_zip(tmp_path, [{"stored": name} for name in dates], 2)
    with zipfile.ZipFile(result) as archive:
        assert archive.namelist() == ["first/folder/notes.txt", "second/folder/notes.txt"]
        for name, date_time in dates.items():
            info = archive.getinfo(f"{name[:-4]}/folder/notes.txt")
            assert info.date_time == date_time
            assert archive.read(info) == b"hello"


def test_combined_zip_skips_unsafe_members_while_combining(api, tmp_path):
    """Validation still runs before a member is streamed into the combined archive."""
    appmod, _ = api
    uploads = tmp_path / "uploads"
    uploads.mkdir()
    with zipfile.ZipFile(uploads / "first.zip", "w") as archive:
        archive.writestr("folder/notes.txt", b"safe")
        archive.writestr("../escape.txt", b"unsafe")
        archive.writestr("/absolute.txt", b"unsafe")
    with zipfile.ZipFile(uploads / "second.zip", "w") as archive:
        archive.writestr("tiny.txt", b"hello")

    result = appmod._combined_zip(tmp_path, [{"stored": "first.zip"}, {"stored": "second.zip"}], 2)
    with zipfile.ZipFile(result) as archive:
        assert archive.namelist() == ["first/folder/notes.txt", "second/tiny.txt"]
        assert archive.read("first/folder/notes.txt") == b"safe"
