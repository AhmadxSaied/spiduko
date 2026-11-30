from typing import Dict, Tuple, List


class SudokoBoard:
    variables: List[Tuple[int, int]]
    domains: Dict[Tuple[int, int], List[int]]
    neighbours: Dict[Tuple[int, int], List[Tuple[int, int]]]
    board: List[List[int]]

    def __init__(self, board: List[List[int]] | None = None):
        self.variables = self.initialize_variables()
        self.domains = self.initialize_domains()
        if board is None:
            self.board = self.initialize_board()
        else:
            if self.is_solvable(board):
                self.board = board
            else:
                raise Exception("Sudoko board isnt solvable")
        self.neighbours = self.initialize_neighbours()

    def initialize_variables(self) -> List[Tuple[int, int]]:
        variables = [(i, j) for i in range(9) for j in range(9)]
        return variables

    def initialize_domains(self) -> Dict[Tuple[int, int], List[int]]:
        domains = {i: [v for v in range(1, 10)] for i in self.variables}
        return domains

    def initialize_board(self) -> List[List[int]]:
        # TODO
        # run sudoko solving algorithm and remove random elements
        return []

    def is_solvable(self, board: List[List[int]]):
        return False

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
