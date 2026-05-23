from fastapi import APIRouter
from pydantic import BaseModel
from typing import List
from ai import generate_summary as ai_summary

router = APIRouter()

class SummaryRequest(BaseModel):
    visit_id: str
    notes: List[str]

@router.post("/generate")
async def generate_summary(request: SummaryRequest):
    # 使用AI模块生成摘要
    summary = ai_summary(request.notes)
    
    # 根据医生建议生成后续待办
    todo_list = []
    
    # 添加医生建议作为待办
    if summary.get("doctor_notes"):
        todo_list.extend(summary["doctor_notes"])
    
    # 如果有复诊安排，添加为待办
    if summary.get("follow_up"):
        todo_list.append(f"复诊安排：{summary['follow_up']}")
    
    # 如果有用药信息，添加按时服药提醒
    if summary.get("medications"):
        todo_list.append("按时服药")
    
    # 如果有注意事项，添加为待办
    if summary.get("warnings"):
        todo_list.extend([f"注意：{w}" for w in summary["warnings"]])
    
    # 如果没有任何待办，给出默认提示
    if not todo_list:
        todo_list = ["请遵医嘱"]
    
    return {
        "summary": summary,
        "todo_list": todo_list
    }