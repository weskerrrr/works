# 非遗多模态语料库 · Cloudflare Workers 版

这是原 Django 项目的 **Cloudflare Workers 重写版**，使用轻量技术栈，可直接部署到 Cloudflare 全球边缘网络，无需服务器。

## 技术栈对照

| 能力 | 原 Django 版 | 本 Workers 版 |
| --- | --- | --- |
| Web 框架 | Django | [Hono](https://hono.dev)（TypeScript） |
| 运行时 | Python / Gunicorn | Cloudflare Workers（V8） |
| 数据库 | SQLite / PostgreSQL | **Cloudflare D1**（SQLite） |
| 中文分词 | jieba | **`Intl.Segmenter`**（运行时原生，零依赖） |
| 页面渲染 | Django 模板 | 服务端渲染 HTML 字符串 |
| 数据可视化 | ECharts / ECharts-GL | ECharts / ECharts-GL（CDN，前端不变） |
| 后台管理 | Django Admin | 见下方「数据管理」说明 |

## 功能

- `/` 非遗地理分布（3D 地图 + 镜头飞入动画 + 省区排行 + 类别构成）
- `/items` 语料浏览（关键词 / 类别 / 级别 / 地区检索、分页、可训练数据过滤）
- `/item/:id` 条目详情（多模态资源 + 版权授权信息）
- `/analysis` 语料分析（词频 TOP50 + KWIC 上下文检索）
- `/graph` 知识图谱（条目 / 类别 / 地区关系）
- `/export/csv`、`/export/jsonl` 数据导出（支持仅导出可训练数据）
- `/api/items`、`/api/items/:id`、`/api/categories` REST API（密钥鉴权 + 基础/高级分级）

## 本地开发

```bash
cd workers
npm install

# 初始化本地 D1 表结构
npm run db:init:local

# 启动本地服务（http://127.0.0.1:8787）
npm run dev

# 首次需灌入演示数据（token 见 wrangler.toml 的 SEED_TOKEN）
curl -X POST "http://127.0.0.1:8787/api/seed?token=change-me-seed-token"
```

`seed` 接口会返回两把演示 API 密钥（basic / premium），用于测试 API 分级：

```bash
# 基础版：无 transcript / 授权字段，trainable 过滤无效
curl -H "X-API-Key: <basic-key>" "http://127.0.0.1:8787/api/items"

# 高级版：含完整字段，可用 trainable=1 仅取可商用且已授权的数据
curl -H "X-API-Key: <premium-key>" "http://127.0.0.1:8787/api/items?trainable=1"
```

## 部署到 Cloudflare

```bash
# 1. 登录
npx wrangler login

# 2. 创建线上 D1 数据库，把返回的 database_id 填入 wrangler.toml
npx wrangler d1 create ich_corpus

# 3. 初始化线上表结构
npm run db:init:remote

# 4. 设置 seed 令牌为 Secret（替代 wrangler.toml 里的明文）
npx wrangler secret put SEED_TOKEN

# 5. 部署
npm run deploy

# 6. 灌入数据（仅需一次）
curl -X POST "https://<your-worker>.workers.dev/api/seed?token=<你的SEED_TOKEN>"
```

部署完成后，可在 Cloudflare 控制台为 Worker 绑定自定义域名。

## 数据管理（替代 Django Admin）

Workers 没有内置后台，可用以下任一方式管理数据：

- **本地改数据**：编辑 `src/data.ts`，清库后重新 `seed`。
- **直接操作 D1**：
  ```bash
  npx wrangler d1 execute ich_corpus --remote --command "SELECT id,name FROM heritage_item LIMIT 5"
  npx wrangler d1 execute ich_corpus --remote --file=./your_patch.sql
  ```
- 如需图形化增删改查，后续可加一个受密钥保护的管理路由（按需扩展）。

## 与 Django 版的差异

- 知识图谱去掉了「传承人」维度（原数据中几乎为空），改为「条目 / 类别 / 地区」三类节点。
- 分词由 `Intl.Segmenter` 提供，整体准确度接近 jieba 的默认词典；如需领域词典级精度，可在 `analysis.ts` 中扩展自定义词表逻辑。
- 媒体二进制文件（图片/音视频）未迁移：Workers 应配合 **R2** 存储对象，当前仅保留文本/转写与版权元数据。
