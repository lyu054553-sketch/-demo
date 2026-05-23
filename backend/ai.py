import os
import json
import base64
import requests
from dotenv import load_dotenv

load_dotenv()

DASHSCOPE_API_KEY = os.getenv("DASHSCOPE_API_KEY", "")
LLM_API_URL = os.getenv("LLM_API_URL", "https://dashscope.aliyuncs.com/compatible-mode/v1")

headers = {
    "Authorization": f"Bearer {DASHSCOPE_API_KEY}",
    "Content-Type": "application/json"
}

SUMMARY_PROMPT = """你是一个专业的医疗助手。请根据以下就诊记录内容，生成结构化的就诊摘要。

**重要规则**：
1. 只基于就诊记录中明确提到的内容生成摘要
2. 不要添加就诊记录中未提及的信息（如未提到的检查项目、药物、建议等）
3. 如果某项内容在就诊记录中没有提及，该字段返回空数组或空字符串
4. 不要猜测、不要推断、不要编造

就诊记录内容：
{notes}

请以JSON格式返回，包含以下字段：
- main_issue: 患者主要问题/主诉（一句话概括，必须基于记录内容）
- doctor_notes: 医生建议列表（数组，仅包含记录中提到的建议）
- tests: 检查项目列表（数组，仅包含记录中提到的检查）
- medications: 用药信息列表（数组，仅包含记录中提到的药物）
- follow_up: 复诊安排（一句话，仅当记录中明确提到复诊时间时填写）
- warnings: 注意事项列表（数组，仅包含记录中提到的注意事项）

只返回JSON，不要其他内容。如果某项内容记录中未提及，请填对应的空值。
"""


def generate_summary(notes):
    """使用阿里云百炼大模型生成摘要"""
    print(f"Generating summary from {len(notes)} notes")

    if not notes:
        return {
            "main_issue": "未提供就诊记录",
            "doctor_notes": ["请在就诊中添加记录内容"],
            "tests": [],
            "medications": [],
            "follow_up": "待确认",
            "warnings": []
        }

    notes_text = "\n".join(notes)
    prompt = SUMMARY_PROMPT.format(notes=notes_text)

    try:
        payload = {
            "model": "qwen-plus",
            "messages": [
                {"role": "system", "content": "你是一个专业的医疗助手，擅长根据就诊记录生成结构化的摘要。"},
                {"role": "user", "content": prompt}
            ],
            "temperature": 0.3,
            "max_tokens": 1000
        }
        
        response = requests.post(f"{LLM_API_URL}/chat/completions", headers=headers, json=payload, timeout=30)
        response.raise_for_status()
        
        result = response.json()
        response_text = result["choices"][0]["message"]["content"].strip()
        print("AI Response received")

        # 尝试解析JSON
        # 处理可能的markdown代码块
        if "```json" in response_text:
            response_text = response_text.split("```json")[1].split("```")[0].strip()
        elif "```" in response_text:
            response_text = response_text.split("```")[1].split("```")[0].strip()

        result = json.loads(response_text)

        return {
            "main_issue": result.get("main_issue", "就诊记录"),
            "doctor_notes": result.get("doctor_notes", []),
            "tests": result.get("tests", []),
            "medications": result.get("medications", []),
            "follow_up": result.get("follow_up", "待确认"),
            "warnings": result.get("warnings", [])
        }

    except Exception as e:
        print(f"AI生成摘要失败: {e}")
        # 降级到关键词匹配方案
        return fallback_summary(notes)


def fallback_summary(notes):
    """降级方案：基于关键词的摘要生成（仅提取主诉，不生成医疗建议）"""
    print("使用降级方案：关键词匹配")

    all_text = " ".join(notes).lower()

    main_issue = "就诊记录"
    if any(keyword in all_text for keyword in ["头痛", "头疼", "头晕"]):
        main_issue = "患者主诉头痛"
    elif any(keyword in all_text for keyword in ["发热", "发烧", "高热"]):
        main_issue = "患者主诉发热"
    elif any(keyword in all_text for keyword in ["咳嗽", "咳痰"]):
        main_issue = "患者主诉咳嗽"
    elif any(keyword in all_text for keyword in ["肚子痛", "腹痛", "胃痛"]):
        main_issue = "患者主诉腹痛"
    elif any(keyword in all_text for keyword in ["胸闷", "胸痛", "心脏"]):
        main_issue = "患者主诉胸痛"
    elif len(notes) > 0:
        main_issue = notes[0][:20] + ("..." if len(notes[0]) > 20 else "")

    return {
        "main_issue": main_issue,
        "doctor_notes": ["请遵医嘱", "注意休息"],
        "tests": [],
        "medications": [],
        "follow_up": "待确认",
        "warnings": []
    }


def transcribe_audio(audio_file_path):
    """语音转文字 - 使用阿里云百炼 qwen3-asr-flash 模型"""
    print(f"Transcribing audio: {audio_file_path}")

    if not os.path.exists(audio_file_path):
        print(f"音频文件不存在: {audio_file_path}")
        return "音频文件未找到"

    try:
        # 读取音频文件并转为base64
        with open(audio_file_path, "rb") as f:
            audio_data = f.read()
        audio_base64 = base64.b64encode(audio_data).decode("utf-8")

        # 使用requests调用qwen3-asr-flash
        payload = {
            "model": "qwen3-asr-flash",
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "input_audio",
                            "input_audio": {
                                "data": f"data:audio/mpeg;base64,{audio_base64}"
                            }
                        }
                    ]
                }
            ]
        }
        
        response = requests.post(f"{LLM_API_URL}/chat/completions", headers=headers, json=payload, timeout=60)
        response.raise_for_status()
        
        result = response.json()
        transcript = result["choices"][0]["message"]["content"].strip()
        print("ASR识别完成")
        return transcript

    except Exception as e:
        print(f"ASR识别失败: {e}")
        # 降级方案：返回文件信息提示
        return f"语音识别服务暂时不可用: {str(e)}"


def ocr_recognition(image_file_path):
    """OCR识别 - 使用阿里云百炼OCR（尚未接入）"""
    print(f"Recognizing image: {image_file_path}")
    # TODO: 接入阿里云百炼OCR API
    return {
        "error": True,
        "message": "OCR功能尚未接入，敬请期待",
        "report_type": "",
        "items": []
    }
