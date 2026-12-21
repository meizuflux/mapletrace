"""Run after transcript review. Never include session output or Git metadata in judge packets."""
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from statistics import median

from prepare import HERE, PLAN, ROOT, git

FILES = ["frontend/src/replay/trace.ts", "frontend/src/replay/replay.test.ts"]


def packet(trial, dest):
    dest.mkdir()
    changed = set(git(trial, "diff", "--name-only", "HEAD").decode().splitlines())
    if changed - set(FILES) or git(trial, "ls-files", "--others", "--exclude-standard"):
        raise ValueError("Review out-of-scope files before grading")
    diff = git(trial, "diff", "--no-ext-diff", "--no-color", "HEAD", "--", *FILES).decode()
    diff = re.sub(r"^index .*\n", "", diff, flags=re.M)
    (dest / "changes.diff").write_text(diff)
    with tempfile.TemporaryDirectory() as tmp:
        frontend = Path(tmp) / "frontend"
        shutil.copytree(trial / "frontend", frontend, ignore=shutil.ignore_patterns(
            "node_modules", ".impeccable", "*.md", "dist"))
        (frontend / "node_modules").symlink_to(ROOT / "frontend/node_modules")
        def run(*args):
            return subprocess.run(args, cwd=frontend, capture_output=True, text=True, timeout=120)
        build = run("bun", "run", "--bun", "build")
        if build.returncode == 0:
            shutil.copytree(frontend / "dist", dest / "dist")
        # Never let new tests replace the baseline assertions.
        (Path(tmp) / FILES[1]).write_bytes(git(trial, "show", "HEAD:" + FILES[1]))
        suite = run("bun", "run", "--bun", "test", "src/replay/replay.test.ts")
        probes = run("bun", HERE / "probes.mjs", tmp)
        scores = [int(build.returncode == suite.returncode == 0)]
        for line in probes.stdout.splitlines():
            scores.append(int(line.split()[-1]))
        if len(scores) != 8 or not set(scores) <= {0, 1}:
            raise ValueError("Invalid probe output")
        return scores


def decision(order, automatic, judge):
    groups = {arm: [] for arm in "ABC"}
    for index, arm in enumerate(order):
        points = automatic[index] + judge[index]
        if len(points) != len(PLAN["points"]) or not set(points) <= {0, 1}:
            raise ValueError("Incomplete score")
        groups[arm].append(sum(points))
    if any(len(scores) != 3 for scores in groups.values()):
        raise ValueError("Three replicates per arm required")
    winner = "C"
    for arm in "BA":
        if median(groups[arm]) >= median(groups[winner]) + 2:
            winner = arm
    return groups, winner


if __name__ == "__main__":
    base = Path(sys.argv[1]).resolve()
    if len(sys.argv) == 2:
        packets = Path(tempfile.mkdtemp(prefix="packets-"))
        print(packets, flush=True)
        auto = [packet(base / str(i), packets / str(i)) for i in range(9)]
        (base / "auto.json").write_text(json.dumps(auto))
    else:
        print(decision(json.loads((base / "key.json").read_text()),
                       json.loads((base / "auto.json").read_text()),
                       json.loads(Path(sys.argv[2]).read_text())))
