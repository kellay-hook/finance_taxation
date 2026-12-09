# 财税云台后端 MVP

FastAPI + SQLite 的可运行后端，覆盖登录、客户、合同、收费、发票、凭证、报税、风控和平台订阅。

## 启动

```powershell
cd D:\finance_taxation\backend
python -m uvicorn app.main:app --reload --port 8000
```

打开 http://127.0.0.1:8000/docs 查看 Swagger。

## 本地示例账号

- 租户管理员：`13630806810` / `demo123456`
- 记账会计：`19333267718` / `demo123456`
- 报税会计：`17731023188` / `demo123456`
- 平台运营：`13900000001` / `demo123456`

## 测试

```powershell
cd D:\finance_taxation\backend
python -m pytest -q
```

## 创建首个管理员（可选）

首次打开前端登录页即可完成初始化，无需命令行。以下脚本仅用于自动化/运维：

```powershell
python create_admin.py --tenant-name "某某财税" --tenant-tax-no "9113..." --name "管理员" --phone "13900000000" --password "ChangeMe123!" --role tenant_admin
```

平台运营管理员使用 `--role platform_admin`。

## 数据库迁移

本地默认 SQLite；生产使用 PostgreSQL：

```powershell
$env:DATABASE_URL='postgresql+psycopg://fintax:fintax@localhost:5432/fintax'
alembic upgrade head
```

开发环境可保留 `AUTO_CREATE_TABLES=1` 自动建表；生产建议 `AUTO_CREATE_TABLES=0`，只通过 Alembic 迁移。

## 重置本地数据

停止后端后执行：

```powershell
python reset_db.py
```

## 说明

- 首次启动自动建表；`SEED_DEMO_DATA=1` 时写入本地示例数据。
- SQLite 仅用于本地开发；生产按文档切换到 PostgreSQL + Alembic。
- 外部税局/开票/支付为模拟状态，不发起真实交易。
