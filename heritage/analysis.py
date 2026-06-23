"""中文语料分析工具：分词、词频统计、KWIC 上下文索引。"""
import re
from collections import Counter
from pathlib import Path

import jieba

# 加载非遗术语自定义词典，提升「昆曲/南京剪纸/二十四节气」等术语的分词准确度
_USERDICT = Path(__file__).resolve().parent / 'data' / 'ich_userdict.txt'
if _USERDICT.exists():
    jieba.load_userdict(str(_USERDICT))

# 常见中文停用词（精简版，可按需扩充）
STOPWORDS = {
    '的', '了', '和', '是', '在', '与', '及', '等', '为', '也', '都', '而',
    '被', '把', '让', '又', '或', '其', '之', '于', '以', '将', '对', '从',
    '到', '由', '并', '中', '上', '下', '这', '那', '有', '我', '你', '他',
    '她', '它', '们', '个', '种', '该', '一', '不', '很', '就', '还', '但',
    '会', '可', '能', '要', '着', '过', '后', '前', '里', '外', '所',
}

_WORD_RE = re.compile(r'[\u4e00-\u9fff]+')


def tokenize(text, min_len=2):
    """对中文文本分词，过滤停用词、单字与非中文片段。"""
    tokens = []
    for w in jieba.cut(text or ''):
        w = w.strip()
        if len(w) < min_len:
            continue
        if not _WORD_RE.fullmatch(w):
            continue
        if w in STOPWORDS:
            continue
        tokens.append(w)
    return tokens


def word_frequency(texts, top_n=50):
    """统计多段文本的词频，返回 [(词, 次数), ...]。"""
    counter = Counter()
    for t in texts:
        counter.update(tokenize(t))
    return counter.most_common(top_n)


def kwic(texts, keyword, window=20, limit=100):
    """KWIC（KeyWord In Context）：返回关键词的左右文。

    返回 [{'left':..., 'keyword':..., 'right':...}, ...]
    """
    results = []
    if not keyword:
        return results
    for t in texts:
        if not t:
            continue
        start = 0
        while True:
            idx = t.find(keyword, start)
            if idx == -1:
                break
            left = t[max(0, idx - window):idx]
            right = t[idx + len(keyword):idx + len(keyword) + window]
            results.append({'left': left, 'keyword': keyword, 'right': right})
            if len(results) >= limit:
                return results
            start = idx + len(keyword)
    return results
