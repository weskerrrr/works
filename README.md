# 非遗多模态语料库（ICH Corpus）

一个基于 Django 的非物质文化遗产多模态语料库，面向三类场景：
**文化展示**、**学术研究/语料分析**、以及**作为 AI 训练数据对外授权**。

## 功能模块

- **数据模型**：非遗条目、十大分类、传承人、多模态资源（图/音/视频/文本）
- **授权元数据**：来源、版权方、许可类型、授权状态、有效期；自动判定「可训练」
- **管理后台**（Django Admin）：内联资源录入 + 草稿/待审/已发布审核流转
- **前台展示**：条目列表（分页）+ 详情 + 多条件检索（关键词/类别/级别/地区）
- **地理分布**：基于 ECharts-GL 的 **3D 中国地图**，进入时镜头飞入定格，
  深色霓虹数据可视化风格，按省份热力着色（无 WebGL 时自动回退为 2D）
- **知识图谱**：以条目为中心，关联类别/传承人/地区的力导向关系图
- **语料分析**：jieba 分词（含非遗术语自定义词典）、词频统计、KWIC 上下文索引
- **数据导出**：CSV / JSONL（ML 友好），支持「仅可商用且已授权」过滤
- **REST API**：只读条目/分类接口 + API 密钥鉴权 + 采购方分级访问

## 快速开始

```powershell
# 1. 安装依赖
python -m venv venv
.\venv\Scripts\pip.exe install -r requirements.txt

# 2. 初始化数据库 + 十大类别 + 示例数据
.\venv\Scripts\python.exe manage.py migrate
.\venv\Scripts\python.exe manage.py seed_demo
# 导入 10 省 × 10 条非遗语料（含广西壮族自治区）
.\venv\Scripts\python.exe manage.py seed_provinces

# 3. 创建管理员（按提示设置密码）
.\venv\Scripts\python.exe manage.py createsuperuser

# 4. 启动
.\venv\Scripts\python.exe manage.py runserver
```

- 首页（非遗地理分布 3D 地图）：http://127.0.0.1:8000/
- 语料浏览：http://127.0.0.1:8000/items/
- 知识图谱：http://127.0.0.1:8000/graph/
- 语料分析：http://127.0.0.1:8000/analysis/
- 管理后台：http://127.0.0.1:8000/admin/
- API 根：http://127.0.0.1:8000/api/

> 设计风格：莫兰迪低饱和柔和色系 + 蓝色渐变主色 + 大量留白，
> 已适配手机 / 平板（响应式）。地图与知识图谱通过 CDN 加载 ECharts，
> 地图底图从 `geo.datav.aliyun.com` 获取 GeoJSON，需要联网。

## REST API（需 API 密钥）

API 需鉴权访问。采购方在请求头携带密钥：`X-API-Key: <你的密钥>`
（也可用 `?api_key=` 查询参数）。密钥在后台「API 密钥」中创建，分两档：

| 级别 | 权限 |
|---|---|
| **基础版 basic** | 浏览条目元数据；**不含**转写文本与授权细节；不可按 trainable 过滤 |
| **高级版 premium** | 完整数据（含转写、授权信息）；可按 `trainable=1` 过滤可训练数据 |

| 接口 | 说明 |
|---|---|
| `GET /api/items/` | 已发布条目列表（分页，每页 20） |
| `GET /api/items/{id}/` | 条目详情（含资源与授权信息） |
| `GET /api/categories/` | 分类列表 |

支持的查询参数：`search`（关键词）、`category`、`level`、`region`、
`trainable=1`（仅高级版生效）、`ordering`。

调用示例：

```bash
curl -H "X-API-Key: 你的密钥" "http://127.0.0.1:8000/api/items/?trainable=1"
```

## 数据导出

- CSV：`/export/csv/`
- JSONL：`/export/jsonl/`

两者都继承当前页面的筛选条件，并支持 `trainable=1` 只导出可训练数据。

## 媒体 / 对象存储说明

当前为开发配置：上传文件保存在本地 `MEDIA_ROOT`（`media/` 目录），
由 Django 在 `DEBUG=True` 时直接提供访问，**不适合生产环境**。

生产环境建议：

1. **对象存储**：将音视频等大文件迁移到 S3 / OSS / MinIO。
   安装 `django-storages` 并配置 `DEFAULT_FILE_STORAGE` 指向对象存储后端，
   `MEDIA_URL` 指向 CDN 域名。
2. **数据库**：将 SQLite 换为 PostgreSQL。
3. **安全**：在 `settings.py` 中关闭 `DEBUG`、设置 `ALLOWED_HOSTS`、
   将 `SECRET_KEY` 改为从环境变量读取。
4. **静态/媒体服务**：由 Nginx 或对象存储 CDN 提供，而非 Django。
5. **授权合规**：对外提供训练数据时，统一通过 `trainable=1` 过滤，
   确保只导出 `license_type=commercial` 且 `consent_status=authorized` 的资源。

## 技术栈

Django 5.1 · Django REST Framework · jieba · Pillow · SQLite（开发）
