// 页面 HTML 渲染（地图首页 / 列表 / 详情 / 分析 / 图谱）

import { layout, escapeHtml } from './layout';
import {
  LEVEL_LABELS, MEDIA_LABELS, LICENSE_LABELS, CONSENT_LABELS,
} from './data';
import type { ItemRow, AssetRow } from './db';
import { isTrainable } from './db';
import type { KwicRow } from './analysis';

const E = escapeHtml;

// ———————————————————— 地图首页 ————————————————————
export function renderMap(d: {
  mapData: Array<{ name: string; value: number }>;
  categoryData: Array<{ name: string; value: number }>;
  ranking: Array<{ name: string; value: number }>;
  maxValue: number; total: number; provinceCount: number;
  categoryCount: number; totalAssets: number;
}): string {
  const head = `<style>
.hero{position:relative;border-radius:22px;overflow:hidden;background:radial-gradient(1100px 520px at 78% -12%,rgba(120,150,205,.30),transparent 60%),radial-gradient(820px 460px at 6% 112%,rgba(130,178,200,.20),transparent 55%),linear-gradient(165deg,#1b2540 0%,#18203a 55%,#131a30 100%);box-shadow:var(--shadow-lg);border:1px solid rgba(120,150,205,.22);margin-bottom:22px}
.hero::before{content:"";position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(rgba(150,180,225,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(150,180,225,.06) 1px,transparent 1px);background-size:38px 38px;-webkit-mask-image:radial-gradient(circle at 50% 40%,#000 55%,transparent 85%);mask-image:radial-gradient(circle at 50% 40%,#000 55%,transparent 85%)}
#chinaMap{width:100%;height:600px;position:relative;z-index:2}
.hero-head{position:absolute;top:26px;left:30px;z-index:5;pointer-events:none}
.hero-head h1{font-size:27px;letter-spacing:4px;color:#eef4ff;font-weight:600;text-shadow:0 0 26px rgba(140,170,225,.45)}
.hero-head .en{font-size:11px;letter-spacing:3px;color:#93a7d2;margin-top:5px}
.hero-chips{position:absolute;top:26px;right:30px;z-index:5;display:flex;gap:12px}
.chip{backdrop-filter:blur(10px);background:rgba(30,42,74,.5);border:1px solid rgba(130,160,210,.32);border-radius:14px;padding:11px 18px;text-align:center;color:#eef4ff;min-width:76px}
.chip b{display:block;font-size:23px;line-height:1.1;font-variant-numeric:tabular-nums;background:linear-gradient(90deg,#9cc0e6,#c7d8ee);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.chip span{font-size:11px;color:#93a7d2;letter-spacing:1px}
.hud{position:absolute;width:26px;height:26px;z-index:4;border-color:rgba(150,180,225,.5)}
.hud.tl{top:14px;left:14px;border-top:2px solid;border-left:2px solid;border-radius:6px 0 0 0}
.hud.tr{top:14px;right:14px;border-top:2px solid;border-right:2px solid;border-radius:0 6px 0 0}
.hud.bl{bottom:14px;left:14px;border-bottom:2px solid;border-left:2px solid;border-radius:0 0 0 6px}
.hud.br{bottom:14px;right:14px;border-bottom:2px solid;border-right:2px solid;border-radius:0 0 6px 0}
.hero-loading{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#93a7d2;font-size:14px;letter-spacing:3px;z-index:6}
.hero-foot{position:absolute;left:30px;bottom:22px;z-index:5;color:#7e90ba;font-size:12px}
.panels{display:grid;grid-template-columns:1.3fr 1fr;gap:22px}
.rank-row{display:flex;align-items:center;gap:12px;margin:12px 0}
.rank-no{width:24px;height:24px;border-radius:7px;flex:none;display:flex;align-items:center;justify-content:center;font-size:12px;color:#fff;background:var(--grad)}
.rank-no.dim{background:var(--bg-2);color:var(--muted)}
.rank-name{width:120px;flex:none;font-size:13.5px}
.rank-track{flex:1;height:10px;border-radius:999px;background:var(--bg-2);overflow:hidden}
.rank-fill{height:100%;border-radius:999px;background:var(--grad);transition:width 1s ease}
.rank-val{width:34px;flex:none;text-align:right;font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums}
#catChart{width:100%;height:300px}
@media(max-width:900px){.panels{grid-template-columns:1fr}.hero-chips{position:static;justify-content:flex-start;padding:0 30px 4px}}
@media(max-width:640px){#chinaMap{height:420px}.hero-head{left:18px;top:18px}.hero-head h1{font-size:21px;letter-spacing:2px}.hero-chips{padding:0 18px 6px;gap:8px}.rank-name{width:84px}}
</style>`;

  const rankRows = d.ranking.map((r, i) => `
    <div class="rank-row">
      <span class="rank-no ${i >= 3 ? 'dim' : ''}">${i + 1}</span>
      <span class="rank-name">${E(r.name)}</span>
      <span class="rank-track"><span class="rank-fill" style="width:0" data-w="${Math.round((r.value / d.maxValue) * 100)}"></span></span>
      <span class="rank-val">${r.value}</span>
    </div>`).join('') || '<div class="muted">暂无数据。</div>';

  const content = `
<div class="hero">
  <span class="hud tl"></span><span class="hud tr"></span><span class="hud bl"></span><span class="hud br"></span>
  <div class="hero-head"><h1>非遗地理分布</h1><div class="en">GEOSPATIAL DISTRIBUTION · INTANGIBLE CULTURAL HERITAGE</div></div>
  <div class="hero-chips">
    <div class="chip"><b>${d.total}</b><span>非遗条目</span></div>
    <div class="chip"><b>${d.provinceCount}</b><span>覆盖省区</span></div>
    <div class="chip"><b>${d.totalAssets}</b><span>语料资源</span></div>
  </div>
  <div class="hero-loading" id="loading">载入三维地图中…</div>
  <div id="chinaMap"></div>
  <div class="hero-foot">镜头自动飞入并定格 · 可拖拽旋转 / 滚轮缩放 / 悬停查看</div>
</div>
<div class="panels">
  <div class="card">
    <div class="flex-between"><h3>省区分布排行 · TOP 10</h3><a class="muted" href="/items">查看全部语料 →</a></div>
    ${rankRows}
  </div>
  <div class="card"><h3>类别构成 · ${d.categoryCount} 类</h3><div id="catChart"></div></div>
</div>`;

  const body = `
<script src="https://cdn.jsdelivr.net/npm/echarts@5/dist/echarts.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/echarts-gl@2/dist/echarts-gl.min.js"></script>
<script>
const mapData=${JSON.stringify(d.mapData)};
const categoryData=${JSON.stringify(d.categoryData)};
const maxValue=${d.maxValue};
const GEO_URL='https://geo.datav.aliyun.com/areas_v3/bound/100000_full.json';
const RAMP=['#2b3a5e','#3f5f8f','#5f86b3','#8fb1d3','#c4d9ea'];
const SOFT=['#5683ac','#79a2c6','#a9c6dd','#84988c','#b18f84','#9fb3c9','#6f9c84','#c2b3a0','#8aa0c4','#9bb0a5'];
window.addEventListener('load',()=>{document.querySelectorAll('.rank-fill').forEach((el,i)=>{setTimeout(()=>{el.style.width=(el.dataset.w||0)+'%';},180+i*80);});});
const catChart=echarts.init(document.getElementById('catChart'));
catChart.setOption({color:SOFT,tooltip:{trigger:'item',formatter:'{b}<br/>{c} 条（{d}%）'},legend:{type:'scroll',bottom:0,textStyle:{color:'#8795a4',fontSize:11}},series:[{type:'pie',radius:['45%','72%'],center:['50%','44%'],avoidLabelOverlap:true,itemStyle:{borderColor:'#fff',borderWidth:2,borderRadius:6},label:{show:false},labelLine:{show:false},emphasis:{label:{show:true,fontSize:13,color:'#33414f',formatter:'{b}\\n{c}'}},data:categoryData}]});
const chart=echarts.init(document.getElementById('chinaMap'));
const loading=document.getElementById('loading');
const hasWebGL=!!window.WebGLRenderingContext;
const tooltip={trigger:'item',backgroundColor:'rgba(20,28,52,.92)',borderColor:'rgba(130,160,210,.5)',textStyle:{color:'#eef4ff'},formatter:p=>'<b style="color:#9cc0e6">'+p.name+'</b><br/>非遗条目：'+(p.value||0)};
const visualMap={min:0,max:maxValue,left:24,bottom:28,calculable:true,text:['密集','稀疏'],textStyle:{color:'#bcccea'},inRange:{color:RAMP}};
fetch(GEO_URL).then(r=>r.json()).then(geoJson=>{
  echarts.registerMap('china',geoJson);loading.style.display='none';
  if(hasWebGL){
    chart.setOption({backgroundColor:'transparent',tooltip,visualMap,series:[{type:'map3D',map:'china',name:'非遗条目数',boxWidth:100,boxDepth:78,regionHeight:3.5,shading:'lambert',light:{main:{intensity:1.25,alpha:42,beta:28,shadow:true,shadowQuality:'high'},ambient:{intensity:0.42}},itemStyle:{color:'#22304f',borderColor:'rgba(140,170,225,.4)',borderWidth:0.8},label:{show:true,color:'#cddcf2',fontSize:10,formatter:p=>(p.value?p.value:'')},emphasis:{label:{show:true,color:'#fff',fontSize:13,formatter:p=>p.name+' '+(p.value||0)},itemStyle:{color:'#79a2c6'}},viewControl:{projection:'perspective',autoRotate:false,damping:0.85,distance:255,alpha:80,beta:-40,minDistance:60,maxDistance:320,animation:true,animationDurationUpdate:2600,animationEasingUpdate:'cubicInOut'},data:mapData}]});
    setTimeout(()=>{chart.setOption({series:[{viewControl:{distance:130,alpha:44,beta:0}}]});},320);
  }else{
    document.querySelector('.hero-foot').textContent='当前环境不支持 WebGL，已回退为二维地图。';
    chart.setOption({backgroundColor:'transparent',tooltip,visualMap,series:[{type:'map',map:'china',roam:true,itemStyle:{areaColor:'#22304f',borderColor:'rgba(140,170,225,.4)'},label:{show:false},emphasis:{label:{show:true,color:'#fff'},itemStyle:{areaColor:'#79a2c6'}},data:mapData}]});
  }
}).catch(()=>{loading.style.display='none';document.querySelector('.hero-foot').textContent='地图底图加载失败（需联网获取 GeoJSON）。';});
window.addEventListener('resize',()=>{chart.resize();catChart.resize();});
</script>`;

  return layout(content, { title: '非遗地理分布 · 非遗多模态语料库', active: 'map', headExtra: head, bodyExtra: body });
}

