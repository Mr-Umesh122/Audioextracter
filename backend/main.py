
import os
import uuid
import subprocess
from pathlib import Path

from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.background import BackgroundTask

BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"
OUTPUT_DIR = BASE_DIR / "outputs"
FRONTEND_DIR = BASE_DIR.parent / "frontend"

UPLOAD_DIR.mkdir(exist_ok=True)
OUTPUT_DIR.mkdir(exist_ok=True)

app = FastAPI(title="AudioExtract")

# Maximum upload size: 1 GB
MAX_FILE_SIZE = 1024 * 1024 * 1024
CHUNK_SIZE = 1024 * 1024

ALLOWED_EXTENSIONS = {
    ".mp4", ".mov", ".mkv", ".avi", ".webm",
    ".m4v", ".mpeg", ".mpg", ".wmv", ".3gp"
}


def cleanup_files(*paths):
    for path in paths:
        try:
            Path(path).unlink(missing_ok=True)
        except OSError:
            pass


@app.get("/api/health")
def health():
    return {
        "status": "running",
        "app": "AudioExtract"
    }


@app.post("/api/extract")
async def extract_audio(
    file: UploadFile = File(...),
    output_format: str = Form(...)
):
    if output_format not in ("mp3", "wav"):
        raise HTTPException(
            status_code=400,
            detail="Choose MP3 or WAV."
        )

    original_name = Path(file.filename or "video").name
    extension = Path(original_name).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported video format."
        )

    job_id = uuid.uuid4().hex

    input_path = UPLOAD_DIR / f"{job_id}{extension}"
    output_path = OUTPUT_DIR / f"{job_id}.{output_format}"

    completed = False

    try:
        # Save uploaded video in chunks
        total_size = 0

        with input_path.open("wb") as buffer:
            while True:
                chunk = await file.read(CHUNK_SIZE)

                if not chunk:
                    break

                total_size += len(chunk)

                if total_size > MAX_FILE_SIZE:
                    raise HTTPException(
                        status_code=413,
                        detail="Video exceeds the 1 GB upload limit."
                    )

                buffer.write(chunk)

        if total_size == 0:
            raise HTTPException(
                status_code=400,
                detail="The uploaded file is empty."
            )

        # FFmpeg extraction command
        command = [
            "ffmpeg",
            "-y",
            "-i", str(input_path),
            "-map", "0:a:0",
            "-vn"
        ]

        if output_format == "mp3":
            command += [
                "-c:a", "libmp3lame",
                "-q:a", "2"
            ]
        else:
            command += [
                "-c:a", "pcm_s16le"
            ]

        command += [str(output_path)]

        # Run FFmpeg
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            timeout=3600,
            creationflags=(
                subprocess.CREATE_NO_WINDOW
                if os.name == "nt" else 0
            )
        )

        if result.returncode != 0 or not output_path.exists():
            error = (
                result.stderr[-1500:]
                if result.stderr else "Unknown FFmpeg error."
            )

            raise HTTPException(
                status_code=422,
                detail=(
                    "Audio extraction failed. "
                    "The video may not contain an audio track. "
                    + error
                )
            )

        # Prepare download response
        response = FileResponse(
            path=output_path,
            media_type=(
                "audio/mpeg"
                if output_format == "mp3"
                else "audio/wav"
            ),
            filename=(
                f"{Path(original_name).stem}.{output_format}"
            ),
            background=BackgroundTask(
                cleanup_files,
                input_path,
                output_path
            )
        )

        completed = True
        return response

    except subprocess.TimeoutExpired:
        raise HTTPException(
            status_code=408,
            detail="Audio extraction timed out."
        )

    except HTTPException:
        raise

    except FileNotFoundError:
        raise HTTPException(
            status_code=500,
            detail=(
                "FFmpeg not found. "
                "Install FFmpeg and check your Windows PATH."
            )
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Processing error: {error}"
        )

    finally:
        await file.close()

        # Clean up temporary files if processing failed
        if not completed:
            cleanup_files(input_path, output_path)


# Serve frontend
app.mount(
    "/",
    StaticFiles(
        directory=str(FRONTEND_DIR),
        html=True
    ),
    name="frontend"
)
