import { rules, watchTerms } from "./rules.js";
const $ = (id) => document.getElementById(id);
let en = !navigator.language.startsWith("zh");
const labels = {
  local: ["仅在本机运行", "Runs on this device"],
  title: ["检查双盲投稿中的身份线索", "Check your files before peer review"],
  sub: [
    "拖入稿件和补充材料，定位可能暴露作者身份的内容。原文件始终保留。",
    "Spot identity clues in your manuscript and supplements. Your originals stay untouched.",
  ],
  drop: ["拖放文件或投稿压缩包", "Drop files or a submission ZIP"],
  formats: [
    "Word · PDF · Excel · PowerPoint · 图片 · 代码",
    "Word · PDF · Excel · PowerPoint · Images · Code",
  ],
  pick: ["选择本机文件", "Choose files"],
  watch: ["额外检查的关键词", "Your watch list"],
  terms: [
    "可选填作者姓名、机构简称或项目代号。匹配结果只提示位置。",
    "Optionally add names, institutions or grant codes. Findings show locations, never the matching text.",
  ],
  placeholder: [
    "姓名、机构、课题组（用逗号或换行分隔）",
    "Names, labs or affiliations, separated by commas or new lines",
  ],
  termNote: [
    "最多 20 个词，每词至少 2 个字符。",
    "Up to 20 terms, at least 2 characters each.",
  ],
  demo: ["查看虚构案例  →", "Try a synthetic example  →"],
  more: ["添加文件", "Add files"],
  again: ["重新检查", "Rescan"],
  export: ["导出脱敏报告", "Save report"],
  clear: ["清空", "Clear"],
  n1: ["离线处理", "Private by design"],
  s1: [
    "无需上传。请使用本地文件夹，关闭会同步内容的扩展和云端拼写检查。",
    "No upload. Use local folders and disable extensions or spelling services that sync content.",
  ],
  n2: ["按位置核对", "Trace each finding"],
  s2: [
    "定位邮箱、作者属性、批注、隐藏表、代码路径等。未发现线索也请人工复核。",
    "Check emails, metadata, comments, hidden sheets and paths. Always review results manually.",
  ],
  n3: ["保留原件", "Originals stay intact"],
  s3: [
    "仅对部分格式生成去元数据副本。正文、修订和批注需另行处理。",
    "Download metadata-reduced copies where supported. Text, revisions and comments still need review.",
  ],
  scope: ["检查范围与限制", "Formats & limits"],
  limits: [
    "支持 DOCX、XLSX、PPTX、PDF、JPEG、PNG、TIFF、UTF-8/带 BOM 的 UTF-16 代码与文本、单层 ZIP。上限为 30 份、每份 48 MiB、合计 160 MiB。压缩内容累计 96 MiB，最多 2048 项，检查前 150 个附件。PDF 最多 200 页，不做 OCR。每个文件最多列出 250 个位置。不会识别全部姓名、自引、像素内容或匿名线索。导出不包含原文件名、匹配词和正文。浏览器可能保存下载历史。",
    "DOCX, XLSX, PPTX, PDF, JPEG, PNG, TIFF, UTF-8 or BOM UTF-16 text/code and one ZIP level. Up to 30 files, 48 MiB each, 160 MiB total. Archive budget 96 MiB expanded, 2,048 entries, first 150 attachments. Up to 200 PDF pages and 250 findings per file. No OCR. Names, self-citations, image content or other clues may be missed. Reports exclude filenames, terms and matched text. Your browser may retain download history.",
  ],
  license: ["开源许可", "Open-source notices"],
  close: ["关闭", "Close"],
  scan: ["检查中…", "Checking…"],
  fail: ["未完整检查", "Incomplete"],
  ok: ["未命中规则，仍需人工核对", "No rule matched. Review manually."],
  urgent: ["优先处理", "Priority"],
  check: ["请核对", "Review"],
  copy: ["生成去元数据副本", "Prepare reduced copy"],
  save: ["下载副本", "Save copy"],
  safe: [
    "将删除部分属性或图像附加信息。批注、修订、隐藏工作表和文字仍可能暴露身份，提交前请核对版面和内容。",
    "Removes selected metadata only. Comments, tracked edits, hidden sheets and text may identify you. Review layout and content before submission.",
  ],
  blocked: [
    "无法安全生成或验证副本。请在原软件中手工处理。",
    "Could not verify a reduced copy. Review it in the source editor.",
  ],
  limit: [
    "超出文件限制。请分批添加，单个文件不得超过 48 MiB。",
    "Selection exceeds limits. Try smaller batches with files up to 48 MiB.",
  ],
  tooMany: [
    "最多 20 个不同关键词，请缩减后重新检查。",
    "Use at most 20 distinct watch terms and rescan.",
  ],
  unchanged: [
    "关键词已变化，请重新检查。",
    "Watch list changed. Rescan to update results.",
  ],
  err: [
    "请将文件下载到本机后在新版浏览器中打开。",
    "Save this page locally and open it in a current desktop browser.",
  ],
};
const t = (k) => labels[k][en ? 1 : 0];
const node = (tag, s, cls) => {
  const n = document.createElement(tag);
  n.textContent = s;
  if (cls) n.className = cls;
  return n;
};
const onlyLocal =
  location.protocol === "file:" && !location.host && window === window.top;
