// Validates the exact core functions shipped inside stocklens-demo.html (extracted, not copied).
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("./stocklens-demo.html", import.meta.url), "utf8");
const core = html.split("/*CORE_START*/")[1].split("/*CORE_END*/")[0];
const api = new Function(core + ";return {SAMPLE,weightsOf,hhi,topNShare,returns,stdev,correlation,maxDrawdown,analyze,makeLogEntry,BASE_CHAIN_ID,BASE_RPC_URL,BASE_TOKENS,ERC20_SELECTORS,buildBaseRpcBatch,decodeUint256,decodeAbiString,formatUnits,parseBaseLiveResults,summarizeBaseLive};")();
let pass = 0, fail = 0;
const near = (name, got, want, eps = 1e-9) => {
  const ok = Math.abs(got - want) <= eps;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: got=${got} want=${want}`);
  ok ? pass++ : fail++;
};
const truthy = (name, cond, detail = "") => { console.log(`${cond ? "PASS" : "FAIL"} ${name} ${detail}`); cond ? pass++ : fail++; };

// Known-answer tests
near("hhi([.5,.5])=0.5", api.hhi([0.5, 0.5]), 0.5);
near("hhi([1])=1", api.hhi([1]), 1);
near("topNShare top2", api.topNShare([0.1, 0.5, 0.4], 2), 0.9);
near("returns [100,110,99]", api.returns([100, 110, 99])[1], -0.1, 1e-12);
near("stdev([1,2,3])=1", api.stdev([1, 2, 3]), 1);
near("correlation perfect=1", api.correlation([1, 2, 3], [2, 4, 6]), 1);
near("correlation inverse=-1", api.correlation([1, 2, 3], [6, 4, 2]), -1);
near("maxDrawdown [100,120,60,90]=-0.5", api.maxDrawdown([100, 120, 60, 90]), -0.5);

// Sample portfolio invariants
const r = api.analyze(api.SAMPLE.assets, api.SAMPLE);
near("weights sum to 1", r.weights.reduce((s, w) => s + w, 0), 1, 1e-12);
truthy("HHI in [1/n,1]", r.hhi >= 1 / api.SAMPLE.assets.length - 1e-12 && r.hhi <= 1, `hhi=${r.hhi.toFixed(4)}`);
truthy("top3 >= largest weight", r.top3 >= Math.max(...r.weights) - 1e-12, `top3=${r.top3.toFixed(4)}`);
truthy("vols all >= 0", r.vols.every(v => v >= 0), r.vols.map(v => v.toFixed(3)).join(","));
truthy("corr diag=1 & symmetric", r.corr.every((row, i) => row[i] === 1 && row.every((v, j) => Math.abs(v - r.corr[j][i]) < 1e-12)));
truthy("corr within [-1,1]", r.corr.flat().every(v => v >= -1.0000001 && v <= 1.0000001));
truthy("every conclusion has source+asOf", r.conclusions.every(c => c.source && c.asOf));
truthy("sample labelled in source", /SAMPLE/.test(api.SAMPLE.source) && /sample/i.test(api.SAMPLE.asOf));
const entry = api.makeLogEntry("test", r, api.SAMPLE, "2026-12-11T00:00:00Z");
truthy("log entry research-only, no trading", entry.researchOnly === true && entry.tradingExecuted === false);
truthy("log JSON serializable", JSON.stringify(entry).length > 100);
truthy("HTML labels sample + research-only", /SAMPLE \/ DEMO DATA/.test(html) && /RESEARCH-ONLY/.test(html) && /never places trades/.test(html));
truthy("HTML zero external deps", !/src="https?:|href="https?:/.test(html));

// --- Live Base read-only integration (offline fixtures; live call is check-base-live.mjs) ---
truthy("Base chain id is 8453", api.BASE_CHAIN_ID === 8453);
truthy("RPC is keyless Base public endpoint", api.BASE_RPC_URL === "https://mainnet.base.org" && !/key|token=/i.test(api.BASE_RPC_URL));
truthy("token addresses well-formed", api.BASE_TOKENS.length === 5 && api.BASE_TOKENS.every(t => /^0x[0-9a-fA-F]{40}$/.test(t.address)));
truthy("4 tokenized stocks + USDC", api.BASE_TOKENS.filter(t => t.kind === "tokenized-stock").length === 4 && api.BASE_TOKENS.some(t => t.symbol === "USDC"));
const batch = api.buildBaseRpcBatch(api.BASE_TOKENS);
truthy("batch = chainId+block+3/token", batch.length === 2 + 3 * api.BASE_TOKENS.length, `n=${batch.length}`);
truthy("batch is read-only methods only", batch.every(r => ["eth_chainId", "eth_blockNumber", "eth_call"].includes(r.method)));
truthy("batch has no tx/sign methods", !JSON.stringify(batch).match(/send|sign|eth_accounts/i));
truthy("eth_call targets/selectors correct", batch.filter(r => r.method === "eth_call").every(r =>
  api.BASE_TOKENS.some(t => t.address === r.params[0].to) && Object.values(api.ERC20_SELECTORS).includes(r.params[0].data) && r.params[1] === "latest"));
truthy("decodeUint256 chainId hex", api.decodeUint256("0x2105") === 8453n);
const abiStr = s => { const b = [...new TextEncoder().encode(s)]; const pad = n => n.toString(16).padStart(64, "0");
  return "0x" + pad(32) + pad(b.length) + b.map(x => x.toString(16).padStart(2, "0")).join("").padEnd(64, "0"); };
truthy("decodeAbiString AAPLc", api.decodeAbiString(abiStr("AAPLc")) === "AAPLc");
truthy("formatUnits 8dp trims zeros", api.formatUnits(691771346955n, 8) === "6917.71346955" && api.formatUnits(100000000n, 8) === "1");
truthy("formatUnits 6dp USDC-style", api.formatUnits(1234567n, 6) === "1.234567");
const fixture = [
  { id: "blockNumber", result: "0x41e0736" }, { id: "chainId", result: "0x2105" },
  ...api.BASE_TOKENS.flatMap(t => [
    { id: t.symbol + ":symbol", result: abiStr(t.symbol) },
    { id: t.symbol + ":decimals", result: "0x" + (t.symbol === "USDC" ? 6 : 8).toString(16).padStart(64, "0") },
    { id: t.symbol + ":totalSupply", result: "0x" + (123456789n).toString(16).padStart(64, "0") }])];
const live = api.parseBaseLiveResults(fixture, api.BASE_TOKENS, "2026-12-12T00:00:00Z");
truthy("parse live fixture ok", live.ok && live.mode === "live" && live.chainId === 8453 && live.blockNumber === 0x41e0736);
truthy("parse live tokens + symbol match", live.tokens.length === 5 && live.tokens.every(t => t.symbolMatchesExpected) && live.tokens[0].totalSupply === "1.23456789");
truthy("live result read-only flags", live.readOnly === true && live.walletConnected === false && live.transactionSent === false);
const wrongChain = api.parseBaseLiveResults(fixture.map(r => r.id === "chainId" ? { ...r, result: "0x1" } : r), api.BASE_TOKENS, "2026-12-12T00:00:00Z");
truthy("wrong chain -> sample fallback", !wrongChain.ok && wrongChain.mode === "sample-fallback" && /wrong chain/.test(wrongChain.error));
const rpcErr = api.parseBaseLiveResults([{ id: "chainId", error: { code: -32000, message: "boom" } }], api.BASE_TOKENS, "2026-12-12T00:00:00Z");
truthy("RPC error -> sample fallback", !rpcErr.ok && /boom/.test(rpcErr.error));
const offline = api.parseBaseLiveResults(null, api.BASE_TOKENS, "2026-12-12T00:00:00Z");
truthy("offline/null -> sample fallback", !offline.ok && offline.mode === "sample-fallback");
truthy("summary live label", /LIVE BASE READ/.test(api.summarizeBaseLive(live).label));
truthy("summary fallback never claims live", /unavailable/.test(api.summarizeBaseLive(offline).label) && !/^LIVE/.test(api.summarizeBaseLive(offline).label));
truthy("HTML live panel + honesty copy", /Live Base read \(read-only, no wallet\)/.test(html) && /never pretends sample data is live/.test(html) && /not<\/b> a price/.test(html));
truthy("HTML no wallet/sign/tx APIs", !/window\.ethereum|eth_sendTransaction|personal_sign|eth_requestAccounts|sendTransaction/.test(html));
// --- Regression: false-LIVE / boundary guards (2026-12-14) ---
const allWrong = api.parseBaseLiveResults(fixture.map(r => r.id.endsWith(":symbol") ? { ...r, result: abiStr("FAKE") } : r), api.BASE_TOKENS, "2026-12-12T00:00:00Z");
truthy("symbol mismatch -> sample fallback, never LIVE", !allWrong.ok && allWrong.mode === "sample-fallback" && /symbol mismatch/.test(allWrong.error));
const badDec = api.parseBaseLiveResults(fixture.map(r => r.id === "AAPLc:decimals" ? { ...r, result: "0x" + (200).toString(16).padStart(64, "0") } : r), api.BASE_TOKENS, "2026-12-12T00:00:00Z");
truthy("implausible decimals -> sample fallback", !badDec.ok && /decimals/.test(badDec.error));
truthy("truncated ABI string rejected", (() => { try { api.decodeAbiString("0x" + "0".repeat(63) + "20" + "0".repeat(62) + "64" + "4142434445".padEnd(64, "0")); return false; } catch { return true; } })());
truthy("ABI offset!=32 rejected", (() => { try { api.decodeAbiString("0x" + "0".repeat(64) + "0".repeat(63) + "5" + "4142434445".padEnd(64, "0")); return false; } catch { return true; } })());
truthy("formatUnits bad decimals rejected", (() => { try { api.formatUnits(123n, -1); return false; } catch { return true; } })());
const zeroR = api.analyze(api.SAMPLE.assets.map(a => ({ ...a, shares: 0 })), api.SAMPLE);
truthy("all-zero shares: undefined, not diversified", zeroR.total === 0 && /undefined/.test(zeroR.conclusions[0].claim) && !/diversified by/.test(zeroR.conclusions[1].claim));
const hugeR = api.analyze(api.SAMPLE.assets.map((a, i) => ({ ...a, shares: i ? 1 : 1e308 })), api.SAMPLE);
truthy("overflow shares do not crash / no NaN weights", hugeR.weights.every(Number.isFinite) && /undefined/.test(hugeR.conclusions[0].claim));
const oneR = api.analyze([api.SAMPLE.assets[0]], api.SAMPLE);
truthy("single asset: no fake -2.00 correlation", /at least two/.test(oneR.conclusions[2].claim) && !/-2\.00/.test(oneR.conclusions[2].claim));
truthy("empty portfolio does not crash", api.analyze([], api.SAMPLE).conclusions.length === 4);
truthy("correlation length mismatch = 0, topNShare n<0 = 0", api.correlation([1, 2, 3], [1, 2]) === 0 && api.topNShare([0.1, 0.5, 0.4], -1) === 0);
truthy("HTML guards effective-positions + share clamp", /r\.hhi>0\?/.test(html) && /Math\.min\(1e12/.test(html));
console.log(`\nSample run: total=$${r.total.toFixed(2)} HHI=${r.hhi.toFixed(3)} top3=${(r.top3 * 100).toFixed(1)}% maxCorr=${r.maxPair.pair} ${r.maxPair.value.toFixed(2)}`);
console.log(`RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
