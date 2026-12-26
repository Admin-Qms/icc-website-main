// Server/build only. Never bundle the private terms into visitor-facing code.
const restricted = /your[-_.]?qms|\bquro\b/i;

export function mentionsPrivateBrand(input) {
  let value = input;
  for (let pass = 0; pass < 3; pass++) {
    if (restricted.test(value)) return true;
    const decoded = value.normalize("NFKC")
      .replace(/[\u200b-\u200f\u2060\ufeff]/g, "")
      .replace(/%([\da-f]{2})|\\u([\da-f]{4})|\\x([\da-f]{2})|&#x([\da-f]{1,6});|&#(\d{1,7});/gi,
        (match, uri, unicode, hex, entity, decimal) => {
          const code = decimal ? Number(decimal) : parseInt(uri || unicode || hex || entity, 16);
          return code <= 0x10ffff ? String.fromCodePoint(code) : match;
        });
    if (decoded === value) return false;
    value = decoded;
  }
  return restricted.test(value);
}
