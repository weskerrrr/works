// 全局布局与设计系统（莫兰迪低饱和色系 + 蓝色渐变主色 + 大量留白）

export function escapeHtml(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const CSS = `
:root{
  --bg:#f3f5f8; --bg-2:#e9eef4; --card:#fff; --text:#33414f; --muted:#8795a4; --border:#e7edf3;
  --primary:#5683ac; --primary-strong:#436c93;
  --grad:linear-gradient(135deg,#5683ac 0%,#79a2c6 55%,#a9c6dd 100%);
  --grad-soft:linear-gradient(135deg,#eaf1f7 0%,#f3f7fb 100%);
  --ring:rgba(86,131,172,.16);
  --sage:#84988c; --sage-bg:#eef3f0; --clay:#b18f84; --clay-bg:#f4ede9; --ok:#6f9c84; --ok-bg:#e9f2ed;
  --radius:18px; --radius-sm:12px; --shadow:0 8px 24px rgba(51,65,79,.06); --shadow-lg:0 20px 48px rgba(51,65,79,.10);
}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei","PingFang SC",sans-serif;background:var(--bg);color:var(--text);line-height:1.7;-webkit-font-smoothing:antialiased}
a{color:var(--primary);text-decoration:none;transition:color .2s}
a:hover{color:var(--primary-strong)}
h1,h2,h3{line-height:1.3;font-weight:600;letter-spacing:.5px}
.container{max-width:1140px;margin:0 auto;padding:0 24px}
header.site{background:var(--grad);color:#fff;box-shadow:var(--shadow);position:sticky;top:0;z-index:100}
.nav-wrap{display:flex;align-items:center;justify-content:space-between;padding:16px 24px;max-width:1140px;margin:0 auto;flex-wrap:wrap}
.brand{display:flex;flex-direction:column}
.brand .title{color:#fff;font-size:21px;letter-spacing:2px;font-weight:600}
.brand .sub{color:rgba(255,255,255,.82);font-size:12px;letter-spacing:1px;margin-top:2px}
.nav{display:flex;gap:6px;align-items:center}
.nav a{color:rgba(255,255,255,.92);font-size:14px;padding:8px 14px;border-radius:999px;transition:background .2s}
.nav a:hover,.nav a.active{background:rgba(255,255,255,.18);color:#fff}
.nav-toggle{display:none}
.nav-burger{display:none;cursor:pointer;color:#fff;font-size:22px;padding:4px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.4)}
main{padding:36px 0 72px}
.card{background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:26px;margin-bottom:22px;box-shadow:var(--shadow)}
.card h2{font-size:22px}.card h3{font-size:17px}
.section-title{margin:28px 0 14px;font-size:18px;color:var(--text)}
.muted{color:var(--muted);font-size:13.5px}.lead{font-size:15px}
.flex-between{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
.badge{display:inline-flex;align-items:center;font-size:12px;padding:3px 11px;border-radius:999px;margin:0 6px 6px 0;background:var(--grad-soft);color:var(--primary-strong);border:1px solid var(--border)}
.badge.sage{background:var(--sage-bg);color:var(--sage)}.badge.clay{background:var(--clay-bg);color:var(--clay)}
.badge.ok{background:var(--ok-bg);color:var(--ok);border-color:#d8e8e0}
.btn{display:inline-flex;align-items:center;justify-content:center;padding:10px 20px;border-radius:999px;cursor:pointer;font-size:14px;border:none;background:var(--grad);color:#fff;box-shadow:0 6px 16px var(--ring);transition:transform .15s,box-shadow .2s}
.btn:hover{color:#fff;transform:translateY(-1px);box-shadow:0 10px 22px var(--ring)}
.btn.ghost{background:#fff;color:var(--primary-strong);border:1px solid var(--border);box-shadow:none}
.btn.ghost:hover{border-color:var(--primary)}
label.field-label{display:block;font-size:12.5px;color:var(--muted);margin-bottom:6px}
input[type=text],select{width:100%;padding:11px 14px;font-size:14px;border:1px solid var(--border);border-radius:var(--radius-sm);background:#fff;color:var(--text);transition:border-color .2s,box-shadow .2s}
input[type=text]:focus,select:focus{outline:none;border-color:var(--primary);box-shadow:0 0 0 3px var(--ring)}
.search-form{display:grid;grid-template-columns:2fr 1fr 1fr 1fr auto;gap:14px;align-items:end}
.search-form .btn{height:44px}
.check-row{grid-column:1/-1;display:flex;align-items:center;gap:8px;cursor:pointer;color:var(--muted);font-size:13.5px}
.item-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:22px}
.item-card{background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:22px;box-shadow:var(--shadow);transition:transform .18s,box-shadow .2s;display:flex;flex-direction:column}
.item-card:hover{transform:translateY(-3px);box-shadow:var(--shadow-lg)}
.item-card h3{font-size:17px;margin-bottom:4px}.item-card .year{color:var(--muted);font-size:13px}
.pager{display:flex;justify-content:center;align-items:center;gap:16px}
.freq-cloud{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}
.freq-tag{display:inline-flex;align-items:center;gap:6px;padding:6px 14px;border-radius:999px;background:var(--grad-soft);color:var(--primary-strong);border:1px solid var(--border)}
.freq-tag span{font-size:12px;color:var(--muted)}
.kwic{width:100%;border-collapse:collapse;font-size:14px}
.kwic tr{border-bottom:1px solid var(--border)}.kwic td{padding:8px 10px}
.kwic .left{text-align:right;color:var(--muted)}.kwic .kw{text-align:center;color:var(--primary-strong);font-weight:700;white-space:nowrap}.kwic .right{text-align:left;color:var(--muted)}
footer.site{text-align:center;color:var(--muted);font-size:13px;padding:34px 0;border-top:1px solid var(--border)}
@media(max-width:900px){.search-form{grid-template-columns:1fr 1fr}.search-form .btn{grid-column:1/-1}.item-grid{grid-template-columns:1fr}}
@media(max-width:640px){.container{padding:0 16px}main{padding:24px 0 56px}.card{padding:20px;border-radius:14px}.nav-burger{display:inline-block}.nav{display:none;width:100%;flex-direction:column;align-items:stretch;gap:4px;margin-top:12px}.nav a{padding:11px 14px;border-radius:10px}.nav-toggle:checked~.nav{display:flex}.search-form{grid-template-columns:1fr}}
`;

interface LayoutOpts { title?: string; active?: string; headExtra?: string; bodyExtra?: string; }

export function layout(content: string, opts: LayoutOpts = {}): string {
  const { title = '非遗多模态语料库', active = '', headExtra = '', bodyExtra = '' } = opts;
  const nav = (href: string, key: string, label: string) =>
    `<a href="${href}"${active === key ? ' class="active"' : ''}>${label}</a>`;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(title)}</title>
<style>${CSS}</style>
${headExtra}
</head>
<body>
<header class="site">
  <div class="nav-wrap">
    <a class="brand" href="/">
      <span class="title">非遗多模态语料库</span>
      <span class="sub">INTANGIBLE CULTURAL HERITAGE CORPUS</span>
    </a>
    <input type="checkbox" id="navtoggle" class="nav-toggle">
    <label for="navtoggle" class="nav-burger">☰</label>
    <nav class="nav">
      ${nav('/', 'map', '地理分布')}
      ${nav('/items', 'items', '语料浏览')}
      ${nav('/graph', 'graph', '知识图谱')}
      ${nav('/analysis', 'analysis', '语料分析')}
    </nav>
  </div>
</header>
<main><div class="container">${content}</div></main>
<footer class="site"><div class="container">非遗多模态语料库 · 用于文化展示、学术研究与 AI 训练数据授权</div></footer>
${bodyExtra}
</body>
</html>`;
}
