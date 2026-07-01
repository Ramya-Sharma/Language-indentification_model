# ── Stage 1: Build React frontend ────────────────────────────────────────────
FROM node:20-alpine AS frontend-builder

WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm install

COPY frontend/ ./
RUN npm run build
# Output: /app/frontend/dist

# ── Stage 2: Python backend + serve frontend ──────────────────────────────────
FROM python:3.11-slim

WORKDIR /app

# System deps for librosa / soundfile
RUN apt-get update && apt-get install -y --no-install-recommends \
    libsndfile1 ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Install Python deps
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy model assets
COPY feature_extractor ./feature_extractor
COPY wav2vec2_model    ./wav2vec2_model
COPY language_classifier.pkl .

# Copy backend source
COPY backend/ ./backend/

# Copy built React app into a folder FastAPI will serve as static files
COPY --from=frontend-builder /app/frontend/dist ./static

# Patch sys.path and serve static files from FastAPI
COPY backend/app.py ./backend/app.py

EXPOSE 7860

CMD ["python", "-m", "uvicorn", "backend.app:app", "--host", "0.0.0.0", "--port", "7860"]
