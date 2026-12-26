import test from "node:test";
import assert from "node:assert/strict";
import { zipSync, strToU8 } from "fflate";
import { context, lines, fileName, decode } from "../src/rules.js";
import { officeScan, unpack } from "../src/office.js";
import { crc32, image } from "../src/images.js";
const types = (c) => new Set(c.findings.map((x) => x.code));
const sample = {
  "[Content_Types].xml": strToU8("<Types/>"),
  "_rels/.rels": strToU8("<Relationships/>"),
  "docProps/core.xml": strToU8(
    "<core><creator>Test User</creator><title>demo</title></core>",
  ),
  "word/document.xml": strToU8(
    '<p><ins author="Reviewer"/><t>demo@exam</t><t>ple.invalid</t><commentReference/><vanish/></p>',
  ),
};
test("split runs, non-destructive Office copy, retained comments and changes", () => {
  const input = zipSync(sample),
    orig = input.slice(),
    c = context();
  const out = officeScan(unpack(input, c), "docx", c, "");
  assert.deepEqual(input, orig);
  for (const code of ["author", "email", "comments", "revision", "hidden"])
    assert(types(c).has(code));
  const files = unpack(out, context());
  assert.deepEqual(files["word/document.xml"], sample["word/document.xml"]);
  assert.doesNotMatch(decode(files["docProps/core.xml"]), /Test User|demo/);
});
test("reject duplicate aliases, traversal, links to drive names and damaged ZIP", () => {
  for (const name of [
    "../leak",
    "/root",
    "C:/folder",
    "__proto__",
    "word/doc/../x",
    "WORD/document.xml",
  ]) {
    assert.throws(() =>
      unpack(zipSync({ ...sample, [name]: new Uint8Array() }), context()),
    );
  }
  const b = zipSync(sample, { level: 0 });
  b[53] ^= 1;
  assert.throws(() => unpack(b, context()));
  const c = context();
  c.remaining = 4;
  assert.throws(() => unpack(zipSync(sample), c));
  assert(types(c).has("limited"));
});
test("no DTD, signed package has no copy", () => {
  const x = zipSync({
    ...sample,
    "word/document.xml": strToU8("<!DOCTYPE x><x/>"),
  });
  assert.throws(() => officeScan(unpack(x, context()), "docx", context(), ""));
  const f = zipSync({ ...sample, "_xmlsignatures/sig1.xml": strToU8("<r/>") });
  assert.equal(
    officeScan(unpack(f, context()), "docx", context(), ""),
    undefined,
  );
});
test("identity patterns and filename hints, never echo the match", () => {
  const c = context("研究中心,SampleLab");
  fileName("~$samplelab.docx", c, "");
  lines(
    "C:\\Users\\test\\a.R\n/home/demo/data\n研究中心\n0000-0000-0000-0000\nhttps://github.com/demo/x\nperson@example.invalid\n致谢",
    c,
    "",
  );
  for (const code of [
    "custom",
    "path",
    "email",
    "id",
    "link",
    "sensitive",
    "thanks",
  ])
    assert(types(c).has(code));
  assert.doesNotMatch(
    JSON.stringify(c.findings),
    /samplelab|研究中心|person@|\.R/i,
  );
  assert.throws(() => decode(new Uint8Array([0, 1, 0])));
});
test("image checks, malformed files and orientation guard", () => {
  assert.equal(crc32(strToU8("123456789")), 0xcbf43926);
  for (const ext of ["jpg", "png", "tiff"])
    assert.throws(() => image(new Uint8Array(5), ext, context()));
  const rotated = Uint8Array.from([
    255, 216, 255, 225, 0, 34, 69, 120, 105, 102, 0, 0, 73, 73, 42, 0, 8, 0, 0,
    0, 1, 0, 18, 1, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0, 255, 218, 0, 2,
    255, 217,
  ]);
  const c = context();
  assert.equal(image(rotated, "jpg", c), undefined);
  assert(types(c).has("manual"));
});
test("sheets, hidden notes, external relationships and unknown utf-8", () => {
  const f = zipSync({
    ...sample,
    "xl/workbook.xml": strToU8('<sheet state="veryHidden"/>'),
    "xl/a.rels": strToU8('<r TargetMode="External"/>'),
    "ppt/notesSlides/notesSlide1.xml": strToU8("<r/>"),
  });
  const c = context();
  officeScan(unpack(f, c), "xlsx", c, "");
  assert(types(c).has("hidden"));
  assert(types(c).has("external"));
  assert.throws(() => decode(Uint8Array.of(255, 0, 255)));
});

test("watch terms span formatted names, normalize spaces, and flag truncation", () => {
  const c = context("Lin Chen、Other Name");
  const entries = {
    ...sample,
    "word/document.xml": strToU8(
      '<p><t>Lin</t><t xml:space="preserve"> </t><t>Chen</t></p>',
    ),
  };
  officeScan(entries, "docx", c, "");
  assert(types(c).has("custom"));
  const tooMany = context(
    Array.from({ length: 21 }, (_, i) => "Name" + i).join(","),
  );
  assert(types(tooMany).has("limited"));
  const ok = context(Array(21).fill("Lin Chen").join(","));
  assert(!types(ok).has("limited"));
  lines("first\rLin\u00ad  Chen", ok, "");
  assert.deepEqual(ok.findings, [{ code: "custom", at: "Line 2" }]);
});
test("finding cap always reports an incomplete scan", () => {
  const c = context();
  for (let i = 0; i < 251; i++) c.text("demo@example.invalid", "Line " + i);
  assert(types(c).has("limited"));
  assert(c.findings.length <= 251);
});
test("archive and member comments are scanned without retaining private text", () => {
  const raw = zipSync({
    "test.md": [strToU8("Hello"), { comment: "demo@example.invalid" }],
  });
  const note = strToU8("Example Name");
  const a = new Uint8Array(raw.length + note.length);
  a.set(raw);
  a[raw.length - 2] = note.length;
  a.set(note, raw.length);
  const c = context("Example Name");
  unpack(a, c);
  assert(types(c).has("comments"));
  assert(types(c).has("email"));
  assert(types(c).has("custom"));
  assert.doesNotMatch(JSON.stringify(c.findings), /Example Name|demo@/);
});
