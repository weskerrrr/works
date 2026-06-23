import { Hono } from 'hono';
import type { Env, ItemRow, AssetRow } from './db';
import {
  countItems, listItems, allItems, getItem, assetsForItems, assetsForItem,
  lookupApiKey, isTrainable,
} from './db';
import { extractProvince } from './geo';
import { wordFrequency, kwic } from './analysis';
import {
  renderMap, renderItems, renderDetail, renderAnalysis, renderGraph,
} from './render';
import {
  PROVINCE_DATA, DEMO_ITEMS, LEVEL_LABELS, MEDIA_LABELS,
} from './data';

const app = new Hono<{ Bindings: Env }>();

const PAGE_SIZE = 12;

function parseFilter(c: any) {
  const q = (c.req.query('q') || '').trim();
  const category = (c.req.query('category') || '').trim();
  const level = (c.req.query('level') || '').trim();
  const region = (c.req.query('region') || '').trim();
  const trainable = ['1', 'true', 'on'].includes(c.req.query('trainable') || '');
  return { q, category, level, region, trainable };
}

function buildQuerystring(f: ReturnType<typeof parseFilter>): string {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.category) p.set('category', f.category);
  if (f.level) p.set('level', f.level);
  if (f.region) p.set('region', f.region);
  if (f.trainable) p.set('trainable', '1');
  return p.toString();
}

// ———————————————————— 首页：地理分布 ————————————————————
app.get('/', async (c) => {
  const items = await allItems(c.env, {});
  const provinceCounter = new Map<string, number>();
  for (const it of items) {
    const p = extractProvince(it.region);
    if (p) provinceCounter.set(p, (provinceCounter.get(p) || 0) + 1);
  }
  const mapData = [...provinceCounter.entries()].map(([name, value]) => ({ name, value }));
  const ranking = [...provinceCounter.entries()]
    .sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, value]) => ({ name, value }));
  const maxValue = mapData.reduce((m, x) => Math.max(m, x.value), 1);

  const catCounter = new Map<string, number>();
  for (const it of items) catCounter.set(it.category_name, (catCounter.get(it.category_name) || 0) + 1);
  const categoryData = [...catCounter.entries()]
    .sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value }));

  const assetsRow = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM media_asset').first<{ n: number }>();

  return c.html(renderMap({
    mapData, categoryData, ranking, maxValue,
    total: items.length, provinceCount: provinceCounter.size,
    categoryCount: categoryData.length, totalAssets: assetsRow?.n ?? 0,
  }));
});

// ———————————————————— 语料浏览 ————————————————————
app.get('/items', async (c) => {
  const f = parseFilter(c);
  const page = Math.max(1, parseInt(c.req.query('page') || '1', 10) || 1);
  const count = await countItems(c.env, f);
  const numPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const items = await listItems(c.env, f, PAGE_SIZE, (page - 1) * PAGE_SIZE);

  const assetMap = await assetsForItems(c.env, items.map((i) => i.id));
  const assetCounts = new Map<number, number>();
  for (const it of items) assetCounts.set(it.id, assetMap.get(it.id)?.length ?? 0);

  const catRes = await c.env.DB.prepare(
    `SELECT c.id, c.name, COUNT(i.id) AS n FROM category c
       LEFT JOIN heritage_item i ON i.category_id = c.id AND i.status='published'
      GROUP BY c.id HAVING n > 0 ORDER BY n DESC`
  ).all<{ id: number; name: string; n: number }>();

  const totalPub = await countItems(c.env, {});
  const totalAssetsRow = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM media_asset').first<{ n: number }>();

  const querystring = buildQuerystring(f);
  return c.html(renderItems({
    items, assetCounts, categories: catRes.results ?? [],
    totalPublished: totalPub, totalAssets: totalAssetsRow?.n ?? 0,
    q: f.q, category: f.category, level: f.level, region: f.region, trainable: f.trainable,
    page, numPages, count, querystring, pageQuery: querystring,
  }));
});

// ———————————————————— 详情 ————————————————————
app.get('/item/:id', async (c) => {
  const id = parseInt(c.req.param('id'), 10);
  const item = await getItem(c.env, id);
  if (!item) return c.html('<h1>404 · 未找到该条目</h1>', 404);
  const assets = await assetsForItem(c.env, id);
  return c.html(renderDetail(item, assets));
});

// ———————————————————— 语料分析 ————————————————————
app.get('/analysis', async (c) => {
  const items = await allItems(c.env, {});
  const assetMap = await assetsForItems(c.env, items.map((i) => i.id));
  const texts: string[] = [];
  for (const it of items) {
    if (it.summary) texts.push(it.summary);
    if (it.description) texts.push(it.description);
    for (const a of assetMap.get(it.id) ?? []) if (a.transcript) texts.push(a.transcript);
  }
  const keyword = (c.req.query('kw') || '').trim();
  return c.html(renderAnalysis({
    wordFreq: wordFrequency(texts, 50),
    kwicResults: keyword ? kwic(texts, keyword) : [],
    keyword, textCount: texts.length,
  }));
});

