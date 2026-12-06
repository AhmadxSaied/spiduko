from typing import Dict, Tuple, List
import random
from backend.checks import check
import copy


class SudokuBoard:
    variables: List[Tuple[int, int]]
    domains: Dict[Tuple[int, int], List[int]]
    neighbours: Dict[Tuple[int, int], List[Tuple[int, int]]]
    board: List[List[int]]

    def __init__(self, board: List[List[int]] | None = None, keep_prob: float = 0.3):
        self.variables = self.initialize_variables()
        if board is None:
            self.board = self.initialize_board(keep_prob=keep_prob)
        else:
            if self.is_solvable(board):
                self.board = board
            else:
                raise Exception("Sudoku board isnt solvable")
        self.domains = self.initialize_domains()
        self.neighbours = self.initialize_neighbours()

    def initialize_variables(self) -> List[Tuple[int, int]]:
        variables = [(i, j) for i in range(9) for j in range(9)]
        return variables

    def initialize_domains(self) -> Dict[Tuple[int, int], List[int]]:
        domains = {i: [v for v in range(1, 10)] for i in self.variables}
        for row in range(len(self.board)):
            for col in range(len(self.board[0])):
                if self.board[row][col] != 0:
                    domains[(row, col)] = [self.board[row][col]]
        return domains

    def initialize_board(self, keep_prob: float = 0.3) -> List[List[int]]:
        # TODO
        # run sudoku solving algorithm and remove random elements
        start_row: int = 0
        start_col: int = 0
        self.board = [[0 for _ in range(9)] for _ in range(9)]
        self.__recurse(start_row, start_col, self.board)

        for row in range(len(self.board)):
            for col in range(len(self.board[0])):
                coin_flip = random.random()
                if coin_flip > keep_prob:
                    self.board[row][col] = 0
        return self.board

    def is_solvable(self, board: List[List[int]]) -> bool:
        for r in range(len(board)):
            for c in range(len(board[0])):
                if board[r][c] != 0 and not check(r, c, board):
                    return False
        from backend.engine import Engine

        temp = SudokuBoard.__new__(SudokuBoard)
        temp.variables = (
            self.variables
            if hasattr(self, "variables")
            else temp.initialize_variables()
        )
        temp.board = copy.deepcopy(board)
        temp.domains = temp.initialize_domains()
        temp.neighbours = (
            self.neighbours
            if hasattr(self, "neighbours")
            else temp.initialize_neighbours()
        )
        return Engine(record_snapshots=False).solve(temp)

    def initialize_neighbours(self) -> Dict[Tuple[int, int], List[Tuple[int, int]]]:
        neighbours: Dict[Tuple[int, int], List[Tuple[int, int]]] = {}

        for cell in self.variables:
            row: int = cell[0]
            col: int = cell[1]

            start_row: int = int(row / 3) * 3
            start_col: int = int(col / 3) * 3

            row_neighbours: List[Tuple[int, int]] = []
            for c in range(9):
                if c != col:
                    row_neighbours.append((row, c))

            col_neighbours: List[Tuple[int, int]] = []
            for r in range(9):
                if r != row:
                    col_neighbours.append((r, col))

            square_neighbours: List[Tuple[int, int]] = []
            for r in range(start_row, start_row + 3):
                for c in range(start_col, start_col + 3):
                    if r != row and c != col:
                        square_neighbours.append((r, c))

            neighbours[cell] = row_neighbours + col_neighbours + square_neighbours

        return neighbours

    def generate_board(self, board: List[List[int]]) -> bool:
        start_row: int = 0
        start_col: int = 0
        return self.__recurse(start_row, start_col, board)

    def __recurse(self, row: int, col: int, board: List[List[int]]) -> bool:
        n: int = len(board)
        m: int = len(board[0])

        if row == n and col == m:
            return True

        if board[row][col] == 0:
            values: List[int] = [i for i in range(1, 10)]
            random.shuffle(values)
            for v in values:
                board[row][col] = v
                if check(row, col, board):
                    if row + 1 == n and col + 1 == m:
                        if self.__recurse(row + 1, col + 1, board):
                            return True

                    elif col + 1 == m:
                        if self.__recurse(row + 1, 0, board):
                            return True
                    else:
                        if self.__recurse(row, col + 1, board):
                            return True

            board[row][col] = 0
        else:
            if not check(row, col, board):
                return False
            if row + 1 == n and col + 1 == m:
                if self.__recurse(row + 1, col + 1, board):
                    return True

            elif col + 1 == m:
                if self.__recurse(row + 1, 0, board):
                    return True
            else:
                if self.__recurse(row, col + 1, board):
                    return True
        return False
