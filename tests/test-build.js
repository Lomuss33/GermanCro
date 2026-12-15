import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { repoRoot } from "../scripts/shared-utils.js";

const root=path.join(repoRoot,"build");
const html=await fs.readFile(path.join(root,"index.html"),"utf8");
const scripts=[...html.matchAll(/<script type="module" src="([^"]+)"/g)];
const styles=[...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)];
assert.equal(scripts.length,1);
assert.equal(styles.length,1);
for(const [,file] of [...scripts,...styles]) {
  assert.match(file,/^static\/.+-[A-Z0-9]{8}\.(js|css)$/);
  const source=await fs.readFile(path.join(root,file),"utf8");
  assert.ok(source.length > 1000);
  if(file.endsWith(".css")) {
    assert.doesNotMatch(source,/@import\s/);
    assert.match(source,/#factsContent\s+\.facts-notable-people-groups\s*>\s*\.facts-people-engineering\s*\{/,
      "Production CSS must include the final people-directory overrides");
  }
}
for(const file of ["cards.json","cards.user.json","locales.json","germany-facts.json","europe-facts.json","asia-facts.json","africa-facts.json","americas-facts.json","world-facts.json","api/capabilities"]) {
  assert.equal(await fs.readFile(path.join(root,file),"utf8"),await fs.readFile(path.join(repoRoot,file),"utf8"));
}
for(const file of ["manifest.webmanifest","sw.js","assets/icons/icon-192.png","assets/icons/icon-512.png",".well-known/assetlinks.json"]) {
  await fs.stat(path.join(root,file));
}
const manifest=JSON.parse(await fs.readFile(path.join(root,"manifest.webmanifest"),"utf8"));
assert.equal(manifest.start_url,"./");
assert.equal(manifest.display,"standalone");
const assetLinks=JSON.parse(await fs.readFile(path.join(root,".well-known/assetlinks.json"),"utf8"));
assert.ok(Array.isArray(assetLinks));
assert.deepEqual(assetLinks,JSON.parse(await fs.readFile(path.join(repoRoot,".well-known/assetlinks.json"),"utf8")));
const pagesWorkflow=await fs.readFile(path.join(repoRoot,".github/workflows/pages.yml"),"utf8");
assert.match(pagesWorkflow,/actions\/upload-pages-artifact@v5/);
assert.match(pagesWorkflow,/include-hidden-files:\s*true/);
const staticCapabilities=JSON.parse(await fs.readFile(path.join(root,"api","capabilities"),"utf8"));
assert.equal(staticCapabilities.persistentSave,false);
const meta=JSON.parse(await fs.readFile(path.join(root,"meta.json"),"utf8"));
const sourceBytes=Object.entries(meta.inputs).filter(([file])=>file.split("?")[0].endsWith(".js")).reduce((sum,[,info])=>sum+info.bytes,0);
const outputBytes=Object.entries(meta.outputs).filter(([file])=>file.endsWith(".js")).reduce((sum,[,info])=>sum+info.bytes,0);
assert.ok(outputBytes < sourceBytes,"Production JavaScript should be smaller than source modules");
console.log(`Build verified: one JS entry, one bundled stylesheet; JS ${(100*(1-outputBytes/sourceBytes)).toFixed(0)}% smaller than unbundled source.`);

// The bundle must cascade like the development page: the same stylesheets
// in the same order (index.html's links and their @imports, flattened).
async function flattenCss(file, seen = []) {
  const source = await fs.readFile(file, "utf8");
  for (const [, target] of source.matchAll(/@import\s+(?:url\()?["']([^"'?]+)[^"']*["']\)?/g)) {
    await flattenCss(path.resolve(path.dirname(file), target), seen);
  }
  const ownRules = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@import[^;]+;/g, "").trim();
  if (ownRules) {
    seen.push(path.relative(repoRoot, file));
  }
  return seen;
}
const devHtml = await fs.readFile(path.join(repoRoot, "index.html"), "utf8");
const devOrder = [];
for (const [, href] of devHtml.matchAll(/<link rel="stylesheet" href="([^"?]+)[^"]*">/g)) {
  await flattenCss(path.join(repoRoot, href), devOrder);
}
const buildOrder = await flattenCss(path.join(repoRoot, "src/styles/index.css"));
assert.deepEqual(buildOrder, devOrder, "src/styles/index.css must list the stylesheets in the order the page loads them");

