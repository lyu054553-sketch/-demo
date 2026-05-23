# 安心陪诊 - 技术开发规格（MVP）

## 项目简介

安心陪诊是一个就诊信息协作系统，旨在帮助用户记录就诊过程，整理健康信息，并实现基于授权的信息共享。

## 核心功能

1. **就诊前**：结构化信息收集
2. **就诊中**：记录（文本 / 语音转写）
3. **就诊后**：自动生成结构化摘要
4. **家庭协作**：基于授权的信息共享

## 技术栈

### 前端
- 微信小程序
- 原生小程序开发

### 后端
- FastAPI
- PostgreSQL
- SQLAlchemy

### AI能力
- ASR（语音转文字）
- OCR（报告识别）
- NLP（信息抽取 + 摘要生成）

## 项目结构

```
TMC/
├── backend/          # 后端代码
│   ├── api/          # API路由
│   ├── audio_files/  # 音频文件存储
│   ├── image_files/  # 图片文件存储
│   ├── main.py       # FastAPI应用入口
│   ├── models.py     # 数据库模型
│   ├── database.py   # 数据库连接
│   ├── ai.py         # AI模块
│   ├── requirements.txt  # 依赖文件
│   └── .env          # 环境变量
├── frontend/         # 前端代码
│   ├── pages/        # 页面
│   │   ├── index/    # 首页
│   │   ├── pre-visit/  # 就诊前
│   │   ├── in-visit/   # 就诊中
│   │   ├── post-visit/ # 就诊后
│   │   └── records/    # 健康档案
│   ├── app.json      # 小程序配置
│   ├── app.js        # 小程序逻辑
│   └── app.wxss      # 全局样式
└── README.md         # 项目说明
```

## 快速开始

### 后端
1. 安装依赖：
   ```bash
   pip install -r backend/requirements.txt
   ```

2. 启动后端服务：
   ```bash
   uvicorn backend.main:app --reload
   ```

### 前端
1. 打开微信开发者工具
2. 导入frontend目录
3. 运行小程序

## API接口

- **POST /visits** - 创建就诊记录
- **GET /visits/{id}** - 获取就诊记录
- **GET /visits** - 获取所有就诊记录
- **POST /audio/upload** - 上传语音
- **POST /ocr** - OCR识别
- **POST /summary/generate** - 生成摘要
- **POST /share** - 创建共享

## 注意事项

- 本项目为MVP版本，仅实现核心功能
- 不提供诊断、处方或医疗建议
- 不生成治疗方案
- 仅做信息整理、记录、提醒
