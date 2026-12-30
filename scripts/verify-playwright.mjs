import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const playwrightMod = process.env.PLAYWRIGHT_MODULE || 'playwright';
const { chromium } = require(playwrightMod);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS_DIR = path.join(ROOT, 'docs');
const SHOT_DIR = process.env.SHOT_DIR || path.join(ROOT, 'screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const safeRel = path.normalize(reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, ''));
      const fullPath = path.join(DOCS_DIR, safeRel);
      if (!fullPath.startsWith(DOCS_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(fullPath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}/` });
    });
  });
}

async function run() {
  const { server, url } = await startServer();
  const browser = await chromium.launch({ headless: true });

  const consoleErrors = [];
  const pageErrors = [];
  const externalRequests = [];

  try {
    // 1. Desktop 1440 x 900 audit
    const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await desktopCtx.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`[desktop] ${msg.text()}`);
    });
    page.on('pageerror', (err) => pageErrors.push(`[desktop] ${err.message}`));
    page.on('request', (req) => {
      const u = req.url();
      if (!u.startsWith('http://127.0.0.1:') && !u.startsWith('data:') && !u.startsWith('blob:')) {
        externalRequests.push(u);
      }
    });

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForSelector('.constellation-svg .star-node');
    await page.waitForTimeout(250);

    const desktopMetrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      starCount: document.querySelectorAll('.constellation-svg .star-node').length,
      plateCards: document.querySelectorAll('.plate-card').length,
      shaLen: (document.getElementById('capsule-sha256')?.textContent || '').trim().length,
      posterSvg: Boolean(document.querySelector('#poster-preview-mount svg')),
    }));

    // Capture 1: Desktop Hero + Masthead + Constellation top
    await page.screenshot({
      path: path.join(SHOT_DIR, 'folio-desktop-hero.png'),
      clip: { x: 0, y: 0, width: 1440, height: 900 },
    });

    // Click pinfence star node to verify interactive selection & synchronized inspector
    await page.locator('.star-node[data-artifact-id="pinfence"]').click();
    await page.waitForTimeout(150);
    const selectedTitle = await page.locator('.inspector-title').textContent();

    // Capture 2: Plate I Constellation + Inspector + Rhythm
    await page.evaluate(() => {
      const el = document.getElementById('plate-constellation');
      window.scrollTo({ top: el.offsetTop - 72, behavior: 'instant' });
    });
    await page.waitForTimeout(150);
    await page.screenshot({
      path: path.join(SHOT_DIR, 'folio-desktop-constellation.png'),
      clip: { x: 0, y: 0, width: 1440, height: 900 },
    });

    // Capture 3: Plate III Time Capsule + Solana SPL Memo Seal + Curator
    await page.evaluate(() => {
      const el = document.getElementById('plate-capsule');
      window.scrollTo({ top: el.offsetTop - 72, behavior: 'instant' });
    });
    await page.waitForTimeout(150);
    await page.screenshot({
      path: path.join(SHOT_DIR, 'folio-desktop-capsule.png'),
      clip: { x: 0, y: 0, width: 1440, height: 900 },
    });

    // Capture 4: Plate IV Generative Broadsheet Poster Studio
    await page.evaluate(() => {
      const el = document.getElementById('plate-poster');
      window.scrollTo({ top: el.offsetTop - 72, behavior: 'instant' });
    });
    await page.waitForTimeout(150);
    await page.screenshot({
      path: path.join(SHOT_DIR, 'folio-desktop-poster.png'),
      clip: { x: 0, y: 0, width: 1440, height: 900 },
    });

    // Test Dark Theme (Observatory Slate) cleanly at top of exhibition
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.locator('#btn-theme').click();
    await page.waitForTimeout(180);
    await page.screenshot({
      path: path.join(SHOT_DIR, 'folio-desktop-dark.png'),
      clip: { x: 0, y: 0, width: 1440, height: 900 },
    });

    // Test keyboard ArrowRight on constellation & switching back to light
    await page.locator('#btn-theme').click();
    const firstStar = page.locator('.constellation-svg .star-node').first();
    await firstStar.focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(100);

    // 2. Mobile 390 x 844 audit
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const mPage = await mobileCtx.newPage();
    mPage.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`[mobile] ${msg.text()}`);
    });
    mPage.on('pageerror', (err) => pageErrors.push(`[mobile] ${err.message}`));

    await mPage.goto(url, { waitUntil: 'networkidle' });
    await mPage.waitForSelector('.constellation-svg .star-node');
    await mPage.waitForTimeout(200);

    const mobileMetrics = await mPage.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    }));

    await mPage.screenshot({
      path: path.join(SHOT_DIR, 'folio-mobile-390.png'),
      fullPage: false,
    });

    console.log(
      JSON.stringify(
        {
          desktopMetrics,
          selectedTitle,
          mobileMetrics,
          consoleErrors,
          pageErrors,
          externalRequests,
        },
        null,
        2
      )
    );

    if (
      consoleErrors.length > 0 ||
      pageErrors.length > 0 ||
      externalRequests.length > 0 ||
      desktopMetrics.scrollWidth > desktopMetrics.clientWidth ||
      mobileMetrics.overflow ||
      desktopMetrics.shaLen !== 64 ||
      !desktopMetrics.posterSvg
    ) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    server.close();
  }
}

run();
