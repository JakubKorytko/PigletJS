import net from "net";
import CONST from "../misc/CONST.mjs";

/**
 * Returns the host name of a `Host` header value, without the port and the brackets of an IPv6 address.
 *
 * @param {string | undefined} hostHeader
 * @returns {string}
 */
const hostnameOf = (hostHeader) => {
  if (!hostHeader) return "";
  const bracketed = hostHeader.match(/^\[([^\]]+)\](?::\d+)?$/);
  if (bracketed) return bracketed[1].toLowerCase();
  return hostHeader.replace(/:\d+$/, "").toLowerCase();
};

/**
 * Tells whether the dev server may answer a request that names this host.
 * Names that resolve to the machine, IP addresses (they cannot be rebound) and the hosts listed in the
 * `ALLOWED_HOSTS` environment variable (comma separated, `*.example.test` allowed) pass.
 *
 * @param {string | undefined} hostHeader - The `Host` header of the request.
 * @returns {boolean}
 */
const isAllowedHost = (hostHeader) => {
  const hostname = hostnameOf(hostHeader);
  if (!hostname) return false;
  if (hostname === "localhost" || hostname.endsWith(".localhost")) return true;
  if (hostname === "piglet.js" || net.isIP(hostname) !== 0) return true;

  return (process.env.ALLOWED_HOSTS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)
    .some((entry) =>
      entry.startsWith("*.")
        ? hostname.endsWith(entry.slice(1))
        : hostname === entry,
    );
};

/**
 * Returns the address the dev server listens on: the `HOST` environment variable, or the loopback address.
 *
 * @returns {string}
 */
const devListenHost = () => process.env.HOST || CONST.devHost;

export { isAllowedHost, devListenHost };
