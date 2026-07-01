import sys
from pathlib import Path

# Ensure backend/ is on sys.path for local and container runs
sys.path.insert(0, str(Path(__file__).parent))

from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles

from inference import predict, InferenceError

app = FastAPI(title="Language Identification API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/predict")
async def predict_language(file: UploadFile = File(...)):
    data = await file.read()
    try:
        result = predict(data, file.content_type)
        return JSONResponse(content=result)
    except InferenceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Unexpected server error: {exc}")


# ── Serve React build (production) ───────────────────────────────────────────
_static = Path(__file__).parent.parent / "static"
if _static.exists():
    app.mount("/assets", StaticFiles(directory=str(_static / "assets")), name="assets")

    @app.get("/")
    def serve_index():
        return FileResponse(str(_static / "index.html"))

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        file_path = _static / full_path
        if file_path.exists() and file_path.is_file():
            return FileResponse(str(file_path))
        return FileResponse(str(_static / "index.html"))
