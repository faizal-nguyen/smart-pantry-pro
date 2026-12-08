import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * V11-06 E7: /confidentialite imports docs/PRIVACY-POLICY.md at build time, so the file must reach
 * Vercel. .vercelignore excludes documentation; gitignore rules cannot re-include a file whose folder
 * is excluded, hence `docs/*` (its content) rather than `docs/`, and the negation after every rule
 * that would match the file.
 */
test('.vercelignore keeps the privacy policy that the build imports', () => {
  const rules = readFileSync(join(__dirname, '../../../../.vercelignore'), 'utf8')
    .split('\n').map(line => line.trim()).filter(line => line && !line.startsWith('#'));
  expect(rules).not.toContain('docs/');
  expect(rules).not.toContain('/docs/');
  const keep = rules.lastIndexOf('!docs/PRIVACY-POLICY.md');
  expect(keep).toBeGreaterThan(-1);
  const excluding = ['docs/*', '/docs/*', '*.md', 'PRIVACY-POLICY.md', 'docs/PRIVACY-POLICY.md'];
  expect(rules.slice(keep + 1).filter(rule => excluding.includes(rule))).toEqual([]);
});

/**
 * Refonte 2026-12-08: Vercel's install command runs scripts/motion-npm-auth.sh (the private Motion+
 * registry token). .vercelignore excludes `scripts/*`, so every script the install or build commands
 * run must be re-included after that rule, or the deployment stops with « No such file ».
 */
test('.vercelignore keeps every script that vercel.json runs', () => {
  const root = join(__dirname, '../../../..');
  const rules = readFileSync(join(root, '.vercelignore'), 'utf8')
    .split('\n').map(line => line.trim()).filter(line => line && !line.startsWith('#'));
  const config = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')) as Record<string, unknown>;
  const commands = [config.installCommand, config.buildCommand].filter((command): command is string => typeof command === 'string');
  const scripts = commands.flatMap(command => command.match(/scripts\/[\w.-]+/g) ?? []);
  expect(scripts).toContain('scripts/motion-npm-auth.sh');
  const excludeAll = rules.lastIndexOf('scripts/*');
  for (const script of scripts) {
    expect(rules.lastIndexOf(`!${script}`)).toBeGreaterThan(excludeAll);
  }
});
