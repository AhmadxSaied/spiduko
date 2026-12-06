import json, random, statistics, time
from pathlib import Path
try:
    from backend.model import SudokuBoard as Board
except ImportError:
    from backend.model import SudokoBoard as Board
from backend.engine import Engine
from backend.api import _serialize_snapshots

FILE = Path("benchmarks/puzzles.json")
if not FILE.exists():  # create once, then copy the file so every version uses the same puzzles
    FILE.parent.mkdir(exist_ok=True)
    wiki = "530070000600195000098000060800060003400803001700020006060000280000419005000080079"
    hard = "800000000003600000070090200050007000000045700000100030001000068008500010090000400"
    grid = lambda s: [[int(s[r*9+c]) for c in range(9)] for r in range(9)]
    puzzles = {"classic": grid(wiki), "hard-inkala": grid(hard)}
    for name, keep, seed in (("easy-gen", 0.5, 1), ("intermediate-gen", 0.4, 2), ("hard-gen", 0.3, 3)):
        random.seed(seed); puzzles[name] = Board(keep_prob=keep).board
    FILE.write_text(json.dumps(puzzles))
puzzles = json.loads(FILE.read_text())

RUNS = 5
print(f"{'puzzle':18} {'check s':>8} {'solve s':>8} {'steps':>7} {'backtr':>7} {'assign':>7} {'elim':>7} {'MB':>6}")
for name, grid in puzzles.items():
    chk, slv = [], []
    for _ in range(RUNS):
        t = time.perf_counter(); b = Board([r[:] for r in grid]); chk.append(time.perf_counter() - t)
        e = Engine(); t = time.perf_counter(); e.solve(b); slv.append(time.perf_counter() - t)
    steps = [s["step"] for s in e.snapshots]
    mb = len(json.dumps(_serialize_snapshots(e.snapshots))) / 1e6
    print(f"{name:18} {statistics.median(chk):8.2f} {statistics.median(slv):8.2f} {len(steps):7} "
          f"{steps.count('Backtrack'):7} {steps.count('Assignment'):7} "
          f"{sum(s.startswith('AC3 elim') for s in steps):7} {mb:6.1f}")