import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

let failures = 0;
function ok(msg) { console.log(`[OK]   ${msg}`); }
function fail(msg) { console.error(`[FAIL] ${msg}`); failures++; }

const htmlPath = path.join(ROOT, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

// 1. Verify all linked stylesheets and scripts in index.html exist
const cssRefs = [...html.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)].map(m => m[1]);
const jsRefs = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);

if (cssRefs.length === 0) fail('No stylesheets found in index.html');
if (jsRefs.length === 0) fail('No scripts found in index.html');

for (const ref of [...cssRefs, ...jsRefs]) {
  const full = path.join(ROOT, ref);
  if (!fs.existsSync(full)) fail(`Missing referenced file: ${ref}`);
}
ok(`Verified ${cssRefs.length} CSS and ${jsRefs.length} JS references in index.html`);

// 2. Verify zero leftover embedded Base64 data URIs
const checkNoBase64 = (relFiles) => {
  const hits = [];
  for (const rel of relFiles) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    if (/data:(image|audio)\/[^;]+;base64,/.test(content)) hits.push(rel);
  }
  return hits;
};
const b64Hits = checkNoBase64(['index.html', ...cssRefs, ...jsRefs]);
if (b64Hits.length > 0) fail(`Leftover Base64 data URIs in: ${b64Hits.join(', ')}`);
else ok('Zero embedded Base64 data URIs across HTML, CSS, and JS');

// 3. Verify all assets referenced in HTML, styles/assets.css, and assetManifest.js exist on disk
const assetRefs = new Set();
for (const m of html.matchAll(/(?:src|href)="(assets\/[^"]+)"/g)) assetRefs.add(m[1]);

const assetsCss = fs.readFileSync(path.join(ROOT, 'styles/assets.css'), 'utf8');
for (const m of assetsCss.matchAll(/url\("\.\.\/(assets\/[^"]+)"\)/g)) assetRefs.add(m[1]);

const manifestSrc = fs.readFileSync(path.join(ROOT, 'src/core/assetManifest.js'), 'utf8');
const manifestKeys = new Set();
for (const m of manifestSrc.matchAll(/^\s*"([^"]+)":\s*"(assets\/[^"]+)"/gm)) {
  manifestKeys.add(m[1]);
  assetRefs.add(m[2]);
}

let missingAssets = 0;
for (const rel of assetRefs) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full) || fs.statSync(full).size === 0) {
    fail(`Missing or empty asset file: ${rel}`);
    missingAssets++;
  }
}
if (missingAssets === 0) ok(`All ${assetRefs.size} referenced static asset files exist and are non-empty`);

// 4. Verify every window.__A['...'] reference in src/ exists in assetManifest.js
const missingKeys = new Set();
for (const rel of jsRefs) {
  const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  for (const m of code.matchAll(/window\.__A\[["']([^"']+)["']\]/g)) {
    if (!manifestKeys.has(m[1])) missingKeys.add(`${rel} -> ${m[1]}`);
  }
}
if (missingKeys.size > 0) fail(`Missing window.__A keys: ${[...missingKeys].join(', ')}`);
else ok(`All window.__A key references resolve against ${manifestKeys.size} manifest entries`);

// 5. Verify CSS brace balance and fixed --font-ui token
let cssBalanced = true;
for (const rel of cssRefs) {
  const content = fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  let depth = 0;
  for (const ch of content) {
    if (ch === '{') depth++;
    else if (ch === '}') depth--;
    if (depth < 0) { cssBalanced = false; fail(`Negative CSS brace depth in ${rel}`); break; }
  }
  if (depth !== 0) { cssBalanced = false; fail(`Unclosed CSS braces in ${rel} (depth=${depth})`); }
}
if (cssBalanced) ok('All CSS stylesheets have balanced braces');

const baseCss = fs.readFileSync(path.join(ROOT, 'styles/base.css'), 'utf8');
if (!/--font-ui\s*:/.test(baseCss)) fail('--font-ui token missing in styles/base.css');
else ok('--font-ui CSS token defined in styles/base.css');

