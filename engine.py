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
                    if not self.ac3(sudoko_board):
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

    def ac3(self, sudoko_board: SudokoBoard) -> bool:
        variables: List[Tuple[int, int]] = sudoko_board.variables
        domains: Dict[Tuple[int, int], List[int]] = sudoko_board.domains
        neighbours: Dict[Tuple[int, int], List[Tuple[int, int]]] = (
            sudoko_board.neighbours
        )

        queue: collections.deque[Tuple[Tuple[int, int], Tuple[int, int]]] = (
            collections.deque([(xi, xj) for xi in variables for xj in neighbours[xi]])
        )
        while queue:
            xi, xj = queue.popleft()
            if self.revise(xi, xj, domains):
                if len(domains[xi]) == 0:
                    return False
                for neighbour in neighbours[xi]:
                    if neighbour == xj:
                        continue
                    queue.append((neighbour, xi))
        return True

    def revise(
        self,
        xi: Tuple[int, int],
        xj: Tuple[int, int],
        domains: Dict[Tuple[int, int], List[int]],
    ) -> bool:
        revised = False
        for x in list(domains[xi]):
            if not any(x != y for y in domains[xj]):
                domains[xi].remove(x)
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
