import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { mentionsPrivateBrand } from "./partner-terms.mjs";

// MP4 stores compressed samples in mdat. Arbitrary bytes there can spell short
// words by chance. Retain metadata boxes even if they follow the video stream.
function mp4Metadata(data) {
  const boxes = [];
  for (let start = 0; start < data.length;) {
    if (start + 8 > data.length) throw new Error("Truncated MP4 header");
    const size = data.readUInt32BE(start);
    const length = size === 1 ? Number(data.readBigUInt64BE(start + 8)) : size || data.length - start;
    if (length < (size === 1 ? 16 : 8) || start + length > data.length) {
      throw new Error("Invalid MP4 box length");
    }
    if (data.toString("ascii", start + 4, start + 8) !== "mdat") {
      // Separate the box type from its content so it cannot mask a word boundary.
      boxes.push(Buffer.from("\n"), data.subarray(start + (size === 1 ? 16 : 8), start + length));
    }
    start += length;
  }
  return Buffer.concat(boxes);
}

// Include all routes, hydration payloads, assets, captions, manifests and chunks.
// Embedded plain-text tags are readable even inside binary files. Pixel content
// and audio still require review separately before approving new media.
export function checkPartnerExport(root) {
  if (!existsSync(join(root, "index.html"))) throw new Error("Missing website export");
  const hits = [];
  function scan(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      const name = relative(root, path);
      if (mentionsPrivateBrand(name)) hits.push(name);
      if (entry.isDirectory()) {
        scan(path);
      } else if (entry.isFile()) {
        const file = readFileSync(path);
        const data = /\.mp4$/i.test(name) ? mp4Metadata(file) : file;
        // Restrict binary searches to readable strings, including UTF-16 tags.
        const text = data.includes(0)
          ? (data.toString("latin1").match(/[\x20-\x7e]{4,}|(?:[\x20-\x7e]\0){4,}/g) ?? [])
              .join("\n").replaceAll("\0", "")
          : data.toString("utf8");
        if (mentionsPrivateBrand(text)) hits.push(name);
      } else {
        throw new Error("Unreviewed export entry: " + name);
      }
    }
  }
  scan(root);
  if (hits.length) throw new Error("Private product reference in export: " + [...new Set(hits)].join(", "));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  checkPartnerExport(resolve("out"));
  console.log("Partner branding verified in export text and filenames.");
}
