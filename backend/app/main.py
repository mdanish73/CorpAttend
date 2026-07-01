from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from contextlib import asynccontextmanager
import os
import sys

from app.api.endpoints import router as api_router
from app.core.db import init_db, engine
from app.services.scheduler import start_scheduler, stop_scheduler


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    start_scheduler(engine)
    yield
    stop_scheduler()


app = FastAPI(
    title="Corporate Face Recognition Attendance System",
    description="Employee-only attendance management with face recognition.",
    version="2.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API routes
app.include_router(api_router, prefix="/api")

# Serve static files from the frontend/dist directory
# We check if we are running in a bundled executable
if getattr(sys, 'frozen', False):
    # If frozen, the base path is the temporary folder created by PyInstaller
    base_path = sys._MEIPASS
else:
    # If not frozen, use the local path
    base_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")

dist_path = os.path.join(base_path, "frontend", "dist")

if os.path.exists(dist_path):
    app.mount("/", StaticFiles(directory=dist_path, html=True), name="static")
else:
    @app.get("/")
    async def root():
        return {"message": "Corporate Attendance API v2.0 is running (Frontend not built)"}

# Catch-all route to serve index.html for SPA routing
@app.exception_handler(404)
async def not_found_exception_handler(request: Request, exc):
    if not request.url.path.startswith("/api"):
        index_file = os.path.join(dist_path, "index.html")
        if os.path.exists(index_file):
            return FileResponse(index_file)
    return {"detail": "Not Found"}
