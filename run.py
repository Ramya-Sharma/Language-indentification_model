"""
Launch the backend from the project root.
Adds backend/ to sys.path so relative imports (inference, model_loader) work.
"""
import sys
import os
from pathlib import Path

# Put backend/ on the path so uvicorn can find inference.py and model_loader.py
sys.path.insert(0, str(Path(__file__).parent / "backend"))

import uvicorn

if __name__ == "__main__":
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True,
                reload_dirs=[str(Path(__file__).parent / "backend")])
