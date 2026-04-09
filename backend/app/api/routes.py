"""
API routes for InstruNet
Consolidated API endpoints for prediction, upload, and analytics
"""

import logging
import os
from typing import List, Dict, Any, Optional
from datetime import datetime, timedelta
import hashlib
import secrets
from fastapi import APIRouter, UploadFile, File, HTTPException, Depends, BackgroundTasks, Header
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.core.model_loader import get_model
from app.ml.audio import get_audio_processor
from app.ml.features import get_feature_extractor
from app.ml.predictor import get_predictor
from app.ml.timeline import get_timeline_analyzer
from app.core.db import (
    clear_predictions,
    create_user,
    create_user_with_email,
    create_google_user,
    get_user_by_token,
    get_user_by_email,
    get_user_by_google_sub,
    attach_google_sub,
    update_password,
    create_password_reset,
    consume_password_reset,
    ensure_unique_username,
    issue_token,
    list_predictions,
    save_prediction,
    verify_login,
)
from app.core.emailer import send_password_reset_email

logger = logging.getLogger(__name__)

# Create router
router = APIRouter()

# Pydantic models
class PredictionRequest(BaseModel):
    threshold: float = Field(default=0.5, ge=0.0, le=1.0, description="Confidence threshold")

class BatchPredictionRequest(BaseModel):
    files: List[str] = Field(..., description="List of audio file paths")
    threshold: float = Field(default=0.5, ge=0.0, le=1.0, description="Confidence threshold")

class MultiFilePredictionResponse(BaseModel):
    results: List[Dict[str, Any]]
    stats: Dict[str, Any]
    total_files: int
    processing_time: float

class TimelineRequest(BaseModel):
    threshold: float = Field(default=0.3, ge=0.0, le=1.0, description="Confidence threshold")
    window_size: float = Field(default=1.0, gt=0, description="Analysis window size in seconds")
    hop_size: float = Field(default=0.5, gt=0, description="Hop size between windows in seconds")

class PredictionResponse(BaseModel):
    filename: str
    instruments: List[str]
    confidences: List[float]
    top_instrument: Optional[str]
    top_confidence: Optional[float]
    num_instruments: int
    threshold: float
    processing_time: float
    timestamp: str
    status: str

class BatchPredictionResponse(BaseModel):
    results: List[Dict[str, Any]]
    stats: Dict[str, Any]
    total_files: int
    processing_time: float

class TimelineResponse(BaseModel):
    filename: str
    duration: float
    window_size: float
    hop_size: float
    timeline: List[Dict[str, Any]]
    instrument_presence: Dict[str, Any]
    total_windows: int
    status: str

class ModelInfoResponse(BaseModel):
    status: str
    model_name: Optional[str]
    input_shape: Optional[str]
    output_shape: Optional[str]
    total_layers: Optional[int]
    total_params: Optional[int]
    classes: Optional[List[str]]

class AuthSignupRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=32)
    email: str = Field(..., min_length=5, max_length=200)
    password: str = Field(..., min_length=8, max_length=200)

class AuthLoginRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=32)
    password: str = Field(..., min_length=8, max_length=200)

class AuthResponse(BaseModel):
    token: str
    username: str

class MeResponse(BaseModel):
    id: int
    username: str
    email: Optional[str] = None

class GoogleAuthRequest(BaseModel):
    credential: str = Field(..., min_length=20, description="Google ID token (GIS credential)")

class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=200)

class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=16, max_length=500)
    new_password: str = Field(..., min_length=8, max_length=200)

# Global instances - lazy loaded
model_loader = None
audio_processor = None
feature_extractor = None
predictor = None

def get_model_loader():
    """Lazy load model loader"""
    global model_loader
    if model_loader is None:
        from app.core.model_loader import get_model
        model_loader = get_model()
    return model_loader

def get_audio_processor():
    """Lazy load audio processor"""
    global audio_processor
    if audio_processor is None:
        from app.ml.audio import get_audio_processor
        audio_processor = get_audio_processor()
    return audio_processor

