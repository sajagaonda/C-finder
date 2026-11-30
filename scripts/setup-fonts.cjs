const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'public', 'fonts');
fs.mkdirSync(dir, { recursive: true });
const valid = b => b.length > 100000 && b.subarray(0,4).toString() === 'OTTO';
async function main() {
  for (const name of ['Pretendard-Regular.otf', 'Pretendard-Bold.otf']) {
    const dest = path.join(dir, name);
    if (fs.existsSync(dest) && valid(fs.readFileSync(dest))) continue;
    const local = path.join(root, 'node_modules', 'pretendard', 'dist', 'public', 'static', name);
    if (fs.existsSync(local) && valid(fs.readFileSync(local))) {
      fs.copyFileSync(local, dest); continue;
    }
    const urls = [
      `https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/public/static/${name}`,
      `https://raw.githubusercontent.com/orioncactus/pretendard/v1.3.9/dist/public/static/${name}`,
      `https://raw.githubusercontent.com/orioncactus/pretendard/v1.3.9/packages/pretendard/dist/public/static/${name}`
    ];
    let done = false;
    for (const url of urls) {
      try {
        const res = await fetch(url, {signal: AbortSignal.timeout(30000)});
        if (!res.ok) continue;
        const b = Buffer.from(await res.arrayBuffer());
        if (!valid(b)) continue;
        fs.writeFileSync(dest, b); done = true; break;
      } catch (e) { console.warn(e.message); }
    }
    if (!done) throw new Error(`Cannot prepare ${name}. Check network access to the official Pretendard distribution.`);
  }
  const license = path.join(root, 'node_modules', 'pretendard', 'LICENSE');
  if (fs.existsSync(license)) fs.copyFileSync(license, path.join(dir, 'LICENSE-Pretendard.txt'));
  console.log('Pretendard fonts ready.');
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