// ———————————————————— 列表页 ————————————————————
export function renderItems(d: {
  items: ItemRow[]; assetCounts: Map<number, number>;
  categories: Array<{ id: number; name: string; n: number }>;
  totalPublished: number; totalAssets: number;
  q: string; category: string; level: string; region: string; trainable: boolean;
  page: number; numPages: number; count: number; querystring: string; pageQuery: string;
}): string {
  const catOpts = d.categories.map((c) =>
    `<option value="${c.id}" ${d.category === String(c.id) ? 'selected' : ''}>${E(c.name)} (${c.n})</option>`).join('');
  const levelOpts = Object.entries(LEVEL_LABELS).map(([v, l]) =>
    `<option value="${v}" ${d.level === v ? 'selected' : ''}>${l}</option>`).join('');

  const cards = d.items.map((it) => `
    <a class="item-card" href="/item/${it.id}">
      <div class="flex-between"><h3>${E(it.name)}</h3><span class="year">${it.declare_year ?? ''}</span></div>
      <div style="margin:8px 0;">
        <span class="badge">${E(it.category_name)}</span>
        <span class="badge sage">${LEVEL_LABELS[it.level] ?? it.level}</span>
        ${it.region ? `<span class="badge clay">${E(it.region)}</span>` : ''}
      </div>
      <div class="muted" style="flex:1;">${E((it.summary || it.description).slice(0, 88))}</div>
      <div class="muted" style="margin-top:10px;">${d.assetCounts.get(it.id) ?? 0} 个资源</div>
    </a>`).join('') || `<div class="card" style="text-align:center;grid-column:1/-1;"><span class="muted">暂无匹配的已发布条目。</span></div>`;

  const pager = d.numPages > 1 ? `
    <div class="card pager">
      ${d.page > 1 ? `<a class="btn ghost" href="?${d.pageQuery}&page=${d.page - 1}">上一页</a>` : ''}
      <span class="muted">第 ${d.page} / ${d.numPages} 页（共 ${d.count} 条）</span>
      ${d.page < d.numPages ? `<a class="btn ghost" href="?${d.pageQuery}&page=${d.page + 1}">下一页</a>` : ''}
    </div>` : '';

  const content = `
<div class="card">
  <div class="flex-between">
    <div><h2>语料浏览</h2><div class="muted">已发布 ${d.totalPublished} 条 · 资源 ${d.totalAssets} 个 · 支持关键词 / 类别 / 级别 / 地区检索</div></div>
    <div>
      <a class="btn ghost" href="/export/csv?${d.querystring}">导出 CSV</a>
      <a class="btn" href="/export/jsonl?${d.querystring}">导出 JSONL</a>
    </div>
  </div>
</div>
<form class="card search-form" method="get">
  <div><label class="field-label">关键词（含转写/字幕）</label><input type="text" name="q" value="${E(d.q)}" placeholder="如：剪纸、昆曲…"></div>
  <div><label class="field-label">类别</label><select name="category"><option value="">全部</option>${catOpts}</select></div>
  <div><label class="field-label">级别</label><select name="level"><option value="">全部</option>${levelOpts}</select></div>
  <div><label class="field-label">地区</label><input type="text" name="region" value="${E(d.region)}" placeholder="如：广西"></div>
  <button class="btn" type="submit">检索</button>
  <label class="check-row"><input type="checkbox" name="trainable" value="1" ${d.trainable ? 'checked' : ''}> 仅显示/导出「可商用且已授权」的可训练数据</label>
</form>
<div class="item-grid">${cards}</div>
${pager}`;

  return layout(content, { title: '语料浏览 · 非遗多模态语料库', active: 'items' });
}