// ———————————————————— 知识图谱 ————————————————————
app.get('/graph', async (c) => {
  const items = await allItems(c.env, {});
  const categoriesG = ['条目', '类别', '地区'];
  const nodes: any[] = [];
  const links: any[] = [];
  const seen = new Set<string>();
  const addNode = (id: string, name: string, cat: number, size: number) => {
    if (seen.has(id)) return;
    seen.add(id);
    nodes.push({ id, name, category: cat, symbolSize: size });
  };
  for (const it of items) {
    const itemId = `item:${it.id}`;
    addNode(itemId, it.name, 0, 26);
    const catId = `cat:${it.category_id}`;
    addNode(catId, it.category_name, 1, 38);
    links.push({ source: itemId, target: catId });
    const province = extractProvince(it.region);
    if (province) {
      const provId = `prov:${province}`;
      addNode(provId, province, 2, 30);
      links.push({ source: itemId, target: provId });
    }
  }
  return c.html(renderGraph({
    graph: { nodes, links, categories: categoriesG.map((name) => ({ name })) },
    nodeCount: nodes.length, linkCount: links.length,
  }));
});

// ———————————————————— 导出 CSV ————————————————————
app.get('/export/csv', async (c) => {
  const f = parseFilter(c);
  const items = await allItems(c.env, f);
  const assetMap = await assetsForItems(c.env, items.map((i) => i.id));
  const rows = [['id', '名称', '类别', '级别', '地区', '年份', '简介', '资源数', '可训练资源数']];
  for (const it of items) {
    let assets = assetMap.get(it.id) ?? [];
    if (f.trainable) assets = assets.filter(isTrainable);
    rows.push([
      String(it.id), it.name, it.category_name, LEVEL_LABELS[it.level] ?? it.level,
      it.region, String(it.declare_year ?? ''), it.summary,
      String(assets.length), String(assets.filter(isTrainable).length),
    ]);
  }
  const csv = '\ufeff' + rows.map((r) =>
    r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="ich_corpus.csv"',
    },
  });
});

// ———————————————————— 导出 JSONL ————————————————————
app.get('/export/jsonl', async (c) => {
  const f = parseFilter(c);
  const items = await allItems(c.env, f);
  const assetMap = await assetsForItems(c.env, items.map((i) => i.id));
  const lines: string[] = [];
  for (const it of items) {
    let assets = assetMap.get(it.id) ?? [];
    if (f.trainable) assets = assets.filter(isTrainable);
    lines.push(JSON.stringify({
      id: it.id, name: it.name, category: it.category_name,
      level: LEVEL_LABELS[it.level] ?? it.level, region: it.region,
      declare_year: it.declare_year, summary: it.summary, description: it.description,
      assets: assets.map((a) => ({
        type: a.media_type, caption: a.caption, transcript: a.transcript,
        license: {
          source: a.source, copyright_holder: a.copyright_holder,
          license_type: a.license_type, consent_status: a.consent_status,
          trainable: isTrainable(a),
        },
      })),
    }));
  }
  return new Response(lines.join('\n') + '\n', {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Content-Disposition': 'attachment; filename="ich_corpus.jsonl"',
    },
  });
});

// ———————————————————— REST API（密钥鉴权 + 分级） ————————————————————
async function authTier(c: any): Promise<{ ok: boolean; premium: boolean }> {
  const rawKey = c.req.header('X-API-Key') || c.req.query('api_key');
  if (!rawKey) return { ok: false, premium: false };
  const k = await lookupApiKey(c.env, rawKey);
  if (!k) return { ok: false, premium: false };
  return { ok: true, premium: k.tier === 'premium' };
}

function publicAsset(a: AssetRow, premium: boolean) {
  const base: any = {
    id: a.id, media_type: a.media_type,
    media_type_display: MEDIA_LABELS[a.media_type] ?? a.media_type,
    caption: a.caption,
  };
  if (premium) {
    base.transcript = a.transcript;
    base.source = a.source;
    base.copyright_holder = a.copyright_holder;
    base.license_type = a.license_type;
    base.consent_status = a.consent_status;
    base.is_trainable = isTrainable(a);
  }
  return base;
}

app.get('/api/items', async (c) => {
  const auth = await authTier(c);
  if (!auth.ok) return c.json({ detail: '需要有效的 API 密钥（X-API-Key）。' }, 403);
  const f = parseFilter(c);
  if (!auth.premium) f.trainable = false; // 仅高级版可用 trainable 过滤
  const page = Math.max(1, parseInt(c.req.query('page') || '1', 10) || 1);
  const size = 20;
  const count = await countItems(c.env, f);
  const items = await listItems(c.env, f, size, (page - 1) * size);
  return c.json({
    count,
    page,
    num_pages: Math.max(1, Math.ceil(count / size)),
    results: items.map((it) => ({
      id: it.id, name: it.name, category: it.category_name,
      level: it.level, level_display: LEVEL_LABELS[it.level] ?? it.level,
      region: it.region, declare_year: it.declare_year, summary: it.summary,
    })),
  });
});