// 6. Verify standalone JS syntax and combined global-script-scope compilation
let combined = '';
let syntaxFailed = false;
for (const rel of jsRefs) {
  const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  try {
    new Function(code);
  } catch (err) {
    fail(`Standalone syntax error in ${rel}: ${err.message}`);
    syntaxFailed = true;
  }
  // Strip file-level 'use strict'; before concatenating into one script scope check
  combined += `\n/* === ${rel} === */\n` + code.replace(/^'use strict';\r?\n/m, '');
}
if (!syntaxFailed) {
  try {
    new Function(`'use strict';\n${combined}`);
    ok(`Combined global-scope syntax & redeclaration check passed across all ${jsRefs.length} scripts`);
  } catch (err) {
    fail(`Combined script scope error: ${err.message}`);
  }
}

// 7. Verify every hero skill ID in src/data/hero*.js has either a custom handler or a valid template
const heroDataFiles = jsRefs.filter(r => /^src\/data\/hero[^/]*\.js$/.test(r));
const heroesSrc = heroDataFiles.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
const skillEntries = [...heroesSrc.matchAll(/\{\s*id:\s*'([^']+)'([^\n]*)\bcd:/g)].map(m => {
  const tplMatch = m[2].match(/template:\s*'([^']+)'/);
  return { id: m[1], template: tplMatch ? tplMatch[1] : null };
});
// Match template key even when declared after cd: on the same line
const skillLines = [...heroesSrc.matchAll(/\{\s*id:\s*'([^']+)'([^\n]+)\}/g)]
  .filter(m => /\bcd:\s*\d/.test(m[2]))
  .map(m => {
    const tplMatch = m[2].match(/\btemplate:\s*'([^']+)'/);
    return { id: m[1], template: tplMatch ? tplMatch[1] : null };
  });
