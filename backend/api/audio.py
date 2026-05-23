from fastapi import APIRouter, UploadFile, File, HTTPException
import os
import uuid
import logging
from ai import transcribe_audio

router = APIRouter()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

MAX_FILE_SIZE = 5 * 1024 * 1024
ALLOWED_EXTENSIONS = {"mp3", "aac", "wav", "m4a", "silk"}
AUDIO_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "audio_files")

os.makedirs(AUDIO_DIR, mode=0o755, exist_ok=True)

@router.post("/upload")
async def upload_audio(file: UploadFile = File(...)):
    try:
        if not file.filename:
            raise HTTPException(status_code=400, detail="No filename provided")

        file_extension = file.filename.rsplit(".", 1)[-1].lower()
        if file_extension not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file format. Allowed formats: {', '.join(sorted(ALLOWED_EXTENSIONS))}"
            )

        file_content = await file.read()
        if len(file_content) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=400,
                detail=f"File size exceeds maximum limit of {MAX_FILE_SIZE // (1024 * 1024)}MB"
            )

        unique_filename = f"{uuid.uuid4()}.{file_extension}"
        file_path = os.path.join(AUDIO_DIR, unique_filename)

        with open(file_path, "wb") as buffer:
            buffer.write(file_content)

        logger.info("Audio file saved: %s (%d bytes)", unique_filename, len(file_content))

        transcript = transcribe_audio(file_path)

        logger.info("Transcription completed for file: %s", unique_filename)

        return {
            "file_url": f"/audio_files/{unique_filename}",
            "transcript": transcript
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error("Audio upload failed: %s", str(e))
        raise HTTPException(status_code=500, detail="Internal server error during audio processing")
