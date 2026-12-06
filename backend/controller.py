import copy
from enum import Enum
from typing import Dict, List, Any, Optional
from backend.model import SudokuBoard
from backend.engine import Engine
from backend.checks import check


class GameMode(str, Enum):
    AI_GENERATE = "ai_generate"
    USER_INPUT = "user_input"
    INTERACTIVE = "interactive"


class SudokuController:
    board_model: Optional[SudokuBoard]
    initial_board: List[List[int]]
    engine: Engine
    mode: GameMode

    def __init__(self) -> None:
        self.engine = Engine()
        self.board_model = None
        self.initial_board = []
        self.mode = GameMode.AI_GENERATE

    def start_generated_game(self) -> Dict[str, Any]:
        self.mode = GameMode.AI_GENERATE
        self.board_model = SudokuBoard()
        self.initial_board = copy.deepcopy(self.board_model.board)
        return {"ok": True, **self.get_state()}

    def load_custom_board(self, raw_board: List[List[int]]) -> Dict[str, Any]:
        try:
            self.board_model = SudokuBoard(copy.deepcopy(raw_board))
            self.initial_board = copy.deepcopy(self.board_model.board)
            self.mode = GameMode.USER_INPUT
            return {"ok": True, **self.get_state()}
        except Exception as e:
            return {"ok": False, "error": str(e)}

    def solve_with_ai(self) -> Dict[str, Any]:
        if self.board_model is None:
            return {"ok": False, "error": "No board initialized."}
        self.board_model.board = copy.deepcopy(self.initial_board)
        self.board_model.domains = self.board_model.initialize_domains()
        solved = self.engine.solve(self.board_model)
        if not solved:
            return {
                "ok": False,
                "error": "This state is not solvable.",
                "snapshots": self.engine.snapshots,
            }
        return {
            "ok": True,
            "solved_board": copy.deepcopy(self.board_model.board),
            "snapshots": self.engine.snapshots,
        }

    def start_interactive_game(self, raw_board: Optional[List[List[int]]] = None) -> Dict[str, Any]:
        result = (
            self.start_generated_game()
            if raw_board is None
            else self.load_custom_board(raw_board)
        )
        if result.get("ok"):
            self.mode = GameMode.INTERACTIVE
            result["mode"] = self.mode.value
        return result

    def make_user_move(self, row: int, col: int, value: int) -> Dict[str, Any]:
        if self.board_model is None:
            return {"ok": False, "error": "There is no active board."}

        if value == 0:
            self.board_model.board[row][col] = 0
            self.board_model.domains = self.board_model.initialize_domains()
            self.engine.ac3(self.board_model)
            still_solvable = self.board_model.is_solvable(self.board_model.board)
            return {
                "ok": True,
                "valid_rules": True,
                "solvable": still_solvable,
                "completed": False,
                "message": f"Cleared cell ({row}, {col}).",
                **self.get_state(),
            }

        prev_val = self.board_model.board[row][col]
        self.board_model.board[row][col] = value
        violates_rules = not check(row, col, self.board_model.board)
        if violates_rules:
            self.board_model.board[row][col] = prev_val
            return {
                "ok": False,
                "valid_rules": False,
                "solvable": False,
                "completed": False,
                "message": f"Value {value} at ({row}, {col}) violates Sudoku row/column/box constraints.",
                **self.get_state(),
            }

        self.board_model.domains = self.board_model.initialize_domains()
        ac3_consistent = self.engine.ac3(self.board_model)
        still_solvable = ac3_consistent and self.board_model.is_solvable(self.board_model.board)
        completed = still_solvable and all(
            self.board_model.board[r][c] != 0 for r in range(9) for c in range(9)
        )

        return {
            "ok": True,
            "valid_rules": True,
            "solvable": still_solvable,
            "completed": completed,
            "message": (
                "Puzzle solved!"
                if completed
                else ("Valid move." if still_solvable else "Puzzle is unsolvable.")
            ),
            **self.get_state(),
        }

    def reset_board(self) -> Dict[str, Any]:
        if self.board_model is None:
            return {"ok": False, "error": "No board to reset."}

        self.board_model.board = copy.deepcopy(self.initial_board)
        self.board_model.domains = self.board_model.initialize_domains()
        return {"ok": True, **self.get_state()}

    def get_state(self) -> Dict[str, Any]:
        if self.board_model is None:
            return {
                "mode": self.mode.value,
                "board": [],
                "initial_board": [],
                "domains": {},
            }

        return {
            "mode": self.mode.value,
            "board": copy.deepcopy(self.board_model.board),
            "initial_board": copy.deepcopy(self.initial_board),
            "domains": {
                f"{r},{c}": vals[:] for (r, c), vals in self.board_model.domains.items()
            },
        }