# Sudoku CSP Visualizer

Interactive 9x9 Sudoku solver and step-by-step Constraint Satisfaction Problem (CSP) visualizer powered by AC-3 arc consistency and Maintaining Arc Consistency (MAC) with Minimum Remaining Values (MRV).

![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.165-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)

## Features

- **Three game modes:** AI Auto-Solve, Custom Board (grid entry or 81-character string import), and Play Live with real-time rule and solvability feedback.
- **Step-by-step CSP playback:** Scrub, step forward/back, or auto-play through every AC-3 domain elimination, MRV assignment, and backtrack.
- **Live 3x3 candidate micro-grids:** Inspect remaining domain values `{1..9}` inside every unassigned cell at any step.
- **Difficulty presets:** Generate Easy, Intermediate, Hard, or intentionally conflicting boards.
- **Accessible dark UI:** Colorblind-safe geometric cell markers, ARIA labels, and full arrow-key grid navigation.

## Quick Start

### Backend

```bash
pip install -r requirements.txt
python -m uvicorn backend.api:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### Tests

```bash
python -m unittest discover -s tests
```

## How It Works

### Architecture

```mermaid
flowchart LR
    UI["React Frontend<br/>(Vite + TypeScript)"] <-->|"JSON over HTTP<br/>(localhost:5173 -> 8000)"| API["FastAPI Bridge<br/>(backend/api.py)"]
    API <--> CTRL["SudokuController<br/>(backend/controller.py)"]
    CTRL <--> ENG["CSP Engine<br/>(AC-3 + MAC/MRV)"]
    CTRL <--> MOD["SudokuBoard Model<br/>(Variables, Domains, Peers)"]
```

### Solve Loop

```mermaid
flowchart TD
    Start(["Start solve"]) --> InitAC3["Run initial AC-3 propagation"]
    InitAC3 -->|"Empty domain"| Unsolvable(["Return False"])
    InitAC3 -->|"Consistent"| Singles["Fill singleton domains"]
    Singles --> MRV{"MRV: pick unassigned cell<br/>with smallest domain"}
    MRV -->|"None left"| Solved(["Return True"])
    MRV -->|"Cell (r, c)"| TryVal["Try next value v in domain"]
    TryVal -->|"No values left"| Backtrack["Reset cell to 0 & Backtrack"]
    Backtrack --> RetFalse(["Return False to caller"])
    TryVal -->|"check(r, c, board)"| Assign["Assign v & set domain = [v]"]
    Assign --> Propagate["Run AC-3 from (r, c)"]
    Propagate -->|"Domain wipeout"| Restore["Restore domains & try next v"]
    Restore --> TryVal
    Propagate -->|"Consistent"| Recurse["Recurse on next MRV cell"]
    Recurse -->|"True"| Solved
    Recurse -->|"False"| Restore
```

Solver events are color-coded in the UI grid and inspector:

- **Emerald (`#34d399`):** AC-3 domain reduction or singleton deduction.
- **Violet (`#a78bfa`):** Variable assignment (`MRV` branch choice).
- **Crimson (`#f43f5e`):** Backtrack or rule/domain conflict.

## Visual Tour

| AI Auto-Solve & Domain Inspector | Custom Board Input |
| :---: | :---: |
| ![AI Auto-Solve](docs/images/01-ai-auto.png) | ![Custom Board](docs/images/02-custom-board.png) |
| **Play Live Mode** | **Conflict Detection** |
| ![Play Live](docs/images/03-play-live.png) | ![Conflict](docs/images/04-conflict.png) |

![Solved Board](docs/images/05-solved.png)

## Results

All step, backtrack, assignment, and elimination counts are identical before and after optimization.

| Puzzle | Check (s) | Solve (s) | Steps | Backtracks | Assignments | AC-3 Elim | Payload (MB) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `classic` | 0.00 | 0.02 | 461 | 0 | 0 | 408 | 0.1 |
| `hard-inkala` | 0.56 | 1.60 | 43013 | 2384 | 3366 | 36339 | 4.4 |
| `easy-gen` | 0.01 | 0.03 | 385 | 0 | 22 | 339 | 0.0 |
| `intermediate-gen` | 0.02 | 0.06 | 868 | 25 | 88 | 739 | 0.1 |
| `hard-gen` | 0.01 | 0.04 | 492 | 0 | 46 | 436 | 0.1 |

| Solver Steps by Puzzle | Payload Before vs After |
| :---: | :---: |
| ![Solver Steps by Puzzle](docs/images/steps-per-puzzle.svg) | ![Payload Before vs After](docs/images/payload-before-after.svg) |