def get_feature_extractor():
    """Lazy load feature extractor"""
    global feature_extractor
    if feature_extractor is None:
        from app.ml.features import get_feature_extractor
        feature_extractor = get_feature_extractor()
    return feature_extractor

def get_timeline_analyzer(model_loader=None, audio_processor=None, feature_extractor=None,
                         window_size: float = 1.0, hop_size: float = 0.5):
    """Lazy load timeline analyzer"""
    from app.ml.timeline import get_timeline_analyzer as get_analyzer
    return get_analyzer(model_loader, audio_processor, feature_extractor, window_size, hop_size)

# Helper functions
def validate_file_type(filename: str) -> bool:
    """Validate audio file type"""
    allowed_extensions = {'.wav', '.mp3', '.flac', '.ogg', '.m4a', '.aac'}
    _, ext = os.path.splitext(filename.lower())
    return ext in allowed_extensions

def save_uploaded_file(upload_file: UploadFile, upload_dir: str = "uploads") -> str:
    """Save uploaded file and return path"""
    os.makedirs(upload_dir, exist_ok=True)

    # Generate unique filename
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"{timestamp}_{upload_file.filename}"
    file_path = os.path.join(upload_dir, filename)

    # Save file
    with open(file_path, "wb") as f:
        content = upload_file.file.read()
        f.write(content)

    return file_path

