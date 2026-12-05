import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const authored = readdirSync('assets/mii').filter(file => file.endsWith('.js'));
for (const file of [...authored.map(file => 'assets/mii/' + file), 'scripts/build_mii.mjs', 'scripts/check_mii_scripts.mjs', 'assets/site.js']) {
  const check = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  if (check.status !== 0) process.exit(check.status ?? 1);
}
console.log('JavaScript syntax checks passed.');
