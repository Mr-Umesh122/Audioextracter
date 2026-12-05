# AudioExtract

A local video-to-audio extraction application built with Python and FastAPI.

## Features

- Upload video files.
- Extract audio from video.
- Support for MP3 and WAV output.
- Listen to extracted audio before downloading.
- Manual audio download.
- Local processing.

## Tech Stack

- Python
- FastAPI
- HTML
- CSS
- JavaScript
- FFmpeg (if configured)

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/Mr-Umesh122/Audioextracter.git
cd Audioextracter
```

### 2. Create a virtual environment

```bash
python -m venv .venv
```

### 3. Activate it (Windows)

```powershell
.venv\Scripts\activate
```

### 4. Install dependencies

```bash
pip install -r requirements.txt
```

### 5. Run the application

```bash
python -m uvicorn backend.main:app --reload
```

Open your browser at:

`http://127.0.0.1:8000`

## License

Add your preferred license here.
