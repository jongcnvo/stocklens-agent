// Optional live evidence check: runs the exact read-only Base integration code
// shipped inside stocklens-demo.html against Base's public RPC. No key, no wallet,
// no signing, no transaction. Usage: node check-base-live.mjs
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("./stocklens-demo.html", import.meta.url), "utf8");
const core = html.split("/*CORE_START*/")[1].split("/*CORE_END*/")[0];
const api = new Function(core + ";return {BASE_RPC_URL,BASE_TOKENS,buildBaseRpcBatch,parseBaseLiveResults,summarizeBaseLive};")();
const fetchedAt = new Date().toISOString();
let result;
try {
  const resp = await fetch(api.BASE_RPC_URL, {
    method: "POST",
    // Origin: null simulates opening the demo as a local file:// page in a browser.
    headers: { "Content-Type": "application/json", Origin: "null" },
    body: JSON.stringify(api.buildBaseRpcBatch(api.BASE_TOKENS)),
  });
  console.log(`HTTP ${resp.status} · CORS allow-origin: ${resp.headers.get("access-control-allow-origin")}`);
  if (!resp.ok) throw new Error("RPC HTTP " + resp.status);
  result = api.parseBaseLiveResults(await resp.json(), api.BASE_TOKENS, fetchedAt);
} catch (e) {
  result = api.parseBaseLiveResults(null, api.BASE_TOKENS, fetchedAt);
  result.error = String(e?.message || e);
}
console.log(api.summarizeBaseLive(result).label);
console.log(JSON.stringify(result, null, 2));
process.exit(result.ok ? 0 : 1);
