// D1 查询封装

export interface Env {
  DB: D1Database;
  SEED_TOKEN: string;
}

export interface ItemRow {
  id: number; name: string; category_id: number; category_name: string;
  level: string; region: string; declare_year: number | null;
  summary: string; description: string; status: string;
}

export interface AssetRow {
  id: number; item_id: number; media_type: string; caption: string;
  transcript: string; source: string; copyright_holder: string;
  license_type: string; consent_status: string;
}

export function isTrainable(a: AssetRow): boolean {
  return a.license_type === 'commercial' && a.consent_status === 'authorized';
}

export interface ItemFilter {
  q?: string; category?: string; level?: string; region?: string; trainable?: boolean;
}

// 构造 WHERE 子句与顺序绑定参数（只查已发布）
function rebuild(f: ItemFilter): { sql: string; binds: unknown[] } {
  const clauses = ["i.status = 'published'"];
  const binds: unknown[] = [];
  if (f.q) {
    const p = `%${f.q}%`;
    clauses.push(`(i.name LIKE ? OR i.summary LIKE ? OR i.description LIKE ?
      OR EXISTS(SELECT 1 FROM media_asset a WHERE a.item_id = i.id AND a.transcript LIKE ?))`);
    binds.push(p, p, p, p);
  }
  if (f.category) { clauses.push('i.category_id = ?'); binds.push(Number(f.category)); }
  if (f.level) { clauses.push('i.level = ?'); binds.push(f.level); }
  if (f.region) { clauses.push('i.region LIKE ?'); binds.push(`%${f.region}%`); }
  if (f.trainable) {
    clauses.push(`EXISTS(SELECT 1 FROM media_asset a WHERE a.item_id = i.id
      AND a.license_type='commercial' AND a.consent_status='authorized')`);
  }
  return { sql: clauses.join(' AND '), binds };
}

export async function countItems(env: Env, f: ItemFilter): Promise<number> {
  const { sql, binds } = rebuild(f);
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM heritage_item i WHERE ${sql}`
  ).bind(...binds).first<{ n: number }>();
  return row?.n ?? 0;
}

export async function listItems(env: Env, f: ItemFilter, limit: number, offset: number): Promise<ItemRow[]> {
  const { sql, binds } = rebuild(f);
  const res = await env.DB.prepare(
    `SELECT i.*, c.name AS category_name
       FROM heritage_item i JOIN category c ON c.id = i.category_id
      WHERE ${sql}
      ORDER BY i.id
      LIMIT ? OFFSET ?`
  ).bind(...binds, limit, offset).all<ItemRow>();
  return res.results ?? [];
}

export async function allItems(env: Env, f: ItemFilter): Promise<ItemRow[]> {
  const { sql, binds } = rebuild(f);
  const res = await env.DB.prepare(
    `SELECT i.*, c.name AS category_name
       FROM heritage_item i JOIN category c ON c.id = i.category_id
      WHERE ${sql} ORDER BY i.id`
  ).bind(...binds).all<ItemRow>();
  return res.results ?? [];
}

export async function getItem(env: Env, id: number): Promise<ItemRow | null> {
  return await env.DB.prepare(
    `SELECT i.*, c.name AS category_name
       FROM heritage_item i JOIN category c ON c.id = i.category_id
      WHERE i.id = ? AND i.status='published'`
  ).bind(id).first<ItemRow>();
}

export async function assetsForItems(env: Env, ids: number[]): Promise<Map<number, AssetRow[]>> {
  const map = new Map<number, AssetRow[]>();
  if (ids.length === 0) return map;
  // D1/SQLite 单条语句绑定变量上限约 100，分批查询后合并
  const CHUNK = 80;
  for (let i = 0; i < ids.length; i += CHUNK) {
    const slice = ids.slice(i, i + CHUNK);
    const placeholders = slice.map(() => '?').join(',');
    const res = await env.DB.prepare(
      `SELECT * FROM media_asset WHERE item_id IN (${placeholders}) ORDER BY id`
    ).bind(...slice).all<AssetRow>();
    for (const a of res.results ?? []) {
      if (!map.has(a.item_id)) map.set(a.item_id, []);
      map.get(a.item_id)!.push(a);
    }
  }
  return map;
}

export async function assetsForItem(env: Env, id: number): Promise<AssetRow[]> {
  const res = await env.DB.prepare(
    'SELECT * FROM media_asset WHERE item_id = ? ORDER BY id'
  ).bind(id).all<AssetRow>();
  return res.results ?? [];
}

export interface ApiKeyRow { id: number; name: string; key: string; tier: string; is_active: number; }

export async function lookupApiKey(env: Env, key: string): Promise<ApiKeyRow | null> {
  return await env.DB.prepare(
    'SELECT * FROM api_key WHERE key = ? AND is_active = 1'
  ).bind(key).first<ApiKeyRow>();
}
