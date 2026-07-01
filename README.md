# Language Identifier

A production-ready web application that detects the spoken language from an uploaded audio file using a local Wav2Vec2 model + XGBoost classifier.

## Supported Languages

| Label | Language |
|-------|----------|
| 0 | Afrikaans |
| 1 | English |
| 2 | Northern-Sotho |
| 3 | Xhosa |
| 4 | Zulu |

---

## Project Structure

```
.
├── backend/
│   ├── app.py              # FastAPI entry point
│   ├── inference.py        # Audio loading, embedding, prediction
│   ├── model_loader.py     # Lazy model loading (singleton)
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.tsx         # Main React component
│   │   ├── App.module.css  # Scoped styles
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── feature_extractor/      # Local Wav2Vec2 feature extractor
├── wav2vec2_model/         # Local Wav2Vec2 base model
├── language_classifier.pkl # Trained XGBoost classifier
├── Dockerfile.backend
├── Dockerfile.frontend
├── docker-compose.yml
└── nginx.conf
```

---

## Running Locally (without Docker)

### 1. Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn app:app --reload --port 8000
```

The API will be available at `http://localhost:8000`.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

The UI will be available at `http://localhost:3000`.

> The Vite dev server proxies `/predict` and `/health` to `http://localhost:8000` automatically.

---

## Running with Docker

```bash
docker-compose up --build
```

| Service  | URL |
|----------|-----|
| Frontend | http://localhost:3000 |
| Backend  | http://localhost:8000 |

---

## API Reference

### `POST /predict`

Upload an audio file and receive a language prediction.

**Request:** `multipart/form-data` with field `file`

**Accepted formats:** WAV, MP3, FLAC, OGG

**Response:**
```json
{
  "predicted_language": "Zulu",
  "confidence": 96.4,
  "probabilities": {
    "Afrikaans": 0.3,
    "English": 1.2,
    "Northern-Sotho": 1.8,
    "Xhosa": 0.3,
    "Zulu": 96.4
  }
}
```

### `GET /health`

Returns `{"status": "ok"}` when the server is running.

---

## Inference Pipeline

1. Audio file uploaded via drag-and-drop or file picker
2. Resampled to **16 kHz mono**
3. Trimmed or zero-padded to **5 seconds**
4. Features extracted using local `Wav2Vec2FeatureExtractor`
5. Embeddings extracted via local `Wav2Vec2Model` (mean-pooled `last_hidden_state`)
6. XGBoost classifier predicts language from 768-dim embedding
7. Result displayed with confidence score and probability bar chart

---

## Notes

- All model files are loaded locally — no internet connection required at inference time.
- The first request may be slow (~5–15 s) while models load into memory; subsequent requests are fast.
- GPU is used automatically if CUDA is available; falls back to CPU.
