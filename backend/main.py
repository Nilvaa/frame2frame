
import os
from io import BytesIO
from typing import Optional
from groq import AsyncGroq, APIConnectionError, APIStatusError, RateLimitError
from pydantic import BaseModel, Field
import httpx
from dotenv import load_dotenv
from docx import Document
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pypdf import PdfReader

load_dotenv()

OLLAMA_BASE_URL = os.getenv(
    "OLLAMA_BASE_URL",
    "http://localhost:11434"
).rstrip("/")

OLLAMA_MODEL = os.getenv(
    "OLLAMA_MODEL",
    "llama3.1:8b"
)

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL = os.getenv(
    "GROQ_MODEL",
    "openai/gpt-oss-20b"
)

groq_client = (
    AsyncGroq(api_key=GROQ_API_KEY)
    if GROQ_API_KEY
    else None
)

MAX_FILE_SIZE = 15 * 1024 * 1024  # 15 MB
MAX_PASTED_TEXT_LENGTH = 1_000_000
MAX_ANALYSIS_TEXT_LENGTH = 60_000

app = FastAPI(
    title="Frame2Frame AI Backend",
    description="AI screenplay extraction backend",
    version="0.2.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://frame2frame-two.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)



# --------------------------------------------------
# SCREENPLAY ANALYSIS MODELS
# --------------------------------------------------

class SceneAnalysis(BaseModel):
    scene_number: str = ""
    heading: str = ""
    interior_exterior: str = ""
    location: str = ""
    time_of_day: str = ""
    characters: list[str] = Field(default_factory=list)
    description: str = ""
    notes: str = ""


class ScreenplayAnalysis(BaseModel):
    scenes: list[SceneAnalysis] = Field(default_factory=list)


class ScreenplayAnalysisRequest(BaseModel):
    screenplay_text: str

# --------------------------------------------------
# ROOT
# --------------------------------------------------

@app.get("/")
async def root():
    return {
        "app": "Frame2Frame",
        "message": "AI backend is running"
    }


# --------------------------------------------------
# HEALTH CHECK
# --------------------------------------------------

@app.get("/api/health")
async def health():
    return {
        "status": "ok",
        "service": "frame2frame-backend"
    }


# --------------------------------------------------
# OLLAMA STATUS
# --------------------------------------------------

@app.get("/api/ollama/status")
async def ollama_status():

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:

            response = await client.get(
                f"{OLLAMA_BASE_URL}/api/tags"
            )

            response.raise_for_status()
            data = response.json()

        installed_models = [
            model.get("name", "")
            for model in data.get("models", [])
        ]

        model_available = any(
            name == OLLAMA_MODEL
            or name.startswith(
                f"{OLLAMA_MODEL.split(':')[0]}:"
            )
            for name in installed_models
        )

        return {
            "ollama_connected": True,
            "configured_model": OLLAMA_MODEL,
            "model_available": model_available,
            "installed_models": installed_models
        }

    except httpx.ConnectError:

        return JSONResponse(
            status_code=503,
            content={
                "ollama_connected": False,
                "model_available": False,
                "message": "Ollama is not running."
            }
        )

    except httpx.HTTPError as error:

        return JSONResponse(
            status_code=502,
            content={
                "ollama_connected": False,
                "model_available": False,
                "message": str(error)
            }
        )


# --------------------------------------------------
# TEXT EXTRACTION HELPERS
# --------------------------------------------------

def extract_pdf_text(file_bytes: bytes) -> str:

    try:
        reader = PdfReader(BytesIO(file_bytes), strict=False)

        if reader.is_encrypted:
            raise HTTPException(
                status_code=400,
                detail="Password-protected PDFs are not supported."
            )

        pages = []

        for page_number, page in enumerate(reader.pages, start=1):

            page_text = page.extract_text() or ""

            if page_text.strip():
                pages.append(
                    f"\n--- Page {page_number} ---\n{page_text}"
                )

        return "\n".join(pages).strip()

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Unable to read this PDF. Please check that it is valid."
        )


