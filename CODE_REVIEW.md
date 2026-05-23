# TMC 代码审查报告

> 审查日期：2026-05-23

## 项目概述

**安心陪诊 (TMC)** — 一个微信小程序，帮助用户记录就诊全流程（诊前准备、诊中记录、诊后AI总结），支持家庭健康档案共享。黑客松项目，团队"双螺旋代码"。

技术栈：前端微信小程序原生 (WXML/WXSS/JS)，后端 Python FastAPI + 微信云函数，AI 接入阿里云百炼 (qwen-plus / qwen3-asr-flash)。

***

## 目录结构

```
TMC/
├── backend/                    # Python FastAPI 后端（未被前端实际调用）
│   ├── main.py                 # FastAPI 应用入口
│   ├── database.py             # SQLAlchemy 数据库配置
│   ├── models.py               # ORM 模型：User, Visit, Share
│   ├── ai.py                   # AI 模块：摘要生成、ASR、OCR
│   ├── api/                    # API 路由
│   │   ├── visits.py           # 就诊记录 CRUD
│   │   ├── audio.py            # 音频上传 + 转写
│   │   ├── ocr.py              # OCR 识别
│   │   ├── summary.py          # AI 摘要生成
│   │   └── share.py            # 分享授权
│   ├── .env                    # 环境变量（含 API Key）
│   └── requirements.txt
├── frontend/                   # 微信小程序前端
│   ├── app.js                  # 应用初始化
│   ├── app.json                # 页面路由配置
│   ├── app.wxss                # 全局设计系统（~1084 行）
│   ├── pages/                  # 10 个页面
│   │   ├── index/              # 首页
│   │   ├── pre-visit/          # 诊前准备
│   │   ├── visit-brief/        # 就医话术生成
│   │   ├── in-visit/           # 诊中记录
│   │   ├── post-visit/         # 诊后总结
│   │   ├── records/            # 健康档案
│   │   ├── record-detail/      # 记录详情
│   │   ├── mine/               # 个人中心
│   │   ├── family-home/        # 家庭管理
│   │   └── family-feed/        # 家庭动态
│   ├── utils/                  # 工具模块
│   │   ├── profile.js          # 用户/患者档案管理
│   │   ├── family.js           # 家庭关系管理
│   │   ├── record-adapter.js   # 就诊记录适配器
│   │   ├── upload-queue.js     # 上传队列（并发控制）
│   │   ├── retry-manager.js    # 重试管理器
│   │   ├── audio-cache.js      # 音频缓存
│   │   ├── audio-processor.js  # 音频处理
│   │   └── nav.js              # 导航指标
│   └── cloudfunctions/         # 11 个微信云函数
│       ├── addTextRecord/
│       ├── addVoiceRecord/
│       ├── generateSummary/
│       ├── saveVisit/
│       ├── getRecordList/
│       ├── getOrganProfile/
│       ├── saveOrganProfile/
│       ├── manageFamily/
│       ├── getFamilyUpdates/
│       ├── sendWarmMessage/
│       └── getWarmMessages/
└── slides/                     # 黑客松 PPT 生成器
```

***

## 严重问题

### CRITICAL: API Key 已提交到 Git 仓库

`backend/.env` 中包含硬编码的 DashScope API Key：

```
DASHSCOPE_API_KEY="sk-REDACTED"
```

虽然 `.gitignore` 已列出 `.env`，但该文件已被 Git 追踪，API Key 暴露在版本历史中。

**修复建议：** 立即轮换 API Key，使用 `git filter-branch` 或 `BFG Repo Cleaner` 从历史中清除。

### HIGH: CORS 配置不安全

`backend/main.py:10-16`

```python
allow_origins=["*"]
allow_credentials=True
```

允许所有来源携带凭证访问，在生产环境中存在严重安全风险。

### HIGH: 兜底摘要生成医疗建议

`backend/ai.py:99-178` 及 `cloudfunctions/generateSummary/index.js:141-182`

`fallback_summary()` 函数生成具体的医疗检查建议（头颅CT、心电图、心肌酶谱）和用药建议（布洛芬、硝酸甘油），与 README 中"不提供诊断、处方或医疗建议"的声明直接矛盾。

**修复建议：** 移除兜底摘要中的具体医疗建议，改为通用的记录整理提示。

### MEDIUM: 接口缺少输入校验

`backend/api/visits.py:30`

`create_visit` 接口接受原始 `dict`，绕过 Pydantic 校验。文件中已定义 `PreVisit`、`InVisitItem`、`PostVisit` 模型但从未使用。

***

## 代码质量问题

### 大量死代码

多个前端文件在 `return` 语句后存在大段不可达代码，是迭代开发遗留：

