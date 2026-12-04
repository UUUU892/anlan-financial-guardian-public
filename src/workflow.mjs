import { maskText } from './privacy.mjs';

export const stateFields = Object.freeze(['payment', 'credential', 'screen']);
export const stateLabels = Object.freeze({ payment: '向对方付款', credential: '提供密码或验证码', screen: '开启共享或远程控制' });
const values = new Set(['yes', 'no', 'unknown']);
const kinds = new Set(['evidence', 'counter', 'unknown']);
const plain = (text, maximum, label) => {
  if (typeof text !== 'string' || text.length > maximum) throw new TypeError(label + '格式或长度不符合要求。');
  return text.trim();
};

export function buildActionCard(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('请提供整理材料。');
  const material = plain(input.material, 12000, '材料');
  if (!material) throw new TypeError('先输入需要整理的材料。');
  const states = Object.fromEntries(stateFields.map(field => {
    const state = input.states?.[field] ?? 'unknown';
    if (!values.has(state)) throw new TypeError('确认状态只能是有、没有或未知。');
    return [field, state];
  }));
  const annotations = input.annotations ?? [];
  if (!Array.isArray(annotations) || annotations.length > 30) throw new TypeError('最多整理30段标注。');
  const records = annotations.map(record => {
    if (!record || !kinds.has(record.kind)) throw new TypeError('标注分类无效。');
    const quote = plain(record.quote, 1200, '原文摘录');
    if (!quote || !material.includes(quote)) throw new TypeError('摘录必须对应当前材料原文；修改材料后请重新核对。');
    return { kind: record.kind, quote: maskText(quote).text, attribution: '用户手动标注，未经独立核实' };
  });
  const actions = [];
  if (states.screen === 'yes') actions.push('先结束仍在进行的共享或远程控制，再用独立设备处理账户事项。');
  if (states.payment === 'yes') actions.push('暂停追加付款，通过原银行或支付机构入口说明交易情况；如有损失或异常，及时报警。');
  if (states.credential === 'yes') actions.push('不要在这里重发凭证，通过原机构入口检查授权并按机构流程处理。');
  if (!actions.length) actions.push('对尚未核实的要求先暂停操作，不依据本工具认定对方身份或业务真假。');
  actions.push('从自己打开的原机构入口或原来保存的联系方式核验，不用对方临时给的入口。');
  actions.push('保存原始材料和时间线，不为补证再次付款或冒险交涉。');
  const unknowns = stateFields.filter(field => states[field] === 'unknown').map(field => stateLabels[field] + '：尚未确认');
  unknowns.push('对方身份、收款主体及具体业务：未与官方或机构数据核验');
  return {
    version: 'public-1.0.0',
    status: '辅助整理，不能判定真假',
    material: maskText(material).text,
    states,
    actions,
    evidence: records.filter(record => record.kind === 'evidence'),
    counterEvidence: records.filter(record => record.kind === 'counter'),
    unknownAnnotations: records.filter(record => record.kind === 'unknown'),
    unknowns,
    limitation: '依据本人选择和原文标注整理，不是机构核验、案件定性、风险概率、已报案或已止付凭证。',
  };
}

export function actionCardMarkdown(card) {
  const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replace(/([\\`*_\[\]{}#!|])/g, '\\$1');
  const list = items => items.length ? items.map(item => '- ' + escape(item)).join('\n') : '- 尚未标注，不等于没有。';
  const stateText = { yes: '本人确认有', no: '本人确认没有', unknown: '未知' };
  return [
    '# 安澜 · 行动卡（公开版）', '', escape(card.status), '',
    '## 先做什么', list(card.actions), '',
    '## 本人确认的状态', list(stateFields.map(field => stateLabels[field] + '：' + stateText[card.states[field]])), '',
    '## 证据线索（手动标注，未经独立核实）', list(card.evidence.map(record => record.quote)), '',
    '## 反向线索（不等于排除风险）', list(card.counterEvidence.map(record => record.quote)), '',
    '## 未知与待核验', list([...card.unknowns, ...card.unknownAnnotations.map(record => record.quote)]), '',
    '## 材料（已尝试格式遮蔽，请再次检查）', escape(card.material), '',
    escape(card.limitation), '',
  ].join('\n');
}
