import crypto from "crypto";
import zlib from "zlib";
import CONST from "@Piglet/misc/CONST";

const COMPRESSIBLE = /^(text\/|application\/(javascript|json)|image\/svg\+xml)/;
const MIN_COMPRESSED_SIZE = 1024;
const MAX_CACHED_BODIES = 500;

// Compressed bodies by encoding and body hash, so each body is compressed once
const compressedBodies = new Map();

/**
 * Picks the best encoding the client accepts.
 *
 * @param {import("http").IncomingMessage} req
 * @returns {"br"|"gzip"|null}
 */
const pickEncoding = (req) => {
  const refused = new Set();
  const offered = new Set();
  for (const part of String(req.headers["accept-encoding"] ?? "").split(",")) {
    const [name, ...params] = part.trim().toLowerCase().split(";");
    const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
    (q && Number(q.slice(2)) === 0 ? refused : offered).add(name.trim());
  }
  if (offered.has("br") && !refused.has("br")) return "br";
  if (offered.has("gzip") && !refused.has("gzip")) return "gzip";
  return null;
};

/**
 * Compresses a body, keeping the result so the same body is compressed once.
 *
 * @param {"br"|"gzip"} encoding
 * @param {string} hash - Hash of the uncompressed body.
 * @param {Buffer} buffer
 * @returns {Buffer}
 */
const compress = (encoding, hash, buffer) => {
  const key = `${encoding}:${hash}`;
  const cached = compressedBodies.get(key);
  if (cached) return cached;

  // Bounds the number of kept bodies, pages with a query string give a new body for every URL
  if (compressedBodies.size >= MAX_CACHED_BODIES) compressedBodies.clear();

  const compressed =
    encoding === "br"
      ? zlib.brotliCompressSync(buffer, {
          params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 },
        })
      : zlib.gzipSync(buffer);
  compressedBodies.set(key, compressed);
  return compressed;
};

/**
 * Tells whether the client already has the version of the body with this ETag.
 *
 * @param {import("http").IncomingMessage} req
 * @param {string} etag
 * @returns {boolean}
 */
const clientHasEtag = (req, etag) =>
  String(req.headers["if-none-match"] ?? "")
    .split(",")
    .map((value) => value.trim().replace(/^W\//, ""))
    .includes(etag);

/**
 * Sends a 200 response. In production the body is compressed when the client accepts it,
 * and it gets an ETag, so the client revalidates with a 304 instead of downloading it again.
 *
 * @param {import("http").IncomingMessage} req
 * @param {import("http").ServerResponse} res
 * @param {string|Buffer} body
 * @param {string} contentType
 * @param {{ immutable?: boolean }} [options] - `immutable` lets the client keep the body for a year without asking.
 * @returns {void}
 */
function sendBody(req, res, body, contentType, options = {}) {
  const buffer = Buffer.isBuffer(body) ? body : Buffer.from(body);

  if (!CONST.isProd) {
    res.writeHead(200, { "Content-Type": contentType });
    res.end(buffer);
    return;
  }

  const hash = crypto.createHash("sha1").update(buffer).digest("base64url");
  const compressible =
    COMPRESSIBLE.test(contentType) && buffer.length >= MIN_COMPRESSED_SIZE;
  const encoding = compressible ? pickEncoding(req) : null;
  const suffix = encoding ? `-${encoding}` : "";
  const etag = `"${hash}${suffix}"`;

  const headers = {
    "Content-Type": contentType,
    ETag: etag,
    "Cache-Control": options.immutable
      ? "public, max-age=31536000, immutable"
      : "no-cache",
  };
  if (compressible) headers.Vary = "Accept-Encoding";

  if (clientHasEtag(req, etag)) {
    res.writeHead(304, headers);
    res.end();
    return;
  }

  const payload = encoding ? compress(encoding, hash, buffer) : buffer;
  if (encoding) headers["Content-Encoding"] = encoding;

  headers["Content-Length"] = payload.length;
  res.writeHead(200, headers);
  res.end(payload);
}

export { sendBody };
