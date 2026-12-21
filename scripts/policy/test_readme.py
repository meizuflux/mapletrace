"""Check the root README against the files shipped with this checkout, offline."""
import csv
import io
import json
import re
import tarfile
import unittest
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[2]
README = ROOT / "README.md"


class ReadmeTests(unittest.TestCase):
    def setUp(self):
        self.text = README.read_text(encoding="utf-8")

    def test_local_links_and_images(self):
        # Inline Markdown links (including linked images) and the HTML header.
        links = re.findall(r'\]\(([^\s)]+)|(?:href|src|srcset)="([^"]+)"', self.text)
        for markdown, html in links:
            url = urlsplit(markdown or html)
            if url.scheme or url.netloc:
                continue
            with self.subTest(link=url.geturl()):
                path = ROOT / unquote(url.path) if url.path else README
                self.assertTrue(path.is_file(), f"Missing README target: {path}")
                if url.fragment:
                    headings = re.findall(r"^#{1,6} +(.+)$", path.read_text(encoding="utf-8"), re.M)
                    anchors = {re.sub(r"[^\w -]", "", h.lower()).replace(" ", "-") for h in headings}
                    self.assertIn(unquote(url.fragment), anchors)

    def test_document_paths(self):
        # Also catch references outside links, e.g. a path in a command.
        for name in re.findall(r"(?<![\w./-])[\w./-]+\.md\b", self.text):
            self.assertTrue((ROOT / name).is_file(), f"Missing document: {name}")

    def test_make_commands(self):
        targets = set(re.findall(r"^([\w-]+):", (ROOT / "Makefile").read_text(), re.M))
        commands = re.findall(r"(?:^|`)make +([\w-]+)", self.text, re.M)
        self.assertIn("dev", commands)
        self.assertFalse(set(commands) - targets, f"Unknown make targets: {set(commands) - targets}")

    def test_demo_counts(self):
        with tarfile.open(ROOT / "backend/demo/kestrel.tar.gz") as archive:
            report = archive.extractfile("./ingest/v1/ingest_report.json")
            manifest = archive.extractfile("./ingest/v1/evidence/kestrel_case/evidence/MANIFEST.csv")
            assert report and manifest
            totals = json.load(report)["totals"]
            rows = csv.DictReader(io.TextIOWrapper(manifest, encoding="utf-8-sig"))
            modalities = {row["modality"] for row in rows}
        for label, count in (("files", totals["files"]), ("records", totals["records"]),
                             ("kinds of evidence", len(modalities))):
            with self.subTest(label=label):
                self.assertRegex(self.text, rf"\b{count:,} {label}\b")
