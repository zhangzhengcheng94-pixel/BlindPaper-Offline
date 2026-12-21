// Text extraction only. No rendering, URL loading, actions, OCR or remote assets.
import "pdfjs-dist/legacy/build/pdf.worker.mjs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { PDFDocument, PDFName, PDFDict, PDFRawStream } from "pdf-lib";
const key = PDFName.of;
async function clean(bytes, expectedPages) {
  const doc = await PDFDocument.load(bytes, {
    updateMetadata: false,
    throwOnInvalidObject: true,
  });
  if (doc.isEncrypted || doc.getPageCount() !== expectedPages) return;
  const context = doc.context,
    info = context.trailerInfo.Info;
  for (const [, obj] of context.enumerateIndirectObjects()) {
    const dict = obj instanceof PDFRawStream ? obj.dict : obj;
    if (!(dict instanceof PDFDict)) continue;
    if (
      [
        "ByteRange",
        "Perms",
        "AcroForm",
        "Encrypt",
        "JS",
        "JavaScript",
        "EmbeddedFiles",
      ].some((k) => dict.has(key(k))) ||
      dict.get(key("Type"))?.toString() === "/Sig"
    )
      return;
  }
  if (info) {
    context.delete(info);
    context.trailerInfo.Info = undefined;
  }
  for (const [ref, obj] of context.enumerateIndirectObjects()) {
    const dict = obj instanceof PDFRawStream ? obj.dict : obj;
    if (!(dict instanceof PDFDict)) continue;
    dict.delete(key("Metadata"));
    if (dict.get(key("Type"))?.toString() === "/Metadata") context.delete(ref);
  }
  return doc.save({
    useObjectStreams: false,
    updateFieldAppearances: false,
    addDefaultPage: false,
  });
}
export async function pdf(bytes, ctx, where) {
  const loading = getDocument({
    data: bytes.slice(),
    disableFontFace: true,
    useSystemFonts: false,
    useWorkerFetch: false,
    disableWorkerRendering: true,
    isOffscreenCanvasSupported: false,
    isImageDecoderSupported: false,
    disableAutoFetch: true,
    disableStream: true,
    disableRange: true,
    isEvalSupported: false,
    useWasm: false,
    enableXfa: false,
    verbosity: 0,
    stopAtErrors: true,
  });
  try {
    const doc = await loading.promise;
    const { info, metadata } = await doc.getMetadata();
    const loc = where + "PDF";
    let allow = !where && !info.IsAcroFormPresent && !info.IsXFAPresent;
    if (info.IsAcroFormPresent || info.IsXFAPresent) ctx.add("embed", loc);
    if (info.Author?.trim?.() || metadata?.get("dc:creator")?.length)
      ctx.add("author", loc);
    if (metadata || info.Title || info.Subject || info.Keywords || info.Custom)
      ctx.add("props", loc);
    ctx.text(JSON.stringify(info), loc);
    if (metadata) ctx.text(metadata.getRaw(), loc);
    if (doc.numPages > 200) {
      ctx.add("limited", loc);
      allow = false;
    }
    for (let i = 1; i <= Math.min(200, doc.numPages); i++) {
      const page = await doc.getPage(i),
        at = where + "Page " + i;
      const { items } = await page.getTextContent();
      const s = items
        .map((x) => (x.str || "") + (x.hasEOL ? "\n" : ""))
        .join("");
      if (!s.trim()) ctx.add("manual", at);
      ctx.text(s, at);
      for (const a of await page.getAnnotations()) {
        if (a.subtype === "Link") {
          if (a.url || a.unsafeUrl) {
            ctx.add("external", at);
            ctx.text(a.url || a.unsafeUrl, at);
          }
        } else {
          ctx.add(
            a.subtype === "FileAttachment" || a.subtype === "Widget"
              ? "embed"
              : "comments",
            at,
          );
          ctx.text(a.contentsObj?.str, at);
          ctx.text(a.titleObj?.str, at);
        }
      }
      page.cleanup();
    }
    if (
      allow &&
      (info.Author ||
        info.Title ||
        info.Subject ||
        info.Keywords ||
        info.Custom ||
        metadata)
    ) {
      try {
        return await clean(bytes, doc.numPages);
      } catch {
        ctx.add("manual", loc);
      }
    }
  } finally {
    await loading.destroy();
  }
}
