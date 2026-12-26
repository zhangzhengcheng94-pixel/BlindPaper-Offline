import { inflateSync, zipSync } from "fflate";
import { SaxesParser } from "saxes";
import { decode, office } from "./rules.js";
import { image, crc32 } from "./images.js";

// Walk the central directory first. No file is extracted to disk.
export function unpack(bytes, ctx) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const u16 = (i) => view.getUint16(i, true),
    u32 = (i) => view.getUint32(i, true);
  let end = bytes.length - 22;
  while (end >= 0 && bytes.length - end <= 65557 && u32(end) !== 0x06054b50)
    end--;
  if (
    end < 0 ||
    end + 22 + u16(end + 20) !== bytes.length ||
    u16(end + 4) ||
    u16(end + 6) ||
    u16(end + 8) !== u16(end + 10)
  )
    throw Error();
  // ZIP comments may expose an author outside the file contents.
  function comment(bytes, at) {
    if (!bytes.length) return;
    ctx.add("comments", at);
    try {
      ctx.text(decode(bytes), at);
    } catch {
      ctx.add("manual", at);
    }
  }
  comment(bytes.subarray(end + 22), "ZIP");
  const count = u16(end + 10);
  let off = u32(end + 16);
  if (!count || off + u32(end + 12) !== end) throw Error();
  if ((ctx.entries += count) > 2048) {
    ctx.add("limited", "ZIP");
    throw Error();
  }
  const result = Object.create(null),
    names = new Set();
  for (let i = 0; i < count; i++) {
    if (u32(off) !== 0x02014b50 || u16(off + 8) & 1) throw Error();
    const method = u16(off + 10),
      expected = u32(off + 16),
      compressed = u32(off + 20),
      size = u32(off + 24);
    const len = u16(off + 28),
      start = u32(off + 42);
    if (size > 48 * 1024 * 1024 || (ctx.remaining -= size) < 0) {
      ctx.add("limited", "ZIP");
      throw Error();
    }
    const name = decode(bytes.subarray(off + 46, off + 46 + len));
    if (
      !name ||
      len > 2048 ||
      /^(?:[\\/]|[A-Za-z]:)|\\|(?:^|\/)(?:\.\.?|__proto__|constructor|prototype)(?:\/|$)/i.test(
        name,
      ) ||
      names.has(name.toLowerCase())
    )
      throw Error();
    names.add(name.toLowerCase());
    if (
      u32(start) !== 0x04034b50 ||
      u16(start + 6) & 1 ||
      u16(start + 8) !== method ||
      len !== u16(start + 26) ||
      decode(bytes.subarray(start + 30, start + 30 + len)) !== name
    )
      throw Error();
    const data = start + 30 + len + u16(start + 28);
    if (data + compressed > off || ![0, 8].includes(method)) throw Error();
    const blob = bytes.subarray(data, data + compressed);
    const content =
      method === 0
        ? blob
        : inflateSync(blob, { out: new Uint8Array(size + 1) });
    if (content.length !== size || crc32(content) !== expected) throw Error();
    const note = off + 46 + len + u16(off + 30);
    comment(bytes.subarray(note, note + u16(off + 32)), "ZIP #" + (i + 1));
    result[name] = content;
    off += 46 + len + u16(off + 30) + u16(off + 32);
  }
  if (off !== end) throw Error();
  return result;
}

