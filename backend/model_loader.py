import torch
import joblib
from pathlib import Path
from transformers import AutoFeatureExtractor, Wav2Vec2Model

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

# Works for both local dev (project root) and Docker container (/app)
_HERE = Path(__file__).resolve().parent          # backend/
_ROOT = _HERE.parent                              # project root or /app

LABEL_MAP = {
    0: "Afrikaans",
    1: "English",
    2: "Northern-Sotho",
    3: "Xhosa",
    4: "Zulu",
}

_feature_extractor = None
_wav2vec2 = None
_classifier = None


def get_models():
    global _feature_extractor, _wav2vec2, _classifier

    if _feature_extractor is None:
        _feature_extractor = AutoFeatureExtractor.from_pretrained(
            str(_ROOT / "feature_extractor")
        )

    if _wav2vec2 is None:
        _wav2vec2 = Wav2Vec2Model.from_pretrained(
            str(_ROOT / "wav2vec2_model")
        ).to(DEVICE).eval()
        for p in _wav2vec2.parameters():
            p.requires_grad = False

    if _classifier is None:
        _classifier = joblib.load(str(_ROOT / "language_classifier.pkl"))

    return _feature_extractor, _wav2vec2, _classifier
