// Downloads the Android ARM64 Rspack binding from this repository's GitHub
// release and copies it into every matching @rspack/binding install.
// Works with npm (hoisted node_modules) and pnpm (node_modules/.pnpm).

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BINARY_NAME = 'rspack.android-arm64.node';
const REPO = 'jokujossai/rspack-android-bindings';

if (process.platform !== 'android' || process.arch !== 'arm64') {
    console.log('Skipping, not on android-arm64 platform.');
    process.exit(0);
}

const packageDir = path.dirname(fileURLToPath(import.meta.url));

// Outside node_modules this is the package's own checkout: development, or
// npm preparing a git dependency before installing it. Nothing to patch there.
if (!packageDir.split(path.sep).includes('node_modules')) {
    console.log('Skipping, not installed as a dependency.');
    process.exit(0);
}

const { version } = readJson(path.join(packageDir, 'package.json'));
const binaryFile = path.join(packageDir, BINARY_NAME);

function readJson(file) {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function sha256(file) {
    return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

async function fetchOk(url) {
    const res = await fetch(url);
    if (!res.ok) {
        throw new Error(`GET ${url} failed: ${res.status} ${res.statusText}`);
    }
    return res;
}

async function downloadBinary() {
    const base = `https://github.com/${REPO}/releases/download/v${version}`;
    console.log(`Downloading ${BINARY_NAME} v${version} from GitHub release...`);

    const expected = (await (await fetchOk(`${base}/${BINARY_NAME}.sha256`)).text())
        .trim()
        .split(/\s+/)[0]
        .toLowerCase();

    const res = await fetchOk(`${base}/${BINARY_NAME}`);
    const tmpFile = `${binaryFile}.${process.pid}.tmp`;
    try {
        fs.writeFileSync(tmpFile, Buffer.from(await res.arrayBuffer()));
        const actual = sha256(tmpFile);
        if (actual !== expected) {
            throw new Error(`Checksum mismatch: expected ${expected}, got ${actual}`);
        }
        fs.renameSync(tmpFile, binaryFile);
    } finally {
        fs.rmSync(tmpFile, { force: true });
    }
}

// Walks up from `fromDir` the way Node resolves packages and returns the real
// path (pnpm symlinks resolved) of node_modules/<name>, or null.
function findPackage(name, fromDir) {
    let dir = path.resolve(fromDir);
    for (;;) {
        const candidate = path.join(dir, 'node_modules', name);
        if (fs.existsSync(path.join(candidate, 'package.json'))) {
            return fs.realpathSync(candidate);
        }
        const parent = path.dirname(dir);
        if (parent === dir) return null;
        dir = parent;
    }
}

// Every @rspack/binding directory reachable from the project.
function findBindings() {
    const found = new Set();
    const add = (dir) => dir && found.add(dir);
    // INIT_CWD is the directory where `npm install` / `pnpm install` was run.
    const roots = [...new Set([process.env.INIT_CWD, packageDir].filter(Boolean))];

    for (const root of roots) {
        // Direct or hoisted @rspack/binding (npm, pnpm with hoisting).
        add(findPackage('@rspack/binding', root));
        // pnpm (strict): @rspack/binding is a sibling of the real @rspack/core.
        const core = findPackage('@rspack/core', root);
        if (core) add(findPackage('@rspack/binding', core));
    }

    // pnpm virtual store: every installed @rspack/binding version.
    for (const root of roots) {
        const projectModules = findPackage('.pnpm', root);
        if (!projectModules) continue;
        for (const entry of fs.readdirSync(projectModules)) {
            if (!entry.startsWith('@rspack+binding@')) continue;
            const dir = path.join(projectModules, entry, 'node_modules', '@rspack', 'binding');
            if (fs.existsSync(path.join(dir, 'package.json'))) add(fs.realpathSync(dir));
        }
    }
    return [...found];
}

async function main() {
    console.log('Running for android-arm64...');

    if (fs.existsSync(binaryFile)) {
        console.log(`Using existing ${binaryFile}`);
    } else {
        await downloadBinary();
    }

    const bindings = findBindings();
    if (bindings.length === 0) {
        throw new Error(
            '@rspack/binding not found. Install @rspack/core (or @rspack/binding) in the same project.',
        );
    }

    let copied = 0;
    for (const dir of bindings) {
        const bindingVersion = readJson(path.join(dir, 'package.json')).version;
        if (bindingVersion !== version) {
            console.warn(
                `Warning: skipping ${dir}: @rspack/binding is v${bindingVersion}, this package provides v${version}.`,
            );
            continue;
        }
        const target = path.join(dir, BINARY_NAME);
        fs.copyFileSync(binaryFile, target);
        console.log(`Copied ${BINARY_NAME} to ${target}`);
        copied++;
    }

    if (copied === 0) {
        throw new Error(
            `No @rspack/binding v${version} found. Install the bindings version matching @rspack/core.`,
        );
    }
}

main().catch((err) => {
    console.error(`Error: ${err.message}`);
    process.exit(1);
});
