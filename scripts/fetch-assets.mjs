// Downloads the CC0 textures listed in assets.json into public/media/ before a build,
// and copies the committed character model there. A failed download is not fatal: the game then uses its own drawn
// textures and figure. Licences: ASSET_LICENSES.md.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const manifestText = readFileSync(new URL('./assets.json', import.meta.url), 'utf8');
const manifest = JSON.parse(manifestText);
const out = fileURLToPath(new URL('../public/media/', import.meta.url));
const stamp = createHash('sha256').update(manifestText).digest('hex');
const SOURCES = { diff: ['diff', 'diffuse', 'col'], nor: ['nor_gl'], arm: ['arm'] };
const AGENT = 'west-up-village-simulator (github.com/adityapro875506-hue/west-up-village-simulator)';
const sha = (buffer) => createHash('sha256').update(buffer).digest('hex');

async function download(url) {
  const response = await fetch(url, { headers: { 'User-Agent': AGENT }, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

/** ImageMagick is optional; without it the original file is served at both sizes. */
function convert(args) {
  try {
    return execFileSync('convert', args, { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  } catch {
    return null;
  }
}

async function textureSet(key, { ids, neutral }) {
  for (const id of ids) {
    try {
      const maps = {};
      for (const [map, names] of Object.entries(SOURCES)) {
        let failure;
        for (const name of names) {
          try {
            maps[map] = await download(`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/${id}/${id}_${name}_1k.jpg`);
            break;
          } catch (error) {
            failure = error;
          }
        }
        if (!maps[map]) throw failure;
      }
      for (const [map, buffer] of Object.entries(maps)) {
        const source = `${out}textures/${key}_${map}.src.jpg`;
        writeFileSync(source, buffer);
        let grade = [];
        if (neutral && map === 'diff') {
          // Greyscale with a light average, so vertex colours can paint the wall.
          const mean = Number(convert([source, '-colorspace', 'Gray', '-format', '%[fx:mean]', 'info:']));
          if (mean > 0) grade = ['-colorspace', 'Gray', '-evaluate', 'multiply', String(0.93 / mean), '-colorspace', 'sRGB', '-type', 'TrueColor'];
        }
        for (const size of [1024, 512]) {
          const target = `${out}textures/${key}_${map}_${size}.jpg`;
          if (convert([source, ...grade, '-resize', `${size}x${size}`, '-quality', '80', target]) === null) {
            writeFileSync(target, buffer);
          }
        }
        rmSync(source);
      }
      return id;
    } catch {
      // Try the next candidate.
    }
  }
  return null;
}

function describeGlb(buffer) {
  const length = buffer.readUInt32LE(12);
  const json = JSON.parse(buffer.subarray(20, 20 + length).toString('utf8'));
  return {
    animations: (json.animations ?? []).map((clip) => clip.name),
    materials: (json.materials ?? []).map((material) => material.name),
    skins: (json.skins ?? []).length,
    requires: json.extensionsRequired ?? [],
  };
}

const indexFile = `${out}index.json`;
if (existsSync(indexFile) && JSON.parse(readFileSync(indexFile, 'utf8')).stamp === stamp) {
  console.log('Assets already present.');
  process.exit(0);
}
mkdirSync(`${out}textures`, { recursive: true });
mkdirSync(`${out}models`, { recursive: true });
const index = { stamp, textures: {}, models: {}, animations: {} };
const notes = [];
const problems = [];

await Promise.all(
  Object.entries(manifest.textures).map(async ([key, spec]) => {
    const id = await textureSet(key, spec);
    if (id) index.textures[key] = id;
    else problems.push(`texture ${key}`);
  }),
);
for (const [key, spec] of Object.entries(manifest.models)) {
  try {
    const buffer = spec.file
      ? readFileSync(new URL(`../${spec.file}`, import.meta.url))
      : await download(spec.url);
    if (buffer.toString('ascii', 0, 4) !== 'glTF') throw new Error('not a GLB file');
    const digest = sha(buffer);
    if (spec.sha256 && spec.sha256 !== digest) throw new Error(`checksum ${digest} differs from the pinned one`);
    writeFileSync(`${out}models/${key}.glb`, buffer);
    index.models[key] = `models/${key}.glb`;
    if (spec.animations) {
      copyFileSync(new URL(`../${spec.animations}`, import.meta.url), `${out}models/${key}.anims.json`);
      index.animations[key] = `models/${key}.anims.json`;
    }
    notes.push(`${key} sha256=${digest} ${JSON.stringify(describeGlb(buffer))}`);
  } catch (error) {
    problems.push(`model ${key}: ${error.message}`);
  }
}
// An incomplete set keeps no stamp, so the next build tries again.
if (problems.length) index.stamp = null;
writeFileSync(indexFile, JSON.stringify(index));

const summary = `${Object.entries(index.textures).map(([k, v]) => `${k}=${v}`).join(' ')} ${notes.join(' ')}`;
console.log(`::notice title=Assets::${summary.slice(0, 3500)}`);
if (problems.length) console.log(`::warning title=Assets missing::${problems.join(', ')}`);
