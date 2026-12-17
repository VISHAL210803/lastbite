import http from 'node:http';
import { realpathSync } from 'node:fs';
import { lstat, readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function isInside(root, target) {
  const relative = path.relative(root, target);
  return (
    relative === '' ||
    (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative))
  );
}

function normalizeBasePath(value) {
  if (typeof value !== 'string') return '/';
  const trimmed = value.trim();
  if (trimmed === '' || trimmed === '/') return '/';
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

const BLOCKED_ROOT_ENTRIES = new Set([
  'blob-report',
  'docs',
  'node_modules',
  'package-lock.json',
  'package.json',
  'playwright-report',
  'playwright.config.js',
  'readme.md',
  'scripts',
  'test-results',
  'tests',
]);

function isBlockedPath(segments) {
  if (segments.length === 0) return false;
  if (segments.some((segment) => segment.startsWith('.'))) return true;
  const rootEntry = segments[0].toLowerCase().replace(/[. ]+$/, '');
  return BLOCKED_ROOT_ENTRIES.has(rootEntry);
}

function sendText(res, status, message, method = 'GET', extraHeaders = {}) {
  const body = Buffer.from(message, 'utf8');
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(method === 'HEAD' ? undefined : body);
}

async function resolveFile(realRoot, segments) {
  if (segments.includes('..')) return null;

  const candidate = path.join(realRoot, ...segments);
  if (!isInside(realRoot, candidate)) return null;

  let candidateStats;
  try {
    candidateStats = await lstat(candidate);
  } catch {
    return null;
  }
  if (candidateStats.isSymbolicLink()) return null;

  let realTarget;
  try {
    realTarget = await realpath(candidate);
  } catch {
    return null;
  }
  if (!isInside(realRoot, realTarget)) return null;

  let targetStats;
  try {
    targetStats = await stat(realTarget);
  } catch {
    return null;
  }

  if (targetStats.isDirectory()) {
    const indexPath = path.join(realTarget, 'index.html');
    let realIndex;
    try {
      realIndex = await realpath(indexPath);
    } catch {
      return null;
    }
    if (!isInside(realRoot, realIndex)) return null;

    let indexStats;
    try {
      indexStats = await stat(realIndex);
    } catch {
      return null;
    }
    if (!indexStats.isFile()) return null;
    return { filePath: realIndex, isDirectory: true };
  }

  if (!targetStats.isFile()) return null;
  return { filePath: realTarget, isDirectory: false };
}

export function createStaticServer(rootDir, options = {}) {
  const realRoot = realpathSync(rootDir);
  const basePath = normalizeBasePath(options?.basePath);

  return http.createServer(async (req, res) => {
    try {
      const method = req.method || 'GET';
      if (method !== 'GET' && method !== 'HEAD') {
        sendText(res, 405, 'Method Not Allowed', method, { Allow: 'GET, HEAD' });
        return;
      }

      const rawUrl = req.url || '/';
      const rawPath = rawUrl.split('?')[0];
      if (!rawPath.startsWith('/')) {
        sendText(res, 400, 'Bad Request', method);
        return;
      }

      let decoded;
      try {
        decoded = decodeURIComponent(rawPath);
      } catch {
        sendText(res, 400, 'Bad Request', method);
        return;
      }
      if (decoded.includes('\0') || decoded.includes('\\')) {
        sendText(res, 400, 'Bad Request', method);
        return;
      }

      let relativePath = decoded;
      if (basePath !== '/') {
        const baseWithoutTrailingSlash = basePath.slice(0, -1);
        if (decoded === baseWithoutTrailingSlash) {
          const query = rawUrl.slice(rawPath.length);
          res.writeHead(302, {
            Location: `${basePath}${query}`,
            'Cache-Control': 'no-store',
          });
          res.end();
          return;
        }
        if (!decoded.startsWith(basePath)) {
          sendText(res, 404, 'Not Found', method);
          return;
        }
        relativePath = `/${decoded.slice(basePath.length)}`;
      }

      const segments = relativePath.split('/').filter((segment) => segment !== '');
      if (isBlockedPath(segments)) {
        sendText(res, 404, 'Not Found', method);
        return;
      }

      const resolved = await resolveFile(realRoot, segments);
      if (!resolved) {
        sendText(res, 404, 'Not Found', method);
        return;
      }

      const resolvedSegments = path
        .relative(realRoot, resolved.filePath)
        .split(path.sep)
        .filter((segment) => segment !== '');
      if (isBlockedPath(resolvedSegments)) {
        sendText(res, 404, 'Not Found', method);
        return;
      }

      if (resolved.isDirectory && !rawPath.endsWith('/')) {
        const query = rawUrl.slice(rawPath.length);
        res.writeHead(301, {
          Location: `${rawPath}/${query}`,
          'Cache-Control': 'no-store',
        });
        res.end();
        return;
      }

      let body;
      try {
        body = await readFile(resolved.filePath);
      } catch {
        sendText(res, 500, 'Internal Server Error', method);
        return;
      }

      res.writeHead(200, {
        'Content-Type':
          MIME_TYPES[path.extname(resolved.filePath).toLowerCase()] || 'application/octet-stream',
        'Content-Length': body.length,
        'Cache-Control': 'no-store',
      });
      res.end(method === 'HEAD' ? undefined : body);
    } catch {
      if (!res.headersSent) {
        sendText(res, 500, 'Internal Server Error');
      } else {
        res.destroy();
      }
    }
  });
}

const isMain =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const port = Number(process.env.PORT) || 4173;
  const basePath = normalizeBasePath(process.env.BASE_PATH || '/');
  const server = createStaticServer(projectRoot, { basePath });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(
        `Port ${port} is already in use. Stop the server using it or set PORT to a different port.`,
      );
      process.exitCode = 1;
      return;
    }
    throw error;
  });

  server.listen(port, '127.0.0.1', () => {
    const address = server.address();
    console.log(`LastBite prototype running at http://127.0.0.1:${address.port}${basePath}`);
  });
}
