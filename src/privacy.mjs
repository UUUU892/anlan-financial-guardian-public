export function maskText(input) {
  if (typeof input !== 'string') throw new TypeError('材料必须是文字。');
  let text = input.normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, '');
  const fields = new Set();
  const replace = (pattern, field, replacement) => {
    text = text.replace(pattern, (...matches) => {
      fields.add(field);
      return typeof replacement === 'function' ? replacement(...matches) : replacement;
    });
  };
  replace(/\b(?:sk-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g, '密钥格式', '[密钥已遮蔽]');
  replace(/((?:验证码|动态口令|短信口令|支付密码|密码|私钥|助记词)\s*(?:是|为|[:：])?\s*)([A-Za-z0-9_-]{4,128})(?![A-Za-z0-9_-])/gi, '凭证格式', (_value, prefix) => prefix + '[凭证已遮蔽]');
  replace(/(?<!\d)\d{17}[\dXx](?!\d)/g, '证件号格式', '[证件号已遮蔽]');
  replace(/(?<!\d)1[3-9](?:[ -]?\d){9}(?!\d)/g, '手机号格式', '[手机号已遮蔽]');
  replace(/(?<!\d)(?:\d[ -]?){12,19}(?!\d)/g, '长账号格式', '[长账号已遮蔽]');
  replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '邮箱格式', '[邮箱已遮蔽]');
  return { text, fields: [...fields], limitation: '仅匹配部分格式，不保证匿名化；请自行删除姓名、地址和其他敏感内容。' };
}
