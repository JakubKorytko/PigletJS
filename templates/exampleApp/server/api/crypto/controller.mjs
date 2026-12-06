// noinspection JSUnusedGlobalSymbols

import crypto from "crypto";

export default async (req, res) => {
  const maxBodySize = 1024 * 1024;
  const chunks = [];
  let size = 0;
  let body;

  try {
    for await (const chunk of req) {
      size += chunk.length;
      if (size > maxBodySize) {
        // The connection closes after the answer went out
        res.writeHead(413, { "Content-Type": "text/plain", Connection: "close" });
        res.end("Payload too large");
        return;
      }
      chunks.push(chunk);
    }
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    body = {};
  }

  if (req.method === "POST") {
    const { text: rawText = "" } = body ?? {};
    const text = String(rawText);
    const hash = crypto.createHash("sha256").update(text).digest("hex");

    console.log("Received text:", JSON.stringify(text.slice(0, 200)));
    console.log("Hash:", hash);

    res.setHeader("Content-Type", "text/plain");
    res.end(hash);
  } else {
    res.setHeader("Content-Type", "text/plain");
    res.end("Invalid method");
  }
};
