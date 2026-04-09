"""
Configuration settings for InstruNet
"""

from pydantic_settings import BaseSettings
from typing import Optional
import os

class Settings(BaseSettings):
    """Application settings"""

    # Server settings
    debug: bool = True
    host: str = "0.0.0.0"
    port: int = 8000

    # Model settings
    model_path: str = "./model/instrument_model.h5"
    mlb_path: str = "./model/mlb.pkl"
    default_confidence_threshold: float = 0.5

    # Audio processing settings
    sample_rate: int = 22050
    audio_duration: float = 3.0

    # File upload settings
    max_upload_size: int = 52428800  # 50MB
    upload_dir: str = "uploads"

    class Config:
        env_file = ".env"
        case_sensitive = False

# Global settings instance
_settings = None

def get_settings() -> Settings:
    """Get settings instance"""
    global _settings
    if _settings is None:
        _settings = Settings()
    return _settings