| 文件                                        | 行号      | 说明                          |
| ----------------------------------------- | ------- | --------------------------- |
| `frontend/app.js`                         | 30-43   | 重复的云初始化代码                   |
| `frontend/pages/index/index.js`           | 113-127 | `loadLatestVisit` 中重复的云函数调用 |
| `frontend/pages/index/index.js`           | 298-307 | `navigateToInVisit` 死代码     |
| `frontend/pages/index/index.js`           | 318-323 | `navigateToPostVisit` 死代码   |
| `frontend/pages/index/index.js`           | 343     | `continueVisit` 死代码         |
| `frontend/pages/pre-visit/pre-visit.js`   | 103-134 | `submitPreVisit` 重复提交逻辑     |
| `frontend/pages/post-visit/post-visit.js` | 94-141  | `generateSummary` 死代码       |
| `frontend/pages/post-visit/post-visit.js` | 187-191 | `toggleTodo` 死代码            |
| `frontend/pages/post-visit/post-visit.js` | 291-323 | `saveVisit` 死代码             |
| `cloudfunctions/getRecordList/index.js`   | 12, 87  | `exports.main` 重复定义         |

**估计死代码总量：200+ 行**

### OCR 功能未实现

`backend/ai.py:227-238`

`ocr_recognition()` 函数是 stub，返回硬编码测试数据，标注 `TODO: 接入阿里云百炼OCR API`。

### 重复代码

`toTimestamp()` 函数在以下 3 个文件中重复定义：

- `frontend/pages/index/index.js`
- `frontend/utils/family.js`
- `frontend/utils/record-adapter.js`

### 双架构混乱

项目存在两套并行的后端实现：

| 实现                | 技术栈                         | 数据存储   | 状态     |
| ----------------- | --------------------------- | ------ | ------ |
| `backend/`        | Python FastAPI + SQLAlchemy | SQLite | 未被前端调用 |
| `cloudfunctions/` | Node.js wx-server-sdk       | 微信云数据库 | 实际使用中  |

两套系统的数据 schema 完全不同，造成维护困惑。

### 器官健康评分算法过于简单

`frontend/pages/records/records.js:54-86`

采用关键词匹配方式，命中一次加 18 分并按时间衰减。不区分病症已治愈/进行中，可能产生误导性健康评分。

### 硬编码兜底数据

`frontend/pages/index/index.js:150-158`

无就诊记录时显示 `"XX医院 · 呼吸内科"`，容易误导用户。

***

## 工程规范缺失

| 项目               | 状态    | 说明                                             |
| ---------------- | ----- | ---------------------------------------------- |
| 单元测试             | ❌ 无   | 整个项目无任何测试                                      |
| 集成测试             | ❌ 无   | —                                              |
| Lint 配置          | ❌ 无   | 无 ESLint、Prettier、flake8                       |
| 类型检查             | ❌ 无   | 前端纯 JS，后端类型标注极少                                |
| CI/CD            | ❌ 无   | —                                              |
| node\_modules 提交 | ⚠️ 可能 | `.gitignore` 未覆盖云函数和 slides 下的 `node_modules/` |

***

## 架构亮点

- **设计系统完善** — `app.wxss` 约 1084 行，覆盖 token、卡片、表单、时间线、加载状态等
- **页面结构清晰** — 10 个页面覆盖完整就诊生命周期
- **工具模块设计合理** — 上传队列（并发控制 + 指数退避）、音频缓存（200MB / 7天过期）、重试管理器
- **云函数职责单一** — 11 个云函数各司其职
- **音频处理完善** — 静音检测、音频分段、本地缓存

***

## 外部依赖

### 后端 (Python)

```
fastapi, uvicorn, pydantic, pydantic-settings,
sqlalchemy, python-dotenv, requests, python-multipart
```

### 外部服务

| 服务              | 用途                                    |
| --------------- | ------------------------------------- |
| 阿里云百炼 DashScope | LLM (qwen-plus)、ASR (qwen3-asr-flash) |
| 微信云开发           | 数据库、云存储、云函数                           |

云环境 ID：`cloud1-d5gmdjpv319e4c4eb`

***

## 优先修复建议

1. P0 — 立即修复
   1. 轮换 DashScope API Key
   2. 从 Git 历史中清除 `.env` 文件
   3. 将 `.env` 加入 `.gitignore` 并确认已生效
   ### P1 — 高优修复
   1. 清理所有死代码（约 200+ 行不可达代码）
   2. 移除或重写 `fallback_summary()` 中的医疗建议
   3. 收敛 CORS 配置，移除 `allow_origins=["*"]`
   ### P2 — 中优修复
   1. 删除未使用的 FastAPI 后端，或明确其定位并添加文档
2. 为 `create_visit` 接口添加 Pydantic 输入校验
3. 提取重复的 `toTimestamp()` 到公共工具函数
4. 实现 OCR 功能或移除相关代码

### P3 — 低优修复

1. 添加 ESLint / Prettier 配置
2. 补充核心模块的单元测试
3. 优化器官健康评分算法
4. 清理 `.gitignore`，排除 `node_modules/`
5. 移除硬编码的兜底 UI 数据

