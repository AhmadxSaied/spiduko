import random
from typing import Any, Dict, List, Literal, Optional

from fastapi import Body, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import uvicorn
from backend.controller import SudokuController
from backend.checks import check
from backend.model import SudokuBoard

app = FastAPI(title="Lab-3 Sudoku CSP API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

controller = SudokuController()


class CustomBoardRequest(BaseModel):
    board: List[List[int]] = Field(..., min_length=9, max_length=9)


class InteractiveRequest(BaseModel):
    board: Optional[List[List[int]]] = None


class MoveRequest(BaseModel):
    row: int = Field(..., ge=0, le=8)
    col: int = Field(..., ge=0, le=8)
    value: int = Field(..., ge=0, le=9)


class PresetRequest(BaseModel):
    difficulty: Literal["easy", "intermediate", "hard", "conflict"]


def _serialize_snapshots(snapshots: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    serialized: List[Dict[str, Any]] = []
    for snap in snapshots:
        raw_diffs = snap.get("domain_diffs", {})
        domain_diffs = {
            (key if isinstance(key, str) else f"{key[0]},{key[1]}"): vals
            for key, vals in raw_diffs.items()
        }
        serialized.append(
            {
                "step": snap.get("step", ""),
                "board_diffs": snap.get("board_diffs", []),
                "domain_diffs": domain_diffs,
            }
        )
    return serialized


@app.post("/api/game/generate")
def generate_game() -> Dict[str, Any]:
    return controller.start_generated_game()


@app.post("/api/game/preset")
def generate_preset(req: PresetRequest) -> Dict[str, Any]:
    keep_probs = {
        "easy": 0.5,
        "intermediate": 0.4,
        "hard": 0.3,
        "conflict": 0.45,
    }
    board = SudokuBoard(keep_prob=keep_probs[req.difficulty]).board

    if req.difficulty == "conflict":
        empty_cells = [
            (r, c) for r in range(9) for c in range(9) if board[r][c] == 0
        ]
        random.shuffle(empty_cells)
        injected = False
        for r, c in empty_cells:
            digits = list(range(1, 10))
            random.shuffle(digits)
            for v in digits:
                board[r][c] = v
                if not check(r, c, board):
                    injected = True
                    break
                board[r][c] = 0
            if injected:
                break
        if not injected:
            board[0][1] = board[0][0]

    return {"ok": True, "board": board}


@app.post("/api/game/custom")
def load_custom_game(req: CustomBoardRequest) -> Dict[str, Any]:
    return controller.load_custom_board(req.board)


@app.post("/api/game/interactive")
def start_interactive_game(
    req: Optional[InteractiveRequest] = Body(default=None),
) -> Dict[str, Any]:
    board = req.board if req is not None else None
    return controller.start_interactive_game(board)


@app.post("/api/game/move")
def make_move(req: MoveRequest) -> Dict[str, Any]:
    return controller.make_user_move(req.row, req.col, req.value)


@app.post("/api/game/solve")
def solve_game() -> Dict[str, Any]:
    result = controller.solve_with_ai()
    if "snapshots" in result:
        result["snapshots"] = _serialize_snapshots(result["snapshots"])
    return result


@app.post("/api/game/reset")
def reset_game() -> Dict[str, Any]:
    return controller.reset_board()


@app.get("/api/game/state")
def get_game_state() -> Dict[str, Any]:
    return controller.get_state()


if __name__ == "__main__":
    uvicorn.run("backend.api:app", port=8000, log_level="info", reload=True)
