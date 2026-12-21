import { analyze } from "./engine.js";
self.onmessage = async ({ data }) => {
  try {
    const r = await analyze(
      new Uint8Array(data.bytes),
      data.name,
      data.words,
      data.clean,
    );
    self.postMessage(r, r.copy ? [r.copy.buffer] : []);
  } catch {
    self.postMessage({ findings: [{ code: "skipped", at: "File" }] });
  }
};
