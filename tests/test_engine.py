import copy
import unittest
from typing import List

from backend.checks import (
    check as engine_check,
    __check_col as engine_check_col,
    __check_row as engine_check_row,
    __check_square as engine_check_square,
)
from backend.engine import Engine
from backend.model import SudokuBoard

SOLVED_BOARD: List[List[int]] = [
    [5, 3, 4, 6, 7, 8, 9, 1, 2],
    [6, 7, 2, 1, 9, 5, 3, 4, 8],
    [1, 9, 8, 3, 4, 2, 5, 6, 7],
    [8, 5, 9, 7, 6, 1, 4, 2, 3],
    [4, 2, 6, 8, 5, 3, 7, 9, 1],
    [7, 1, 3, 9, 2, 4, 8, 5, 6],
    [9, 6, 1, 5, 3, 7, 2, 8, 4],
    [2, 8, 7, 4, 1, 9, 6, 3, 5],
    [3, 4, 5, 2, 8, 6, 1, 7, 9],
]

SOLVABLE_PUZZLE: List[List[int]] = [
    [5, 3, 0, 0, 7, 0, 0, 0, 0],
    [6, 0, 0, 1, 9, 5, 0, 0, 0],
    [0, 9, 8, 0, 0, 0, 0, 6, 0],
    [8, 0, 0, 0, 6, 0, 0, 0, 3],
    [4, 0, 0, 8, 0, 3, 0, 0, 1],
    [7, 0, 0, 0, 2, 0, 0, 0, 6],
    [0, 6, 0, 0, 0, 0, 2, 8, 0],
    [0, 0, 0, 4, 1, 9, 0, 0, 5],
    [0, 0, 0, 0, 8, 0, 0, 7, 9],
]


def is_valid_solved_board(board: List[List[int]]) -> bool:
    if len(board) != 9 or any(len(row) != 9 for row in board):
        return False
    expected = set(range(1, 10))
    for r in range(9):
        if set(board[r]) != expected:
            return False
    for c in range(9):
        if {board[r][c] for r in range(9)} != expected:
            return False
    for sr in range(0, 9, 3):
        for sc in range(0, 9, 3):
            box = {board[r][c] for r in range(sr, sr + 3) for c in range(sc, sc + 3)}
            if box != expected:
                return False
    return True


class TestEngineChecks(unittest.TestCase):
    def test_check_row_detects_valid_and_duplicate(self):
        board = copy.deepcopy(SOLVED_BOARD)
        self.assertTrue(engine_check_row(0, 0, board))
        board[0][5] = board[0][0]
        self.assertFalse(engine_check_row(0, 0, board))

    def test_check_col_detects_valid_and_duplicate(self):
        board = copy.deepcopy(SOLVED_BOARD)
        self.assertTrue(engine_check_col(0, 0, board))
        board[5][0] = board[0][0]
        self.assertFalse(engine_check_col(0, 0, board))

    def test_check_square_detects_diagonal_duplicate(self):
        board = copy.deepcopy(SOLVED_BOARD)
        self.assertTrue(engine_check_square(0, 0, board))
        board[1][1] = board[0][0]
        self.assertFalse(engine_check_square(0, 0, board))

    def test_check_box_detects_same_row_or_col_duplicate_in_box(self):
        board = [[0] * 9 for _ in range(9)]
        board[0][0] = 5
        board[0][1] = 5
        self.assertFalse(
            engine_check(0, 0, board),
            "check() should detect duplicates in the same 3x3 box even when sharing a row or column",
        )

    def test_check_rejects_zero_and_out_of_range_cells(self):
        board = copy.deepcopy(SOLVABLE_PUZZLE)
        self.assertFalse(
            engine_check(0, 2, board),
            "Empty cells (0) should return False since check requires 1..9",
        )
        board[0][2] = 10
        self.assertFalse(engine_check(0, 2, board))

    def test_check_valid_placement_on_partial_board(self):
        board = copy.deepcopy(SOLVABLE_PUZZLE)
        board[0][2] = 4
        self.assertTrue(engine_check(0, 2, board))


