from typing import Dict, Tuple, List


def check(row: int, col: int, board: List[List[int]]):
    return (
        __check_square(row, col, board)
        and __check_row(row, col, board)
        and __check_col(row, col, board)
        and board[row][col] <= 9
        and board[row][col] > 0
    )


def __check_square(row: int, col: int, board: List[List[int]]):
    start_row: int = int(row / 3) * 3
    start_col: int = int(col / 3) * 3

    for r in range(start_row, start_row + 3):
        for c in range(start_col, start_col + 3):
            if (r != row and c != col) and board[row][col] == board[r][c]:
                return False

    return True


def __check_row(row: int, col: int, board: List[List[int]]):
    for c in range(9):
        if c != col and board[row][col] == board[row][c]:
            return False

    return True


def __check_col(row: int, col: int, board: List[List[int]]):
    for r in range(9):
        if r != row and board[row][col] == board[r][col]:
            return False
    return True
