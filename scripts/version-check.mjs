// Run: node scripts/version-check.mjs (part of npm run deploy:backend). Rules: docs/tech/RELEASE.md §4.
// Fails when app.json and package.json disagree on the version, when it is not semver, or when something that ships
// changed since the last version bump without a new one.
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Paths whose changes reach users (app, backend, web server, native config). Docs, dev scripts and the graph do not. */
const SHIPS = ['src/', 'convex/', 'assets/', 'modules/', 'public/', 'android/', 'app.json', 'app.config.js', 'google-services.json', 'eas.json', 'package-lock.json', 'metro.config.js', 'Dockerfile',
  // The scripts the Dockerfile runs or copies into the web image.
  'scripts/web-server.mjs', 'scripts/lib/serve.mjs', 'scripts/well-known.mjs'];
export const ships = (path) => SHIPS.some((p) => (p.endsWith('/') ? path.startsWith(p) : path === p));
export const isSemver = (v) => /^\d+\.\d+\.\d+$/.test(v);

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const versionOf = (file, text) => (file === 'app.json' ? JSON.parse(text).expo.version : JSON.parse(text).version);

function main() {
  const app = versionOf('app.json', readFileSync('app.json', 'utf8'));
  const pkg = versionOf('package.json', readFileSync('package.json', 'utf8'));
  if (app !== pkg) return `app.json says ${app}, package.json says ${pkg}: keep them equal.`;
  if (!isSemver(app)) return `version ${app} is not semver (MAJOR.MINOR.PATCH).`;
  // Bumped and not committed yet: this deploy carries the new version.
  if (versionOf('package.json', git('show', 'HEAD:package.json')) !== pkg) return null;
  // The last commit that changed the version, and what shipping files changed since (committed or not).
  const bump = git('log', '-1', '--format=%H', '-G', '"version"', '--', 'package.json');
  const changed = [...new Set([...git('diff', '--name-only', bump).split('\n'), ...git('ls-files', '--others', '--exclude-standard').split('\n')])].filter(ships);
  if (changed.length === 0) return null;
  return `${changed.length} shipping file(s) changed since version ${app} (${bump.slice(0, 7)}), e.g. ${changed.slice(0, 3).join(', ')}.\nBump the version in app.json and package.json (semver, docs/tech/RELEASE.md §4).`;
}

// realpath: from a symlinked checkout argv[1] keeps the link while import.meta.url is resolved.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const error = main();
  if (error) {
    console.error(`version-check: ${error}`);
    process.exit(1);
  }
  console.log('version-check: ok');
}
