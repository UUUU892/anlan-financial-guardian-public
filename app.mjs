import { buildActionCard, actionCardMarkdown, stateFields, stateLabels } from './src/workflow.mjs';
import { maskText } from './src/privacy.mjs';
import { publicKnowledge, sourceRegistry, knowledgeSummary } from './src/knowledge.mjs';

const find = id => document.getElementById(id);
const material = find('material');
const stateInputs = new Map();
let annotations = [];
let card;
const kinds = { evidence: '证据', counter: '反向线索', unknown: '未知' };
const element = (tag, text) => { const node = document.createElement(tag); if (text !== undefined) node.textContent = text; return node; };
const tell = text => { find('status').textContent = text; };

function invalidate() {
  card = undefined;
  find('result').replaceChildren();
  find('result').hidden = true;
  find('empty').hidden = false;
  find('export').disabled = true;
}

function renderAnnotations() {
  find('annotations').replaceChildren(...annotations.map((annotation, index) => {
    const item = element('li');
    const remove = element('button', '移除');
    remove.type = 'button';
    remove.setAttribute('aria-label', '移除第' + (index + 1) + '段标注');
    remove.addEventListener('click', () => { annotations.splice(index, 1); renderAnnotations(); invalidate(); tell('已移除标注，请重新整理行动卡。'); });
    item.append(element('span', kinds[annotation.kind] + ' · ' + annotation.quote), remove);
    return item;
  }));
}

for (const field of stateFields) {
  const label = element('label', stateLabels[field]);
  const select = element('select');
  select.id = 'state-' + field;
  for (const [value, text] of [['unknown', '未知'], ['yes', '本人确认有'], ['no', '本人确认没有']]) {
    const option = element('option', text);
    option.value = value;
    select.append(option);
  }
  label.htmlFor = select.id;
  label.append(select);
  find('states').append(label);
  select.addEventListener('change', () => { invalidate(); tell('状态已变更，请重新整理行动卡。'); });
  stateInputs.set(field, select);
}

material.addEventListener('input', () => {
  find('count').textContent = material.value.length + ' / 12000';
  const before = annotations.length;
  annotations = annotations.filter(annotation => material.value.includes(annotation.quote));
  renderAnnotations();
  invalidate();
  tell(before !== annotations.length ? '材料变更后，已移除不再对应原文的标注。' : '材料已更新，请重新整理。');
});

for (const button of document.querySelectorAll('[data-kind]')) {
  button.addEventListener('click', () => {
    const quote = material.value.slice(material.selectionStart, material.selectionEnd).trim();
    if (!quote) { tell('请先在材料输入框中选中一段原文。'); material.focus(); return; }
    if (quote.length > 1200 || annotations.length >= 30) { tell('每段最多1200字，共最多30段；请缩小选区。'); return; }
    if (annotations.some(record => record.kind === button.dataset.kind && record.quote === quote)) { tell('这段原文已经加入同一分类。'); return; }
    annotations.push({ kind: button.dataset.kind, quote });
    renderAnnotations();
    invalidate();
    tell('已加入' + kinds[button.dataset.kind] + '，可继续标注或整理下一步。');
  });
}

find('mask').addEventListener('click', () => {
  const result = maskText(material.value);
  material.value = result.text;
  annotations = annotations.map(record => ({ ...record, quote: maskText(record.quote).text })).filter(record => result.text.includes(record.quote));
  renderAnnotations();
  invalidate();
  find('count').textContent = result.text.length + ' / 12000';
  tell((result.fields.length ? '已遮蔽：' + result.fields.join('、') + '。' : '未匹配到已支持的敏感格式。') + result.limitation);
});

function renderCard(next) {
  const result = find('result');
  result.replaceChildren(element('p', next.status));
  const sections = [
    ['先做什么', next.actions],
    ['本人确认的状态', stateFields.map(field => stateLabels[field] + '：' + ({ yes: '本人确认有', no: '本人确认没有', unknown: '未知' })[next.states[field]])],
    ['证据线索 · 手动标注', next.evidence.map(record => record.quote)],
    ['反向线索 · 不等于排除风险', next.counterEvidence.map(record => record.quote)],
    ['未知与待核验', [...next.unknowns, ...next.unknownAnnotations.map(record => record.quote)]],
  ];
  for (const [title, items] of sections) {
    const list = element('ul');
    list.append(...(items.length ? items : ['尚未标注，不等于没有。']).map(text => element('li', text)));
    result.append(element('h3', title), list);
  }
  result.append(element('p', next.limitation));
  result.hidden = false;
  find('empty').hidden = true;
  find('export').disabled = false;
}

find('organize').addEventListener('click', () => {
  try {
    card = buildActionCard({ material: material.value, states: Object.fromEntries([...stateInputs].map(([field, input]) => [field, input.value])), annotations });
    renderCard(card);
    tell('已整理。默认未知不会被记成没有，导出前请核对。');
  } catch (error) { invalidate(); tell(error.message); }
});

find('export').addEventListener('click', () => {
  if (!card) return;
  const url = URL.createObjectURL(new Blob([actionCardMarkdown(card)], { type: 'text/markdown;charset=utf-8' }));
  const link = element('a');
  link.href = url;
  link.download = '安澜-行动卡.md';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  tell('已导出。文件可能仍含敏感上下文，请再次检查并妥善保管。');
});

function reset() {
  material.value = '';
  annotations = [];
  for (const input of stateInputs.values()) input.value = 'unknown';
  find('count').textContent = '0 / 12000';
  renderAnnotations();
  invalidate();
}

find('clear').addEventListener('click', () => { reset(); tell('已清空当前页面的材料、标注和状态；不会删除已下载的文件。'); material.focus(); });
find('example').addEventListener('click', () => {
  if (material.value && !window.confirm('替换当前材料和标注为合成示例？')) return;
  reset();
  material.value = '【合成示例，非真实用户】我从原订单申请了退款。随后有人通过新号码联系，要求先转一笔费用。我尚未付款，对方身份还未核实。';
  stateInputs.get('payment').value = 'no';
  annotations = [{ kind: 'evidence', quote: '要求先转一笔费用' }, { kind: 'counter', quote: '我从原订单申请了退款' }, { kind: 'unknown', quote: '对方身份还未核实' }];
  renderAnnotations();
  find('count').textContent = material.value.length + ' / 12000';
  tell('已载入合成材料；验证码和共享状态仍为未知，请自行核对后整理。');
});

const summary = knowledgeSummary();
find('knowledge-summary').textContent = summary.entries + '条项目整理科普 · ' + summary.registeredSources + '个登记来源 · 独立完整核验' + summary.independentlyVerifiedSources + '/' + summary.registeredSources + '。没有完成专家审校，不是官方原文或真实效果证据。';
find('knowledge').append(...publicKnowledge.map(entry => {
  const article = element('article');
  article.append(element('h3', entry.id + ' · ' + entry.title), element('p', entry.body), element('small', '项目整理 · 未经独立审校 · ' + entry.region));
  return article;
}));
find('sources').append(...sourceRegistry.map(source => {
  const item = element('li');
  const link = element('a', source.id + ' · ' + source.publisher + ' · ' + source.title);
  link.href = source.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  item.append(link);
  return item;
}));
