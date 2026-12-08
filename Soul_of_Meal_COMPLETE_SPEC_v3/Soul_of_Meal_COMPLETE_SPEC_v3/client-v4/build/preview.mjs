import { spawnSync } from 'node:child_process';

const remake = new URL('../', import.meta.url);
const client = new URL('../../client/', import.meta.url);
const env = { ...process.env, VITE_STRATEGY_PREVIEW: '1' };

for (const [cwd, settings] of [[remake, env], [client, { ...env, SOM_STRATEGY_PREVIEW: '1' }]]) {
  const result = spawnSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], {
    cwd, stdio: 'inherit', env: settings,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
