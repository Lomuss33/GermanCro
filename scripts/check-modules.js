import fs from "node:fs/promises";
import path from "node:path";
import { parse } from "acorn";
import { analyze } from "eslint-scope";
import { transform, build } from "esbuild";
import { repoRoot } from "./shared-utils.js";

const globals = new Set([
  "window", "document", "navigator", "localStorage", "sessionStorage", "fetch", "AbortController",
  "Array", "Boolean", "Object", "String", "Number", "Math", "Map", "Set", "WeakMap", "WeakSet",
  "Promise", "Date", "JSON", "Uint32Array", "globalThis", "undefined", "requestAnimationFrame",
  "cancelAnimationFrame", "encodeURIComponent", "decodeURIComponent", "setTimeout", "clearTimeout",
  "setInterval", "clearInterval", "performance", "console", "Element", "Event", "ResizeObserver",
  "Blob", "URL", "TextEncoder", "Intl", "RegExp", "Error", "RangeError", "Infinity", "NaN", "parseFloat", "parseInt",
  "HTMLElement", "HTMLInputElement", "HTMLTextAreaElement", "HTMLDialogElement", "CustomEvent", "Node", "getComputedStyle",
]);
async function walk(directory) {
  const files = [];
  for (const item of await fs.readdir(path.join(repoRoot, directory), { withFileTypes: true })) {
    const file = `${directory}/${item.name}`;
    if (item.isDirectory()) files.push(...await walk(file));
    else files.push(file);
  }
  return files;
}
const files = await walk("src");
// "x.js" and "x.js?v=1" are two modules to the browser and the bundler: the
// file would run twice, with separate state. Every file has one spelling.
const spellings = new Map();
for (const file of files) {
  const source = await fs.readFile(path.join(repoRoot, file), "utf8");
  if (file.endsWith(".js")) {
    const ast = parse(source, { ecmaVersion: "latest", sourceType: "module", ranges: true });
    for (const { type, source: from } of ast.body) {
      if (!from || !/^(Import|Export)/.test(type) || !from.value.startsWith(".")) continue;
      const [target, query = ""] = from.value.split("?");
      const module = path.posix.join(path.posix.dirname(file), target);
      if ((spellings.get(module) ?? query) !== query) throw new Error(`${file}: ${module} is imported both with and without the same ?v= pin`);
      spellings.set(module, query);
    }
    const scope = analyze(ast, { ecmaVersion: 2024, sourceType: "module" });
    const unresolved = [...new Set(scope.globalScope.through.map(ref => ref.identifier.name))].filter(name => !globals.has(name));
    if (unresolved.length) throw new Error(`${file}: unresolved references: ${unresolved.join(", ")}`);
  } else if (file.endsWith(".css")) {
    const result = await transform(source, { loader: "css", logLevel: "silent" });
    if (result.warnings.length) throw new Error(`${file}: ${result.warnings.map(w => w.text).join(", ")}`);
  }
}
await build({ absWorkingDir: repoRoot, entryPoints: ["app.js", "src/styles/index.css"], outdir: "build/check", bundle: true, loader: { ".svg": "dataurl" }, write: false, logLevel: "silent" });
console.log(`Module boundaries, imports and stylesheet syntax passed (${files.length} source files).`);
