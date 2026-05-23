from sqlalchemy import Column, String, Text, DateTime, JSON, ForeignKey
from sqlalchemy.sql import func
from database import Base

class User(Base):
    __tablename__ = "users"
    
    id = Column(String, primary_key=True, index=True)
    name = Column(String)
    phone = Column(String)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Visit(Base):
    __tablename__ = "visits"
    
    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"))
    pre_visit = Column(JSON)
    in_visit = Column(JSON)
    post_visit = Column(JSON)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Share(Base):
    __tablename__ = "shares"
    
    share_id = Column(String, primary_key=True, index=True)
    owner_id = Column(String, ForeignKey("users.id"))
    target_user_id = Column(String, ForeignKey("users.id"))
    permissions = Column(JSON)
    expires_at = Column(DateTime(timezone=True))
    created_at = Column(DateTime(timezone=True), server_default=func.now())