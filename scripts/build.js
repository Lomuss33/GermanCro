import fs from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";
import { repoRoot } from "./shared-utils.js";

// A separate output directory preserves the historical, hand-edited dist snapshot.
export const outputRoot = path.join(repoRoot, "build");
const staticOutputRoot = path.join(outputRoot, "static");
if (path.relative(repoRoot, staticOutputRoot) !== path.join("build", "static")) {
  throw new Error("Unexpected static build target");
}
try {
  if ((await fs.lstat(outputRoot)).isSymbolicLink()) {
    throw new Error("Refusing to write through a symlinked build directory");
  }
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
try {
  if ((await fs.lstat(staticOutputRoot)).isSymbolicLink()) {
    throw new Error("Refusing to replace a symlinked static build target");
  }
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
// This directory contains only generated, content-hashed assets. Remove stale versions.
await fs.rm(staticOutputRoot, { recursive: true, force: true });
const result = await build({
  absWorkingDir: repoRoot,
  entryPoints: { app: "app.js", styles: "src/styles/index.css" },
  outdir: "build/static",
  entryNames: "[name]-[hash]",
  chunkNames: "chunks/[name]-[hash]",
  bundle: true,
  loader: { ".svg": "dataurl" },
  splitting: true,
  format: "esm",
  target: ["es2022"],
  minify: true,
  sourcemap: "external",
  metafile: true,
  legalComments: "eof",
});
const entry = name => Object.entries(result.metafile.outputs).find(([, value]) => value.entryPoint === name)?.[0];
const script = entry("app.js");
const css = entry("src/styles/index.css");
if (!script || !css) throw new Error("Build did not produce both entry points");
const relative = file => path.relative(outputRoot, path.resolve(repoRoot, file)).replaceAll("\\", "/");
// The parts every page needs are named up front, so that the browser fetches
// them together with the entry instead of finding them one after the other.
const sharedParts = new Set();
(function collect(file) {
  for (const { path: part, kind } of result.metafile.outputs[file].imports) {
    if (kind === "import-statement" && !sharedParts.has(part)) {
      sharedParts.add(part);
      collect(part);
    }
  }
}(script));
const preloads = [...sharedParts].map((part) => `<link rel="modulepreload" href="${relative(part)}">\n`).join("");
let isStyleSet = false;
const html = (await fs.readFile(path.join(repoRoot, "index.html"), "utf8"))
  // One file takes the place of the ordered stylesheets, right after the loader.
  .replace(/<link rel="stylesheet"[^>]+>\n?/g, () => {
    if (isStyleSet) return "";
    isStyleSet = true;
    return `<link rel="stylesheet" href="${relative(css)}">\n`;
  })
  .replace("</head>", `${preloads}</head>`)
  .replace(/(<script type="module" src=")[^"]+"/, `$1${relative(script)}"`);
await fs.writeFile(path.join(outputRoot, "index.html"), html);
for (const file of ["cards.json", "cards.user.json", "locales.json", "germany-facts.json", "europe-facts.json", "asia-facts.json", "africa-facts.json", "americas-facts.json", "world-facts.json", "logo.svg", "manifest.webmanifest", "sw.js", "CNAME", "robots.txt", "sitemap.xml"]) {
  await fs.copyFile(path.join(repoRoot, file), path.join(outputRoot, file));
}
await fs.cp(path.join(repoRoot, "assets"), path.join(outputRoot, "assets"), { recursive: true });
await fs.cp(path.join(repoRoot, ".well-known"), path.join(outputRoot, ".well-known"), { recursive: true });
await fs.cp(path.join(repoRoot, "api"), path.join(outputRoot, "api"), { recursive: true });
await fs.writeFile(path.join(outputRoot, "meta.json"), JSON.stringify(result.metafile, null, 2));
for (const file of [script, css]) {
  const data = await fs.readFile(path.join(repoRoot, file));
  console.log(`${relative(file)}: ${(data.length / 1024).toFixed(1)} KiB (${(gzipSync(data).length / 1024).toFixed(1)} KiB gzip)`);
}
console.log("Production site ready in build/ (source maps included, historical dist/ unchanged).");
