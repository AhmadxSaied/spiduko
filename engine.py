from typing import Dict, Tuple, List, Literal, Any
from model import SudokoBoard
from checks import check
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
        start_col: int = 0
        start_row: int = 0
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
        return self.__solve(start_row, start_col, sudoko_board)

    def __solve(self, row: int, col: int, sudoko_board: SudokoBoard) -> bool:
        board: List[List[int]] = sudoko_board.board
        n: int = len(board)
        m: int = len(board[0])

        if row == n and col == m:
            return True

        if board[row][col] == 0:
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
                    if row + 1 == n and col + 1 == m:
                        if self.__solve(row + 1, col + 1, sudoko_board):
                            return True

                    elif col + 1 == m:
                        if self.__solve(row + 1, 0, sudoko_board):
                            return True
                    else:
                        if self.__solve(row, col + 1, sudoko_board):
                            return True
                sudoko_board.domains = domains
            board[row][col] = 0

            self.__take_snapshot("Backtrack", sudoko_board)
        else:
            if not check(row, col, board):
                return False
            if row + 1 == n and col + 1 == m:
                if self.__solve(row + 1, col + 1, sudoko_board):
                    return True

            elif col + 1 == m:
                if self.__solve(row + 1, 0, sudoko_board):
                    return True
            else:
                if self.__solve(row, col + 1, sudoko_board):
                    return True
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
            if self.revise(xi = xi, xj = xj, domains = sudoko_board.domains):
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
    ) -> bool:
        revised: bool = False

        for value_xi in domains[xi][:]:
            if value_xi in domains[xj] and len(domains[xj]) == 1:
                domains[xi].remove(value_xi)
                revised = True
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
