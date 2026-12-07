import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const app = fs.mkdtempSync(path.join(os.tmpdir(), "piglet-e2e-"));
let server;
let port;
let outside;
let buildOutput;

const freePort = () =>
  new Promise((resolve) => {
    const probe = net.createServer().listen(0, () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

// A raw request, so the path reaches the server exactly as written
const raw = (requestPath, headers = {}) =>
  new Promise((resolve, reject) => {
    const request = http.get(
      { host: "127.0.0.1", port, path: requestPath, headers },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () =>
          resolve({ res, body: Buffer.concat(chunks).toString() }),
        );
      },
    );
    request.on("error", reject);
  });

const waitForServer = async () => {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      return await raw("/");
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  throw new Error("The server did not start in 30 seconds");
};

describe("end to end", () => {
  before(async () => {
    const setup = spawnSync(
      process.execPath,
      [
        path.join(root, "setup.mjs"),
        "--yes",
        "--template=example",
        `--cwd=${app}`,
      ],
      { stdio: "ignore" },
    );
    assert.equal(setup.status, 0, "setup failed");

    // Blocks one api path when asked to, to see which spellings of it reach the middleware as that path
    fs.writeFileSync(
      path.join(app, "server", "index.mjs"),
      `import server from "@Piglet/libs/server";
import CONST from "@Piglet/misc/CONST";

server.middleware((req, res) => {
  if (req.headers["x-block"] && req.pigDescription?.value === "/api/crypto") {
    res.statusCode = 401;
    res.end("blocked");
  }
});

server.listen(CONST.PORT, () => {
  console.log("Server is ready!");
});
`,
    );

    // A one word name cannot be a custom element, the build has to say so
    fs.mkdirSync(path.join(app, "src", "components", "Card"));
    fs.writeFileSync(
      path.join(app, "src", "components", "Card", "Card.pig.html"),
      "<content><p>card</p></content>",
    );

    // A page that App.pig.html does not route to is never shown
    fs.mkdirSync(path.join(app, "src", "pages", "orphan"));
    fs.writeFileSync(
      path.join(app, "src", "pages", "orphan", "OrphanPage.pig.html"),
      "<content><p>orphan</p></content>",
    );

    // Names that differ in letter case write the same build file
    for (const [dir, name] of [
      ["one", "TwinBox"],
      ["two", "twin-box"],
    ]) {
      fs.mkdirSync(path.join(app, "src", "components", dir));
      fs.writeFileSync(
        path.join(app, "src", "components", dir, `${name}.pig.html`),
        "<content><p>twin</p></content>",
      );
    }

    const build = spawnSync(process.execPath, ["pig.mjs", "build"], {
      cwd: app,
      encoding: "utf8",
    });
    buildOutput = `${build.stdout}${build.stderr}`;
    assert.equal(build.status, 0, "build failed");

    // Files that must not be served: a dotfile, and a link that leaves the public directory
    const publicDir = path.join(app, "src", "public");
    fs.writeFileSync(path.join(publicDir, ".env"), "SECRET=1");
    fs.mkdirSync(path.join(publicDir, ".well-known"));
    fs.writeFileSync(path.join(publicDir, ".well-known", "security.txt"), "ok");
    outside = fs.mkdtempSync(path.join(os.tmpdir(), "piglet-outside-"));
    fs.writeFileSync(path.join(outside, "secret.txt"), "TOP");
    fs.symlinkSync(outside, path.join(publicDir, "linked"), "junction");

    port = await freePort();
    server = spawn(process.execPath, ["pig.mjs", "--prod"], {
      cwd: app,
      env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
      stdio: "ignore",
    });
    await waitForServer();
  });

  after(async () => {
    if (server && server.exitCode === null) {
      const exited = new Promise((resolve) => server.once("exit", resolve));
      server.kill();
      await exited;
    }
    fs.rmSync(outside, { recursive: true, force: true });
    // The retries cover Windows, where a just stopped process may still hold its directory
    fs.rmSync(app, { recursive: true, force: true, maxRetries: 10 });
  });

  test("setup, build and start give a working app", async () => {
    assert.ok(fs.existsSync(path.join(app, "build", "manifest.json")));
    const { res, body } = await raw("/");
    assert.equal(res.statusCode, 200);
    assert.match(body, /<app-root/);
  });

  test("middleware sees one path for every spelling of an api route", async () => {
    const spellings = [
      "/api/crypto",
      "/api/crypto/",
      "/api//crypto",
      "/api/x/../crypto",
      "/api/%2e%2e/api/crypto",
      "/api/%63rypto",
    ];
    for (const spelling of spellings) {
      const { res } = await raw(spelling, { "x-block": "1" });
      assert.equal(res.statusCode, 401, spelling);
    }
    // Whether another letter case names the same handler depends on the file system
    const upper = await raw("/api/CRYPTO", { "x-block": "1" });
    assert.ok([401, 404].includes(upper.res.statusCode), "/api/CRYPTO");
    const open = await raw("/api/crypto/");
    assert.equal(open.res.statusCode, 200);
  });

  test("hidden files and links out of the public directory are not served", async () => {
    for (const url of [
      "/public/.env",
      "/public/%2eenv",
      "/public/linked/secret.txt",
    ]) {
      const { res, body } = await raw(url);
      assert.equal(res.statusCode, 404, url);
      assert.doesNotMatch(body, /SECRET=1|TOP/);
    }
    const wellKnown = await raw("/public/.well-known/security.txt");
    assert.equal(wellKnown.res.statusCode, 200);
    assert.equal(wellKnown.body, "ok");
  });

  test("a write to the api from another site is refused", async () => {
    const post = (headers) =>
      new Promise((resolve, reject) => {
        const request = http.request(
          {
            host: "127.0.0.1",
            port,
            path: "/api/crypto",
            method: "POST",
            headers,
          },
          (res) => {
            res.resume();
            res.on("end", () => resolve(res.statusCode));
          },
        );
        request.on("error", reject);
        request.end(JSON.stringify({ text: "a" }));
      });

    assert.equal(await post({ Origin: "https://evil.example" }), 403);
    assert.equal(await post({ "Sec-Fetch-Site": "cross-site" }), 403);
    assert.equal(await post({ Origin: `http://127.0.0.1:${port}` }), 200);
    assert.equal(await post({}), 200);
  });

  test("the example hash api reads a large body as bytes", async () => {
    const post = (payload) =>
      new Promise((resolve, reject) => {
        const request = http.request(
          { host: "127.0.0.1", port, path: "/api/crypto", method: "POST" },
          (res) => {
            const chunks = [];
            res.on("data", (chunk) => chunks.push(chunk));
            res.on("end", () =>
              resolve({
                status: res.statusCode,
                body: Buffer.concat(chunks).toString(),
              }),
            );
          },
        );
        request.on("error", reject);
        request.end(payload);
      });

    const text = "ą".repeat(200000);
    const { status, body } = await post(JSON.stringify({ text }));
    assert.equal(status, 200);
    assert.equal(body, createHash("sha256").update(text).digest("hex"));

    const tooLarge = await post(JSON.stringify({ text: "a".repeat(2000000) }));
    assert.equal(tooLarge.status, 413);
  });

  test("a byte range of a public file is answered with 206", async () => {
    const url = "/public/images/pig.png";
    const whole = await raw(url);
    assert.equal(whole.res.statusCode, 200);
    assert.equal(whole.res.headers["accept-ranges"], "bytes");

    const first = await raw(url, { Range: "bytes=0-99" });
    assert.equal(first.res.statusCode, 206);
    assert.equal(first.res.headers["content-length"], "100");
    assert.match(first.res.headers["content-range"], /^bytes 0-99\/\d+$/);

    const last = await raw(url, { Range: "bytes=-10" });
    assert.equal(last.res.statusCode, 206);
    assert.equal(last.res.headers["content-length"], "10");

    const beyond = await raw(url, { Range: "bytes=999999999-" });
    assert.equal(beyond.res.statusCode, 416);
    assert.match(beyond.res.headers["content-range"], /^bytes \*\/\d+$/);

    const text = await raw("/public/styles/globals.css", {
      Range: "bytes=0-9",
    });
    assert.equal(text.res.statusCode, 200);
  });

  test("pages and files answer only GET and HEAD", async () => {
    const send = (method, requestPath) =>
      new Promise((resolve, reject) => {
        const request = http.request(
          { host: "127.0.0.1", port, path: requestPath, method },
          (res) => {
            res.resume();
            res.on("end", () => resolve(res));
          },
        );
        request.on("error", reject);
        request.end();
      });

    for (const method of ["POST", "PUT", "DELETE"]) {
      const res = await send(method, "/");
      assert.equal(res.statusCode, 405, method);
      assert.equal(res.headers.allow, "GET, HEAD");
    }
    assert.equal((await send("HEAD", "/")).statusCode, 200);
    assert.equal((await send("POST", "/api/crypto")).statusCode, 200);
  });

  test("the build warns about a page without a route", () => {
    assert.match(buildOutput, /OrphanPage\.pig\.html is in the pages/);
    assert.equal(buildOutput.match(/has no route for it/g).length, 1);
  });

  test("the build warns about names that differ in letter case only", () => {
    assert.match(buildOutput, /Component "TwinBox".*apart from letter case/);
  });

  test("the build warns about a component name of one word", () => {
    assert.match(buildOutput, /Component name "Card".*is one word/);
    assert.equal(buildOutput.match(/is one word/g).length, 1);
  });

  test("responses carry the security headers", async () => {
    const { res } = await raw("/");
    assert.equal(res.headers["x-content-type-options"], "nosniff");
    assert.equal(res.headers["x-frame-options"], "SAMEORIGIN");
    assert.match(res.headers["content-security-policy"], /script-src 'self'/);
  });

  test("framework files are compressed, cached and revalidated", async () => {
    const { res } = await raw("/Piglet/helpers", { "Accept-Encoding": "br" });
    assert.equal(res.headers["content-encoding"], "br");

    const again = await raw("/Piglet/helpers", {
      "Accept-Encoding": "br",
      "If-None-Match": res.headers.etag,
    });
    assert.equal(again.res.statusCode, 304);

    const refused = await raw("/Piglet/helpers", {
      "Accept-Encoding": "br;q=0, gzip",
    });
    assert.equal(refused.res.headers["content-encoding"], "gzip");
  });

  test("modules and public styles are served minified", async () => {
    const cases = [
      ["/modules/imagesCoords.pig", ["src", "modules", "imagesCoords.pig.mjs"]],
      [
        "/public/styles/globals.css",
        ["src", "public", "styles", "globals.css"],
      ],
      [
        "/public/styles/main.pig.css",
        ["src", "public", "styles", "main.pig.css"],
      ],
    ];
    for (const [url, sourcePath] of cases) {
      const source = fs.readFileSync(path.join(app, ...sourcePath), "utf8");
      const { res, body } = await raw(url);
      assert.equal(res.statusCode, 200, url);
      assert.ok(
        body.length < source.length,
        `${url} is smaller than its source`,
      );
    }
  });

  test("compiled components are cached for good under their version", async () => {
    const root = await raw("/Piglet/classes/AppRoot");
    const versions = JSON.parse(
      root.body.match(/_componentVersions = (\{.*\});/)[1],
    );
    const [name, version] = Object.entries(versions.html)[0];
    const immutable = "public, max-age=31536000, immutable";

    const versioned = await raw(`/component/html/${name}?v=${version}`);
    assert.equal(versioned.res.headers["cache-control"], immutable);

    const unversioned = await raw(`/component/html/${name}`);
    assert.equal(unversioned.res.headers["cache-control"], "no-cache");

    const stale = await raw(`/component/html/${name}?v=0`);
    assert.equal(stale.res.headers["cache-control"], "no-cache");

    const script = await raw(
      `/component/script/${Object.keys(versions.script)[0]}?v=${Object.values(versions.script)[0]}`,
    );
    assert.equal(script.res.headers["cache-control"], immutable);

    const paths = await raw(
      `/component/layout/paths?v=${versions.layout.paths}`,
    );
    assert.equal(paths.res.headers["cache-control"], immutable);
  });

  test("the route of a not found page never starts with two slashes", async () => {
    for (const url of ["//evil.example/x", "///evil.example/x"]) {
      const { res, body } = await raw(url);
      assert.equal(res.statusCode, 404, url);
      assert.match(body, /route="\/evil\.example\/x"/, url);
    }
  });

  test("an unknown path answers 404", async () => {
    const { res } = await raw("/definitely/not/here");
    assert.equal(res.statusCode, 404);
  });

  test("the component route cannot read files outside the build", async () => {
    // Backslashes only separate directories on Windows, so Linux gets the encoded slash form
    const requestPaths =
      process.platform === "win32"
        ? ["/component/script/..\..\server\index", "/component/html/..\..\Pig"]
        : [
            "/component/script/..%2f..%2fserver%2findex",
            "/component/html/..%2f..%2fPig",
          ];
    for (const requestPath of requestPaths) {
      const { body } = await raw(requestPath);
      assert.ok(!body.includes("server.listen"), requestPath);
      assert.ok(!body.includes("<!doctype html"), requestPath);
    }
  });
});