class TestSudokuBoard(unittest.TestCase):
    def test_variables_and_domains(self):
        puzzle = copy.deepcopy(SOLVABLE_PUZZLE)
        sb = SudokuBoard(puzzle)
        self.assertEqual(len(sb.variables), 81)
        self.assertEqual(len(sb.domains), 81)
        for r, c in sb.variables:
            if puzzle[r][c] != 0:
                self.assertEqual(sb.domains[(r, c)], [puzzle[r][c]])
            else:
                self.assertEqual(sb.domains[(r, c)], list(range(1, 10)))

    def test_neighbours_structure(self):
        sb = SudokuBoard(copy.deepcopy(SOLVED_BOARD))
        for cell in sb.variables:
            nbrs = sb.neighbours[cell]
            self.assertNotIn(cell, nbrs)
            self.assertEqual(len(nbrs), 20)
            self.assertEqual(len(set(nbrs)), 20)

    def test_default_constructor_generates_valid_board(self):
        sb = SudokuBoard()
        self.assertEqual(len(sb.board), 9)
        self.assertTrue(all(len(row) == 9 for row in sb.board))
        self.assertTrue(
            all(0 <= val <= 9 for row in sb.board for val in row),
            "Generated puzzle values must be in 0..9",
        )
        self.assertTrue(
            sb.is_solvable(sb.board),
            "SudokuBoard() should generate a solvable 9x9 puzzle",
        )

    def test_generate_board_fills_empty_board(self):
        sb = SudokuBoard(copy.deepcopy(SOLVED_BOARD))
        empty = [[0] * 9 for _ in range(9)]
        result = sb.generate_board(empty)
        self.assertTrue(result, "generate_board should succeed on an empty 9x9 board")
        self.assertTrue(
            is_valid_solved_board(empty),
            "Generated board should be a valid solved Sudoku",
        )

    def test_init_with_solvable_puzzle(self):
        puzzle = copy.deepcopy(SOLVABLE_PUZZLE)
        sb = SudokuBoard(puzzle)
        self.assertEqual(sb.board, SOLVABLE_PUZZLE)

    def test_single_missing_cell_at_start(self):
        puzzle = copy.deepcopy(SOLVED_BOARD)
        puzzle[0][0] = 0
        sb = SudokuBoard(copy.deepcopy(SOLVED_BOARD))
        self.assertTrue(
            sb.is_solvable(puzzle),
            "Board with a single missing cell at (0, 0) should be solvable",
        )

    def test_single_missing_cell_at_end(self):
        puzzle = copy.deepcopy(SOLVED_BOARD)
        puzzle[8][8] = 0
        sb = SudokuBoard(copy.deepcopy(SOLVED_BOARD))
        self.assertTrue(
            sb.is_solvable(puzzle),
            "Board with a single missing cell at (8, 8) should be solvable",
        )

    def test_rejects_already_filled_invalid_board(self):
        invalid_filled = [[1] * 9 for _ in range(9)]
        with self.assertRaisesRegex(Exception, "Sudoku board isnt solvable"):
            SudokuBoard(invalid_filled)

    def test_rejects_unsolvable_partial_board(self):
        unsolvable = copy.deepcopy(SOLVABLE_PUZZLE)
        unsolvable[0][2] = 5  # conflicts with (0, 0) = 5
        with self.assertRaisesRegex(Exception, "Sudoku board isnt solvable"):
            SudokuBoard(unsolvable)

    def test_rejects_out_of_range_values(self):
        invalid_values = [[99] * 9 for _ in range(9)]
        with self.assertRaisesRegex(Exception, "Sudoku board isnt solvable"):
            SudokuBoard(invalid_values)

    def test_is_solvable_does_not_mutate_caller_board(self):
        sb = SudokuBoard(copy.deepcopy(SOLVED_BOARD))
        puzzle = copy.deepcopy(SOLVED_BOARD)
        puzzle[8][8] = 0
        original = copy.deepcopy(puzzle)
        sb.is_solvable(puzzle)
        self.assertEqual(
            puzzle,
            original,
            "is_solvable should not mutate the caller's board in-place",
        )


