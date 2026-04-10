# 🔍 DeepScan AI — Multi-Modal Deepfake Detection

A modern, AI-powered deepfake detection web application that analyzes images, videos, and audio files for signs of manipulation.

![Python](https://img.shields.io/badge/Python-3.9+-blue?logo=python)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-green?logo=fastapi)
![License](https://img.shields.io/badge/License-MIT-yellow)

## ✨ Features

- **Multi-Modal Analysis** — Detect deepfakes in images, videos, and audio files
- **Face Detection** — OpenCV-powered facial landmark detection
- **Real-time Progress** — Animated analysis progress with status updates
- **Detailed Reports** — Confidence scores, region analysis, and forensic explanations
- **Scan History** — Persistent history of all previous analyses
- **Dark/Light Theme** — Toggle between themes with smooth transitions
- **Responsive Design** — Works on desktop and mobile devices

## 🚀 Getting Started

### Prerequisites

- Python 3.9+
- pip

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/YOUR_USERNAME/DeepScan-AI.git
   cd DeepScan-AI
   ```

2. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

3. **Run the server**
   ```bash
   uvicorn app:app --host 0.0.0.0 --port 8000
   ```

4. **Open in browser**
   ```
   http://localhost:8000
   ```

## 📁 Project Structure

```
├── app.py              # FastAPI backend server
├── index.html          # Main HTML page
├── script.js           # Frontend JavaScript (upload, analysis, UI)
├── style.css           # Styling with dark/light theme support
├── requirements.txt    # Python dependencies
└── uploads/            # Temporary storage for uploaded files
```

## 🛠️ Tech Stack

- **Backend:** FastAPI, Uvicorn, OpenCV
- **Frontend:** Vanilla HTML/CSS/JavaScript
- **AI/ML:** OpenCV Haar Cascades for face detection

## 📷 Supported File Types

| Type   | Formats                                    |
|--------|--------------------------------------------|
| Image  | JPG, JPEG, PNG, GIF, BMP, WebP, TIFF       |
| Video  | MP4, AVI, MOV, MKV, WebM, FLV, WMV         |
| Audio  | MP3, WAV, OGG, FLAC, AAC, M4A, WMA         |

## 📝 License

This project is licensed under the MIT License.