// ———————————————————— 详情页 ————————————————————
export function renderDetail(it: ItemRow, assets: AssetRow[]): string {
  const assetCards = assets.map((a) => `
    <div class="card">
      <div class="flex-between">
        <strong>${MEDIA_LABELS[a.media_type] ?? a.media_type}${a.caption ? ' · ' + E(a.caption) : ''}</strong>
        <span><span class="badge">${LICENSE_LABELS[a.license_type] ?? a.license_type}</span>${isTrainable(a) ? '<span class="badge ok">可训练</span>' : ''}</span>
      </div>
      ${a.transcript ? `<p class="muted" style="margin-top:10px;"><strong>转写/描述：</strong>${E(a.transcript)}</p>` : ''}
      <p class="muted" style="margin-top:8px;">来源：${E(a.source || '—')} · 版权方：${E(a.copyright_holder || '—')} · 授权：${CONSENT_LABELS[a.consent_status] ?? a.consent_status}</p>
    </div>`).join('') || '<div class="card"><span class="muted">暂无资源。</span></div>';

  const content = `
<div style="margin-bottom:16px;"><a href="/items">← 返回语料浏览</a></div>
<div class="card">
  <h2>${E(it.name)}</h2>
  <div style="margin:14px 0;">
    <span class="badge">${E(it.category_name)}</span>
    <span class="badge sage">${LEVEL_LABELS[it.level] ?? it.level}</span>
    ${it.region ? `<span class="badge clay">${E(it.region)}</span>` : ''}
    ${it.declare_year ? `<span class="badge">${it.declare_year} 年</span>` : ''}
  </div>
  ${it.summary ? `<p class="lead" style="font-weight:600;">${E(it.summary)}</p>` : ''}
  ${it.description ? `<p style="margin-top:12px;white-space:pre-line;">${E(it.description)}</p>` : ''}
</div>
<h3 class="section-title">多模态资源（${assets.length}）</h3>
${assetCards}`;

  return layout(content, { title: `${it.name} · 非遗语料库`, active: 'items' });
}