def extract_docx_text(file_bytes: bytes) -> str:

    try:
        document = Document(BytesIO(file_bytes))

        content = []

        # Extract paragraphs
        for paragraph in document.paragraphs:
            text = paragraph.text.strip()

            if text:
                content.append(text)

        # Extract table contents
        for table in document.tables:

            for row in table.rows:

                cells = [
                    cell.text.strip()
                    for cell in row.cells
                    if cell.text.strip()
                ]

                if cells:
                    content.append(" | ".join(cells))

        return "\n".join(content).strip()

    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Unable to read this DOCX file. Please check the document."
        )


def extract_txt_text(file_bytes: bytes) -> str:

    try:
        return file_bytes.decode("utf-8-sig").strip()

    except UnicodeDecodeError:

        try:
            return file_bytes.decode("cp1252").strip()

        except UnicodeDecodeError:
            raise HTTPException(
                status_code=400,
                detail="Unable to decode this TXT file. Please use UTF-8 encoding."
            )


# --------------------------------------------------
# SCREENPLAY TEXT EXTRACTION API
# --------------------------------------------------

@app.post("/api/extract-text")
async def extract_screenplay_text(
    file: Optional[UploadFile] = File(default=None),
    pasted_text: Optional[str] = Form(default=None)
):

    # Require exactly one input method
    if file is not None and pasted_text and pasted_text.strip():
        raise HTTPException(
            status_code=400,
            detail="Please upload a file OR paste screenplay text, not both."
        )

    if file is None and not (pasted_text and pasted_text.strip()):
        raise HTTPException(
            status_code=400,
            detail="Please upload a screenplay or paste screenplay text."
        )

    # ----------------------------------------------
    # PASTED TEXT
    # ----------------------------------------------

    if pasted_text is not None:

        if len(pasted_text) > MAX_PASTED_TEXT_LENGTH:
            raise HTTPException(
                status_code=413,
                detail="Pasted text exceeds the 1 MB text limit."
            )

        extracted_text = pasted_text.strip()
        source_name = "Pasted screenplay"

    # ----------------------------------------------
    # UPLOADED FILE
    # ----------------------------------------------

    else:

        filename = file.filename or ""
        extension = os.path.splitext(filename)[1].lower()

        supported_formats = {
            ".pdf",
            ".docx",
            ".txt"
        }

        if extension not in supported_formats:
            raise HTTPException(
                status_code=400,
                detail="Only PDF, DOCX and TXT files are supported."
            )

        file_bytes = await file.read(MAX_FILE_SIZE + 1)

        if len(file_bytes) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="File size exceeds the 15 MB limit."
            )

        if not file_bytes:
            raise HTTPException(
                status_code=400,
                detail="The uploaded file is empty."
            )

        if extension == ".pdf":
            extracted_text = extract_pdf_text(file_bytes)

        elif extension == ".docx":
            extracted_text = extract_docx_text(file_bytes)

        else:
            extracted_text = extract_txt_text(file_bytes)

        source_name = filename

    # ----------------------------------------------
    # VALIDATE EXTRACTED TEXT
    # ----------------------------------------------

    if not extracted_text.strip():

        raise HTTPException(
            status_code=422,
            detail=(
                "No readable text was found. "
                "If this is a scanned PDF, OCR support will be needed."
            )
        )

    return {
        "success": True,
        "filename": source_name,
        "character_count": len(extracted_text),
        "extracted_text": extracted_text,
        "message": "Screenplay text extracted successfully."
    }


# --------------------------------------------------
# GROQ STATUS
# --------------------------------------------------

@app.get("/api/groq/status")
async def groq_status():

    if not groq_client:
        raise HTTPException(
            status_code=503,
            detail="Groq API key is not configured."
        )

    try:
        models = await groq_client.models.list()

        model_available = any(
            model.id == GROQ_MODEL
            for model in models.data
        )

        return {
            "groq_connected": True,
            "configured_model": GROQ_MODEL,
            "model_available": model_available,
            "message": (
                "Groq connected successfully."
                if model_available
                else "Groq connected, but the configured model was not found."
            )
        }

    except Exception:
        raise HTTPException(
            status_code=502,
            detail=(
                "Unable to connect to Groq. "
                "Check your API key, internet connection and model configuration."
            )
        )



