# TMC 后端（备用实现）

> 此 FastAPI 后端为备用/独立 API 实现。当前前端（微信小程序）使用微信云函数作为后端，不直接调用此服务。

## 用途

- 本地开发调试
- 未来独立部署为 REST API 服务
- 作为云函数之外的备选后端方案

## 启动方式

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
```

## 注意事项

- 此后端使用 SQLite 数据库，与微信云数据库是完全独立的两套数据存储
- 需要在 `.env` 中配置 `DASHSCOPE_API_KEY`（阿里云百炼 API Key）
- CORS 当前配置为 localhost 白名单，生产环境需修改 `main.py` 中的 `allow_origins`
