# 杭食地图

公开可浏览、登录后可贡献的杭州美食地图。V1 覆盖餐厅、小吃、咖啡茶饮和甜品烘焙。

## 已实现

- 杭州地图、地点聚合、分类与搜索
- 游客浏览地点、评价和评论
- 味觉印记：想尝、值得专程、会再吃、只带熟人、不合口味
- 味觉标签、一句话记忆、实拍图和逐条公开/私密设置
- 默认公开的个人味觉地图与“按人探索”模式
- 邮箱注册、登录、退出和会话管理
- 高德 POI 搜索代理，支持手动地图选点
- 评价、评论、收藏、图片上传和个人贡献页
- 规则引擎 + 腾讯云内容安全 + OpenAI 兼容模型审核
- 待审队列、举报、警告、申诉和管理员复核
- 手机与桌面响应式界面
- PostgreSQL/PostGIS 地理查询
- S3 兼容对象存储或本地开发存储

## 本地开发

要求：Node.js 24、pnpm 11、Docker Desktop。

```powershell
Copy-Item .env.example .env
Copy-Item apps/web/.env.example apps/web/.env
pnpm install
docker compose up -d
pnpm db:migrate
pnpm db:seed
pnpm dev
```

启动地址：

- Web: http://localhost:5173
- API: http://localhost:3101
- PostgreSQL: localhost:5433

种子账号：

- 普通用户：`xiaohang@example.com` / `hangzhou123`
- 管理员：`admin@hangzhou.local` / `ChangeMe123!`

管理员密码由 `.env` 中的种子变量控制，部署前必须修改。

## 环境变量

### 高德地图

- `VITE_AMAP_KEY`：高德 JS API Key，供前端地图使用
- `VITE_AMAP_SECURITY_CODE`：高德 JS API 安全密钥
- `AMAP_WEB_SERVICE_KEY`：只放在后端，用于新增地点时的 POI 搜索

未配置高德 Key 时，开发环境自动使用 OpenStreetMap 预览底图；生产环境建议配置高德。

### 内容审核

- `TENCENT_CLOUD_SECRET_ID` / `TENCENT_CLOUD_SECRET_KEY`
- `TENCENT_CLOUD_TMS_REGION`
- `TENCENT_CLOUD_TMS_BIZ_TYPE`：腾讯云文本内容安全策略 ID
- `TENCENT_CLOUD_IMS_REGION`：腾讯云图片内容安全地域
- `TENCENT_CLOUD_IMS_BIZ_TYPE`：腾讯云图片内容安全策略 ID
- `AI_MODERATION_BASE_URL`：OpenAI 兼容接口根地址，例如 `https://api.example.com/v1`
- `AI_MODERATION_API_KEY`
- `AI_MODERATION_MODEL`

任一外部审核服务不可用时，内容会进入人工审核，不会被直接公开。

### 对象存储

- `S3_ENDPOINT`：S3 兼容服务地址；本地开发可设为 `local`
- `S3_REGION`
- `S3_BUCKET`
- `S3_ACCESS_KEY`
- `S3_SECRET_KEY`
- `S3_PUBLIC_BASE_URL`
- `S3_FORCE_PATH_STYLE`

## 测试与构建

```powershell
pnpm test
pnpm typecheck
pnpm build
pnpm lint
```

## 海外服务器部署

1. 将 `.env.production.example` 复制为 `.env.production` 并填入正式密钥。
2. 准备同区域 S3 兼容对象存储；也可以暂时使用本地卷。
3. 通过 HTTPS 反向代理或 Cloudflare 暴露域名。
4. 设置 `API_ORIGIN=https://你的域名`。
5. 执行：

```bash
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml exec api pnpm --filter @foodmap/api db:seed
```

生产环境 Cookie 带 `Secure`，因此必须使用 HTTPS。数据库和上传目录应纳入定期备份。

## 架构

- `apps/web`：React + Vite + React Router + TanStack Query + MapLibre/高德
- `apps/api`：Fastify + Drizzle ORM + PostgreSQL/PostGIS
- `packages/shared`：Zod 请求校验和共享枚举
- `deploy`：生产 Nginx 配置

## 味觉档案

每个登录用户都可以在地点详情中留下自己的味觉印记。印记默认公开，也可以设置为仅自己可见；公开印记文本会经过规则、腾讯云文本安全和 AI 审核；实拍图会进入腾讯云图片安全审核，无法自动判断或服务不可用时转人工复核。

地图首页的“看食客”模式可以打开其他用户的公开味觉地图，从个人味觉标签和短句中发现地点。

双人随机推荐将在后续 B 阶段实现，复用这里的味觉标签、价格、距离和分类数据。
