import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createStaticServer } from '../../scripts/serve.mjs';

let tempParent;
let siteDir;
let server;
let port;
let linkName = 'escape-link';
let linkError = null;

function requestAt(targetPort, pathname, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port: targetPort, path: pathname, method },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => { body += chunk; });
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
      },
    );
    req.on('error', reject);
    req.end();
  });
}

function request(pathname, method = 'GET') {
  return requestAt(port, pathname, method);
}

before(async () => {
  tempParent = await mkdtemp(path.join(os.tmpdir(), 'lastbite-serve-'));
  siteDir = path.join(tempParent, 'site');
  const outsideDir = path.join(tempParent, 'outside');

  await mkdir(path.join(siteDir, 'app'), { recursive: true });
  await mkdir(path.join(siteDir, 'data'), { recursive: true });
  await mkdir(path.join(siteDir, '.git'), { recursive: true });
  await mkdir(path.join(siteDir, 'node_modules', 'pkg'), { recursive: true });
  await mkdir(path.join(siteDir, 'scripts'), { recursive: true });
  await mkdir(path.join(siteDir, 'tests', 'unit'), { recursive: true });
  await mkdir(path.join(siteDir, 'docs'), { recursive: true });
  await mkdir(path.join(siteDir, 'playwright-report'), { recursive: true });
  await mkdir(outsideDir, { recursive: true });

  await writeFile(path.join(siteDir, 'index.html'), '<!doctype html><title>root</title>ROOT_INDEX');
  await writeFile(path.join(siteDir, 'app', 'index.html'), '<!doctype html><title>app</title>APP_INDEX');
  await writeFile(path.join(siteDir, 'app', 'site.webmanifest'), '{"name":"sample"}');
  await writeFile(path.join(siteDir, 'data', 'sample.json'), '{"ok":true}');
  await writeFile(path.join(siteDir, '.git', 'config'), 'INTERNAL_FIXTURE git config');
  await writeFile(path.join(siteDir, '.git', 'HEAD'), 'INTERNAL_FIXTURE git head');
  await writeFile(path.join(siteDir, '.env'), 'INTERNAL_FIXTURE env');
  await writeFile(path.join(siteDir, 'package.json'), 'INTERNAL_FIXTURE package');
  await writeFile(path.join(siteDir, 'package-lock.json'), 'INTERNAL_FIXTURE lock');
  await writeFile(path.join(siteDir, 'README.md'), 'INTERNAL_FIXTURE readme');
  await writeFile(path.join(siteDir, 'playwright.config.js'), 'INTERNAL_FIXTURE config');
  await writeFile(path.join(siteDir, 'node_modules', 'pkg', 'index.js'), 'INTERNAL_FIXTURE module');
  await writeFile(path.join(siteDir, 'scripts', 'serve.mjs'), 'INTERNAL_FIXTURE script');
  await writeFile(path.join(siteDir, 'tests', 'unit', 'sample.test.js'), 'INTERNAL_FIXTURE test');
  await writeFile(path.join(siteDir, 'docs', 'IMAGE_CREDITS.md'), 'INTERNAL_FIXTURE docs');
  await writeFile(path.join(siteDir, 'playwright-report', 'index.html'), 'INTERNAL_FIXTURE report');
  await writeFile(path.join(outsideDir, 'secret.txt'), 'TOP_SECRET_OUTSIDE_ROOT');

  try {
    if (process.platform === 'win32') {
      await symlink(outsideDir, path.join(siteDir, linkName), 'junction');
    } else {
      await symlink(outsideDir, path.join(siteDir, linkName));
    }
  } catch (error) {
    linkError = error;
  }

  server = createStaticServer(siteDir);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  port = server.address().port;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (tempParent) {
    await rm(tempParent, { recursive: true, force: true });
  }
});

test('GET / serves the root index.html', async () => {
  const res = await request('/');
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /^text\/html/);
  assert.equal(res.body, '<!doctype html><title>root</title>ROOT_INDEX');
});

test('GET /app/ serves the app index.html', async () => {
  const res = await request('/app/');
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /^text\/html/);
  assert.equal(res.body, '<!doctype html><title>app</title>APP_INDEX');
});

test('GET /app/ with a query string serves the app index.html', async () => {
  const res = await request('/app/?listing=l1');
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /^text\/html/);
  assert.match(res.body, /<title>app<\/title>/);
});

test('directory URLs without a trailing slash redirect to the canonical slash URL', async () => {
  let res = await request('/app');
  assert.equal(res.status, 301);
  assert.equal(res.headers.location, '/app/');

  res = await request('/app?listing=l1');
  assert.equal(res.status, 301);
  assert.equal(res.headers.location, '/app/?listing=l1');
});

test('GET /data/sample.json serves JSON', async () => {
  const res = await request('/data/sample.json');
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /^application\/json/);
  assert.equal(res.body, '{"ok":true}');
});

