import csv
import json
from collections import Counter

from django.core.paginator import Paginator
from django.db.models import Q, Count
from django.http import HttpResponse, StreamingHttpResponse
from django.shortcuts import render, get_object_or_404

from . import analysis
from .geo import extract_province
from .models import Category, HeritageItem, MediaAsset


def _is_trainable_requested(request):
    return request.GET.get('trainable', '') in ('1', 'true', 'on')


# 可训练资源的过滤条件：可商用 + 已授权
TRAINABLE_FILTER = Q(
    assets__license_type=MediaAsset.LicenseType.COMMERCIAL,
    assets__consent_status=MediaAsset.ConsentStatus.AUTHORIZED,
)


def _filtered_items(request):
    """根据查询参数过滤已发布条目，供列表页与导出共用。"""
    qs = (
        HeritageItem.objects.filter(status=HeritageItem.Status.PUBLISHED)
        .select_related('category')
        .prefetch_related('assets', 'inheritors')
    )
    q = request.GET.get('q', '').strip()
    category = request.GET.get('category', '').strip()
    level = request.GET.get('level', '').strip()
    region = request.GET.get('region', '').strip()

    if q:
        qs = qs.filter(
            Q(name__icontains=q)
            | Q(summary__icontains=q)
            | Q(description__icontains=q)
            | Q(assets__transcript__icontains=q)
        ).distinct()
    if category:
        qs = qs.filter(category_id=category)
    if level:
        qs = qs.filter(level=level)
    if region:
        qs = qs.filter(region__icontains=region)
    # 仅保留至少含一个可商用且已授权资源的条目
    if _is_trainable_requested(request):
        qs = qs.filter(TRAINABLE_FILTER).distinct()
    return qs


def _export_assets(item, trainable_only):
    """返回用于导出的资源列表；可训练模式下仅保留 trainable 资源。"""
    assets = item.assets.all()
    if trainable_only:
        return [a for a in assets if a.is_trainable]
    return list(assets)


def item_list(request):
    items = _filtered_items(request)
    paginator = Paginator(items, 12)
    page_obj = paginator.get_page(request.GET.get('page'))
    # 构造翻页用的 querystring（剔除已有的 page 参数）
    params = request.GET.copy()
    params.pop('page', None)
    context = {
        'items': page_obj,
        'page_obj': page_obj,
        'page_querystring': params.urlencode(),
        'categories': Category.objects.annotate(n=Count('items')),
        'levels': HeritageItem.Level.choices,
        'q': request.GET.get('q', ''),
        'selected_category': request.GET.get('category', ''),
        'selected_level': request.GET.get('level', ''),
        'region': request.GET.get('region', ''),
        'trainable': _is_trainable_requested(request),
        'total_published': HeritageItem.objects.filter(
            status=HeritageItem.Status.PUBLISHED).count(),
        'total_assets': MediaAsset.objects.count(),
        'querystring': request.GET.urlencode(),
    }
    return render(request, 'heritage/item_list.html', context)


def item_detail(request, pk):
    item = get_object_or_404(
        HeritageItem.objects.prefetch_related('assets', 'inheritors'),
        pk=pk, status=HeritageItem.Status.PUBLISHED,
    )
    return render(request, 'heritage/item_detail.html', {'item': item})


def export_csv(request):
    """按当前筛选条件导出条目为 CSV。"""
    items = _filtered_items(request)
    trainable_only = _is_trainable_requested(request)
    response = HttpResponse(content_type='text/csv; charset=utf-8-sig')
    response['Content-Disposition'] = 'attachment; filename="ich_corpus.csv"'
    response.write('\ufeff')  # BOM，便于 Excel 正确识别中文
    writer = csv.writer(response)
    writer.writerow([
        'id', '名称', '类别', '级别', '地区', '年份',
        '简介', '传承人', '资源数', '可训练资源数',
    ])
    for it in items:
        assets = _export_assets(it, trainable_only)
        writer.writerow([
            it.id, it.name, str(it.category), it.get_level_display(),
            it.region, it.declare_year or '', it.summary,
            '、'.join(i.name for i in it.inheritors.all()),
            len(assets), sum(1 for a in assets if a.is_trainable),
        ])
    return response


