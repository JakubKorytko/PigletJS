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
 * Reads a `Range` header of one byte range.
 *
 * @param {string | undefined} header
 * @param {number} size - The length of the body.
 * @returns {{ start: number, end: number } | "unsatisfiable" | null} `null` when the whole body is to be sent.
 */
const parseRange = (header, size) => {
  const match = /^bytes=(\d*)-(\d*)$/.exec(String(header ?? "").trim());
  if (!match || (match[1] === "" && match[2] === "")) return null;

  if (match[1] === "") {
    const length = Number(match[2]);
    if (length === 0) return "unsatisfiable";
    return { start: Math.max(size - length, 0), end: size - 1 };
  }

  const start = Number(match[1]);
  if (start >= size) return "unsatisfiable";
  const end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
  return end < start ? null : { start, end };
};

/**
 * Sends the part of a body that a `Range` header asks for, so media can be played and sought.
 * Text that is compressed on the way is always sent whole.
 *
 * @param {import("http").IncomingMessage} req
 * @param {import("http").ServerResponse} res
 * @param {Buffer} buffer
 * @param {Record<string, string | number>} headers - The headers of a full response.
 * @param {string} contentType
 * @returns {boolean} Whether the response was sent.
 */
const sendRange = (req, res, buffer, headers, contentType) => {
  if (COMPRESSIBLE.test(contentType)) return false;
  headers["Accept-Ranges"] = "bytes";

  const ifRange = req.headers["if-range"];
  if (!req.headers.range || (ifRange && ifRange !== headers.ETag)) return false;

  const range = parseRange(req.headers.range, buffer.length);
  if (range === "unsatisfiable") {
    res.writeHead(416, {
      ...headers,
      "Content-Range": `bytes */${buffer.length}`,
    });
    res.end();
    return true;
  }
  if (!range) return false;

  const part = buffer.subarray(range.start, range.end + 1);
  res.writeHead(206, {
    ...headers,
    "Content-Range": `bytes ${range.start}-${range.end}/${buffer.length}`,
    "Content-Length": part.length,
  });
  res.end(part);
  return true;
};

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
    const devHeaders = { "Content-Type": contentType };
    if (sendRange(req, res, buffer, devHeaders, contentType)) return;
    res.writeHead(200, devHeaders);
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

  if (sendRange(req, res, buffer, headers, contentType)) return;

  const payload = encoding ? compress(encoding, hash, buffer) : buffer;
  if (encoding) headers["Content-Encoding"] = encoding;

  headers["Content-Length"] = payload.length;
  res.writeHead(200, headers);
  res.end(payload);
}

export { sendBody };
