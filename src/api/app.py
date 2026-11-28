"""
FastAPI Main Application Factory for Sampurn Kisan AI Assistant.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from src.api.middleware import CorrelationIdMiddleware, global_exception_handler
from src.api.v1.admin import router as admin_router
from src.api.v1.chat import router as chat_router
from src.api.v1.feedback import router as feedback_router
from src.api.v1.health import router as health_router
from src.api.v1.history import router as history_router
from src.api.v1.metrics import router as metrics_router
from src.api.v1.agriculture import router as agriculture_router
from src.api.v1.auth import router as auth_router
from src.api.v1.farmer_crops import router as farmer_crops_router
from src.api.v1.market_prices import router as market_prices_router
from src.api.v1.disease_detection import router as disease_detection_router
from src.core.config import settings
from src.services.model_loader import model_loader
from src.services.disease_service import disease_service


def create_app() -> FastAPI:
    """
    Constructs and configures the main FastAPI application instance.
    """
    app = FastAPI(
        title="Sampurn Kisan AI Assistant Microservice API",
        description="Production-grade AI Assistant service providing crop advice, mandi prices, weather advisories, and pest diagnosis for Indian farmers.",
        version="1.0.0",
        docs_url="/docs",
        redoc_url="/redoc",
    )

    # Add Middleware
    app.add_middleware(CorrelationIdMiddleware)
    app.add_middleware(GZipMiddleware, minimum_size=1000)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Register Exception Handler
    app.add_exception_handler(Exception, global_exception_handler)

    # Load Models & Run Safe Data Migration Check on Startup
    @app.on_event("startup")
    async def startup_event():
        model_loader.load_all()
        disease_service.load_model()
        try:
            import asyncio
            from src.services.migration_service import migration_service
            asyncio.create_task(migration_service.run_migration())
        except Exception:
            pass

    # Mount API v1 Routes
    app.include_router(chat_router, prefix="/api/v1")
    app.include_router(history_router, prefix="/api/v1")
    app.include_router(feedback_router, prefix="/api/v1")
    app.include_router(health_router, prefix="/api/v1")
    app.include_router(metrics_router, prefix="/api/v1")
    app.include_router(admin_router, prefix="/api/v1")
    app.include_router(agriculture_router, prefix="/api/v1")
    app.include_router(auth_router, prefix="/api/v1")
    app.include_router(farmer_crops_router, prefix="/api/v1")
    app.include_router(market_prices_router, prefix="/api/v1")
    app.include_router(market_prices_router, prefix="/api")
    app.include_router(disease_detection_router, prefix="/api/v1/disease-detection")
    app.include_router(disease_detection_router, prefix="/api/disease-detection")

    return app


app = create_app()