## Design Choices

- **CSP Modeling:** `SudokuBoard` models the 81 cells as variables `(r, c)` with domains `{1..9}` (singleton `[v]` for clues) and precomputed lists of 20 unique row, column, and 3x3 box peers per cell.
- **AC-3 on Singleton Domains Only:** `Engine.revise(xi, xj)` removes `v` from `domains[xi]` only when `domains[xj] == [v]` (`len(domains[xj]) == 1`), matching standard binary `!=` arc consistency efficiently.
- **MAC with MRV:** After each tentative assignment, AC-3 propagates locally from the assigned cell's arcs; `mrv()` selects the unassigned cell with the fewest remaining candidates.
- **Diff Snapshots & 200-Step Keyframes:** Instead of storing full 81-cell domain dictionaries per step, `Engine.__take_snapshot` records only `board_diffs` and `domain_diffs` against the previous step. The frontend caches full state keyframes every 200 steps (`KEYFRAME_INTERVAL = 200`), reducing the `hard-inkala` solve payload from **64.9 MB** to **4.4 MB** while keeping timeline scrubbing fast.
- **`record_snapshots` Flag:** `SudokuBoard.is_solvable()` instantiates `Engine(record_snapshots=False)` so board validation and live-play solvability checks skip snapshot allocation.
- **Accessibility:** Each cell pairs color states with geometric markers (`.cell-marker--fixed`, `--ac3`, `--backtrack`, `--conflict`), descriptive `aria-label` / `aria-selected` / `aria-readonly` attributes, and arrow-key navigation across the 9x9 grid.

## API Reference

All endpoints are served from `backend/api.py` with CORS enabled for `http://localhost:5173`.

| Method | Endpoint | Request Body | Response |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/game/generate` | — | `{ok, mode, board, initial_board, domains}` |
| `POST` | `/api/game/preset` | `{difficulty: "easy" \| "intermediate" \| "hard" \| "conflict"}` | `{ok, board}` |
| `POST` | `/api/game/custom` | `{board: int[9][9]}` | `{ok, mode, board, initial_board, domains}` or `{ok: false, error}` |
| `POST` | `/api/game/interactive` | `{board?: int[9][9]}` (optional) | `{ok, mode, board, initial_board, domains}` |
| `POST` | `/api/game/move` | `{row: 0..8, col: 0..8, value: 0..9}` | `{ok, valid_rules, solvable, completed, message, mode, board, initial_board, domains}` |
| `POST` | `/api/game/solve` | — | `{ok, solved_board, snapshots}` or `{ok: false, error, snapshots?}` |
| `POST` | `/api/game/reset` | — | `{ok, mode, board, initial_board, domains}` or `{ok: false, error}` |
| `GET` | `/api/game/state` | — | `{mode, board, initial_board, domains}` |

## Project Structure

```text
.
├── backend/
│   ├── api.py              # FastAPI endpoints & snapshot key serialization
│   ├── checks.py           # Row, column, and 3x3 box constraint checks
│   ├── controller.py       # SudokuController state & mode orchestration
│   ├── engine.py           # AC-3, MRV, MAC backtracking, diff snapshots
│   └── model.py            # SudokuBoard CSP variables, domains, neighbours
├── benchmarks/
│   ├── make_charts.py      # Generates dark-theme SVG charts in docs/images/
│   └── puzzles.json        # Benchmark puzzle suite
├── docs/
│   └── images/             # UI screenshots and benchmark SVGs
├── frontend/
│   └── src/
│       ├── components/     # SudokuGrid, InspectorPanel, NumberPad, PlaybackDock
│       ├── styles/         # Theme tokens and component styles
│       ├── api.ts          # Typed FastAPI client
│       ├── App.tsx         # State, 200-step keyframe cache, game modes
│       └── types.ts        # Shared TypeScript interfaces
├── tests/
│   └── test_engine.py      # Unit tests for checks, model, and CSP engine
├── requirements.txt
└── requirements-dev.txt
```

## Limitations

- **Solution uniqueness:** Generated and custom puzzles are checked for solvability, not unique-solution uniqueness.
- **Single global controller:** `backend/api.py` holds a single module-level `SudokuController` instance, so state is shared across clients.
- **CORS origin:** `CORSMiddleware` allows only `http://localhost:5173`.
- **Heuristics:** Variable selection uses MRV only; degree heuristic and Least Constraining Value (LCV) value ordering are not implemented.

## Credits & License

- Ahmed Saied and Antonyos Milad
