// Build a fully self-contained CursedKingdom.html (works from file://, offline).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const threeSrc = readFileSync(join(root, "vendor/three.module.js"), "utf8");
const gameSrc = readFileSync(join(root, "game.js"), "utf8");
const html = readFileSync(join(root, "index.html"), "utf8");

// three.module.js has exactly one trailing `export { ... };` block —
// turn it into a local object and wrap everything in an IIFE for isolation.
const idx = threeSrc.lastIndexOf("export {");
if (idx === -1) throw new Error("unexpected three.js build format: no export block");
const exportBlock = threeSrc.slice(idx);
const names = exportBlock
  .slice(exportBlock.indexOf("{") + 1, exportBlock.lastIndexOf("}"))
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
if (names.length < 300) throw new Error("export parse suspicious: " + names.length);

const threeWrapped =
  "(() => {\n" +
  threeSrc.slice(0, idx) +
  threeSrc.slice(idx).replace("export {", "const __THREE_EXPORTS = {") +
  "\nreturn __THREE_EXPORTS;\n})()";

// game.js: drop the vendor import — THREE becomes the wrapper's result.
const gameClean = gameSrc.replace(
  /^import \* as THREE from "\.\/vendor\/three\.module\.js";\n/m,
  ""
);
if (gameClean === gameSrc) throw new Error("import line not found in game.js");

// safety: every THREE.X used by the game must exist in the export map
const used = new Set([...gameClean.matchAll(/THREE\.([A-Za-z_$][\w$]*)/g)].map((m) => m[1]));
const exported = new Set(names);
const missing = [...used].filter((n) => !exported.has(n));
if (missing.length) throw new Error("missing THREE exports: " + missing.join(", "));
console.log(`ok: ${used.size} THREE.* symbols used, all ${exported.size} exports available`);

const inline =
  `<script type="module">\nconst THREE = ${threeWrapped};\n${gameClean}\n</script>`;
const out = html.replace(
  '<script type="module" src="game.js"></script>',
  inline
);
if (out === html) throw new Error("script tag not found in index.html");
writeFileSync(join(root, "CursedKingdom.html"), out);
console.log(`wrote CursedKingdom.html (${(out.length / 1e6).toFixed(2)} MB)`);

// emit the combined JS for a syntax check
writeFileSync(join(root, ".check.mjs"), `const THREE = ${threeWrapped};\n${gameClean}`);
console.log("wrote .check.mjs for syntax validation");
