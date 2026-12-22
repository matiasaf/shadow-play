import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('restrict new local branches across worktrees', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'shadowplay-branches-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  function run(command, args, reject = false) {
    const result = spawnSync(command, args, {
      cwd, encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' },
    });
    if (reject) {
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /Cannot create/);
    } else assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  }
  const git = (...args) => run('git', args);
  git('init', '-b', 'main');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.org');
  git('commit', '--allow-empty', '-m', 'Initial');
  git('branch', 'codex/legacy');
  const install = () => run(process.execPath, [join(import.meta.dirname, 'install-branch-hook.mjs')]);
  install();
  install();
  for (const prefix of ['feat', 'bugs', 'film', 'fix', 'chore', 'docs']) git('branch', prefix + '/topic');
  run('git', ['worktree', 'add', '-b', 'codex/topic', 'bad'], true);
  run('git', ['switch', '-c', 'topic'], true);
  git('worktree', 'add', '-b', 'feat/new', 'good');
  run('git', ['-C', 'good', 'branch', 'other/topic'], true);
  assert.equal(git('branch', '--list', 'codex/topic', 'topic', 'other/topic'), '');
  git('switch', 'codex/legacy');
  git('commit', '--allow-empty', '-m', 'Update');
  git('tag', 'v1');
  git('update-ref', 'refs/remotes/origin/codex/topic', 'HEAD');
  git('switch', 'main');
  git('branch', '-D', 'codex/legacy');
});
