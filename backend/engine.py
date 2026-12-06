from typing import Dict, Tuple, List, Literal, Any
from backend.model import SudokuBoard
from backend.checks import check
from copy import deepcopy
import collections

Keys = Literal["domain_diffs", "board_diffs", "step"]


class Engine:
    snapshots: List[Dict[Keys, Any]]
    record_snapshots: bool
    _prev_domains: Dict[Tuple[int, int], List[int]]
    _prev_board: List[List[int]]

    def __init__(self, record_snapshots: bool = True) -> None:
        self.snapshots = []
        self.record_snapshots = record_snapshots
        self._prev_domains = {}
        self._prev_board = []
        return

    def solve(self, sudoku_board: SudokuBoard) -> bool:
        self.snapshots.clear()
        self._prev_domains = {}
        self._prev_board = []
        self.__take_snapshot("Initial state", sudoku_board)
        if not self.ac3(sudoku_board):
            return False
        self.__take_snapshot("Initial state after ac3 domain reduction", sudoku_board)
        for cell in sudoku_board.variables:
            row = cell[0]
            col = cell[1]
            if sudoku_board.board[row][col] == 0 and len(sudoku_board.domains[cell]) == 1:
                sudoku_board.board[row][col] = sudoku_board.domains[cell][0]
                self.__take_snapshot("AC3 reduced cell x = " + str(row)
                                         + ", y = " + str(col) 
                                         + " with the value: " + str(sudoku_board.domains[cell][0]), 
                                         sudoku_board )
        return self.__solve(sudoku_board)

    def __solve(self, sudoku_board: SudokuBoard) -> bool:
        board: List[List[int]] = sudoku_board.board
        
        next_cell = self.mrv(sudoku_board)
        if next_cell is None:
            return True

        row, col = next_cell     
        domain: List[int] = sudoku_board.domains[(row, col)][:]
        for v in domain:
            domains: Dict[Tuple[int, int], List[int]] = {
                cell: vals[:] for cell, vals in sudoku_board.domains.items()
            }
            board[row][col] = v
            if check(row, col, board):
                sudoku_board.domains[(row, col)] = [v]
                self.__take_snapshot("Assignment", sudoku_board)
                if not self.ac3(sudoku_board, (row, col)):
                    self.__take_snapshot("Assignment Failed", sudoku_board)
                    sudoku_board.domains = domains
                    continue
                if self.__solve(sudoku_board):
                    return True
            sudoku_board.domains = domains
        board[row][col] = 0
        self.__take_snapshot("Backtrack", sudoku_board)
        return False

    def ac3(
        self, sudoku_board: SudokuBoard, affected_cell: Tuple[int, int] | None = None
    ) -> bool:
        queue: collections.deque[Tuple[Tuple[int, int], Tuple[int, int]]] = (
            collections.deque()
        )
        in_queue: set[Tuple[Tuple[int, int], Tuple[int, int]]] = set()

        def enqueue(arc: Tuple[Tuple[int, int], Tuple[int, int]]) -> None:
            if arc not in in_queue:
                queue.append(arc)
                in_queue.add(arc)

        if affected_cell is None:
            for variable in sudoku_board.variables:
                for neighbor in sudoku_board.neighbours[variable]:
                    enqueue((variable, neighbor))
        else:
            for neighbor in sudoku_board.neighbours[affected_cell]:
                enqueue((affected_cell, neighbor))
                enqueue((neighbor, affected_cell))

        while queue:
            current_arc = queue.popleft()
            in_queue.remove(current_arc)
            xi, xj = current_arc
            if self.revise(
                xi=xi,
                xj=xj,
                domains=sudoku_board.domains,
                sudoku_board=sudoku_board,
            ):
                if len(sudoku_board.domains[xi]) == 0:
                    return False
                for neighbor in sudoku_board.neighbours[xi]:
                    if neighbor != xj:
                        enqueue((neighbor, xi))
        return True

    def revise(
        self,
        xi: Tuple[int, int],
        xj: Tuple[int, int],
        domains: Dict[Tuple[int, int], List[int]],
        sudoku_board: SudokuBoard | None = None,
    ) -> bool:
        revised: bool = False

        for value_xi in domains[xi][:]:
            if value_xi in domains[xj] and len(domains[xj]) == 1:
                domains[xi].remove(value_xi)
                revised = True
                if sudoku_board is not None:
                    self.__take_snapshot(
                        f"AC3 eliminated {value_xi} from ({xi[0]}, {xi[1]})",
                        sudoku_board,
                    )
        return revised

    def __take_snapshot(self, step: str, sudoku_board: SudokuBoard):
        if not self.record_snapshots:
            return
        domain_diffs: Dict[Tuple[int, int], List[int]] = {
            cell: vals[:]
            for cell, vals in sudoku_board.domains.items()
            if self._prev_domains.get(cell) != vals
        }
        self._prev_domains = {
            cell: vals[:] for cell, vals in sudoku_board.domains.items()
        }
        if not self._prev_board:
            board_diffs: List[List[int]] = [
                [r, c, sudoku_board.board[r][c]]
                for r in range(9)
                for c in range(9)
            ]
        else:
            board_diffs = [
                [r, c, sudoku_board.board[r][c]]
                for r in range(9)
                for c in range(9)
                if self._prev_board[r][c] != sudoku_board.board[r][c]
            ]
        self._prev_board = [row[:] for row in sudoku_board.board]
        self.snapshots.append(
            {
                "domain_diffs": domain_diffs,
                "board_diffs": board_diffs,
                "step": step,
            }
        )

    def mrv(
        self,
        board: SudokuBoard,
    ) -> Tuple[int, int] | None:
        not_assigned = [
            cell
            for cell in board.variables
            if board.board[cell[0]][cell[1]] == 0
        ]
        if not not_assigned:
            return None
        next_mrv_cell = min(
            not_assigned,
            key =lambda cell: len(board.domains[cell])
        )
        return next_mrv_cell
    