test('GET /app/site.webmanifest serves a web app manifest', async () => {
  const res = await request('/app/site.webmanifest');
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /^application\/manifest\+json/);
  assert.equal(res.body, '{"name":"sample"}');
});

test('GET /missing.txt returns 404', async () => {
  const res = await request('/missing.txt');
  assert.equal(res.status, 404);
});

test('repository-internal files and dotfiles are never served', async () => {
  const blockedPaths = [
    '/.git/config',
    '/.git/HEAD',
    '/.env',
    '/package.json',
    '/package-lock.json',
    '/README.md',
    '/playwright.config.js',
    '/node_modules/pkg/index.js',
    '/scripts/serve.mjs',
    '/tests/unit/sample.test.js',
    '/docs/IMAGE_CREDITS.md',
    '/playwright-report/index.html',
  ];

  for (const pathname of blockedPaths) {
    const res = await request(pathname);
    assert.ok([403, 404].includes(res.status), `${pathname} returned ${res.status}`);
    assert.ok(!res.body.includes('INTERNAL_FIXTURE'), `${pathname} leaked internal content`);
  }
});

test('a configurable base path mounts the site only under that prefix', async () => {
  const mountedServer = createStaticServer(siteDir, { basePath: '/lastbite/' });
  await new Promise((resolve, reject) => {
    mountedServer.once('error', reject);
    mountedServer.listen(0, '127.0.0.1', resolve);
  });
  const mountedPort = mountedServer.address().port;

  try {
    let res = await requestAt(mountedPort, '/lastbite/');
    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /^text\/html/);
    assert.equal(res.body, '<!doctype html><title>root</title>ROOT_INDEX');

    res = await requestAt(mountedPort, '/lastbite/app/');
    assert.equal(res.status, 200);
    assert.equal(res.body, '<!doctype html><title>app</title>APP_INDEX');

    res = await requestAt(mountedPort, '/lastbite/app/site.webmanifest');
    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /^application\/manifest\+json/);

    res = await requestAt(mountedPort, '/lastbite/data/sample.json');
    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /^application\/json/);

    res = await requestAt(mountedPort, '/lastbite');
    assert.equal(res.status, 302);
    assert.equal(res.headers.location, '/lastbite/');

    res = await requestAt(mountedPort, '/lastbite/app');
    assert.equal(res.status, 301);
    assert.equal(res.headers.location, '/lastbite/app/');

    res = await requestAt(mountedPort, '/lastbite/app?listing=l1');
    assert.equal(res.status, 301);
    assert.equal(res.headers.location, '/lastbite/app/?listing=l1');

    res = await requestAt(mountedPort, '/lastbite/.git/config');
    assert.equal(res.status, 404);
    assert.ok(!res.body.includes('INTERNAL_FIXTURE'));

    res = await requestAt(mountedPort, '/lastbite/package.json');
    assert.equal(res.status, 404);
    assert.ok(!res.body.includes('INTERNAL_FIXTURE'));

    res = await requestAt(mountedPort, '/');
    assert.equal(res.status, 404);

    res = await requestAt(mountedPort, '/app/');
    assert.equal(res.status, 404);

    res = await requestAt(mountedPort, '/lastbite/..%2f..%2fsecret.txt');
    assert.ok([400, 404].includes(res.status));
    assert.ok(!res.body.includes('TOP_SECRET_OUTSIDE_ROOT'));
  } finally {
    await new Promise((resolve) => mountedServer.close(resolve));
  }
});

test('POST / returns 405 with an Allow header', async () => {
  const res = await request('/', 'POST');
  assert.equal(res.status, 405);
  assert.equal(res.headers.allow, 'GET, HEAD');
});

test('encoded traversal attempts never return 200 or secret content', async () => {
  const attempts = [
    '/..%2f..%2fsecret.txt',
    '/%2e%2e/%2e%2e/secret.txt',
    '/..%5c..%5csecret.txt',
    '/%00',
  ];
  for (const pathname of attempts) {
    const res = await request(pathname);
    assert.ok([400, 404].includes(res.status), `${pathname} returned ${res.status}`);
    assert.ok(!res.body.includes('TOP_SECRET_OUTSIDE_ROOT'), `${pathname} leaked outside content`);
  }
});

test(
  'a link inside the root that points outside it is never served',
  { skip: linkError ? `Could not create directory link on this system: ${linkError.code || linkError.message}` : false },
  async () => {
    const res = await request(`/${linkName}/secret.txt`);
    assert.equal(res.status, 404);
    assert.ok(!res.body.includes('TOP_SECRET_OUTSIDE_ROOT'));
  },
);

test('a missing nested asset returns 404', async () => {
  const res = await request('/assets/app.js');
  assert.equal(res.status, 404);
});