// ———————————————————— 语料分析页 ————————————————————
export function renderAnalysis(d: {
  wordFreq: Array<[string, number]>; kwicResults: KwicRow[];
  keyword: string; textCount: number;
}): string {
  const cloud = d.wordFreq.map(([w, f]) =>
    `<a class="freq-tag" href="?kw=${encodeURIComponent(w)}" title="查看「${E(w)}」的上下文">${E(w)} <span>${f}</span></a>`).join('')
    || '<div class="muted">暂无可分析文本。</div>';

  let kwicBlock = '';
  if (d.keyword) {
    if (d.kwicResults.length) {
      const rows = d.kwicResults.map((r) =>
        `<tr><td class="left">${E(r.left)}</td><td class="kw">${E(r.keyword)}</td><td class="right">${E(r.right)}</td></tr>`).join('');
      kwicBlock = `<table class="kwic">${rows}</table><div class="muted" style="margin-top:10px;">共 ${d.kwicResults.length} 条命中（最多显示 100 条）。</div>`;
    } else {
      kwicBlock = `<div class="muted">未找到「${E(d.keyword)}」的上下文。</div>`;
    }
  }

  const content = `
<div class="card"><h2>语料分析</h2><div class="muted">基于已发布条目的文本（简介 + 详细介绍 + 资源转写），共 ${d.textCount} 段文本。分词由 Intl.Segmenter 提供。</div></div>
<div class="card"><h3>词频统计 · TOP 50</h3><div class="freq-cloud">${cloud}</div></div>
<div class="card">
  <h3>KWIC 上下文检索</h3>
  <form method="get" style="display:flex;gap:12px;margin:14px 0;flex-wrap:wrap;">
    <input type="text" name="kw" value="${E(d.keyword)}" placeholder="输入关键词，如：剪纸" style="flex:1;min-width:200px;">
    <button class="btn" type="submit">检索</button>
  </form>
  ${kwicBlock}
</div>`;

  return layout(content, { title: '语料分析 · 非遗多模态语料库', active: 'analysis' });
}

