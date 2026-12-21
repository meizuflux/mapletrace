"""Materialize independent, history-free trials from the registered tree. No model calls."""
import hashlib
import json
import random
import shutil
import subprocess
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
PLAN = json.loads((HERE / "plan.json").read_text())
DOMAIN = {"SPEC.md", "frontend/DESIGN.md", "frontend/CHAT.md",
          "backend/TRACE.md", "backend/LABELS.md", "backend/MEDIA.md", "backend/LLM_COSTS.md"}


def git(root, *args):
    return subprocess.check_output(["git", "-C", root, *args])


def text_asset(name):
    return (name.endswith((".md", ".mdc")) or name.startswith(".agents/skills/impeccable/agents/")
            or name.endswith(("design.json", "command-metadata.json")))


def prepare():
    base = Path(tempfile.mkdtemp(prefix="maple-audit-"))
    print(base, flush=True)
    revision = PLAN["baseline"]
    names = git(ROOT, "ls-tree", "-r", "--name-only", revision).decode().splitlines()
    # Export individual blobs so omitted files cannot be recovered from Git history.
    seed = base / "seed"
    seed.mkdir()
    for name in names:
        if not text_asset(name) and not name.startswith(("frontend/", "backend/mapletrace_", "backend/tests/")):
            continue
        if name.startswith(("generator/", "cases/")) and not name.endswith(".md"):
            continue
        path = seed / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(git(ROOT, "show", f"{revision}:{name}"))
    minimal = (ROOT / "AGENTS.md").read_bytes()
    order = list("ABC" * 3)
    random.SystemRandom().shuffle(order)
    common = None
    for index, arm in enumerate(order):
        trial = base / str(index)
        shutil.copytree(seed, trial)
        if arm != "A":
            for path in trial.rglob("*"):
                name = path.relative_to(trial).as_posix()
                if path.is_file() and text_asset(name) and not (arm == "B" and name in DOMAIN):
                    path.unlink()
            (trial / "AGENTS.md").write_bytes(minimal)
            shutil.rmtree(trial / ".agents", ignore_errors=True)
        git(trial, "init", "-q")
        git(trial, "add", "-f", ".")
        git(trial, "commit", "-q", "-S", "-m", "Baseline")
        assert not git(trial, "status", "--porcelain")
        tree = [line for line in git(trial, "ls-files", "-s").decode().splitlines()
                if not text_asset(line.split("\t", 1)[1])]
        if common is None:
            common = tree
        assert common == tree
    shutil.rmtree(seed)
    (base / "key.json").write_text(json.dumps(order))
    print("Common tree", hashlib.sha256("\n".join(common).encode()).hexdigest())


if __name__ == "__main__":
    prepare()
