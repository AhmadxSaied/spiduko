from typing import Dict, Tuple, List, Literal, Any
from backend.model import SudokoBoard
from backend.checks import check
from copy import deepcopy
import collections

Keys = Literal["domains", "board", "step"]


class Engine:
    snapshots: List[Dict[Keys, Any]]

    def __init__(self) -> None:
        self.snapshots = []
        return

    def solve(self, sudoko_board: SudokoBoard) -> bool:
        self.snapshots.clear()
        self.__take_snapshot("Initial state", sudoko_board)
        if not self.ac3(sudoko_board):
            return False
        self.__take_snapshot("Inital state after ac3 domain reduction", sudoko_board)
        for cell in sudoko_board.variables:
            row = cell[0]
            col = cell[1]
            if sudoko_board.board[row][col] == 0 and len(sudoko_board.domains[cell]) == 1:
                sudoko_board.board[row][col] = sudoko_board.domains[cell][0]
                self.__take_snapshot("AC3 reduced cell x = " + str(row)
                                         + ", y = " + str(col) 
                                         + " with the value: " + str(sudoko_board.domains[cell][0]), 
                                         sudoko_board )
        return self.__solve(sudoko_board)

    def __solve(self, sudoko_board: SudokoBoard) -> bool:
        board: List[List[int]] = sudoko_board.board
        
        next_cell = self.mrv(sudoko_board)
        if next_cell is None:
            return True

        row, col = next_cell     
        domain: List[int] = sudoko_board.domains[(row, col)][:]
        for v in domain:
            domains: Dict[Tuple[int, int], List[int]] = {
                cell: vals[:] for cell, vals in sudoko_board.domains.items()
            }
            board[row][col] = v
            if check(row, col, board):
                sudoko_board.domains[(row, col)] = [v]
                self.__take_snapshot("Assignment", sudoko_board)
                if not self.ac3(sudoko_board, (row, col)):
                    self.__take_snapshot("Assignment Failed", sudoko_board)
                    sudoko_board.domains = domains
                    continue
                if self.__solve(sudoko_board):
                    return True
            sudoko_board.domains = domains
        board[row][col] = 0
        self.__take_snapshot("Backtrack", sudoko_board)
        return False

    def ac3(
        self, sudoko_board: SudokoBoard, affected_cell: Tuple[int, int] | None = None
    ) -> bool:

        queue = []
        if affected_cell is None:
            for variable in sudoko_board.variables:
                for neighbor in sudoko_board.neighbours[variable]:
                    queue.append((variable, neighbor))
        else:
            for neighbor in sudoko_board.neighbours[affected_cell]:
                queue.append((affected_cell, neighbor))
                queue.append((neighbor, affected_cell))
        while not len(queue) == 0:
            current_arc: Tuple[Tuple[int, int], Tuple[int, int]] = queue.pop(0)
            xi: Tuple[int, int] = current_arc[0]
            xj: Tuple[int, int] = current_arc[1]
            if self.revise(xi = xi, xj = xj, domains = sudoko_board.domains, sudoko_board=sudoko_board):
                if len(sudoko_board.domains[xi]) == 0:
                    return False
                for neighbor in sudoko_board.neighbours[xi]:
                    if neighbor != xj and (neighbor, xi) not in queue:
                        queue.append((neighbor, xi))
        return True

    def revise(
        self,
        xi: Tuple[int, int],
        xj: Tuple[int, int],
        domains: Dict[Tuple[int, int], List[int]],
        sudoko_board: SudokoBoard | None = None,
    ) -> bool:
        revised: bool = False

        for value_xi in domains[xi][:]:
            if value_xi in domains[xj] and len(domains[xj]) == 1:
                domains[xi].remove(value_xi)
                revised = True
                if sudoko_board is not None:
                    self.__take_snapshot(
                        f"AC3 eliminated {value_xi} from ({xi[0]}, {xi[1]})",
                        sudoko_board,
                    )
        return revised

    def __take_snapshot(self, step: str, sudoko_board: SudokoBoard):
        self.snapshots.append(
            {
                "domains": {
                    cell: vals[:] for cell, vals in sudoko_board.domains.items()
                },
                "board": [row[:] for row in sudoko_board.board],
                "step": step,
            }
        )

    def mrv(
        self,
        board: SudokoBoard,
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
    