def export_jsonl(request):
    """按当前筛选条件导出为 JSONL（ML 友好，每行一个条目含多模态资源）。"""
    items = _filtered_items(request)
    trainable_only = _is_trainable_requested(request)

    def rows():
        for it in items:
            record = {
                'id': it.id,
                'name': it.name,
                'category': str(it.category),
                'level': it.get_level_display(),
                'region': it.region,
                'declare_year': it.declare_year,
                'summary': it.summary,
                'description': it.description,
                'inheritors': [i.name for i in it.inheritors.all()],
                'assets': [
                    {
                        'type': a.media_type,
                        'file': a.file.url if a.file else None,
                        'caption': a.caption,
                        'transcript': a.transcript,
                        'license': {
                            'source': a.source,
                            'copyright_holder': a.copyright_holder,
                            'license_type': a.license_type,
                            'consent_status': a.consent_status,
                            'trainable': a.is_trainable,
                        },
                    }
                    for a in _export_assets(it, trainable_only)
                ],
            }
            yield json.dumps(record, ensure_ascii=False) + '\n'

    response = StreamingHttpResponse(rows(), content_type='application/x-ndjson')
    response['Content-Disposition'] = 'attachment; filename="ich_corpus.jsonl"'
    return response


def map_view(request):
    """非遗地理分布地图（首页）：按省份聚合，并提供类别分布与省份排行。"""
    counter = Counter()
    qs = HeritageItem.objects.filter(status=HeritageItem.Status.PUBLISHED)
    unknown = 0
    for region in qs.values_list('region', flat=True):
        province = extract_province(region)
        if province:
            counter[province] += 1
        else:
            unknown += 1
    data = [{'name': p, 'value': c} for p, c in counter.items()]

    # 类别分布（用于环形图）
    cat_rows = (
        Category.objects
        .annotate(n=Count('items', filter=Q(items__status=HeritageItem.Status.PUBLISHED)))
        .filter(n__gt=0).order_by('-n')
        .values_list('name', 'n')
    )
    category_data = [{'name': name, 'value': n} for name, n in cat_rows]

    # 省份排行榜（取前 10）
    ranking = [{'name': p, 'value': c} for p, c in counter.most_common(10)]

    context = {
        'map_data_json': json.dumps(data, ensure_ascii=False),
        'category_json': json.dumps(category_data, ensure_ascii=False),
        'ranking': ranking,
        'max_value': max(counter.values()) if counter else 1,
        'province_count': len(counter),
        'category_count': len(category_data),
        'total': qs.count(),
        'total_assets': MediaAsset.objects.count(),
        'unknown': unknown,
    }
    return render(request, 'heritage/map.html', context)


def knowledge_graph(request):
    """知识图谱：以条目为中心，关联类别、传承人、地区。"""
    items = (
        HeritageItem.objects.filter(status=HeritageItem.Status.PUBLISHED)
        .select_related('category').prefetch_related('inheritors')
    )
    categories_g = ('条目', '类别', '传承人', '地区')
    nodes, links, seen = [], [], set()

    def add_node(node_id, name, cat, size):
        if node_id in seen:
            return
        seen.add(node_id)
        nodes.append({
            'id': node_id, 'name': name, 'category': cat,
            'symbolSize': size,
        })

    for it in items:
        item_id = f'item:{it.id}'
        add_node(item_id, it.name, 0, 26)

        cat_id = f'cat:{it.category_id}'
        add_node(cat_id, str(it.category), 1, 38)
        links.append({'source': item_id, 'target': cat_id})

        for inh in it.inheritors.all():
            inh_id = f'inh:{inh.id}'
            add_node(inh_id, inh.name, 2, 20)
            links.append({'source': item_id, 'target': inh_id})

        province = extract_province(it.region)
        if province:
            prov_id = f'prov:{province}'
            add_node(prov_id, province, 3, 30)
            links.append({'source': item_id, 'target': prov_id})

    context = {
        'graph_json': json.dumps(
            {'nodes': nodes, 'links': links,
             'categories': [{'name': c} for c in categories_g]},
            ensure_ascii=False,
        ),
        'node_count': len(nodes),
        'link_count': len(links),
    }
    return render(request, 'heritage/graph.html', context)


def _corpus_texts(request):
    """汇总当前筛选范围内已发布条目的文本（简介+描述+转写）。"""
    texts = []
    for it in _filtered_items(request):
        if it.summary:
            texts.append(it.summary)
        if it.description:
            texts.append(it.description)
        for a in it.assets.all():
            if a.transcript:
                texts.append(a.transcript)
    return texts


def corpus_analysis(request):
    """语料分析页：词频统计 + KWIC 上下文检索。"""
    texts = _corpus_texts(request)
    keyword = request.GET.get('kw', '').strip()
    context = {
        'word_freq': analysis.word_frequency(texts, top_n=50),
        'max_freq': 0,
        'kwic_results': analysis.kwic(texts, keyword) if keyword else [],
        'keyword': keyword,
        'text_count': len(texts),
        'querystring': request.GET.urlencode(),
    }
    if context['word_freq']:
        context['max_freq'] = context['word_freq'][0][1]
    return render(request, 'heritage/analysis.html', context)
