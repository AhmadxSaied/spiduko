import json, time
from backend.engine import Engine
from backend.model import SudokuBoard
from backend.api import _serialize_snapshots

hard = "800000000003600000070090200050007000000045700000100030001000068008500010090000400"
board = [[int(hard[r*9+c]) for c in range(9)] for r in range(9)]

t = time.time(); sb = SudokuBoard(board)
print("construct (is_solvable):", round(time.time()-t, 2), "s")

e = Engine(); t = time.time(); ok = e.solve(sb)
print("solve:", ok, round(time.time()-t, 2), "s,", len(e.snapshots), "snapshots")
print("payload:", round(len(json.dumps(_serialize_snapshots(e.snapshots)))/1e6, 1), "MB")