let workerBlob;
let items = [],
  selected = 0,
  generation = 0,
  running = false,
  checkedWords = "",
  worker,
  job,
  stop;
function lang() {
  document.documentElement.lang = en ? "en" : "zh-Hans";
  document
    .querySelectorAll("[data-t]")
    .forEach((x) => (x.textContent = t(x.dataset.t)));
  $("language").textContent = en ? "简体中文" : "English";
  $("keywords").placeholder = t("placeholder");
  $("keywords").setAttribute("aria-label", t("watch"));
  $("drop").setAttribute("aria-label", t("pick"));
  render();
}
function save(blob, name) {
  const a = node("a", "");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
const failed = [{ code: "skipped", at: "File" }];
function check(bytes, name, words, clean) {
  return new Promise((resolve) => {
    workerBlob ??= new Blob(
      [Uint8Array.from(atob(WORKER_SOURCE), (c) => c.charCodeAt(0))],
      { type: "text/javascript" },
    );
    const url = URL.createObjectURL(workerBlob);
    let finished = false;
    const finish = (r = { findings: failed }) => {
      if (finished) return;
      finished = true;
      clearTimeout(job);
      worker?.terminate();
      worker = null;
      stop = null;
      URL.revokeObjectURL(url);
      resolve(r);
    };
    stop = finish;
    try {
      worker = new Worker(url);
      worker.onerror = (e) => {
        e.preventDefault();
        finish();
      };
      worker.onmessage = (e) => {
        if (Array.isArray(e.data?.findings)) finish(e.data);
      };
      job = setTimeout(finish, 45000);
      worker.postMessage({ bytes, name, words, clean }, [bytes]);
    } catch {
      finish();
    }
  });
}
const incomplete = (a) =>
  a.some((f) => f.code === "skipped" || f.code === "limited");
function status(r) {
  if (!r) return t("scan");
  const a = r.findings;
  return (
    (incomplete(a) ? t("fail") + " · " : "") +
    (a.length
      ? a.length +
        (en ? (a.length === 1 ? " finding" : " findings") : " 处提示")
      : t("ok"))
  );
}
function located(f, redacted = false) {
  const label = redacted && /[./]/.test(f.at) ? "Office" : f.at;
  return en
    ? label
    : label
        .replace(/^Page /, "页 ")
        .replace(/Line /g, "行 ")
        .replace(/\bName$/, "文件名")
        .replace(/^File$/, "文件")
        .replace(/Part /, "部件 ")
        .replace("Orientation", "方向标记");
}
function report() {
  if (running || checkedWords !== $("keywords").value) return;
  const rows = ["BlindPaper 1.0.1", t("s2"), t("safe"), ""];
  for (const [i, { r }] of items.entries()) {
    rows.push("#" + (i + 1) + " · " + status(r));
    for (const f of r.findings)
      rows.push(
        "- " + rules[f.code][en ? 2 : 1] + "  [" + located(f, true) + "]",
      );
    rows.push("");
  }
  save(
    new Blob(["\ufeff", rows.join("\n")], { type: "text/plain" }),
    "BlindPaper-report.txt",
  );
}
function render() {
  const has = items.length > 0;
  document.body.classList.toggle("review", has);
  $("results").hidden = $("quick").hidden = !has;
  $("list").replaceChildren();
  $("detail").replaceChildren();
  for (const k of ["add", "rescan", "export", "keywords"])
    $(k).disabled = running;
  const stale = has && checkedWords !== $("keywords").value;
  $("export").disabled = running || stale;
  $("summary").textContent =
    items.length +
    (en ? " files" : " 份文件") +
    " · " +
    items.filter((i) => i.r).length +
    (en ? " checked" : " 份已处理");
  if (!has) return;
  if (stale) $("summary").textContent = t("unchanged");
  items.forEach((it, i) => {
    const b = node("button", it.file.name, i === selected ? "current" : "");
    b.append(node("span", status(it.r)));
    b.onclick = () => {
      selected = i;
      render();
    };
    $("list").append(b);
  });
  const { file, r, copy, after } = items[selected],
    panel = $("detail");
  panel.append(node("h2", file.name), node("p", status(r)));
  if (!r) return;
  if (r.canClean) {
    const btn = node("button", t(copy ? "save" : "copy"), "btn");
    btn.disabled = running || stale;
    btn.onclick = () =>
      copy
        ? save(
            new Blob([copy]),
            "review-copy-" +
              (selected + 1) +
              "." +
              file.name.split(".").pop().toLowerCase(),
          )
        : scan(selected);
    panel.append(btn, node("small", t("safe")));
    if (copy)
      panel.append(
        node(
          "p",
          (en ? "Rechecked copy · " : "副本复查 · ") +
            status({ findings: after }),
        ),
      );
  }
  const groups = new Map();
  for (const f of r.findings) {
    if (!groups.has(f.code)) groups.set(f.code, []);
    groups.get(f.code).push(located(f));
  }
  for (const [code, locations] of [...groups].sort(
    ([a], [b]) => rules[b][0] - rules[a][0],
  )) {
    const rule = rules[code],
      high = rule[0] === 2,
      section = node("section", ""),
      line = node("div", "", "row");
    line.append(
      node(
        "span",
        t(high ? "urgent" : "check"),
        "severity" + (high ? " high" : ""),
      ),
      node("b", rule[en ? 2 : 1] + "  ·  " + locations.length),
    );
    section.append(
      line,
      node("p", rule[en ? 4 : 3]),
      node("code", locations.join("  ·  ")),
    );
    panel.append(section);
  }
}
async function scan(cleanIndex = -1) {
  if (!onlyLocal || running) return;
  const id = ++generation,
    words = $("keywords").value;
  if (watchTerms(words).length > 20) {
    $("notice").textContent = t("tooMany");
    render();
    return;
  }
  if (cleanIndex >= 0 && checkedWords !== words) return;
  checkedWords = words;
  running = true;
  $("notice").textContent = "";
  for (const [index, it] of items.entries()) {
    if (cleanIndex >= 0 && index !== cleanIndex) continue;
    it.copy = null;
    it.after = null;
    if (cleanIndex < 0) it.r = null;
  }
  render();
  for (const [i, it] of items.entries()) {
    if (cleanIndex >= 0 && i !== cleanIndex) continue;
    let result;
    try {
      const bytes = await it.file.arrayBuffer();
      if (generation !== id) return;
      result = await check(bytes, it.file.name, words, cleanIndex >= 0);
    } catch {
      result = { findings: failed };
    }
    if (generation !== id) return;
    if (cleanIndex >= 0) {
      if (result.copy) {
        it.copy = result.copy;
        it.after = result.after;
      } else $("notice").textContent = t("blocked");
    } else it.r = result;
    render();
  }
  running = false;
  render();
}
function add(files) {
  if (!onlyLocal || running || !files.length) return;
  if (watchTerms($("keywords").value).length > 20) {
    $("notice").textContent = t("tooMany");
    return;
  }
  const all = items.concat(files.map((file) => ({ file })));
  if (
    all.length > 30 ||
    all.some((it) => it.file.size > 48 * 1024 * 1024) ||
    all.reduce((n, it) => n + it.file.size, 0) > 160 * 1024 * 1024
  ) {
    $("notice").textContent = t("limit");
    return;
  }
  selected = items.length;
  items = all;
  scan();
}
function clear() {
  generation++;
  stop?.();
  items = [];
  selected = 0;
  running = false;
  $("keywords").value = "";
  checkedWords = "";
  $("files").value = "";
  $("notice").textContent = "";
  render();
}
$("clear").onclick = clear;
$("language").onclick = () => {
  en = !en;
  lang();
};
$("drop").onclick = $("add").onclick = () => {
  if (onlyLocal) $("files").click();
};
$("drop").onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    $("drop").click();
  }
};
$("files").onchange = (e) => {
  add([...e.target.files]);
  e.target.value = "";
};
$("rescan").onclick = () => scan();
$("keywords").oninput = () => {
  const terms = $("keywords").value;
  $("notice").textContent =
    watchTerms(terms).length > 20
      ? t("tooMany")
      : items.length && checkedWords !== terms
        ? t("unchanged")
        : "";
  render();
};
$("export").onclick = report;
$("demo").onclick = () =>
  add([
    new File(
      [
        "Corresponding author: editor@example.invalid\nDepartment of Example University\nAcknowledgments\n",
      ],
      "sample.txt",
    ),
    new File(["data = '/Users/example/analysis.csv'\n"], "analysis.py"),
  ]);
$("legal").onclick = () => $("licenses").showModal();
$("dismiss").onclick = () => $("licenses").close();
window.ondragover = (e) => {
  e.preventDefault();
  $("drop").classList.add("hot");
};
window.ondragleave = () => $("drop").classList.remove("hot");
window.ondrop = (e) => {
  e.preventDefault();
  $("drop").classList.remove("hot");
  add([...e.dataTransfer.files]);
};
window.addEventListener("pagehide", clear);
lang();
if (!onlyLocal) {
  $("input").hidden = true;
  $("notice").textContent = t("err");
}
