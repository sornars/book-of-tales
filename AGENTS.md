# Future King Project Conventions

## Python Dependency Management & Execution
- Always use `uv` (`uv add`, `uv remove`, `uv sync`, `uv run`) for all Python dependency management, virtual environment setup, script execution, and unit tests.
- Never use `pip`, `pip install`, or `requirements.txt`. Dependencies live in `pyproject.toml` and `uv.lock`.

## Data & Copyright Hygiene
- Keep `data/` (source PDFs, extracted page JPEGs, OCR outputs, parse reports) and `public/tales.json` strictly local and gitignored.
- Do not commit copyrighted Book of Tales prose into source files or tests.

## Git Workflow
- Always develop new features on a dedicated branch created from `master` (e.g., `feat/<short-name>`) rather than committing directly to `master`.
- Keep `master` clean for reviewed merges and deployments to `https://futureking.sornars.com/`.
