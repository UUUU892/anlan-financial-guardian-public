export const sourceRegistry = Object.freeze([
  { id: 'S01', title: '反电信网络诈骗法登记入口', publisher: '中国政府网', url: 'https://www.gov.cn/xinwen/2022-09/03/content_5708117.htm' },
  { id: 'S02', title: '国家法律法规数据库', publisher: '全国人大常委会', url: 'https://flk.npc.gov.cn/' },
  { id: 'S03', title: '金融消费者保护核验入口', publisher: '国家金融监督管理总局', url: 'https://www.nfra.gov.cn/' },
  { id: 'S04', title: '投资者保护核验入口', publisher: '中国证监会', url: 'https://www.csrc.gov.cn/' },
  { id: 'S05', title: '金融与征信信息核验入口', publisher: '中国人民银行', url: 'https://www.pbc.gov.cn/' },
  { id: 'S06', title: '个人征信业务核验入口', publisher: '中国人民银行征信中心', url: 'https://www.pbccrc.org.cn/' },
  { id: 'S07', title: '公安业务核验入口', publisher: '公安部', url: 'https://www.mps.gov.cn/' },
  { id: 'S08', title: '网络信息与隐私核验入口', publisher: '国家互联网信息办公室', url: 'https://www.cac.gov.cn/' },
].map(source => Object.freeze({ ...source, independentlyVerified: false, verifiedAt: null, registryDate: '2026-12-04', relation: '来源登记与核验方向，不是逐句支持或官方背书' })));

export const publicKnowledge = Object.freeze([
  { id: 'P01', title: '从自己保存的入口核验', body: '核验身份和业务时，优先自己打开原机构应用、原订单或原来保存的联系方式，不用对方临时发来的入口。能够联系上也不单独证明业务真实。', sourceIds: ['S03', 'S05'] },
  { id: 'P02', title: '不提交密码与验证码', body: '整理情况不需要密码、验证码、完整证件或账户。已提供过时，只说明发生过，通过原机构处理，不要在此重发凭证。', sourceIds: ['S05', 'S08'] },
  { id: 'P03', title: '先暂停追加操作', body: '对仍未核实的付款、远程共享或陌生授权要求，先暂停这一项。付款、借款或线上认识本身不能单独证明诈骗。', sourceIds: ['S03', 'S07'] },
  { id: 'P04', title: '保留原始材料', body: '保留原始聊天、要求、付款记录和时间线；不要为了补证再次付款或冒险交涉。导出的行动卡只是本人整理，不是已报案或已止付的凭证。', sourceIds: ['S01', 'S07'] },
  { id: 'P05', title: '未知不等于没有', body: '未提供信息、未命中或出现正常业务背景，都不能推出已经安全。把不确定的事项保留下来，并与本人已经确认的状态分开。', sourceIds: [] },
  { id: 'P06', title: '先顾眼前的人身安全', body: '遇到损失时可以暂停整理，联系身边可信的人。存在人身紧急危险时，联系当地急救或报警渠道。本工具不是心理筛查、专业治疗或风险预测。', sourceIds: ['S07'] },
].map(entry => Object.freeze({ ...entry, sourceIds: Object.freeze(entry.sourceIds), reliability: 'project-curated', region: '中国大陆通用整理，个案仍需核验', updatedAt: '2026-12-04', independentlyReviewed: false })));

export function knowledgeSummary() {
  return {
    entries: publicKnowledge.length,
    registeredSources: sourceRegistry.length,
    independentlyVerifiedSources: sourceRegistry.filter(source => source.independentlyVerified).length,
    professionalReviewComplete: false,
    financialEffectivenessEstablished: false,
  };
}
