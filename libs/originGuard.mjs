const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Origins that may call the api from another site, from the `ALLOWED_ORIGINS` environment variable
 * (comma separated, for example `https://app.example.com`).
 *
 * @returns {Array<string>}
 */
const allowedOrigins = () =>
  (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase().replace(/\/$/, ""))
    .filter(Boolean);

/**
 * Tells whether a request may change state: a browser request that comes from another site may not.
 * Requests without `Origin` and `Sec-Fetch-Site` (curl, servers) pass, because only browsers attach
 * the credentials of a visitor to a request made by a page on another site.
 *
 * @param {import("http").IncomingMessage} req
 * @returns {boolean}
 */
const isSameSiteWrite = (req) => {
  if (SAFE_METHODS.has(req.method)) return true;

  const origin = req.headers.origin;
  if (origin) {
    if (allowedOrigins().includes(origin.toLowerCase())) return true;
    try {
      return new URL(origin).host === req.headers.host;
    } catch {
      return false;
    }
  }

  const site = req.headers["sec-fetch-site"];
  return !site || site === "same-origin" || site === "none";
};

export { isSameSiteWrite };
