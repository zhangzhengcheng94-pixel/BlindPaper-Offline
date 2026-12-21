import { officeScan, unpack } from "./office.js";
import { context, decode, texts, office, lines, fileName } from "./rules.js";
import { image } from "./images.js";
import { pdf } from "./pdf.js";

async function inspect(a, name, ctx, prefix = "") {
  const ext = name.split(".").pop().toLowerCase();
  fileName(name, ctx, prefix);
  if (!a.length || a.length > 48 * 1024 * 1024) {
    ctx.add("limited", prefix + "File");
    return;
  }
  if (Object.hasOwn(office, ext))
    return officeScan(unpack(a, ctx), ext, ctx, prefix);
  if (ext === "zip" && !prefix) {
    const files = unpack(a, ctx);
    let n = 0;
    for (const [key, b] of Object.entries(files)) {
      if (key.endsWith("/")) continue;
      if (++n > 150) {
        ctx.add("limited", "ZIP");
        break;
      }
      const at = "ZIP #" + n + " / ";
      try {
        await inspect(b, key, ctx, at);
      } catch {
        ctx.add("skipped", at);
      }
    }
    if (!n) ctx.add("skipped", "ZIP");
    return;
  }
  if (ext === "pdf") return pdf(a, ctx, prefix);
  if (["png", "jpg", "jpeg", "tif", "tiff"].includes(ext))
    return image(a, ext, ctx, prefix);
  if (texts.has(ext)) {
    if (a.length > 10 * 1024 * 1024) {
      ctx.add("limited", prefix + "Text");
      return;
    }
    lines(decode(a), ctx, prefix);
    return;
  }
  ctx.add("skipped", prefix + "File");
}
export async function analyze(a, name, words, clean) {
  const ctx = context(words);
  try {
    const copy = await inspect(a, name, ctx);
    if (
      copy &&
      clean &&
      !ctx.findings.some((f) => ["limited", "skipped"].includes(f.code))
    ) {
      const check = context(words);
      const safeName = "review-copy." + name.split(".").pop().toLowerCase();
      await inspect(copy, safeName, check);
      if (
        !check.findings.some((f) => ["skipped", "limited"].includes(f.code)) &&
        check.findings.length < ctx.findings.length
      ) {
        return { findings: ctx.findings, copy, after: check.findings };
      }
    }
    return {
      findings: ctx.findings,
      canClean:
        !!copy &&
        !ctx.findings.some((f) => ["limited", "skipped"].includes(f.code)),
    };
  } catch {
    ctx.add("skipped", "File");
    return { findings: ctx.findings };
  }
}
