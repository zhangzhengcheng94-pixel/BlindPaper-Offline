import { build } from "esbuild";
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
} from "node:fs";
import { createHash } from "node:crypto";
const load = (p) => read(p, "utf8");
async function bundle(name, define = {}) {
  const o = await build({
    entryPoints: ["src/" + name + ".js"],
    bundle: true,
    write: false,
    platform: "browser",
    target: ["chrome115", "safari17"],
    format: "iife",
    charset: "utf8",
    minify: true,
    legalComments: "inline",
    define: {
      "import.meta.url": JSON.stringify("file:///offline/"),
      ...define,
    },
  });
  return o.outputFiles[0].text.trim();
}
const worker = await bundle("worker");
const code = await bundle("app", {
  WORKER_SOURCE: JSON.stringify(Buffer.from(worker).toString("base64")),
});
const style = load("src/style.css").trim();
const hash = (s) =>
  "'sha256-" + createHash("sha256").update(s).digest("base64") + "'";
const policy = [
  "default-src 'none'",
  "connect-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
  "worker-src blob:",
  "child-src blob:",
  "style-src " + hash(style),
  "script-src " + hash(code),
].join("; ");
const notices = [
  "LICENSE",
  "node_modules/pdfjs-dist/LICENSE",
  "node_modules/pdf-lib/LICENSE.md",
  "node_modules/@pdf-lib/standard-fonts/LICENSE.md",
  "node_modules/@pdf-lib/upng/LICENSE",
  "node_modules/pako/LICENSE",
  "node_modules/tslib/LICENSE.txt",
  "node_modules/fflate/LICENSE",
  "tools/saxes-LICENSE",
  "node_modules/xmlchars/LICENSE",
]
  .map((p) => p + "\n" + load(p))
  .join("\n\n");
const page = load("src/shell.html")
  .replace("POLICY", () => policy)
  .replace("STYLES", () => style)
  .replace("NOTICES", () =>
    notices.replaceAll("&", "&amp;").replaceAll("<", "&lt;"),
  )
  .replace("APP_CODE", () => code);
mkdirSync("dist", { recursive: true });
write("dist/BlindPaper.html", page);
write("dist/THIRD-PARTY.txt", notices);
console.log("Offline HTML", page.length);
