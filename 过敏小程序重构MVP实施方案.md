# 过敏管理小程序重构 MVP 实施方案

> 基于 `过敏小程序拆分分析.md` 和当前 `TMC` 仓库现状整理。目标是做一个合法的同类产品重构版本，不复制对方源码、商标、素材和受保护内容。

## 1. 当前结论

原分析文档覆盖范围很大，包括患者端、医生端、AI 助手、在线问诊、医嘱、随访、脱敏管理、商城、设备、支付、社区、运营后台等。这个范围适合做完整产品规划，但不适合直接开工。

当前仓库已有：

- 前端：原生微信小程序，目录在 `frontend/`
- 后端：FastAPI，目录在 `backend/`
- 已有能力：就诊记录、语音上传、OCR、摘要、分享

建议第一阶段不要推翻重做，而是在现有“就诊记录/健康档案”基础上改造成“过敏健康管理 MVP”。

## 2. MVP 产品定位

第一版只做患者端，核心目标是：

- 用户能建立过敏健康档案
- 用户能完成过敏评估
- 用户能上传检查报告并生成结构化记录
- 用户能记录症状、用药和脱敏进度
- 用户能查看健康趋势
- 用户能用 AI 助手做过敏知识问答和报告解释

第一版暂不做：

- 医生端完整工作台
- 在线问诊收费闭环
- 微信支付
- 商城
- 设备租赁和蓝牙硬件
- 社区内容
- 医生提现
- 省级数据中心上报

## 3. 信息架构

建议底部 4 个 Tab：

```text
首页
评估
记录
我的
```

### 首页

- 过敏管理概览
- 今日待办
- AI 助手入口
- 最近评估结果
- 最近用药/脱敏提醒
- 快捷入口：过敏评估、上传报告、记录症状、记录用药

### 评估

- 过敏症状评估
- 体质辨识
- 鼻炎/哮喘/皮肤症状问卷
- 历史评估结果
- 趋势图

### 记录

- 症状记录
- 用药记录
- 脱敏治疗记录
- 检查报告
- 医嘱/建议记录

### 我的

- 个人资料
- 过敏史
- 家族史
- 过敏原标签
- 报告文件
- 设置

## 4. 前端页面清单

基于当前小程序，建议新增或改造这些页面：

```text
pages/index/index              首页改造成过敏管理首页
pages/allergy-profile/index    过敏健康档案
pages/assessment/index         过敏评估入口
pages/assessment-form/index    评估问卷
pages/assessment-result/index  评估结果
pages/symptom-record/index     症状记录
pages/medication/index         用药记录
pages/desensitization/index    脱敏管理
pages/report-upload/index      检查报告上传
pages/report-detail/index      报告详情/AI 解读
pages/ai-chat/index            AI 助手
pages/mine/mine                我的
```

当前已有页面可以复用：

```text
pages/pre-visit/pre-visit      可改造成评估问卷
pages/in-visit/in-visit        可改造成记录页
pages/post-visit/post-visit    可改造成评估结果/总结页
pages/records/records          可改造成健康记录列表
pages/record-detail/index      可改造成报告/记录详情
pages/mine/mine                保留为我的
```

## 5. 后端模块清单

第一版建议保留单体 FastAPI，不急着拆微服务。

```text
auth       登录与用户身份
profile    过敏健康档案
assessment 评估问卷与结果
records    症状、用药、脱敏记录
reports    检查报告上传与 OCR/AI 解读
ai         AI 助手
```

## 6. 核心 API 草案

### 用户与档案

```text
POST /auth/wx-login
GET  /profile
PUT  /profile
PUT  /profile/allergy-history
PUT  /profile/family-history
```

### 过敏评估

```text
GET  /assessments/templates
POST /assessments
GET  /assessments
GET  /assessments/{id}
```

### 健康记录

```text
POST /records/symptoms
GET  /records/symptoms
POST /records/medications
GET  /records/medications
POST /records/desensitization
GET  /records/desensitization
GET  /records/timeline
```

### 报告

```text
POST /reports/upload
GET  /reports
GET  /reports/{id}
POST /reports/{id}/interpret
```

### AI

```text
POST /ai/chat
POST /ai/report-interpret
POST /ai/assessment-summary
```

## 7. 数据表 MVP

```sql
users (
  id, openid, phone, nickname, avatar_url, created_at, updated_at
)

allergy_profiles (
  id, user_id, name, gender, birthday, height, weight,
  allergy_history, family_history, allergen_tags,
  constitution_type, created_at, updated_at
)

assessment_templates (
  id, code, title, description, questions, enabled, created_at
)

assessment_results (
  id, user_id, template_id, answers, score, result_level,
  summary, ai_summary, created_at
)

symptom_records (
  id, user_id, symptom_type, severity, body_part,
  triggers, note, occurred_at, created_at
)

medication_records (
  id, user_id, drug_name, dosage, frequency,
  taken_at, side_effects, note, created_at
)

desensitization_records (
  id, user_id, allergen, phase, dose, status,
  record_date, reaction, note, created_at
)

reports (
  id, user_id, report_type, file_url, ocr_text,
  structured_data, ai_interpretation, created_at
)

ai_messages (
  id, user_id, role, content, context_type, created_at
)
```

## 8. 技术选型

沿用当前仓库即可：

- 小程序：微信原生小程序
- 后端：FastAPI
- 数据库：开发期 SQLite，正式环境 PostgreSQL
- 文件存储：开发期本地文件，正式环境对象存储
- AI：沿用当前 `backend/ai.py`，增加过敏领域提示词和结构化输出

暂不建议第一版上 uni-app/Taro。当前已有原生小程序代码，继续用原生开发更快。

## 9. 开发顺序

### Sprint 1：基础改造

- 修改小程序名称、首页结构和 Tab
- 建立过敏健康档案页面
- 后端新增 `allergy_profiles`
- 打通档案保存和读取

### Sprint 2：过敏评估

- 建立评估模板
- 实现问卷填写
- 生成评分和结果页
- 保存历史评估

### Sprint 3：健康记录

- 症状记录
- 用药记录
- 脱敏记录
- 时间线列表

### Sprint 4：报告与 AI

- 报告上传
- OCR 复用
- AI 报告解释
- AI 过敏问答

### Sprint 5：体验收口

- 首页待办和最近记录
- 趋势图
- 空状态、错误状态、加载状态
- 隐私协议和免责声明

## 10. 合规边界

必须避免：

- 使用“诊断”“处方”“治疗方案自动生成”等表述
- 暗示 AI 能替代医生
- 复制对方小程序 UI、文案、图标、商标、素材
- 绕过小程序安全机制或反编译他人代码

建议使用：

- “健康记录”
- “风险提示”
- “报告解释”
- “辅助理解”
- “请咨询专业医生”

## 11. 下一步可执行任务

建议下一步直接做代码改造：

1. 把当前小程序改成 4 Tab：首页、评估、记录、我的
2. 新增过敏健康档案页面
3. 后端新增档案模型和接口
4. 首页接入档案和最近记录

这一步完成后，产品就从“陪诊记录”转向“过敏健康管理”的基础形态。
