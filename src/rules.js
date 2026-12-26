// Findings carry only a rule code and a structural location. Keep actual matches out of reports.
export const rules = {
  author: [
    2,
    "作者或编辑者信息",
    "Author or editor",
    "核对文件属性中的姓名、单位和上次保存者。",
    "Check author, organization and last editor in file properties.",
  ],
  props: [
    1,
    "文档描述或自定义属性",
    "Document properties",
    "标题、主题、关键词和自定义字段可能透露身份。",
    "Review titles, subjects, keywords and custom fields.",
  ],
  email: [
    2,
    "电子邮箱",
    "Email address",
    "检查通讯信息、页眉页脚和链接。",
    "Check correspondence, headers, footers and links.",
  ],
  id: [
    2,
    "ORCID 标识",
    "ORCID identifier",
    "核对投稿要求，检查作者标识及链接。",
    "Review author identifiers and links against the journal instructions.",
  ],
  path: [
    2,
    "本机路径",
    "Local path",
    "改用相对路径，检查用户名和目录名。",
    "Use relative paths and check user and folder names.",
  ],
  link: [
    1,
    "个人主页或代码仓库",
    "Profile or repository",
    "检查链接是否会暴露所有者，必要时按期刊要求提供匿名副本。",
    "Check whether a link reveals its owner. Follow the venue’s review policy.",
  ],
  custom: [
    2,
    "命中自定义词",
    "Watch term found",
    "在原件中查找指定的姓名、单位或其他关键词。",
    "Find your watch terms in the original file.",
  ],
  affiliation: [
    1,
    "单位或通讯作者线索",
    "Affiliation or contact",
    "核对首页、署名单位和通讯信息。参考文献可能误报。",
    "Inspect the title page and affiliations. References may trigger this rule.",
  ],
  thanks: [
    1,
    "致谢或资助声明",
    "Acknowledgments or funding",
    "按期刊要求处理资助编号和致谢，不要擅自删除必需披露。",
    "Review funding and acknowledgments. Keep disclosures required by the journal.",
  ],
  comments: [
    2,
    "批注、注释或人员列表",
    "Comments or reviewers",
    "在原软件中核对并删除不应提交的批注及关联人员。",
    "Review comments, annotation authors and reviewer lists in the source editor.",
  ],
  revision: [
    2,
    "修订记录",
    "Tracked changes",
    "仅在副本中审阅每条修订，隐藏标记仍可能保留原文。",
    "Resolve each change on a copy. Hiding markup can leave original text in place.",
  ],
  hidden: [
    2,
    "隐藏内容或备注",
    "Hidden content or notes",
    "检查隐藏表、行列、文字、幻灯片及演讲者备注。",
    "Inspect hidden sheets, cells, text, slides and speaker notes.",
  ],
  external: [
    1,
    "外部引用",
    "External reference",
    "手动检查外链、模板和数据源。检查器不会打开它们。",
    "Review external links, templates and data sources. They are never followed.",
  ],
  embed: [
    1,
    "嵌入文件、表单或脚本",
    "Attachment, form or script",
    "单独检查嵌入对象及表单。不要执行来源不明的代码。",
    "Inspect embedded objects and forms separately. Do not run untrusted code.",
  ],
  image: [
    1,
    "图像附加信息",
    "Image metadata",
    "检查 EXIF、XMP、IPTC 或文本块。存在元数据不一定代表含姓名。",
    "Review EXIF, XMP, IPTC or text fields. Presence alone does not imply identity.",
  ],
  sensitive: [
    2,
    "可能误投的附带文件",
    "Potentially unintended file",
    "检查隐藏文件、备份、签名页和临时文件，必要时移出投稿包。",
    "Check for hidden files, backups, title pages or temporary files.",
  ],
  manual: [
    1,
    "需要人工核对",
    "Manual check",
    "核对不可提取的内容、扫描页、图片和受限格式。",
    "Review non-extractable text, scanned pages, images or unsupported encodings.",
  ],
  skipped: [
    2,
    "未完整检查",
    "Incomplete scan",
    "可能为损坏、加密、超限或不支持的文件。请单独打开可信原件核对。",
    "May be damaged, encrypted, over limits or unsupported. Inspect trusted originals separately.",
  ],
  limited: [
    2,
    "达到安全上限",
    "Safety limit reached",
    "请拆分文件并重新检查。",
    "Split the package and check the parts separately.",
  ],
};
export const texts = new Set(
  "txt md csv tsv tex bib py r rmd qmd ipynb js ts sh m do sas jl java cpp c h json yaml yml html xml log sql sps stata".split(
    " ",
  ),
);
export const office = {
  docx: "word/document.xml",
  xlsx: "xl/workbook.xml",
  pptx: "ppt/presentation.xml",
};
const patterns = [
  ["email", /[\w.+-]{1,80}@[\w.-]{1,180}\.[a-z]{2,32}\b/i],
  ["id", /\b\d{4}[- ]\d{4}[- ]\d{4}[- ]\d{3}[\dX]\b/i],
  [
    "path",
    /(?:[a-z]:[\\/]+(?:users|documents and settings)[\\/]+|\/(?:users|home)\/|file:\/\/\/|\\\\[a-z0-9_.-]{1,50}\\)[^/\\\s"']+/i,
  ],
  [
    "link",
    /\b(?:github\.com|gitlab\.com|bitbucket\.org|researchgate\.net\/profile|orcid\.org|scholar\.google\.\w+\/citations)\//i,
  ],
  [
    "affiliation",
    /\b(?:corresponding author|correspondence to|affiliations?|university of|university|department of|institute of)\b|通讯作者|通信作者|作者单位|大学|研究所|学院|通讯地址/i,
  ],
  [
    "thanks",
    /\b(?:acknowledg[e]?ments?|funded by|funding(?: statement)?|grant (?:no|number)|supported by)\b|致谢|基金项目|基金资助|资助项目/i,
  ],
];
const canonical = (s) =>
  s
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF\u00AD\u2060]/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
export function watchTerms(value) {
  return [
    ...new Set(
      value
        .split(/[,，;；、\r\n]/)
        .map((part) => canonical(part).trim())
        .filter((part) => [...part].length >= 2),
    ),
  ];
}
export function context(words = "") {
  const all = watchTerms(words);
  const terms = all.slice(0, 20);
  const findings = [],
    keys = new Set();
  const add = (code, at) => {
    if (findings.length >= 250) {
      if (findings.length === 250)
        findings.push({ code: "limited", at: "File" });
      return;
    }
    const k = code + "|" + at;
    if (!keys.has(k)) {
      findings.push({ code, at });
      keys.add(k);
    }
  };
  const text = (value, at) => {
    if (!value) return;
    if (findings.length >= 250) {
      add("limited", "File");
      return;
    }
    const s = canonical(value);
    for (const [k, r] of patterns) if (r.test(s)) add(k, at);
    if (terms.length) {
      if (terms.some((t) => s.includes(t))) add("custom", at);
    }
  };
  if (all.length > 20) add("limited", "Watch list");
  return { findings, add, text, remaining: 96 * 1024 * 1024, entries: 0 };
}
export function decode(bytes) {
  const encoding =
    bytes[0] === 255 && bytes[1] === 254
      ? "utf-16le"
      : bytes[0] === 254 && bytes[1] === 255
        ? "utf-16be"
        : "utf-8";
  const s = new TextDecoder(encoding, { fatal: true }).decode(bytes);
  if (s.includes("\0")) throw Error();
  return s;
}
export function lines(s, ctx, where) {
  s = s.replace(/\r\n?/g, "\n");
  let n = 0,
    start = 0;
  while (start < s.length) {
    if (++n > 200000) {
      ctx.add("limited", where);
      return;
    }
    let end = s.indexOf("\n", start);
    if (end < 0) end = s.length;
    ctx.text(s.slice(start, end), where + "Line " + n);
    start = end + 1;
  }
}
export function fileName(name, ctx, where) {
  ctx.text(name, where + "Name");
  if (
    /(?:^|[\\/])(?:\.|__MACOSX|~\$)|(?:\.bak|\.tmp|\.key|\.pem|\.pfx|~)$|title[ _-]?page|cover[ _-]?letter|作者信息|非匿名/i.test(
      name,
    )
  )
    ctx.add("sensitive", where + "Name");
}