function inspectXML(s, name, ctx, where) {
  const p = new SaxesParser({ xmlns: true });
  let loc = where,
    para = 0,
    joined = "",
    fields = [],
    tags = [],
    level = 0;
  const props = /^docProps\//i.test(name);
  function flush() {
    if (joined) ctx.text(joined, loc);
    joined = "";
  }
  p.on("doctype", () => {
    throw Error();
  });
  p.on("opentag", (t) => {
    if (++level > 256) throw Error();
    tags.push(t.local);
    const key = t.local,
      attrs = Object.values(t.attributes);
    const attr = (k) => attrs.find((a) => a.local === k)?.value;
    if (["p", "si", "c", "row"].includes(key)) {
      flush();
      const cell = attr("r");
      loc =
        where +
        " · " +
        (key === "c" && /^[A-Z]{1,3}\d{1,7}$/.test(cell) ? cell : "#" + ++para);
    }
    if (props) fields.push({ key, body: "" });
    if (
      [
        "ins",
        "del",
        "moveFrom",
        "moveTo",
        "trackRevisions",
        "delText",
      ].includes(key) ||
      /PrChange$/.test(key)
    )
      ctx.add("revision", loc);
    if (
      [
        "comment",
        "commentReference",
        "commentRangeStart",
        "person",
        "cm",
        "threadedComment",
      ].includes(key)
    )
      ctx.add("comments", loc);
    if (
      ["vanish", "webHidden"].includes(key) ||
      ["hidden", "veryHidden"].includes(attr("state")) ||
      /^(?:1|true)$/i.test(attr("hidden")) ||
      (key === "sld" && attr("show") === "0")
    )
      ctx.add("hidden", loc);
    if (attr("TargetMode") === "External") ctx.add("external", where);
    if (/^(?:oleObject|embeddedObject|objectEmbed|altChunk)$/.test(key))
      ctx.add("embed", loc);
    for (const a of attrs) {
      if (
        /^(author|initials|userId|displayName|providerId)$/i.test(a.local) &&
        a.value.trim()
      )
        ctx.add("author", loc);
      if (
        /^(name|title|descr|userId|displayName|author|Target|tooltip|instr|val|href)$/i.test(
          a.local,
        )
      )
        ctx.text(a.value, loc);
    }
  });
  function onText(v) {
    if (fields.length) fields.at(-1).body += v;
    if (v.trim() || /^(?:t|instrText|delText)$/i.test(tags.at(-1) || ""))
      joined += v;
    if (joined.length > 100000) flush();
  }
  p.on("text", onText);
  p.on("cdata", onText);
  p.on("comment", (s) => {
    ctx.add("comments", where);
    ctx.text(s, where);
  });
  p.on("closetag", (t) => {
    tags.pop();
    level--;
    if (["p", "si", "c", "row"].includes(t.local)) flush();
    if (props) {
      const { key, body } = fields.pop();
      if (body.trim()) {
        if (/^(creator|lastModifiedBy|Company|Manager)$/i.test(key))
          ctx.add("author", where);
        if (
          /^(title|subject|description|keywords|category|contentStatus)$/i.test(
            key,
          )
        )
          ctx.add("props", where);
      }
    }
  });
  p.write(s).close();
  flush();
}
function stripProperties(s) {
  return s.replace(
    /<((?:[\w.-]+:)?(?:creator|lastModifiedBy|Company|Manager|title|subject|keywords|description|category|contentStatus))(\s[^<>]*?)?>([^<]*)<\/\1\s*>/gi,
    (match, tag, attrs, body) =>
      body.trim() ? "<" + tag + (attrs || "") + "></" + tag + ">" : match,
  );
}
export function officeScan(entries, ext, ctx, prefix) {
  if (
    !entries[office[ext]] ||
    !entries["[Content_Types].xml"] ||
    !entries["_rels/.rels"]
  )
    throw Error();
  let changed = false,
    safe = true,
    index = 0;
  for (const [name, bytes] of Object.entries(entries)) {
    index++;
    const where =
      prefix +
      (/^(?:word|xl|ppt|docProps|_rels)\/[a-z0-9_./-]{1,100}$/i.test(name)
        ? name
        : "Part " + index);
    if (/_xmlsignatures|origin\.sigs|vbaProject|signatureLine/i.test(name)) {
      safe = false;
      ctx.add("manual", where);
    }
    if (/\/(?:embeddings|activeX|externalLinks)\//i.test(name))
      ctx.add("embed", where);
    if (/comments|people\.xml|person\.xml|authors\.xml/i.test(name))
      ctx.add("comments", where);
    if (/^ppt\/notesSlides\/notesSlide\d+\.xml/i.test(name))
      ctx.add("hidden", where);
    if (
      /^docProps\/custom\.xml$/i.test(name) ||
      /^customXml\/item\d+\.xml$/i.test(name)
    )
      ctx.add("props", where);
    if (/^docProps\/thumbnail\./i.test(name)) ctx.add("manual", where);
    const suffix = name.split(".").pop().toLowerCase();
    if (["png", "jpg", "jpeg", "tiff", "tif"].includes(suffix)) {
      try {
        image(bytes, suffix, ctx, where + " · ");
      } catch {
        ctx.add("skipped", where);
      }
    }
    if (!/\.(?:xml|rels)$/i.test(name)) continue;
    if (bytes.length > 20 * 1024 * 1024) {
      safe = false;
      ctx.add("limited", where);
      continue;
    }
    const s = decode(bytes);
    inspectXML(s, name, ctx, where);
    if (!prefix && /^(?:docProps\/(?:core|app)\.xml)$/i.test(name)) {
      const updated = stripProperties(s);
      if (s !== updated) {
        if (bytes[0] === 255 || bytes[0] === 254) {
          safe = false;
          continue;
        }
        entries[name] = new TextEncoder().encode(updated);
        changed = true;
      }
    }
  }
  if (!prefix && changed && safe)
    return zipSync(entries, { level: 5, mtime: new Date(2000, 0, 1) });
}
