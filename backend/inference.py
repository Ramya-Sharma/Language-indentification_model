import io
import numpy as np
import torch
import librosa

from model_loader import get_models, DEVICE, LABEL_MAP

SAMPLE_RATE = 16_000
MAX_SECONDS = 5
MAX_SAMPLES = SAMPLE_RATE * MAX_SECONDS
MIN_SAMPLES = int(SAMPLE_RATE * 0.5)

SUPPORTED_TYPES = {
    "audio/wav", "audio/x-wav", "audio/wave",
    "audio/mpeg", "audio/mp3",
    "audio/flac", "audio/x-flac",
    "audio/ogg", "application/octet-stream",
}


class InferenceError(Exception):
    def __init__(self, message: str, status_code: int = 422):
        self.message = message
        self.status_code = status_code
        super().__init__(message)


def validate_file(content_type: str | None, data: bytes):
    if len(data) == 0:
        raise InferenceError("The uploaded file is empty.", 400)
    if content_type and content_type not in SUPPORTED_TYPES:
        raise InferenceError(
            f"Unsupported file type '{content_type}'. "
            "Please upload a WAV, MP3, or FLAC file.",
            415,
        )


def load_audio(data: bytes) -> np.ndarray:
    try:
        audio, _ = librosa.load(io.BytesIO(data), sr=SAMPLE_RATE, mono=True)
    except Exception as exc:
        raise InferenceError(f"Could not decode audio: {exc}", 422)

    if len(audio) < MIN_SAMPLES:
        raise InferenceError("Audio is too short. Please upload at least 0.5 seconds.", 422)

    # Trim to 5 seconds
    audio = audio[:MAX_SAMPLES]

    # Pad to exactly 5 seconds if shorter
    if len(audio) < MAX_SAMPLES:
        audio = np.pad(audio, (0, MAX_SAMPLES - len(audio)), mode="constant")

    return audio.astype(np.float32)


def extract_embedding(audio: np.ndarray) -> np.ndarray:
    feature_extractor, wav2vec2, _ = get_models()

    inputs = feature_extractor(
        audio,
        sampling_rate=SAMPLE_RATE,
        return_tensors="pt",
        padding=True,
    )
    inputs = {k: v.to(DEVICE) for k, v in inputs.items()}

    with torch.no_grad():
        outputs = wav2vec2(**inputs)
        embedding = outputs.last_hidden_state.mean(dim=1)

    return embedding.squeeze().cpu().numpy()


def predict(audio_bytes: bytes, content_type: str | None) -> dict:
    validate_file(content_type, audio_bytes)
    audio = load_audio(audio_bytes)
    embedding = extract_embedding(audio)

    _, _, classifier = get_models()
    pred_idx = int(classifier.predict([embedding])[0])
    proba = classifier.predict_proba([embedding])[0]

    probabilities = {
        LABEL_MAP[i]: round(float(p) * 100, 1) for i, p in enumerate(proba)
    }

    return {
        "predicted_language": LABEL_MAP[pred_idx],
        "confidence": round(float(proba[pred_idx]) * 100, 1),
        "probabilities": probabilities,
    }