class TestEngineSolver(unittest.TestCase):
    def test_ac3_reduces_domains_for_puzzle(self):
        sb = SudokuBoard(copy.deepcopy(SOLVABLE_PUZZLE))
        eng = Engine()
        self.assertTrue(eng.ac3(sb))
        # (0, 2) is in row 0 (5, 3, 7), col 2 (8), box 0 (5, 3, 6, 9, 8)
        self.assertNotIn(5, sb.domains[(0, 2)])
        self.assertNotIn(8, sb.domains[(0, 2)])
        self.assertTrue(all(len(sb.domains[cell]) >= 1 for cell in sb.variables))

    def test_solve_solves_known_puzzle(self):
        sb = SudokuBoard(copy.deepcopy(SOLVABLE_PUZZLE))
        eng = Engine()
        self.assertTrue(eng.solve(sb))
        self.assertTrue(is_valid_solved_board(sb.board))

    def test_solve_solves_generated_board(self):
        sb = SudokuBoard()
        eng = Engine()
        self.assertTrue(eng.solve(sb))
        self.assertTrue(is_valid_solved_board(sb.board))

    def test_snapshots_are_recorded_and_independent(self):
        sb = SudokuBoard(copy.deepcopy(SOLVABLE_PUZZLE))
        eng = Engine()
        self.assertTrue(eng.solve(sb))
        self.assertGreaterEqual(len(eng.snapshots), 1)
        for snap in eng.snapshots:
            self.assertIn("domain_diffs", snap)
            self.assertIn("board_diffs", snap)
            self.assertIn("step", snap)
        # Initial snapshot board_diffs should reconstruct the unsolved puzzle, not the solved board
        reconstructed = [[0] * 9 for _ in range(9)]
        for r, c, val in eng.snapshots[0]["board_diffs"]:
            reconstructed[r][c] = val
        self.assertEqual(reconstructed, SOLVABLE_PUZZLE)
        self.assertNotEqual(reconstructed, sb.board)

    def test_diff_snapshots_replay_matches_full_domains(self):
        sb = SudokuBoard(copy.deepcopy(SOLVABLE_PUZZLE))
        eng = Engine()
        expected_domains = []
        expected_boards = []
        orig_take_snapshot = eng._Engine__take_snapshot

        def recording_take_snapshot(step, sudoku_board):
            expected_domains.append(
                {cell: vals[:] for cell, vals in sudoku_board.domains.items()}
            )
            expected_boards.append([row[:] for row in sudoku_board.board])
            return orig_take_snapshot(step, sudoku_board)

        eng._Engine__take_snapshot = recording_take_snapshot
        self.assertTrue(eng.solve(sb))
        self.assertEqual(len(eng.snapshots), len(expected_domains))

        replayed_domains = {}
        replayed_board = [[0] * 9 for _ in range(9)]
        for idx, snap in enumerate(eng.snapshots):
            for cell, vals in snap["domain_diffs"].items():
                replayed_domains[cell] = vals[:]
            for r, c, val in snap["board_diffs"]:
                replayed_board[r][c] = val
            self.assertEqual(replayed_domains, expected_domains[idx])
            self.assertEqual(replayed_board, expected_boards[idx])

    def test_solve_resets_snapshots_between_runs(self):
        eng = Engine()
        sb1 = SudokuBoard(copy.deepcopy(SOLVABLE_PUZZLE))
        self.assertTrue(eng.solve(sb1))

        sb2 = SudokuBoard(copy.deepcopy(SOLVED_BOARD))
        self.assertTrue(eng.solve(sb2))
        self.assertEqual(len(eng.snapshots), 2)
        self.assertEqual(eng.snapshots[0]["step"], "Initial state")
        self.assertEqual(
            eng.snapshots[1]["step"], "Initial state after ac3 domain reduction"
        )


if __name__ == "__main__":
    unittest.main(verbosity=2)