// ———————————————————— 知识图谱页 ————————————————————
export function renderGraph(d: { graph: unknown; nodeCount: number; linkCount: number }): string {
  const content = `
<div class="card"><h2>非遗知识图谱</h2><div class="muted">以非遗条目为中心，关联「类别 / 地区」。共 ${d.nodeCount} 个节点、${d.linkCount} 条关系。可拖拽节点、滚轮缩放。</div></div>
<div class="card"><div id="graph" style="width:100%;height:660px;"></div></div>`;

  const body = `
<script src="https://cdn.jsdelivr.net/npm/echarts@5/dist/echarts.min.js"></script>
<script>
const graph=${JSON.stringify(d.graph)};
const chart=echarts.init(document.getElementById('graph'));
const palette=['#5683ac','#79a2c6','#84988c'];
chart.setOption({tooltip:{},legend:[{data:graph.categories.map(c=>c.name),top:10,textStyle:{color:'#8795a4'}}],color:palette,series:[{type:'graph',layout:'force',roam:true,draggable:true,label:{show:true,position:'right',fontSize:12,color:'#33414f'},force:{repulsion:200,edgeLength:95,gravity:0.08},lineStyle:{color:'#dbe3ec',curveness:0.1},emphasis:{focus:'adjacency',lineStyle:{width:3,color:'#a9c6dd'}},categories:graph.categories,data:graph.nodes,links:graph.links}]});
window.addEventListener('resize',()=>chart.resize());
</script>`;

  return layout(content, { title: '知识图谱 · 非遗多模态语料库', active: 'graph', bodyExtra: body });
}
