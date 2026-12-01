# 休闲体育 · 足球赛事平台（全栈版）

前后端一体部署：Node + Express 服务端，独立 Postgres 数据库（Supabase 独立项目），
前台 `/`，管理后台 `/admin`（服务端会话鉴权，账号由环境变量配置）。

## 结构

```
src/server.js      Express 服务端：公开 API、后台 API、静态资源
db/schema.sql      数据表结构（首次启动自动建表）
data/seed.json     初始数据（34 支球队 / 19 场赛事 / 6 条资讯）
public/index.html  前台页面（数据来自 /api/bootstrap）
public/admin.html  管理后台（登录 + 赛事管理 + 投注记录）
render.yaml        Render 部署描述
```

## 环境变量

| 变量 | 说明 |
| --- | --- |
| `DATABASE_URL` | Supabase Postgres 连接串（建议用 Session Pooler） |
| `ADMIN_USERNAME` | 后台账号，默认 `admin` |
| `ADMIN_PASSWORD` | 后台密码 |
| `SESSION_SECRET` | 会话签名密钥，部署时随机生成 |
| `START_BALANCE` | 新注册账号赠送虚拟积分，默认 `100000` |

## 接口

前台（玩家）

- `POST /api/auth/register` 注册（账号 + 密码，自动分配 U 编号并记一笔赠送积分）
- `POST /api/auth/login` 登录（HttpOnly Cookie `xs_uid`，30 天）
- `POST /api/auth/logout` 退出
- `GET /api/auth/me` 当前登录状态与余额
- `POST /api/auth/password` 修改密码
- `GET /api/my/bets` 我的投注记录
- `GET /api/my/ledger` 我的账单流水

公共

- `GET /api/health` 健康检查（含数据库连通性）
- `GET /api/bootstrap` 前台一次性数据（球队/赛事/资讯/榜单）
- `POST /api/bets` 投注（必须登录，服务端扣款并记流水）

后台

- `POST /api/admin/login` 后台登录（HttpOnly Cookie 会话）
- `GET /api/admin/stats` 概览
- `GET|POST|PATCH|DELETE /api/admin/matches[/:id]` 赛事管理
- `GET|PATCH /api/admin/bets[/:id]` 投注记录与结算状态
- `GET|POST|PATCH|DELETE /api/admin/users[/:uid]` 用户管理
- `POST /api/admin/users/:uid/balance` 充值 / 提现 / 调整
- `GET /api/admin/ledger[/:uid]` 账单汇总与明细

## 本地运行

```bash
npm install
DATABASE_URL=... ADMIN_USERNAME=admin ADMIN_PASSWORD=... SESSION_SECRET=dev npm start
```

首次启动会自动建表并写入初始数据（表内已有数据时跳过）。
