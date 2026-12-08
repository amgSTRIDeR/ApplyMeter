// Finalizes dist/applymeter/browser as a loadable extension:
// - takes the version from package.json,
// - checks that every file referenced by manifest.json exists,
// - rejects remote code/resources, which the Chrome Web Store forbids.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
export const distDir = join(root, 'dist/applymeter/browser');

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const manifestPath = join(distDir, 'manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const problems = [];

if (!/^\d+(\.\d+){0,3}$/.test(pkg.version)) {
  problems.push(`package.json version "${pkg.version}" is not a valid extension version.`);
}
manifest.version = pkg.version;
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

const referenced = [
  ...Object.values(manifest.icons ?? {}),
  ...Object.values(manifest.action?.default_icon ?? {}),
  manifest.action?.default_popup,
  manifest.background?.service_worker,
].filter(Boolean);

for (const file of referenced) {
  if (!existsSync(join(distDir, file))) {
    problems.push(`manifest.json references missing file "${file}".`);
  }
}

const remote = /<(script|link)[^>]+(src|href)=["']https?:/i;
for (const file of readdirSync(distDir).filter((name) => name.endsWith('.html'))) {
  if (remote.test(readFileSync(join(distDir, file), 'utf8'))) {
    problems.push(`${file} loads a remote script or stylesheet.`);
  }
}

if (problems.length) {
  console.error(problems.map((problem) => `✘ ${problem}`).join('\n'));
  process.exit(1);
}

console.log(`✔ Extension ${manifest.name} ${manifest.version} is ready in ${distDir}`);