const checkedSkills = skillLines.length >= skillEntries.length ? skillLines : skillEntries;
const templatesSrc = fs.readFileSync(path.join(ROOT, 'src/engine/skills/templates.js'), 'utf8');
const registeredTemplates = new Set(
  [...templatesSrc.matchAll(/^\s*([a-z0-9_]+)\s*\(stats,\s*sk\)\s*\{/gm)].map(m => m[1])
);
const skillFiles = jsRefs.filter(r => r.startsWith('src/engine/skills/') && !r.endsWith('/index.js') && !r.endsWith('/templates.js'));
const registeredSkillIds = new Set();
const registeredEntryIds = new Set();
for (const sf of skillFiles) {
  const sCode = fs.readFileSync(path.join(ROOT, sf), 'utf8');
  for (const m of sCode.matchAll(/^\s*([a-z0-9_]+)\s*\(stats(?:,\s*sk)?\)\s*\{/gm)) {
    registeredSkillIds.add(m[1]);
  }
  for (const m of sCode.matchAll(/^\s*([a-z0-9_]+)\s*\(hero,\s*stats\)\s*\{/gm)) {
    registeredEntryIds.add(m[1]);
  }
}
const missingSkillHandlers = checkedSkills
  .filter(e => !registeredSkillIds.has(e.id) && !(e.template && registeredTemplates.has(e.template)))
  .map(e => e.template ? `${e.id} (unknown template ${e.template})` : e.id);
if (missingSkillHandlers.length > 0) {
  fail(`Unregistered hero skill IDs: ${missingSkillHandlers.join(', ')}`);
} else {
  ok(`All ${checkedSkills.length} hero skills resolve across ${skillFiles.length} hero modules and ${registeredTemplates.size} skill templates`);
}

const entryMatches = [...heroesSrc.matchAll(/entryKind:\s*'([^']+)'([^\n]*\n[^\n]*)/g)];
const missingEntries = entryMatches
  .filter(m => {
    const k = m[1];
    const hasSpec = /\bentrySpec\s*:/.test(m[2]);
    return k !== 'smoke_nova' && !registeredEntryIds.has(k) && !hasSpec;
  })
  .map(m => m[1]);
if (missingEntries.length > 0) {
  fail(`Unregistered hero entryKind handlers: ${missingEntries.join(', ')}`);
} else {
  ok(`All ${entryMatches.length} hero Tag-In entry handlers/specs verified`);
}

// 9. Verify every hero in HERO_ROSTER has a permanent signature floor circle registered & preloaded
const rendererSrc = fs.readFileSync(path.join(ROOT, 'src/engine/renderer.js'), 'utf8');
const loaderSrc = fs.readFileSync(path.join(ROOT, 'src/core/assetLoader.js'), 'utf8');
const circleBlockMatch = rendererSrc.match(/const HERO_FLOOR_CIRCLE_CFG\s*=\s*\{([\s\S]*?)\n\};/);
const circleCfgEntries = new Map();
if (circleBlockMatch) {
  for (const m of circleBlockMatch[1].matchAll(/([a-z0-9_]+)\s*:\s*\{[^}]*imgKey:\s*'([^']+)'/g)) {
    circleCfgEntries.set(m[1], m[2]);
  }
}
const rosterStartIdx = heroesSrc.indexOf('const HERO_ROSTER');
const rosterSrc = rosterStartIdx >= 0 ? heroesSrc.slice(rosterStartIdx) : heroesSrc;
const heroIds = [...rosterSrc.matchAll(/^\s{4}id:\s*'([^']+)'/gm)].map(m => m[1]);
const missingCircles = [];
const missingCircleAssets = [];
for (const hid of heroIds) {
  let imgKey = circleCfgEntries.get(hid);
  if (!imgKey) {
    const inlineRe = new RegExp(`id:\\s*'${hid}'[\\s\\S]{0,1600}?floorCircle:\\s*\\{[^}]*imgKey:\\s*'([^']+)'`);
    const im = heroesSrc.match(inlineRe);
    if (im) imgKey = im[1];
  }
  if (!imgKey) {
    missingCircles.push(hid);
  } else if (!new RegExp(`\\b${imgKey}\\s*:`).test(loaderSrc)) {
    missingCircleAssets.push(`${hid} (${imgKey})`);
  }
}
if (missingCircles.length > 0) {
  fail(`Heroes missing permanent floor circle in HERO_FLOOR_CIRCLE_CFG/floorCircle: ${missingCircles.join(', ')}`);
} else if (missingCircleAssets.length > 0) {
  fail(`Hero floor circle imgKey not preloaded in src/core/assetLoader.js: ${missingCircleAssets.join(', ')}`);
} else {
  ok(`All ${heroIds.length} heroes have registered & preloaded permanent signature floor circles`);
}

// 10. Verify every hero in HERO_ROSTER declares explicit 4-frame counts and calibrated arena scaleCfg
const heroBlocks = rosterSrc.split(/\n  \{(?=\n    id:)/).slice(1);
const badScaleHeroes = [];
for (const blk of heroBlocks) {
  const idM = blk.match(/id:\s*'([^']+)'/);
  if (!idM) continue;
  const hid = idM[1];
  const fcM = blk.match(/frameCounts:\s*\{\s*idle:\s*(\d+),\s*run:\s*(\d+),\s*burst:\s*(\d+)\s*\}/);
  const scM = blk.match(/scaleCfg:\s*\{\s*idle:\s*([\d.]+),\s*run:\s*([\d.]+),\s*burst:\s*([\d.]+),\s*footPad:\s*\{\s*idle:\s*\d+,\s*run:\s*\d+,\s*burst:\s*\d+\s*\}\s*\}/);
  if (!fcM || Number(fcM[1]) !== 4 || Number(fcM[2]) !== 4 || Number(fcM[3]) !== 4) {
    badScaleHeroes.push(`${hid} (frameCounts must be 4/4/4)`);
    continue;
  }
  if (!scM) {
    badScaleHeroes.push(`${hid} (missing complete scaleCfg + footPad)`);
    continue;
  }
  const [si, sr, sb] = [Number(scM[1]), Number(scM[2]), Number(scM[3])];
  if (si < 0.54 || si > 0.68 || sr < 0.54 || sr > 0.68 || sb < 0.54 || sb > 0.70) {
    badScaleHeroes.push(`${hid} (scaleCfg out of calibrated range: ${si}/${sr}/${sb})`);
  }
}
if (badScaleHeroes.length > 0) {
  fail(`Hero sprite scale/frame uniformity violation: ${badScaleHeroes.join(', ')}`);
} else {
  ok(`All ${heroIds.length} heroes have calibrated 4-frame scaleCfg & footPad uniformity`);
}

if (failures > 0) {
  console.error(`\nVerification FAILED with ${failures} issue(s).`);
  process.exit(1);
}
console.log('\nALL VERIFICATION CHECKS PASSED.');
