/**
 * Fixes a known Prisma 6 + Cloudflare Workers bug where `wasm-engine-edge.js`
 * and `wasm-worker-loader.mjs` cache Promises at module scope across requests,
 * causing Cloudflare Workers' `handle_cross_request_promise_resolution` to fail
 * or deadlock when multiple requests hit the same isolate.
 *
 * Run automatically via `postinstall`, `prisma:generate`, and `deploy:cf`.
 */
const fs = require("fs");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");

// 1. Patch wasm-worker-loader.mjs to use a static ES .wasm import (no cached dynamic import() Promise)
const loaderPath = path.join(
  rootDir,
  "node_modules",
  ".prisma",
  "client",
  "wasm-worker-loader.mjs"
);
if (fs.existsSync(loaderPath)) {
  const staticLoader = [
    "/* Patched for Cloudflare Workers: static WASM import avoids cross-request dynamic import() Promises */",
    "import wasmModule from './query_engine_bg.wasm';",
    "export default { default: wasmModule };",
    "",
  ].join("\n");
  fs.writeFileSync(loaderPath, staticLoader, "utf8");
  console.log("[patch-prisma-cf] Patched wasm-worker-loader.mjs");
}

// 2. Patch wasm-engine-edge.js so it caches the resolved QueryEngine class (NOT a Promise!)
const runtimeFiles = [
  path.join(rootDir, "node_modules", "@prisma", "client", "runtime", "wasm-engine-edge.js"),
  path.join(rootDir, "node_modules", "@prisma", "client", "runtime", "wasm-engine-edge.mjs"),
];

const targetPattern =
  /Vn===void 0&&\(Vn=\(async\(\)=>\{let o=await n\.getRuntime\(\),s=await n\.getQueryEngineWasmModule\(\);if\(s==null\)throw new M\("The loaded wasm module was unexpectedly `undefined` or `null` once loaded",e\);let a=\{"\.\/query_engine_bg\.js":o\},f=new WebAssembly\.Instance\(s,a\),v=f\.exports\.__wbindgen_start;return o\.__wbg_set_wasm\(f\.exports\),v\(\),o\.QueryEngine\}\)\(\)\);let i=await Vn;/;

const replacement =
  'if(Vn===void 0){let o=await n.getRuntime(),s=await n.getQueryEngineWasmModule();if(s==null)throw new M("The loaded wasm module was unexpectedly `undefined` or `null` once loaded",e);let a={"./query_engine_bg.js":o},f=new WebAssembly.Instance(s,a),v=f.exports.__wbindgen_start;o.__wbg_set_wasm(f.exports);v();Vn=o.QueryEngine}let i=Vn;';

for (const filePath of runtimeFiles) {
  if (!fs.existsSync(filePath)) continue;
  const content = fs.readFileSync(filePath, "utf8");
  if (content.includes("Vn=o.QueryEngine}let i=Vn;")) {
    console.log(`[patch-prisma-cf] Already patched ${path.basename(filePath)}`);
    continue;
  }
  if (!targetPattern.test(content)) {
    console.warn(`[patch-prisma-cf] Pattern not found in ${path.basename(filePath)} — skipping`);
    continue;
  }
  const updated = content.replace(targetPattern, replacement);
  fs.writeFileSync(filePath, updated, "utf8");
  console.log(`[patch-prisma-cf] Patched ${path.basename(filePath)}`);
}
