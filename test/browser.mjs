import { chromium, webkit } from "playwright";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { readFile, writeFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { zipSync, strToU8 } from "fflate";
import assert from "node:assert/strict";
const doc = await PDFDocument.create();
doc.setAuthor("Example Person");
doc.addPage().drawText("demo@example.invalid");
const mocks = [
  { name: "demo.pdf", buffer: Buffer.from(await doc.save()) },
  {
    name: "demo.zip",
    buffer: Buffer.from(
      zipSync({ "notes.R": strToU8("repo <- '/Users/test/path'") }),
    ),
  },
  { name: "unreadable.pdf", buffer: Buffer.from("not a pdf") },
];
for (const type of [chromium, webkit]) {
  const b = await type.launch({
    headless: true,
    ...(type === chromium && process.env.CHROME_BIN
      ? { executablePath: process.env.CHROME_BIN }
      : {}),
  });
  try {
    const p = await b.newPage({
      locale: "en-US",
      acceptDownloads: true,
      viewport: { width: 1200, height: 880 },
    });
    const network = [],
      errors = [];
    p.on("pageerror", (e) => errors.push(e.name));
    p.on("request", (r) => {
      if (!/^(file|blob|data):/.test(r.url())) network.push(r.method());
    });
    await p.goto(pathToFileURL(path.resolve("dist/BlindPaper.html")).href);
    if (type === chromium) await p.context().setOffline(true);
    else await p.route(/^https?:/i, (r) => r.abort());
    const ready = () =>
      p.waitForFunction(
        () =>
          !document.querySelector("#rescan").disabled &&
          document.querySelector("#list button"),
      );
    const get = (s) => p.locator(s);
    const download = async (el) => {
      const [d] = await Promise.all([p.waitForEvent("download"), el.click()]);
      return readFile(await d.path());
    };
    await get("#language").click();
    assert.match(await get("h1").innerText(), /检查/);
    await get("#demo").click();
    await ready();
    assert.match(await get("#detail").innerText(), /电子邮箱/);
    await get("#language").click();
    await get("#clear").click();
    await get("#keywords").fill("Example Person");
    await get("#files").setInputFiles(
      mocks.map((f) => ({ ...f, mimeType: "application/octet-stream" })),
    );
    await ready();
    assert.match(await get("#list").innerText(), /Incomplete/);
    assert.match(await get("#detail").innerText(), /Email address/);
    assert.match(await get("#detail").innerText(), /Author or editor/);
    const btn = get("#detail button");
    await btn.click();
    await ready();
    assert.match(await btn.innerText(), /Save copy/);
    await get("#keywords").fill("Changed Name");
    assert.ok(await btn.isDisabled());
    assert.ok(await get("#export").isDisabled());
    await get("#keywords").fill(
      Array.from({ length: 21 }, (_, i) => "word" + i).join(","),
    );
    await get("#rescan").click();
    assert.match(await get("#notice").innerText(), /20/);
    await get("#keywords").fill("Example Person");
    assert.ok(await get("#export").isEnabled());
    const data = await download(btn);
    const clean = await PDFDocument.load(data, { updateMetadata: false });
    assert(!clean.getAuthor());
    assert.equal(clean.getPageCount(), 1);
    await get("#list button").nth(1).click();
    assert.match(await get("#detail").innerText(), /Local path/);
    const report = await download(get("#export"));
    assert.doesNotMatch(
      report.toString(),
      /demo\.pdf|Example Person|demo@|notes\.R|Users\/test/,
    );
    await get("#clear").click();
    assert.equal(await get("#keywords").inputValue(), "");
    assert.equal(await get("#list").innerText(), "");
    if (process.env.FIXTURES) {
      const dir = process.env.FIXTURES;
      const names = [
        "paper.pdf",
        "paper.docx",
        "data.xlsx",
        "talk.pptx",
        "figure.png",
        "figure.jpg",
        "bundle.zip",
      ];
      await get("#files").setInputFiles(names.map((s) => path.join(dir, s)));
      await ready();
      for (const [i, name] of names.entries()) {
        await get("#list button").nth(i).click();
        const detail = await get("#detail").innerText();
        assert.match(
          detail,
          [
            /Email address/,
            /Tracked changes/,
            /Hidden content/,
            /Hidden content/,
            /Image metadata/,
            /Image metadata/,
            /Local path/,
          ][i],
        );
        if (i === 6) continue;
        await btn.click();
        await ready();
        assert.match(await btn.innerText(), /Save copy/);
        await writeFile(
          path.join(dir, type.name() + "-copy-" + name),
          await download(btn),
        );
      }
      await get("#list button").first().click();
      assert.match(await btn.innerText(), /Save copy/);
    }
    assert.deepEqual(network, []);
    assert.deepEqual(errors, []);
    console.log(
      type.name(),
      "PASS · languages, synthetic files, redacted report, copies, offline, 0 external requests",
    );
  } finally {
    await b.close();
  }
}
