from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Dict
from datetime import datetime, timedelta
from database import SessionLocal
from models import Share

router = APIRouter()

class ShareRequest(BaseModel):
    owner_id: str
    target_user_id: str
    permissions: Dict[str, bool]
    expires_at: datetime

@router.post("/")
async def create_share(share: ShareRequest):
    db = SessionLocal()
    try:
        # 生成唯一ID
        share_id = f"share_{int(datetime.now().timestamp() * 1000)}"
        new_share = Share(
            share_id=share_id,
            owner_id=share.owner_id,
            target_user_id=share.target_user_id,
            permissions=share.permissions,
            expires_at=share.expires_at
        )
        db.add(new_share)
        db.commit()
        db.refresh(new_share)
        return new_share
    finally:
        db.close()