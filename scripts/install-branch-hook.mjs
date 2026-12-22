import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const hooks = git('rev-parse', '--git-path', 'hooks');
const localHooks = join(git('rev-parse', '--git-common-dir'), 'hooks');
const source = new URL('../.githooks/reference-transaction', import.meta.url);
const target = join(localHooks, 'reference-transaction');

if (resolve(hooks) !== resolve(localHooks)) {
  throw new Error('Custom core.hooksPath detected. Integrate .githooks/reference-transaction manually.');
}
mkdirSync(localHooks, { recursive: true });
const hook = readFileSync(source);
try {
  writeFileSync(target, hook, { flag: 'wx', mode: 0o755 });
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  if (!readFileSync(target).equals(hook)) {
    throw new Error(`Existing hook at ${target} differs. Review it before replacing it.`);
  }
}
chmodSync(target, 0o755);
console.log('Shadowplay branch policy installed.');
