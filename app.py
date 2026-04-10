"""
Multi-Modal AI Deepfake Detection System — Backend
===================================================
FastAPI server with mock AI analysis + optional OpenCV face detection.
"""

import os
import io
import uuid
import random
import time
from datetime import datetime
from pathlib import Path

from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse

# --------------- optional OpenCV -----------------
try:
    import cv2
    import numpy as np
    OPENCV_AVAILABLE = True
except ImportError:
    OPENCV_AVAILABLE = False

# --------------- app setup -----------------------
app = FastAPI(title="DeepScan AI — Deepfake Detection API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

# Serve the frontend
FRONTEND_DIR = Path(__file__).parent
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

# --------------- helpers -------------------------

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".bmp", ".webp", ".tiff"}
VIDEO_EXTENSIONS = {".mp4", ".avi", ".mov", ".mkv", ".webm", ".flv", ".wmv"}
AUDIO_EXTENSIONS = {".mp3", ".wav", ".ogg", ".flac", ".aac", ".m4a", ".wma"}

FAKE_EXPLANATIONS = {
    "image": [
        "Inconsistent lighting gradients detected across facial regions.",
        "Unnatural skin texture smoothing around the jawline area.",
        "Subtle blending artifacts found near the hairline boundary.",
        "Eye reflection patterns do not match environmental lighting.",
        "Micro-expression temporal inconsistencies identified.",
        "Asymmetric facial landmark displacement detected.",
        "Noise pattern irregularities in background vs foreground regions.",
        "Color channel distribution anomalies in skin tone regions.",
    ],
    "video": [
        "Inconsistent facial movement patterns between frames 42–67.",
        "Temporal flickering artifacts detected in the lip-sync region.",
        "Frame-to-frame identity vector drift exceeds normal threshold.",
        "Unnatural head pose transitions at timestamp 0:03–0:07.",
        "Audio-visual synchronization offset of 120ms detected.",
        "Compression artifact patterns inconsistent with single-source encoding.",
        "Optical flow discontinuities around face boundary edges.",
        "Inter-frame blending artifacts suggest face-swap manipulation.",
    ],
    "audio": [
        "Spectral envelope discontinuities at 2.3s–4.1s suggest splicing.",
        "Fundamental frequency (F0) contour shows unnatural smoothness.",
        "Formant transition patterns inconsistent with natural speech.",
        "Background noise floor inconsistencies between segments.",
        "Micro-pause duration distribution deviates from natural speech.",
        "Voice onset time (VOT) anomalies detected in plosive consonants.",
        "Spectral tilt variations suggest synthesized voice components.",
        "Phase coherence irregularities across frequency bands.",
    ],
}

DETECTION_TYPES = {
    "image": "Face Manipulation",
    "video": "Video Deepfake",
    "audio": "Voice Synthesis",
}


def classify_file(filename: str) -> str:
    ext = Path(filename).suffix.lower()
    if ext in IMAGE_EXTENSIONS:
        return "image"
    if ext in VIDEO_EXTENSIONS:
        return "video"
    if ext in AUDIO_EXTENSIONS:
        return "audio"
    return "unknown"


def detect_faces_opencv(file_bytes: bytes) -> dict:
    """Use OpenCV Haar cascades to detect faces – adds realism."""
    if not OPENCV_AVAILABLE:
        return {"faces_detected": random.randint(0, 3), "method": "simulated"}

    nparr = np.frombuffer(file_bytes, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if img is None:
        return {"faces_detected": 0, "method": "opencv (decode failed)"}

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    face_cascade = cv2.CascadeClassifier(
        cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
    )
    faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5)
    return {"faces_detected": len(faces), "method": "opencv"}


def mock_analyze(file_type: str, file_bytes: bytes) -> dict:
    """Run mock AI analysis and return structured results."""
    # Simulate processing delay
    time.sleep(random.uniform(1.5, 3.0))

    is_fake = random.random() < 0.55  # slight bias toward fake for demo drama
    confidence = round(random.uniform(72, 98) if is_fake else random.uniform(65, 96), 1)
    result = "Fake" if is_fake else "Real"

    explanations = random.sample(FAKE_EXPLANATIONS.get(file_type, FAKE_EXPLANATIONS["image"]), k=3)

    # Build region scores (mock sub-analyses)
    region_scores = []
    if file_type == "image":
        regions = ["Eyes & Gaze", "Skin Texture", "Lighting", "Edge Artifacts", "Color Distribution"]
    elif file_type == "video":
        regions = ["Lip Sync", "Frame Consistency", "Motion Flow", "Compression", "Temporal Coherence"]
    else:
        regions = ["Spectral Analysis", "Pitch Contour", "Formant Pattern", "Noise Floor", "Rhythm"]

    for region in regions:
        score = round(random.uniform(0.3, 1.0), 2)
        region_scores.append({"name": region, "score": score, "flagged": score > 0.7})

    # OpenCV face detection for images
    face_info = None
    if file_type == "image":
        face_info = detect_faces_opencv(file_bytes)

    return {
        "id": str(uuid.uuid4())[:8],
        "result": result,
        "confidence": confidence,
        "type": DETECTION_TYPES.get(file_type, "Unknown"),
        "file_type": file_type,
        "explanations": explanations,
        "region_scores": region_scores,
        "face_detection": face_info,
        "model_version": "DeepScan v2.4.1",
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }


# --------------- routes --------------------------

@app.post("/analyze")
async def analyze(file: UploadFile = File(...)):
    """Accept an uploaded file and return deepfake analysis results."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided.")

    file_type = classify_file(file.filename)
    if file_type == "unknown":
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type. Please upload an image, video, or audio file.",
        )

    file_bytes = await file.read()
    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    # Save file for potential preview
    ext = Path(file.filename).suffix
    saved_name = f"{uuid.uuid4().hex[:12]}{ext}"
    saved_path = UPLOAD_DIR / saved_name
    with open(saved_path, "wb") as f:
        f.write(file_bytes)

    # Run mock analysis
    result = mock_analyze(file_type, file_bytes)
    result["filename"] = file.filename
    result["file_url"] = f"/uploads/{saved_name}"

    return JSONResponse(content=result)


@app.get("/health")
async def health():
    return {"status": "ok", "opencv": OPENCV_AVAILABLE}


# Serve frontend files
@app.get("/")
async def serve_index():
    return FileResponse(str(FRONTEND_DIR / "index.html"))


@app.get("/{filename:path}")
async def serve_static(filename: str):
    file_path = FRONTEND_DIR / filename
    if file_path.is_file():
        return FileResponse(str(file_path))
    raise HTTPException(status_code=404, detail="File not found")