app.get('/api/items/:id', async (c) => {
  const auth = await authTier(c);
  if (!auth.ok) return c.json({ detail: '需要有效的 API 密钥（X-API-Key）。' }, 403);
  const id = parseInt(c.req.param('id'), 10);
  const it = await getItem(c.env, id);
  if (!it) return c.json({ detail: '未找到' }, 404);
  const assets = await assetsForItem(c.env, id);
  return c.json({
    id: it.id, name: it.name, category: it.category_name,
    level: it.level, level_display: LEVEL_LABELS[it.level] ?? it.level,
    region: it.region, declare_year: it.declare_year,
    summary: it.summary, description: it.description,
    assets: assets.map((a) => publicAsset(a, auth.premium)),
  });
});

app.get('/api/categories', async (c) => {
  const auth = await authTier(c);
  if (!auth.ok) return c.json({ detail: '需要有效的 API 密钥（X-API-Key）。' }, 403);
  const res = await c.env.DB.prepare('SELECT id, name FROM category ORDER BY id').all();
  return c.json({ results: res.results ?? [] });
});

// ———————————————————— 数据初始化（需 SEED_TOKEN） ————————————————————
app.post('/api/seed', async (c) => {
  const token = c.req.header('X-Seed-Token') || c.req.query('token');
  if (!token || token !== c.env.SEED_TOKEN) {
    return c.json({ detail: 'SEED_TOKEN 无效。' }, 403);
  }

  const existing = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM heritage_item').first<{ n: number }>();
  if ((existing?.n ?? 0) > 0) {
    return c.json({ detail: '已存在数据，跳过初始化。', count: existing?.n });
  }

  const statements: D1PreparedStatement[] = [];
  const catIds = new Map<string, number>();
  let catSeq = 0;
  let itemSeq = 0;

  const ensureCat = (name: string): number => {
    if (!catIds.has(name)) {
      catSeq += 1;
      catIds.set(name, catSeq);
      statements.push(c.env.DB.prepare('INSERT INTO category(id, name) VALUES (?, ?)').bind(catSeq, name));
    }
    return catIds.get(name)!;
  };

  const addItem = (
    name: string, cat: string, level: string, region: string,
    year: number, summary: string, description: string,
    asset: { media_type: string; caption: string; transcript: string; license_type: string; consent_status: string },
  ) => {
    itemSeq += 1;
    const cid = ensureCat(cat);
    statements.push(c.env.DB.prepare(
      `INSERT INTO heritage_item(id, name, category_id, level, region, declare_year, summary, description, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'published')`
    ).bind(itemSeq, name, cid, level, region, year, summary, description));
    statements.push(c.env.DB.prepare(
      `INSERT INTO media_asset(item_id, media_type, caption, transcript, source, copyright_holder, license_type, consent_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(itemSeq, asset.media_type, asset.caption, asset.transcript,
      '公开资料整理', '非遗语料库', asset.license_type, asset.consent_status));
  };

  // 省份语料
  for (const [province, list] of Object.entries(PROVINCE_DATA)) {
    list.forEach(([name, cat, level, city, year, summary], j) => {
      const region = `${province}${city}`;
      const description = `${summary}${name}流传于${region}一带，是当地具有代表性的${cat}类非物质文化遗产项目，承载着深厚的历史记忆与民俗文化内涵。`;
      const trainable = j % 3 !== 0;
      addItem(name, cat, level, region, year, summary, description, {
        media_type: 'text', caption: `${name}·简介文本`, transcript: description,
        license_type: trainable ? 'commercial' : 'research',
        consent_status: trainable ? 'authorized' : 'pending',
      });
    });
  }

  // 示例条目
  for (const d of DEMO_ITEMS) {
    addItem(d.name, d.category, d.level, d.region, d.declare_year, d.summary, d.description, d.asset);
  }

  // 演示 API 密钥
  const genKey = () => {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    return btoa(String.fromCharCode(...bytes)).replace(/[+/=]/g, '').slice(0, 32);
  };
  const basicKey = genKey();
  const premiumKey = genKey();
  statements.push(c.env.DB.prepare('INSERT INTO api_key(name, key, tier, is_active) VALUES (?, ?, ?, 1)')
    .bind('演示采购方-基础版', basicKey, 'basic'));
  statements.push(c.env.DB.prepare('INSERT INTO api_key(name, key, tier, is_active) VALUES (?, ?, ?, 1)')
    .bind('演示采购方-高级版', premiumKey, 'premium'));

  await c.env.DB.batch(statements);

  return c.json({
    detail: '初始化完成。',
    items: itemSeq, categories: catSeq,
    api_keys: { basic: basicKey, premium: premiumKey },
  });
});

export default app;
