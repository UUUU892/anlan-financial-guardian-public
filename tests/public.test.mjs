import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildActionCard, actionCardMarkdown } from '../src/workflow.mjs';
import { maskText } from '../src/privacy.mjs';
import { publicKnowledge, sourceRegistry, knowledgeSummary } from '../src/knowledge.mjs';
import { createPublicServer } from '../server.mjs';

const material = '【合成】从原订单申请退款。对方要求先付费用。身份尚未核实。';

test('默认未知不被转换成没有', () => {
  const result = buildActionCard({ material });
  assert.deepEqual(result.states, { payment: 'unknown', credential: 'unknown', screen: 'unknown' });
  assert.equal(result.unknowns.length, 4);
  assert.equal('score' in result, false);
  assert.match(result.limitation, /不是机构核验/);
});

test('付款、凭证和共享的显式状态分别触发行动', () => {
  for (const [field, expected] of [['payment', /暂停追加付款/], ['credential', /不要在这里重发凭证/], ['screen', /先结束仍在进行/]]) {
    const result = buildActionCard({ material, states: { [field]: 'yes' } });
    assert.match(result.actions.join('\n'), expected);
    assert.equal(result.states[field], 'yes');
  }
});

test('反向线索不抵消已确认暴露，正文也不会自动改写状态', () => {
  const result = buildActionCard({ material, states: { payment: 'yes', screen: 'yes' }, annotations: [{ kind: 'counter', quote: '从原订单申请退款' }] });
  assert.match(result.actions.join('\n'), /暂停追加付款/);
  assert.match(result.actions[0], /结束仍在进行/);
  assert.equal(result.counterEvidence.length, 1);
  assert.equal(buildActionCard({ material: '【合成】我付款了。' }).states.payment, 'unknown');
});

test('明确没有付款也不产生安全认定', () => {
  const result = buildActionCard({ material, states: { payment: 'no', credential: 'no', screen: 'no' } });
  assert.match(result.status, /不能判定真假/);
  assert.ok(result.unknowns.some(text => text.includes('身份')));
  assert.doesNotMatch(result.actions.join('\n'), /已经安全|一定不是诈骗/);
});

test('标注必须逐段对应当前材料原文', () => {
  for (const kind of ['evidence', 'counter', 'unknown']) {
    const result = buildActionCard({ material, annotations: [{ kind, quote: '身份尚未核实' }] });
    assert.ok([...result.evidence, ...result.counterEvidence, ...result.unknownAnnotations].some(record => record.quote === '身份尚未核实'));
  }
  assert.throws(() => buildActionCard({ material, annotations: [{ kind: 'evidence', quote: '不存在的句子' }] }), /原文/);
  assert.throws(() => buildActionCard({ material, annotations: [{ kind: 'official', quote: '身份尚未核实' }] }), /分类/);
});

test('输入边界和非法状态拒绝而非悄悄替换', () => {
  for (const input of [undefined, [], { material: '' }, { material: 'x'.repeat(12001) }, { material, states: { payment: 'false' } }, { material, annotations: {} }, { material, annotations: Array(31).fill({ kind: 'unknown', quote: '身份尚未核实' }) }]) {
    assert.throws(() => buildActionCard(input));
  }
});

test('格式遮蔽处理合成敏感信息并保留限制说明', () => {
  const synthetic = ['13800000000', '110101190001010011', '6222000000000000', 'synthetic@example.invalid', '验证码:ABCD1234'];
  const result = maskText(synthetic.join('\n'));
  assert.equal(result.fields.length, 5);
  for (const value of synthetic.slice(0, 4)) assert.ok(!result.text.includes(value));
  assert.ok(!result.text.includes('ABCD1234'));
  assert.match(result.limitation, /不保证匿名化/);
  assert.throws(() => maskText(42));
});

test('全角和零宽分隔不会阻止常见格式遮蔽', () => {
  const result = maskText('１３８００００００００ 138\u200b00000000');
  assert.ok(!result.text.includes('13800000000'));
  assert.equal(result.fields.length, 1);
});

test('行动卡不输出未遮蔽凭证，Markdown不执行材料中的HTML', () => {
  const input = '【合成】验证码是ABCD1234。<script>alert(1)</script> [点我](https://example.invalid)';
  const result = buildActionCard({ material: input, annotations: [{ kind: 'evidence', quote: '验证码是ABCD1234' }] });
  const exported = actionCardMarkdown(result);
  assert.ok(!exported.includes('ABCD1234'));
  assert.ok(!exported.includes('<script>'));
  assert.match(exported, /&lt;script&gt;/);
  assert.ok(!exported.includes('[点我]('));
  assert.ok(exported.indexOf('## 先做什么') < exported.indexOf('## 证据线索'));
});

test('知识摘要、入口与真实核验状态一致', () => {
  assert.equal(publicKnowledge.length, 6);
  assert.equal(sourceRegistry.length, 8);
  assert.equal(new Set(sourceRegistry.map(source => source.id)).size, 8);
  for (const entry of publicKnowledge) {
    assert.equal(entry.independentlyReviewed, false);
    assert.equal(entry.reliability, 'project-curated');
    for (const sourceId of entry.sourceIds) assert.ok(sourceRegistry.some(source => source.id === sourceId));
  }
  for (const source of sourceRegistry) {
    assert.equal(new URL(source.url).protocol, 'https:');
    assert.equal(source.independentlyVerified, false);
    assert.equal(source.verifiedAt, null);
  }
  assert.equal(knowledgeSummary().independentlyVerifiedSources, 0);
  assert.equal(knowledgeSummary().financialEffectivenessEstablished, false);
});

test('静态服务不暴露私有路径、不接收材料且关闭页面外请求', async context => {
  const server = createPublicServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  context.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const home = await fetch(origin);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /安澜/);
  assert.match(home.headers.get('content-security-policy'), /connect-src 'none'/);
  assert.equal(home.headers.get('cache-control'), 'no-store');
  for (const route of ['/.git/config', '/package.json', '/.env', '/api/advisor', '/%2e%2e%2fREADME.md', '/private/secret.json']) assert.equal((await fetch(origin + route)).status, 404);
  assert.equal((await fetch(origin, { method: 'POST', body: 'synthetic' })).status, 405);
  assert.equal((await fetch(origin + '/src/workflow.mjs')).status, 200);
  const head = await fetch(origin, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});
