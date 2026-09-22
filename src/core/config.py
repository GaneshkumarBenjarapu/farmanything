"""
Application configuration management using Pydantic Settings.
Reads configuration from environment variables and optional .env file.
"""

from typing import List, Optional
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Application Info
    APP_NAME: str = "sampurn-kisan-ai-assistant"
    APP_ENV: str = "development"
    LOG_LEVEL: str = "INFO"
    DEBUG: bool = True
    PORT: int = 8000
    CORS_ORIGINS: List[str] = ["*"]

    # Security & Auth
    JWT_PUBLIC_KEY_URL: Optional[str] = None
    JWT_ALGORITHM: str = "RS256"
    JWT_AUDIENCE: str = "farmanything-api"
    SECRET_KEY: str = "dev-secret-key-change-in-production-32bytes!"

    # LLM Gateway
    PRIMARY_LLM_PROVIDER: str = "openai-compatible"
    PRIMARY_LLM_BASE_URL: str = "https://api.openai.com/v1"
    PRIMARY_LLM_API_KEY: str = "mock-llm-key"
    PRIMARY_LLM_MODEL: str = "gpt-4o-mini"
    LLM_TEMPERATURE: float = 0.2
    LLM_MAX_TOKENS: int = 1024

    # Qdrant Vector DB
    QDRANT_HOST: str = "localhost"
    QDRANT_PORT: int = 6333
    QDRANT_API_KEY: Optional[str] = None
    QDRANT_COLLECTION_NAME: str = "agri_knowledge_v1"
    EMBEDDING_MODEL_NAME: str = "all-MiniLM-L6-v2"

    # MongoDB Document Store
    MONGODB_URI: str = "mongodb://localhost:27017"
    MONGODB_DATABASE: str = "sampurn_kisan_db"

    # Redis Session & Cache
    REDIS_URI: str = "redis://localhost:6379/0"
    REDIS_SESSION_TTL_SECONDS: int = 86400

    # Rate Limiting
    RATE_LIMIT_RPM_PER_USER: int = 30

    # External ML & Third-Party APIs
    DISEASE_ML_API_URL: str = "https://ml-models.internal/v2/disease-detection"
    CROP_REC_ML_API_URL: str = "https://ml-models.internal/v1/crop-recommendation"
    FERTILIZER_REC_ML_API_URL: str = "https://agri-engine.internal/v1/fertilizer-recommendation"
    WEATHER_API_URL: str = "https://api.openweathermap.org/data/2.5"
    WEATHER_API_KEY: Optional[str] = None
    MANDI_PRICE_API_URL: str = "https://api.agmarknet.gov.in/v1/prices"
    MANDI_PRICE_API_KEY: Optional[str] = None

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
    )


settings = Settings()
