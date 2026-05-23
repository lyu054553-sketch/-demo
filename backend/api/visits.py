from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional, Any
from datetime import datetime
from database import SessionLocal
from models import Visit

router = APIRouter()

class CreateVisit(BaseModel):
    user_id: str = "default_user"
    pre_visit: dict = {}
    in_visit: List[Any] = []
    post_visit: Optional[dict] = None

@router.post("/")
async def create_visit(visit: CreateVisit):
    db = SessionLocal()
    try:
        # 生成唯一ID
        visit_id = f"visit_{int(datetime.now().timestamp() * 1000)}"
        new_visit = Visit(
            id=visit_id,
            user_id=visit.user_id,
            pre_visit=visit.pre_visit,
            in_visit=visit.in_visit,
            post_visit=visit.post_visit
        )
        db.add(new_visit)
        db.commit()
        db.refresh(new_visit)
        return new_visit
    finally:
        db.close()

@router.get("/{visit_id}")
async def get_visit(visit_id: str):
    db = SessionLocal()
    try:
        visit = db.query(Visit).filter(Visit.id == visit_id).first()
        if not visit:
            raise HTTPException(status_code=404, detail="Visit not found")
        return visit
    finally:
        db.close()

@router.get("/")
async def get_visits():
    db = SessionLocal()
    try:
        visits = db.query(Visit).all()
        return visits
    finally:
        db.close()