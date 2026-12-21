const ascii = (a, i, n) => String.fromCharCode(...a.subarray(i, i + n));
export function join(chunks) {
  const bytes = new Uint8Array(chunks.reduce((n, b) => n + b.length, 0));
  let i = 0;
  for (const b of chunks) {
    bytes.set(b, i);
    i += b.length;
  }
  return bytes;
}
const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  for (let n = 0; n < 8; n++) i = i & 1 ? (i >>> 1) ^ 0xedb88320 : i >>> 1;
  return i;
});
export function crc32(b) {
  let crc = -1;
  for (let i = 0; i < b.length; i++)
    crc = (crc >>> 8) ^ crcTable[(crc ^ b[i]) & 255];
  return (crc ^ -1) >>> 0;
}
function tiff(a) {
  const d = new DataView(a.buffer, a.byteOffset, a.length);
  const le = ascii(a, 0, 2) === "II";
  if (!le && ascii(a, 0, 2) !== "MM") throw Error();
  const u16 = (i) => d.getUint16(i, le),
    u32 = (i) => d.getUint32(i, le);
  if (u16(2) !== 42) throw Error();
  const start = u32(4),
    n = u16(start);
  let oriented = false,
    meta = false;
  for (let i = 0; i < n; i++) {
    const off = start + 2 + i * 12,
      tag = u16(off);
    if (tag === 274 && u16(off + 8) !== 1) oriented = true;
    if (
      [
        269, 270, 271, 272, 285, 305, 306, 315, 316, 700, 33432, 33723, 34665,
        34853, 37510,
      ].includes(tag)
    )
      meta = true;
  }
  return { meta, oriented };
}
export function image(a, ext, ctx, where = "") {
  const d = new DataView(a.buffer, a.byteOffset, a.length);
  const chunks = [];
  let found = false,
    safe = true;
  const mark = (name) => {
    found = true;
    ctx.add("image", where + name);
  };
  if (ext === "png") {
    if (d.getUint32(0) !== 0x89504e47 || d.getUint32(4) !== 0x0d0a1a0a)
      throw Error();
    chunks.push(a.subarray(0, 8));
    let pos = 8,
      end = false,
      pixels = false;
    while (pos < a.length) {
      const size = d.getUint32(pos),
        key = ascii(a, pos + 4, 4),
        next = pos + 12 + size;
      if (
        next > a.length ||
        crc32(a.subarray(pos + 4, next - 4)) !== d.getUint32(next - 4)
      )
        throw Error();
      if (pos === 8 && (key !== "IHDR" || size !== 13)) throw Error();
      if (key === "IDAT") pixels = true;
      if (["eXIf", "tEXt", "iTXt", "zTXt", "tIME"].includes(key)) {
        mark("PNG " + key);
        if (key === "eXIf" && tiff(a.subarray(pos + 8, next - 4)).oriented)
          safe = false;
      } else chunks.push(a.subarray(pos, next));
      pos = next;
      if (key === "IEND") {
        end = true;
        break;
      }
    }
    if (!end || !pixels || pos !== a.length) throw Error();
  } else if (ext === "jpg" || ext === "jpeg") {
    let end = a.length;
    while (end > 2 && a[end - 1] === 0) end--;
    if (d.getUint16(0) !== 0xffd8 || d.getUint16(end - 2) !== 0xffd9)
      throw Error();
    chunks.push(a.subarray(0, 2));
    let pos = 2,
      scan = false;
    while (pos < a.length) {
      const start = pos;
      if (a[pos] !== 255) throw Error();
      while (a[pos] === 255) pos++;
      const key = a[pos++];
      if (key === 218) {
        scan = true;
        chunks.push(a.subarray(start));
        break;
      }
      const length = d.getUint16(pos);
      if (length < 2 || pos + length > a.length) throw Error();
      if ([225, 237, 254].includes(key)) {
        mark(
          key === 254 ? "JPEG COM" : key === 237 ? "JPEG IPTC" : "JPEG APP1",
        );
        if (
          key === 225 &&
          ascii(a, pos + 2, 4) === "Exif" &&
          tiff(a.subarray(pos + 8, pos + length)).oriented
        )
          safe = false;
      } else chunks.push(a.subarray(start, pos + length));
      pos += length;
    }
    if (!scan) throw Error();
  } else {
    if (tiff(a).meta) mark("TIFF");
    ctx.add("manual", where + "TIFF");
    return;
  }
  if (found && !safe) ctx.add("manual", where + "Orientation");
  if (found && safe && !where) return join(chunks);
}