def _parse_bearer(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    parts = authorization.split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise HTTPException(status_code=401, detail="Invalid Authorization header.")
    return parts[1].strip()

def require_user(authorization: Optional[str] = Header(None)) -> Dict[str, Any]:
    token = _parse_bearer(authorization)
    if not token:
        raise HTTPException(status_code=401, detail="Authentication required.")
    user = get_user_by_token(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired session.")
    return user

def optional_user(authorization: Optional[str] = Header(None)) -> Optional[Dict[str, Any]]:
    token = _parse_bearer(authorization)
    if not token:
        return None
    user = get_user_by_token(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired session.")
    return user

# Routes
@router.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "timestamp": datetime.now().isoformat()}

@router.post("/auth/signup", response_model=MeResponse)
async def auth_signup(req: AuthSignupRequest):
    user = create_user_with_email(req.username, req.email, req.password)
    return MeResponse(id=int(user["id"]), username=str(user["username"]), email=user.get("email"))

@router.post("/auth/login", response_model=AuthResponse)
async def auth_login(req: AuthLoginRequest):
    user = verify_login(req.username, req.password)
    token = issue_token(int(user["id"]))
    return AuthResponse(token=token, username=str(user["username"]))

@router.get("/auth/me", response_model=MeResponse)
async def auth_me(user: Dict[str, Any] = Depends(require_user)):
    return MeResponse(id=int(user["id"]), username=str(user["username"]), email=user.get("email"))

@router.post("/auth/google", response_model=AuthResponse)
async def auth_google(req: GoogleAuthRequest):
    client_id = os.environ.get("GOOGLE_CLIENT_ID") or ""
    if not client_id:
        raise HTTPException(status_code=503, detail="Google auth not configured (missing GOOGLE_CLIENT_ID).")

    try:
        from google.oauth2 import id_token as google_id_token
        from google.auth.transport import requests as google_requests

        payload = google_id_token.verify_oauth2_token(req.credential, google_requests.Request(), audience=client_id)
        sub = str(payload.get("sub") or "")
        email = str(payload.get("email") or "").lower()
        if not sub or not email:
            raise HTTPException(status_code=400, detail="Google credential missing required fields.")

        u = get_user_by_google_sub(sub)
        if not u:
            u2 = get_user_by_email(email)
            if u2:
                attach_google_sub(user_id=int(u2["id"]), google_sub=sub)
                u = {**u2, "google_sub": sub}
            else:
                base = (email.split("@")[0] or "user").strip()
                username = ensure_unique_username(base)
                u = create_google_user(username=username, email=email, google_sub=sub)

        token = issue_token(int(u["id"]))
        return AuthResponse(token=token, username=str(u["username"]))
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Google auth error: %s", e)
        raise HTTPException(status_code=400, detail="Google sign-in failed.")

@router.post("/auth/forgot-password")
async def auth_forgot_password(req: ForgotPasswordRequest):
    # Always return OK to avoid account enumeration.
    email = (req.email or "").strip().lower()
    u = get_user_by_email(email)
    if not u:
        return {"status": "ok"}

    raw = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(raw.encode("utf-8")).hexdigest()
    expires_at = (datetime.utcnow() + timedelta(minutes=20)).isoformat()
    create_password_reset(user_id=int(u["id"]), token_hash=token_hash, expires_at=expires_at)

    frontend_base = os.environ.get("FRONTEND_BASE_URL") or "http://localhost:5173"
    reset_link = f"{frontend_base.rstrip('/')}/reset?token={raw}"
    try:
        send_password_reset_email(to_email=email, reset_link=reset_link)
    except Exception as e:
        logger.error("Failed to send reset email: %s", e)
    return {"status": "ok"}

@router.post("/auth/reset-password")
async def auth_reset_password(req: ResetPasswordRequest):
    token_hash = hashlib.sha256((req.token or "").encode("utf-8")).hexdigest()
    user_id = consume_password_reset(token_hash=token_hash)
    if not user_id:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token.")
    update_password(user_id=int(user_id), new_password=req.new_password)
    return {"status": "ok"}

@router.get("/history")
async def history_list(
    limit: int = 50,
    offset: int = 0,
    q: str = "",
    sort: str = "time_desc",
    user: Dict[str, Any] = Depends(require_user),
):
    items = list_predictions(user_id=int(user["id"]), limit=limit, offset=offset, q=q, sort=sort)
    return {"items": items, "total": len(items)}

@router.delete("/history")
async def history_clear(user: Dict[str, Any] = Depends(require_user)):
    n = clear_predictions(user_id=int(user["id"]))
    return {"cleared": n}

@router.get("/model/info", response_model=ModelInfoResponse)
async def get_model_info():
    """Get model information"""
    model_loader = get_model_loader()
    if not model_loader or not model_loader.loaded:
        raise HTTPException(status_code=503, detail="Model not loaded")

    info = model_loader.get_model_info()
    return ModelInfoResponse(**info)

@router.post("/predict/file", response_model=PredictionResponse)
async def predict_file(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    threshold: float = 0.5,
    user: Optional[Dict[str, Any]] = Depends(optional_user),
):
    """Predict instruments from uploaded audio file"""
    # Validate file type
    if not validate_file_type(file.filename):
        raise HTTPException(status_code=400, detail="Unsupported file type")

    try:
        # Save uploaded file
        file_path = save_uploaded_file(file)

        # Add cleanup task
        background_tasks.add_task(os.remove, file_path)

        # Make prediction
        predictor = get_predictor()
        result = predictor.predict_file(file_path, threshold)

        if result is None:
            raise HTTPException(status_code=500, detail="Prediction failed")

        if result.get("status") == "error":
            raise HTTPException(status_code=500, detail=result.get("error", "Unknown error"))

        # Preserve original uploaded filename for client display
        result["filename"] = file.filename
        if user:
            save_prediction(user_id=int(user["id"]), kind="predict_file", filename=file.filename, threshold=threshold, raw=result)
        return PredictionResponse(**result)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in predict_file: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")

@router.post("/predict/batch", response_model=BatchPredictionResponse)
async def predict_batch(request: BatchPredictionRequest):
    """Predict instruments from multiple files"""
    if not request.files:
        raise HTTPException(status_code=400, detail="No files provided")

    try:
        import time
        start_time = time.time()

        # Make batch predictions
        predictor = get_predictor()
        results = predictor.predict_batch(request.files, request.threshold)

        # Calculate stats
        stats = predictor.get_prediction_stats(results)
        processing_time = time.time() - start_time

        response = BatchPredictionResponse(
            results=results,
            stats=stats,
            total_files=len(request.files),
            processing_time=round(processing_time, 3)
        )

        return response

    except Exception as e:
        logger.error(f"Error in predict_batch: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")

@router.post("/predict/multi", response_model=MultiFilePredictionResponse)
async def predict_multi(
    background_tasks: BackgroundTasks,
    files: List[UploadFile] = File(...),
    threshold: float = 0.5,
    user: Optional[Dict[str, Any]] = Depends(optional_user),
):
    """Predict instruments from multiple uploaded audio files"""
    if not files:
        raise HTTPException(status_code=400, detail="No files provided")

    try:
        import time

        start_time = time.time()
        predictor = get_predictor()
        results: List[Dict[str, Any]] = []

        for upload in files:
            if not validate_file_type(upload.filename):
                results.append(
                    {
                        "filename": upload.filename,
                        "error": "Unsupported file type",
                        "status": "error",
                        "timestamp": datetime.now().isoformat(),
                    }
                )
                continue

            file_path = save_uploaded_file(upload)
            background_tasks.add_task(os.remove, file_path)
            r = predictor.predict_file(file_path, threshold)
            if not r:
                results.append(
                    {
                        "filename": upload.filename,
                        "error": "Prediction failed",
                        "status": "error",
                        "timestamp": datetime.now().isoformat(),
                    }
                )
            else:
                # Preserve original uploaded filename for client display
                r["filename"] = upload.filename
                results.append(r)
                if user:
                    save_prediction(
                        user_id=int(user["id"]),
                        kind="predict_multi",
                        filename=upload.filename,
                        threshold=threshold,
                        raw=r,
                    )

        stats = predictor.get_prediction_stats(results)
        processing_time = time.time() - start_time

        return MultiFilePredictionResponse(
            results=results,
            stats=stats,
            total_files=len(files),
            processing_time=round(processing_time, 3),
        )
    except Exception as e:
        logger.error(f"Error in predict_multi: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")

@router.post("/analyze/timeline", response_model=TimelineResponse)
async def analyze_timeline(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    threshold: float = 0.3,
    window_size: float = 1.0,
    hop_size: float = 0.5,
    user: Optional[Dict[str, Any]] = Depends(optional_user),
):
    """Analyze instrument timeline from audio file"""
    # Validate file type
    if not validate_file_type(file.filename):
        raise HTTPException(status_code=400, detail="Unsupported file type")

    try:
        # Save uploaded file
        file_path = save_uploaded_file(file)

        # Add cleanup task
        background_tasks.add_task(os.remove, file_path)

        # Create timeline analyzer
        analyzer = get_timeline_analyzer(
            get_model_loader(), get_audio_processor(), get_feature_extractor(),
            window_size, hop_size
        )

        # Analyze timeline
        result = analyzer.analyze_timeline(file_path, threshold)

        if result is None:
            raise HTTPException(status_code=500, detail="Timeline analysis failed")

        if result.get("status") == "error":
            raise HTTPException(status_code=500, detail=result.get("error", "Unknown error"))

        # Preserve original uploaded filename for client display
        result["filename"] = file.filename
        if user:
            save_prediction(user_id=int(user["id"]), kind="timeline", filename=file.filename, threshold=threshold, raw=result)
        return TimelineResponse(**result)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in analyze_timeline: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")

@router.get("/stats")
async def get_system_stats():
    """Get system statistics"""
    try:
        # Model stats
        model_loader = get_model_loader()
        model_info = model_loader.get_model_info() if model_loader and model_loader.loaded else {"status": "not_loaded"}

        # System info
        stats = {
            "model_loaded": model_info.get("status") == "loaded",
            "model_info": model_info,
            "timestamp": datetime.now().isoformat()
        }

        return stats

    except Exception as e:
        logger.error(f"Error getting system stats: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")

# Error handlers - these should be in main.py
# @router.exception_handler(HTTPException)
# async def http_exception_handler(request, exc):
#     return JSONResponse(
#         status_code=exc.status_code,
#         content={"detail": exc.detail, "timestamp": datetime.now().isoformat()}
#     )

# @router.exception_handler(Exception)
# async def general_exception_handler(request, exc):
#     logger.error(f"Unhandled exception: {exc}")
#     return JSONResponse(
#         status_code=500,
#         content={"detail": "Internal server error", "timestamp": datetime.now().isoformat()}
#     )
