from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from sqlalchemy import create_engine
from app.core.scheduler import start_scheduler
from app.core.config import settings
from app.api.v1 import routes

@asynccontextmanager
async def lifespan(app: FastAPI):
    sc = start_scheduler()
    yield 
    sc.shutdown()

app = FastAPI(lifespan=lifespan)

origins = [
    "http://localhost",
    "http://localhost:80",
    "http://localhost:5173",
    "http://localhost:3000",
    "http://aegisdrive.app",
    "https://aegisrive.app",
    "http://www.aegisdrive.app",
    "https://www.aegisdrive.app",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(routes.routers)

@app.get("/")
def status():
    return {
        "status": "API is running"
    }