# --------------------------------------------------
# AI SCREENPLAY ANALYSIS
# --------------------------------------------------

@app.post("/api/analyze-screenplay")
async def analyze_screenplay(request: ScreenplayAnalysisRequest):

    screenplay_text = request.screenplay_text.strip()

    # Check API configuration
    if not groq_client:
        raise HTTPException(
            status_code=503,
            detail="Groq API key is not configured."
        )

    # Validate screenplay text
    if not screenplay_text:
        raise HTTPException(
            status_code=400,
            detail="Screenplay text cannot be empty."
        )

    if len(screenplay_text) > MAX_ANALYSIS_TEXT_LENGTH:
        raise HTTPException(
            status_code=413,
            detail=(
                "Screenplay exceeds the 60,000-character analysis limit. "
                "Please use a shorter screenplay for now."
            )
        )

    system_prompt = """
You are a professional screenplay breakdown assistant.

Your task is to identify and extract scenes from screenplay text.

Return ONLY valid JSON using this exact structure:

{
    "scenes": [
        {
            "scene_number": "1",
            "heading": "INT. HOUSE - DAY",
            "interior_exterior": "INT",
            "location": "HOUSE",
            "time_of_day": "DAY",
            "characters": ["JOHN", "MARY"],
            "description": "John speaks with Mary in the living room.",
            "notes": ""
        }
    ]
}

IMPORTANT RULES:

1. Extract scenes in their original screenplay order.
2. Identify scene headings such as INT., EXT., INT./EXT.
3. Extract the scene number only when it is explicitly available.
4. Do not invent scene numbers, locations, characters or events.
5. If a field is not available, return an empty string or empty list.
6. Extract character names appearing in each scene.
7. Write a short, factual description of the scene.
8. Include notes only when explicit production-related instructions
   are present in the screenplay.
9. Do not invent shooting schedules or call times.
10. Do not assign shooting dates or shooting days.
11. Do not merge separate scenes.
12. Preserve the original scene order.
13. Do not include explanations outside the JSON response.
"""

    try:

        completion = await groq_client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {
                    "role": "system",
                    "content": system_prompt
                },
                {
                    "role": "user",
                    "content": screenplay_text
                }
            ],
            response_format={
                "type": "json_object"
            },
            max_completion_tokens=8000
        )

        ai_response = completion.choices[0].message.content

        if not ai_response:
            raise HTTPException(
                status_code=502,
                detail="Groq returned an empty response."
            )

        # Validate AI-generated JSON
        analysis = ScreenplayAnalysis.model_validate_json(
            ai_response
        )

        if not analysis.scenes:
            raise HTTPException(
                status_code=422,
                detail=(
                    "No screenplay scenes were identified. "
                    "Please check the screenplay format."
                )
            )

        return {
            "success": True,
            "scene_count": len(analysis.scenes),
            "scenes": [
                scene.model_dump()
                for scene in analysis.scenes
            ],
            "message": "Screenplay analyzed successfully."
        }

    except HTTPException:
        raise

    except RateLimitError:
        raise HTTPException(
            status_code=429,
            detail=(
                "Groq API rate limit reached. "
                "Please wait and try again."
            )
        )

    except APIConnectionError:
        raise HTTPException(
            status_code=503,
            detail="Unable to connect to Groq. Check your internet connection."
        )

    except APIStatusError:
        raise HTTPException(
            status_code=502,
            detail=(
                "Groq API returned an error. "
                "Check your model configuration and API account."
            )
        )

    except Exception:
        raise HTTPException(
            status_code=502,
            detail=(
                "Unable to process the screenplay response. "
                "Please try again."
            )
        )