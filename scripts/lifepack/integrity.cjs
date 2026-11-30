'use strict';
// Portable source locks: hash sorted repository-relative paths, executable bits and bytes.
// A dependency's source commit locates it; its content hash checks what the build actually uses.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const SOURCE_ROOTS = {
  'lifepack-harbor-steps': ['scripts/lifepack'],
  'pale-runtime': ['runtime', 'package.json', 'LICENSE'],
  'pale-apps': ['apps', 'examples/apps', 'apps.registry.json', 'examples/registry.json'],
};
const IGNORED = new Set(['.git', 'node_modules', '.state', '.artifacts', '.DS_Store', '__pycache__']);
const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

function filesUnder(root, roots = ['.']) {
  const files = [];
  const visit = (relative) => {
    const absolute = path.resolve(root, relative);
    if (absolute !== root && !absolute.startsWith(root + path.sep)) throw new Error(`path outside root: ${relative}`);
    const stat = fs.lstatSync(absolute);
    if (stat.isSymbolicLink()) throw new Error(`symlinks are not supported in locked inputs: ${relative}`);
    if (stat.isDirectory()) {
      for (const name of fs.readdirSync(absolute).sort()) {
        if (!IGNORED.has(name)) visit(path.join(relative, name));
      }
    } else if (stat.isFile()) files.push(path.relative(root, absolute).split(path.sep).join('/'));
    else throw new Error(`unsupported input: ${relative}`);
  };
  root = path.resolve(root);
  for (const entry of roots) visit(entry);
  return [...new Set(files)].sort();
}

function sourceHash(repo, roots) {
  const entries = filesUnder(repo, roots).map((relative) => {
    const file = path.join(repo, relative);
    return [relative, (fs.statSync(file).mode & 0o111) ? 'executable' : 'file', sha256(fs.readFileSync(file))];
  });
  return sha256(JSON.stringify(entries));
}

function packageHashes(root) {
  return Object.fromEntries(filesUnder(root).filter((p) => p !== 'manifest.json')
    .map((p) => [p, sha256(fs.readFileSync(path.join(root, p)))]));
}

function verifyPackageFiles(root, manifest) {
  const actual = packageHashes(root);
  const recorded = manifest.files || {};
  for (const file of new Set([...Object.keys(actual), ...Object.keys(recorded)])) {
    if (!Object.hasOwn(actual, file) || actual[file] !== recorded[file]) {
      throw new Error(`package integrity mismatch: ${file}; refresh the manifest only after reviewing the change`);
    }
  }
  return actual;
}

function verifyDependencies(repo, manifest) {
  const locked = {};
  for (const [id, roots] of Object.entries(SOURCE_ROOTS)) {
    const matches = (manifest.dependencies || []).filter((d) => d.id === id);
    if (matches.length !== 1) throw new Error(`manifest needs exactly one dependency ${id}`);
    const dependency = matches[0];
    if (!/^[a-f0-9]{40}$/.test(dependency.revision || '')) throw new Error(`${id}: revision must be an exact source commit`);
    const snapshot = dependency.content_snapshot;
    if (!snapshot || snapshot.algorithm !== 'sha256' || JSON.stringify(snapshot.roots) !== JSON.stringify(roots)) {
      throw new Error(`${id}: content_snapshot must cover ${roots.join(', ')}`);
    }
    const actual = sourceHash(repo, roots);
    if (snapshot.sha256 !== actual) throw new Error(`${id}: source integrity mismatch; use the pinned source or review and update its lock`);
    locked[id] = { revision: dependency.revision, content_snapshot: snapshot };
  }
  return locked;
}

function verifyTask(taskDir, repo) {
  const root = path.resolve(taskDir, '../..');
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
  if (manifest.format !== 'lifepack' || manifest.format_version !== '1.0') throw new Error('expected a LifePack 1.0 manifest');
  const relative = path.relative(root, taskDir).split(path.sep).join('/');
  const task = (manifest.tasks || []).find((t) => t.id === path.basename(taskDir) && t.path === relative);
  if (!task) throw new Error(`task is not catalogued in the package manifest: ${relative}`);
  for (const id of Object.keys(SOURCE_ROOTS)) {
    if (!(task.dependencies || []).includes(id)) throw new Error(`task must declare dependency ${id}`);
  }
  verifyPackageFiles(root, manifest);
  return { package_id: manifest.package_id, package_version: manifest.package_version,
    manifest_sha256: sha256(fs.readFileSync(path.join(root, 'manifest.json'))), dependencies: verifyDependencies(repo, manifest) };
}

module.exports = { SOURCE_ROOTS, IGNORED, sourceHash, packageHashes, verifyPackageFiles, verifyDependencies, verifyTask };
