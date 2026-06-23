// 中文语料分析：分词（Intl.Segmenter）、词频统计、KWIC 上下文索引。
// Intl.Segmenter 在 Workers (V8) 运行时原生支持中文按词切分，替代 jieba。

const STOPWORDS = new Set([
  '的', '了', '和', '是', '在', '与', '及', '等', '为', '也', '都', '而',
  '被', '把', '让', '又', '或', '其', '之', '于', '以', '将', '对', '从',
  '到', '由', '并', '中', '上', '下', '这', '那', '有', '我', '你', '他',
  '她', '它', '们', '个', '种', '该', '一', '不', '很', '就', '还', '但',
  '会', '可', '能', '要', '着', '过', '后', '前', '里', '外', '所',
]);

const HAN_RE = /^[\u4e00-\u9fff]+$/;

let segmenter: Intl.Segmenter | null = null;
function getSegmenter(): Intl.Segmenter | null {
  if (segmenter) return segmenter;
  try {
    segmenter = new Intl.Segmenter('zh', { granularity: 'word' });
  } catch {
    segmenter = null;
  }
  return segmenter;
}

// 回退分词：按 2-gram 切分纯中文片段（当运行时缺少 Intl.Segmenter 时）
function bigramFallback(text: string): string[] {
  const tokens: string[] = [];
  const runs = text.match(/[\u4e00-\u9fff]+/g) || [];
  for (const run of runs) {
    if (run.length < 2) continue;
    for (let i = 0; i < run.length - 1; i++) tokens.push(run.slice(i, i + 2));
  }
  return tokens;
}

export function tokenize(text: string, minLen = 2): string[] {
  if (!text) return [];
  const seg = getSegmenter();
  if (!seg) return bigramFallback(text).filter((w) => !STOPWORDS.has(w));

  const tokens: string[] = [];
  for (const part of seg.segment(text)) {
    const w = part.segment.trim();
    if (w.length < minLen) continue;
    if (!HAN_RE.test(w)) continue;
    if (STOPWORDS.has(w)) continue;
    tokens.push(w);
  }
  return tokens;
}

export function wordFrequency(texts: string[], topN = 50): Array<[string, number]> {
  const counter = new Map<string, number>();
  for (const t of texts) {
    for (const w of tokenize(t)) counter.set(w, (counter.get(w) || 0) + 1);
  }
  return [...counter.entries()].sort((a, b) => b[1] - a[1]).slice(0, topN);
}

export interface KwicRow { left: string; keyword: string; right: string; }

export function kwic(texts: string[], keyword: string, window = 20, limit = 100): KwicRow[] {
  const results: KwicRow[] = [];
  if (!keyword) return results;
  for (const t of texts) {
    if (!t) continue;
    let start = 0;
    while (true) {
      const idx = t.indexOf(keyword, start);
      if (idx === -1) break;
      results.push({
        left: t.slice(Math.max(0, idx - window), idx),
        keyword,
        right: t.slice(idx + keyword.length, idx + keyword.length + window),
      });
      if (results.length >= limit) return results;
      start = idx + keyword.length;
    }
  }
  return results;
}
