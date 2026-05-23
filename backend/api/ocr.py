from fastapi import APIRouter, UploadFile, File
import os
from ai import ocr_recognition as ai_ocr

router = APIRouter()

# 确保图片文件存储目录存在
IMAGE_DIR = "image_files"
os.makedirs(IMAGE_DIR, exist_ok=True)

@router.post("/")
async def ocr_recognition(file: UploadFile = File(...)):
    # 保存图片文件
    file_path = os.path.join(IMAGE_DIR, file.filename)
    with open(file_path, "wb") as buffer:
        buffer.write(await file.read())
    
    # 使用AI模块进行OCR识别
    result = ai_ocr(file_path)
    
    return result