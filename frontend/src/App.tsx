import React, { useState, useCallback, useRef } from "react";
import { useDropzone } from "react-dropzone";
import axios from "axios";
import styles from "./App.module.css";

// ── Types ────────────────────────────────────────────────────────────────────
interface PredictionResult {
  predicted_language: string;
  confidence: number;
  probabilities: Record<string, number>;
}

const LANGUAGE_COLORS: Record<string, string> = {
  Afrikaans: "#6366f1",
  English: "#8b5cf6",
  "Northern-Sotho": "#a855f7",
  Xhosa: "#d946ef",
  Zulu: "#ec4899",
};

const ACCEPTED_TYPES = { "audio/wav": [], "audio/mpeg": [], "audio/flac": [], "audio/ogg": [] };
const MAX_SIZE_MB = 50;

// ── Sub-components ───────────────────────────────────────────────────────────
function Spinner() {
  return (
    <div className={styles.spinnerWrap}>
      <div className={styles.spinner} />
      <p className={styles.spinnerText}>Analysing audio…</p>
    </div>
  );
}

function ProgressBar({ value }: { value: number }) {
  return (
    <div className={styles.progressTrack}>
      <div className={styles.progressFill} style={{ width: `${value}%` }} />
    </div>
  );
}

function ProbBar({ label, value }: { label: string; value: number }) {
  const color = LANGUAGE_COLORS[label] ?? "#6366f1";
  return (
    <div className={styles.probRow}>
      <span className={styles.probLabel}>{label}</span>
      <div className={styles.probTrack}>
        <div
          className={styles.probFill}
          style={{ width: `${value}%`, background: color }}
        />
      </div>
      <span className={styles.probValue}>{value.toFixed(1)}%</span>
    </div>
  );
}

function ResultCard({ result }: { result: PredictionResult }) {
  const sorted = Object.entries(result.probabilities).sort((a, b) => b[1] - a[1]);
  return (
    <div className={styles.resultCard}>
      <div className={styles.resultHeader}>
        <span className={styles.resultEmoji}>🎙️</span>
        <div>
          <p className={styles.resultSub}>Detected Language</p>
          <h2 className={styles.resultLang}>{result.predicted_language}</h2>
        </div>
        <div className={styles.confidenceBadge}>
          <span className={styles.confidenceValue}>{result.confidence.toFixed(1)}%</span>
          <span className={styles.confidenceLabel}>confidence</span>
        </div>
      </div>

      <div className={styles.probSection}>
        <p className={styles.probTitle}>Language Probabilities</p>
        {sorted.map(([lang, val]) => (
          <ProbBar key={lang} label={lang} value={val} />
        ))}
      </div>
    </div>
  );
}

// ── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);

  const reset = () => {
    setFile(null);
    setResult(null);
    setError(null);
    setUploadProgress(0);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
  };

  const onDrop = useCallback((accepted: File[], rejected: any[]) => {
    setError(null);
    setResult(null);
    setUploadProgress(0);

    if (rejected.length > 0) {
      const reason = rejected[0]?.errors?.[0]?.code;
      if (reason === "file-too-large") {
        setError(`File is too large. Maximum size is ${MAX_SIZE_MB} MB.`);
      } else if (reason === "file-invalid-type") {
        setError("Unsupported format. Please upload a WAV, MP3, FLAC, or OGG file.");
      } else {
        setError("File rejected. Please try a different file.");
      }
      return;
    }

    if (accepted.length === 0) return;

    const f = accepted[0];
    setFile(f);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(URL.createObjectURL(f));
  }, [audioUrl]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED_TYPES,
    maxSize: MAX_SIZE_MB * 1024 * 1024,
    multiple: false,
  });

  const handlePredict = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setUploadProgress(0);

    const form = new FormData();
    form.append("file", file);

    try {
      const { data } = await axios.post<PredictionResult>("/predict", form, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (e: { loaded: number; total?: number }) => {
          if (e.total) setUploadProgress(Math.round((e.loaded / e.total) * 100));
        },
      });
      setResult(data);
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ??
        (err?.message === "Network Error"
          ? "Cannot reach the server. Make sure the backend is running."
          : "Something went wrong. Please try again.");
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <span className={styles.logo}>🌍</span>
          <div>
            <h1 className={styles.title}>Language Identifier</h1>
            <p className={styles.subtitle}>Detect spoken language from audio</p>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.card}>
          {/* Languages supported */}
          <div className={styles.langPills}>
            {Object.keys(LANGUAGE_COLORS).map((l) => (
              <span key={l} className={styles.pill} style={{ borderColor: LANGUAGE_COLORS[l] }}>
                {l}
              </span>
            ))}
          </div>

          {/* Drop zone */}
          <div
            {...getRootProps()}
            className={`${styles.dropzone} ${isDragActive ? styles.dropzoneActive : ""} ${file ? styles.dropzoneHasFile : ""}`}
          >
            <input {...getInputProps()} />
            {file ? (
              <div className={styles.fileInfo}>
                <span className={styles.fileIcon}>🎵</span>
                <div>
                  <p className={styles.fileName}>{file.name}</p>
                  <p className={styles.fileSize}>{(file.size / 1024).toFixed(1)} KB</p>
                </div>
              </div>
            ) : (
              <div className={styles.dropPrompt}>
                <span className={styles.dropIcon}>{isDragActive ? "📂" : "🎤"}</span>
                <p className={styles.dropText}>
                  {isDragActive ? "Drop it here" : "Drag & drop an audio file"}
                </p>
                <p className={styles.dropHint}>or click to browse · WAV · MP3 · FLAC</p>
              </div>
            )}
          </div>

          {/* Audio player */}
          {audioUrl && (
            <audio ref={audioRef} controls src={audioUrl} className={styles.audioPlayer} />
          )}

          {/* Upload progress */}
          {loading && uploadProgress > 0 && uploadProgress < 100 && (
            <div className={styles.progressWrap}>
              <p className={styles.progressLabel}>Uploading… {uploadProgress}%</p>
              <ProgressBar value={uploadProgress} />
            </div>
          )}

          {/* Actions */}
          <div className={styles.actions}>
            <button
              className={styles.btnPredict}
              onClick={handlePredict}
              disabled={!file || loading}
            >
              {loading ? "Analysing…" : "Identify Language"}
            </button>
            {file && (
              <button className={styles.btnReset} onClick={reset} disabled={loading}>
                Reset
              </button>
            )}
          </div>

          {/* Error */}
          {error && (
            <div className={styles.errorBox} role="alert">
              <span>⚠️</span> {error}
            </div>
          )}
        </div>

        {/* Spinner */}
        {loading && <Spinner />}

        {/* Result */}
        {result && !loading && <ResultCard result={result} />}
      </main>

      <footer className={styles.footer}>
        Supports Afrikaans · English · Northern-Sotho · Xhosa · Zulu
      </footer>
    </div>
  );
}
