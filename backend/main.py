from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base
from api import visits, audio, ocr, summary, share
from models import User, Visit, Share

app = FastAPI()

# 配置CORS（生产环境请替换为实际域名）
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:8080"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 创建数据库表
Base.metadata.create_all(bind=engine)

@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)

@app.get("/")
async def root():
    return {"message": "安心陪诊 API"}

app.include_router(visits.router, prefix="/visits", tags=["visits"])
app.include_router(audio.router, prefix="/audio", tags=["audio"])
app.include_router(ocr.router, prefix="/ocr", tags=["ocr"])
app.include_router(summary.router, prefix="/summary", tags=["summary"])
app.include_router(share.router, prefix="/share", tags=["share"])