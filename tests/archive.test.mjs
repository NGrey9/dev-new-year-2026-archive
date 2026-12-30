import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  esc,
  escSvg,
  safeUrl,
  sanitizeGithubHandle,
  sanitizeCsvCell,
  toSafeCsv,
  safeParseArchiveJson,
  wcagContrastRatio,
} from '../src/js/security.mjs';
import { THANH_2026_ARCHIVE, SAMPLE_PERSONAS } from '../src/js/data-default.mjs';
import {
  classifyDiscipline,
  transformGithubPayload,
  fetchGithubArchive,
  computeLanguageBreakdown,
  computeMonthlyCadence,
} from '../src/js/github-loader.mjs';
import {
  SPL_MEMO_V2_PROGRAM_ID,
  encodeBase58,
  decodeBase58,
  isValidSolanaAddress,
  isValidSolanaSignature,
  computeArchiveDigest,
  buildSolanaMemoText,
  buildUnsignedSolanaMemoMessage,
  decodeUnsignedSolanaMemoMessage,
  buildSolanaCliCommand,
  verifySolanaMemoTransaction,
  inspectSolanaAddress2026,
} from '../src/js/solana-capsule.mjs';
import {
  buildLocalCuratorialNote,
  buildGeminiCuratorPrompt,
  parseGeminiCuratorResponse,
  requestGeminiCuratorNote,
} from '../src/js/curator.mjs';
import {
  THEME_PALETTES,
  layoutConstellationNodes,
  renderConstellationSvg,
  renderRhythmSvg,
} from '../src/js/constellation.mjs';
import { POSTER_PALETTES, generateArchivePosterSvg } from '../src/js/poster.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 1. HTML & SVG escaping against XSS
test('esc() and escSvg() neutralize XSS, quotes, and XML control characters', () => {
  const payload = `<img src=x onerror="alert('xss')">&\u0007\u0000`;
  const escapedHtml = esc(payload);
  assert.ok(!escapedHtml.includes('<img'));
  assert.ok(escapedHtml.includes('&lt;img'));
  assert.ok(escapedHtml.includes('&quot;'));
  assert.ok(escapedHtml.includes('&#39;'));

  const escapedSvg = escSvg(payload);
  assert.ok(!/[\u0000-\u0008]/.test(escapedSvg));
  assert.ok(!escapedSvg.includes('<img'));
});

// 2. Strict URL sanitization
test('safeUrl() permits only http/https and blocks javascript/data/vbscript schemes', () => {
  assert.equal(safeUrl('https://github.com/NGrey9/pinfence'), 'https://github.com/NGrey9/pinfence');
  assert.equal(safeUrl('http://127.0.0.1:8080/demo'), 'http://127.0.0.1:8080/demo');
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(safeUrl('JAVASCRIPT:alert(document.cookie)'), '');
  assert.equal(safeUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(safeUrl('vbscript:msgbox(1)'), '');
  assert.equal(safeUrl('not a valid url'), '');
});

// 3. GitHub username sanitizer
test('sanitizeGithubHandle() enforces valid GitHub login syntax', () => {
  assert.equal(sanitizeGithubHandle('@NGrey9'), 'NGrey9');
  assert.equal(sanitizeGithubHandle('  sindresorhus  '), 'sindresorhus');
  assert.equal(sanitizeGithubHandle('../etc/passwd'), '');
  assert.equal(sanitizeGithubHandle('bad user!'), '');
  assert.equal(sanitizeGithubHandle('-leading-hyphen'), '');
});

// 4. OWASP CWE-1236 formula & CRLF-safe CSV export
test('sanitizeCsvCell() and toSafeCsv() neutralize spreadsheet formulas and CRLF injection', () => {
  assert.equal(sanitizeCsvCell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
  assert.equal(sanitizeCsvCell('+1+1'), "'+1+1");
  assert.equal(sanitizeCsvCell('-2+3'), "'-2+3");
  assert.equal(sanitizeCsvCell('@SUM(A1:A9)'), "'@SUM(A1:A9)");
  assert.equal(sanitizeCsvCell('\t=HYPERLINK("http://evil")'), `"'	=HYPERLINK(""http://evil"")"`);
  assert.equal(sanitizeCsvCell('line1\r\n=evil'), 'line1 =evil');

  const csv = toSafeCsv({
    artifacts: [
      {
        title: '=WEBSERVICE("http://evil")',
        month: 12,
        date: '2026-12',
        discipline: 'appsec',
        language: 'JS',
        scope: 5,
        summary: 'Safe, "quoted"\r\nline',
        fieldNote: '+note',
        url: 'javascript:alert(1)',
      },
    ],
  });
  assert.ok(!csv.includes('\r\n'));
  assert.ok(!csv.includes('javascript:'));
  assert.ok(csv.includes(`"'=WEBSERVICE(""http://evil"")"`));
  assert.ok(csv.includes(`'+note`));
});

// 5. Prototype pollution & oversized JSON guard
test('safeParseArchiveJson() blocks prototype pollution, oversized files, and invalid URLs', () => {
  const malicious = JSON.stringify({
    ownerName: '<b>Attacker</b>',
    handle: 'attacker',
    __proto__: { polluted: true },
    constructor: { prototype: { polluted: true } },
    artifacts: [
      {
        title: 'Test <script>alert(1)</script>',
        month: 7,
        discipline: 'appsec',
        url: 'javascript:alert(1)',
        summary: 'Payload test',
      },
    ],
  });
  const parsed = safeParseArchiveJson(malicious);
  assert.equal(({}).polluted, undefined);
  assert.equal(parsed.artifacts.length, 1);
  assert.equal(parsed.artifacts[0].url, '');
  assert.equal(parsed.artifacts[0].month, 7);

  assert.throws(() => safeParseArchiveJson('x'.repeat(270000)), /256 KB/);
  assert.throws(() => safeParseArchiveJson('{not json'), /Invalid JSON/);
  assert.throws(() => safeParseArchiveJson('{"artifacts":[]}'), /at least one/);
});

// 6. WCAG 2.1 AAA contrast verification across Light & Dark themes (exact 0.04045 sRGB)
test('All Light and Dark theme foreground/background pairs exceed WCAG 2.1 AAA (>= 7.0:1)', () => {
  const checkSuite = (name, bgs, fgs, accentPairs) => {
    for (const [bgName, bg] of Object.entries(bgs)) {
      for (const [fgName, fg] of Object.entries(fgs)) {
        const ratio = wcagContrastRatio(fg, bg);
        assert.ok(
          ratio >= 7.0,
          `${name}: ${fgName} (${fg}) on ${bgName} (${bg}) contrast ${ratio.toFixed(2)}:1 < 7.0:1`
        );
      }
    }
    for (const [label, fg, bg] of accentPairs) {
      const ratio = wcagContrastRatio(fg, bg);
      assert.ok(ratio >= 7.0, `${name} button ${label}: ${ratio.toFixed(2)}:1 < 7.0:1`);
    }
  };

  const light = THEME_PALETTES.light;
  checkSuite(
    'Light Theme',
    { canvas: light.canvas, surface: light.surface, tint: light.tint },
    {
      ink: light.ink,
      inkMuted: light.inkMuted,
      ...light.disciplines,
    },
    [
      ['primary', '#FFFDF8', light.disciplines.appsec],
      ['cobalt', '#FFFDF8', light.disciplines.labs],
      ['emerald', '#FFFDF8', light.disciplines.solana],
    ]
  );

  const dark = THEME_PALETTES.dark;
  checkSuite(
    'Dark Theme',
    { canvas: dark.canvas, surface: dark.surface, tint: dark.tint },
    {
      ink: dark.ink,
      inkMuted: dark.inkMuted,
      ...dark.disciplines,
    },
    [
      ['primary', '#0C1016', dark.disciplines.appsec],
      ['cobalt', '#0C1016', dark.disciplines.labs],
      ['emerald', '#0C1016', dark.disciplines.solana],
    ]
  );
});

// 7. WCAG 2.1 AAA verification across all 3 Museum Poster Print Palettes
test('All 3 Museum Poster Print Palettes meet WCAG 2.1 AAA (>= 7.0:1) on every surface', () => {
  for (const [id, pal] of Object.entries(POSTER_PALETTES)) {
    for (const bgKey of ['canvas', 'surface', 'tint']) {
      for (const fgKey of ['ink', 'inkMuted', 'accent', 'accentAlt', 'verified']) {
        const ratio = wcagContrastRatio(pal[fgKey], pal[bgKey]);
        assert.ok(
          ratio >= 7.0,
          `Poster "${id}": ${fgKey} (${pal[fgKey]}) on ${bgKey} (${pal[bgKey]}) = ${ratio.toFixed(2)}:1 < 7.0:1`
        );
      }
    }
    const sealRatio = wcagContrastRatio(pal.sealText, pal.accent);
    assert.ok(sealRatio >= 7.0, `Poster "${id}" sealText on accent = ${sealRatio.toFixed(2)}:1 < 7.0:1`);
  }
});

// 8. Authentic default archive completeness check
test('Default @NGrey9 2026 archive contains all key authentic engineering milestones', () => {
  const ids = new Set(THANH_2026_ARCHIVE.artifacts.map((a) => a.id));
  for (const required of [
    'pinfence',
    'webhook-doctor',
    'mcp-firewall-check',
    'rowfence',
    'openapi-auth-auditor',
    'agent-trust-desk',
    'relayguard-voice',
    'nhannt-studio',
    'anchorpulse',
    'superteam-solana-build',
  ]) {
    assert.ok(ids.has(required), `Missing authentic milestone: ${required}`);
  }
  assert.equal(THANH_2026_ARCHIVE.statsOverride.interactiveLabs, 81);
  assert.equal(THANH_2026_ARCHIVE.statsOverride.externalRuntimeCdns, 0);
});

// 9. GitHub payload transformation & discipline classification
test('transformGithubPayload() parses 2026 repos, filters forks, and classifies disciplines', () => {
  const user = {
    login: 'demo-dev',
    name: 'Demo Builder',
    bio: 'Building security tools and Solana apps.',
    public_repos: 12,
  };
  const repos = [
    {
      name: 'my-solana-memo',
      description: 'Anchor SPL Memo verifier',
      language: 'TypeScript',
      pushed_at: '2026-09-14T10:00:00Z',
      html_url: 'https://github.com/demo-dev/my-solana-memo',
      stargazers_count: 14,
      fork: false,
      topics: ['solana'],
    },
    {
      name: 'rls-audit-cli',
      description: 'PostgreSQL security scanner for OWASP checks',
      language: 'JavaScript',
      pushed_at: '2026-04-02T10:00:00Z',
      html_url: 'https://github.com/demo-dev/rls-audit-cli',
      stargazers_count: 3,
      fork: false,
      topics: ['security'],
    },
    {
      name: 'some-fork',
      description: 'Forked repo should be skipped when source repos exist',
      language: 'Python',
      pushed_at: '2026-11-01T00:00:00Z',
      fork: true,
    },
  ];

  const archive = transformGithubPayload(user, repos, 2026);
  assert.equal(archive.handle, 'demo-dev');
  assert.equal(archive.artifacts.length, 2);
  assert.equal(archive.artifacts[0].id, 'rls-audit-cli'); // April before September
  assert.equal(archive.artifacts[0].discipline, 'appsec');
  assert.equal(archive.artifacts[1].discipline, 'solana');
  assert.equal(classifyDiscipline('voice-triage', 'Twilio AI', [], 'JS'), 'voice-ai');
});

// 10. GitHub live fetch graceful rate-limit (403) & offline fallback
test('fetchGithubArchive() handles 403 rate-limit, 404, invalid handle, and offline gracefully', async () => {
  const invalid = await fetchGithubArchive('bad handle!!');
  assert.equal(invalid.ok, false);
  assert.equal(invalid.reason, 'invalid-handle');

  const rateLimitFetch = async () => ({
    status: 403,
    ok: false,
    headers: new Map([['x-ratelimit-reset', String(Math.floor(Date.now() / 1000) + 1200)]]),
  });

  // For NGrey9, 403 transparently restores verified offline snapshot
  const ngreyFallback = await fetchGithubArchive('NGrey9', rateLimitFetch);
  assert.equal(ngreyFallback.ok, true);
  assert.equal(ngreyFallback.fallbackUsed, true);
  assert.equal(ngreyFallback.archive.handle, 'NGrey9');

  // For other handles, 403 returns clear guidance without throwing
  const otherRateLimit = await fetchGithubArchive('octocat', rateLimitFetch);
  assert.equal(otherRateLimit.ok, false);
  assert.equal(otherRateLimit.reason, 'rate-limit');

  // 404 handling
  const notFound = await fetchGithubArchive('nobody-here-999', async () => ({ status: 404, ok: false }));
  assert.equal(notFound.ok, false);
  assert.equal(notFound.reason, 'not-found');

  // Network error handling
  const offline = await fetchGithubArchive('octocat', async () => {
    throw new Error('ECONNREFUSED');
  });
  assert.equal(offline.ok, false);
  assert.equal(offline.reason, 'network');
});

// 11. Language breakdown & monthly cadence aggregation
test('computeLanguageBreakdown() and computeMonthlyCadence() produce exact aggregates', () => {
  const langs = computeLanguageBreakdown(THANH_2026_ARCHIVE.artifacts);
  assert.ok(langs.length >= 4);
  assert.equal(langs.reduce((s, l) => s + l.count, 0), THANH_2026_ARCHIVE.artifacts.length);

  const cadence = computeMonthlyCadence(THANH_2026_ARCHIVE.artifacts);
  assert.equal(cadence.length, 12);
  assert.equal(cadence.reduce((s, m) => s + m.count, 0), THANH_2026_ARCHIVE.artifacts.length);
});

// 12. Pure Base58 codec & strict Solana address/signature validation
test('Base58 codec round-trips SPL Memo v2 Program ID and validates 32B/64B keys', () => {
  const decoded = decodeBase58(SPL_MEMO_V2_PROGRAM_ID);
  assert.equal(decoded.length, 32);
  assert.equal(encodeBase58(decoded), SPL_MEMO_V2_PROGRAM_ID);
  assert.equal(isValidSolanaAddress(SPL_MEMO_V2_PROGRAM_ID), true);
  assert.equal(isValidSolanaAddress('11111111111111111111111111111111'), true);
  assert.equal(isValidSolanaAddress('not-a-solana-key-0OIl'), false);

  const fakeSigBytes = new Uint8Array(64).map((_, i) => (i * 7 + 13) & 0xff);
  const fakeSig = encodeBase58(fakeSigBytes);
  assert.equal(isValidSolanaSignature(fakeSig), true);
  assert.equal(isValidSolanaSignature('short'), false);
});

// 13. Deterministic Web Crypto SHA-256 capsule digest reacts to edits
test('computeArchiveDigest() is deterministic and changes when 2027 intentions change', async () => {
  const cloneA = structuredClone(THANH_2026_ARCHIVE);
  const cloneB = structuredClone(THANH_2026_ARCHIVE);
  const d1 = await computeArchiveDigest(cloneA);
  const d2 = await computeArchiveDigest(cloneB);
  assert.equal(d1.sha256.length, 64);
  assert.equal(d1.sha256, d2.sha256);

  cloneB.intentions2027.push('Ship v2 of pinfence with SARIF diffing.');
  const d3 = await computeArchiveDigest(cloneB);
  assert.notEqual(d1.sha256, d3.sha256);
});

// 14. Pure Solana Legacy SPL Memo v2 binary wire encoder + decoder round-trip
test('Solana SPL Memo v2 wire message encodes and decodes cleanly with zero dependencies', async () => {
  const { sha256 } = await computeArchiveDigest(THANH_2026_ARCHIVE);
  const memo = buildSolanaMemoText(THANH_2026_ARCHIVE, sha256);
  assert.ok(memo.startsWith('FOLIO2026|v1|@NGrey9|plates=16|'));

  const wire = buildUnsignedSolanaMemoMessage({
    feePayer: '11111111111111111111111111111111',
    recentBlockhash: SPL_MEMO_V2_PROGRAM_ID,
    memoText: memo,
  });
  const decoded = decodeUnsignedSolanaMemoMessage(wire.messageBase64);
  assert.equal(decoded.header.numRequiredSignatures, 1);
  assert.equal(decoded.accountKeys[1], SPL_MEMO_V2_PROGRAM_ID);
  assert.equal(decoded.instructions.length, 1);
  assert.equal(decoded.instructions[0].programId, SPL_MEMO_V2_PROGRAM_ID);
  assert.equal(decoded.instructions[0].memoText, memo);
});

// 15. Shell-safe Solana CLI Devnet command builder
test('buildSolanaCliCommand() strips shell metacharacters', () => {
  const cmd = buildSolanaCliCommand('FOLIO2026|v1|$(rm -rf /);`whoami`');
  assert.ok(!cmd.includes('$('));
  assert.ok(!cmd.includes('`'));
  assert.ok(!cmd.includes(';'));
  assert.ok(cmd.includes('--url devnet'));
  assert.ok(cmd.includes('--with-memo'));
});

// 16. Solana Devnet getTransaction verification mock (match & mismatch)
test('verifySolanaMemoTransaction() validates matching and mismatched on-chain SPL Memos', async () => {
  const sig = encodeBase58(new Uint8Array(64).fill(9));
  const mockMatchFetch = async () => ({
    ok: true,
    json: async () => ({
      result: {
        slot: 391204555,
        blockTime: 1798675200,
        transaction: {
          message: {
            instructions: [
              {
                programId: SPL_MEMO_V2_PROGRAM_ID,
                parsed: 'FOLIO2026|v1|@NGrey9|plates=16|unlock=2027-12-31|sha256=abcdef0123456789abcdef01',
              },
            ],
          },
        },
        meta: { logMessages: [] },
      },
    }),
  });

  const matchRes = await verifySolanaMemoTransaction(sig, 'abcdef0123456789abcdef01', mockMatchFetch);
  assert.equal(matchRes.ok, true);
  assert.equal(matchRes.verified, true);
  assert.equal(matchRes.slot, 391204555);

  const mismatchRes = await verifySolanaMemoTransaction(sig, 'ffffffffffffffffffffffff', mockMatchFetch);
  assert.equal(mismatchRes.ok, true);
  assert.equal(mismatchRes.verified, false);
  assert.equal(mismatchRes.status, 'digest-mismatch');
});

// 17. Solana public address 2026 signature counter mock
test('inspectSolanaAddress2026() counts only 2026 timestamps and memo-tagged txs', async () => {
  const mockFetch = async () => ({
    ok: true,
    json: async () => ({
      result: [
        { signature: 'a', blockTime: Date.UTC(2026, 11, 28) / 1000, memo: '[12] FOLIO2026' },
        { signature: 'b', blockTime: Date.UTC(2026, 5, 10) / 1000, memo: null },
        { signature: 'c', blockTime: Date.UTC(2025, 10, 1) / 1000, memo: null },
      ],
    }),
  });
  const res = await inspectSolanaAddress2026(SPL_MEMO_V2_PROGRAM_ID, 'devnet', mockFetch);
  assert.equal(res.ok, true);
  assert.equal(res.count2026, 2);
  assert.equal(res.memoCount2026, 1);
  assert.equal(res.latestDate, '2026-12-28');
});

// 18. Local curatorial engine & Google AI Gemini parser / header hygiene
test('Curator local engine works offline and Gemini client sends key via header only', async () => {
  const local = buildLocalCuratorialNote(THANH_2026_ARCHIVE);
  assert.equal(local.mode, 'deterministic-local');
  assert.ok(local.headline.length > 10);
  assert.ok(local.essay.includes('Thanh Nhan Nguyen'));

  const prompt = buildGeminiCuratorPrompt(THANH_2026_ARCHIVE);
  assert.ok(prompt.includes('pinfence'));

  const parsed = parseGeminiCuratorResponse({
    candidates: [
      {
        content: {
          parts: [
            {
              text: '```json\n{"headline":"Craft over hype","essay":"Sixteen zero-dep tools shipped cleanly.","reflectionPrompt":"What will you harden next?"}\n```',
            },
          ],
        },
      },
    ],
  });
  assert.equal(parsed.mode, 'google-ai-gemini');
  assert.equal(parsed.headline, 'Craft over hype');

  let capturedUrl = '';
  let capturedHeaders = null;
  const mockGemini = async (url, opts) => {
    capturedUrl = url;
    capturedHeaders = opts.headers;
    return {
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [{ text: JSON.stringify({ headline: 'OK', essay: 'Verified.', reflectionPrompt: 'Next?' }) }],
            },
          },
        ],
      }),
    };
  };
  const res = await requestGeminiCuratorNote(THANH_2026_ARCHIVE, 'AIzaMockKeyValue12345', mockGemini);
  assert.equal(res.ok, true);
  assert.ok(!capturedUrl.includes('AIzaMockKeyValue12345'), 'API key must NEVER be in URL query string');
  assert.equal(capturedHeaders['x-goog-api-key'], 'AIzaMockKeyValue12345');
});

// 19. Interactive Constellation & Rhythm SVG rendering + keyboard accessibility
test('renderConstellationSvg() and renderRhythmSvg() escape adversarial strings and emit keyboard nodes', () => {
  const advArchive = structuredClone(SAMPLE_PERSONAS.systems);
  advArchive.artifacts[0].title = '<script>alert("x")</script> & Co';
  const nodes = layoutConstellationNodes(advArchive.artifacts);
  assert.equal(nodes.length, advArchive.artifacts.length);

  const svg = renderConstellationSvg({
    artifacts: advArchive.artifacts,
    selectedId: advArchive.artifacts[0].id,
    theme: 'dark',
  });
  assert.ok(!svg.includes('<script>'));
  assert.ok(svg.includes('role="button"'));
  assert.ok(svg.includes('tabindex="0"'));

  const rhythm = renderRhythmSvg({ artifacts: advArchive.artifacts, theme: 'light' });
  assert.ok(rhythm.includes('<svg'));
  assert.ok(rhythm.includes('FIG. 2026.B'));
});

// 20. Generative 1200x1600 Poster SVG escaping & palette modes
test('generateArchivePosterSvg() emits valid XML across all 3 palettes and escapes adversarial titles', () => {
  const adv = structuredClone(THANH_2026_ARCHIVE);
  adv.editionTitle = '2026 <svg onload=alert(1)> & Folio';
  for (const paletteId of ['cotton', 'observatory', 'botanical']) {
    const svg = generateArchivePosterSvg({
      archive: adv,
      paletteId,
      density: paletteId === 'observatory' ? 'full' : 'highlights',
      includeSeal: paletteId !== 'botanical',
      digestShort: '0123456789abcdef01234567',
      solanaMemo: 'FOLIO2026|v1|@NGrey9|plates=16',
    });
    assert.ok(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(svg.includes('viewBox="0 0 1200 1600"'));
    assert.ok(!svg.includes('<svg onload='));
    assert.ok(svg.includes('&lt;svg onload=alert(1)&gt;'));
  }
});

// 21. Static deployment parity, < 150 KB budget, zero CDNs, pure UTF-8 LF, zero local leaks
test('docs/ mirror matches src/ byte-for-byte, stays < 150 KB, has zero external CDNs and zero leaks', () => {
  const srcDir = path.join(ROOT, 'src');
  const docsDir = path.join(ROOT, 'docs');
  assert.ok(fs.existsSync(docsDir), 'docs/ directory must exist (run npm run sync)');

  const walk = (dir, base = '') => {
    const out = [];
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const rel = path.join(base, e.name);
      const full = path.join(dir, e.name);
      if (e.isDirectory()) out.push(...walk(full, rel));
      else out.push({ rel, full });
    }
    return out;
  };

  const srcFiles = walk(srcDir).sort((a, b) => a.rel.localeCompare(b.rel));
  const docsFiles = walk(docsDir).sort((a, b) => a.rel.localeCompare(b.rel));
  assert.deepEqual(
    srcFiles.map((f) => f.rel),
    docsFiles.map((f) => f.rel)
  );

  let totalBytes = 0;
  for (const f of docsFiles) {
    const srcBuf = fs.readFileSync(path.join(srcDir, f.rel));
    const docBuf = fs.readFileSync(f.full);
    assert.ok(srcBuf.equals(docBuf), `Parity mismatch in docs/${f.rel}`);
    totalBytes += docBuf.length;

    const text = docBuf.toString('utf8');
    assert.ok(!text.startsWith('\uFEFF'), `BOM found in docs/${f.rel}`);
    assert.ok(!text.includes('\r\n'), `CRLF found in docs/${f.rel}`);
    assert.ok(!/C:\\Users\\|\/Users\/nguye/i.test(text), `Local filesystem path leak in docs/${f.rel}`);
    assert.ok(
      !/<(script|link)[^>]+(?:src|href)\s*=\s*["']https?:\/\//i.test(text),
      `External CDN script/link forbidden in docs/${f.rel}`
    );
  }
  assert.ok(totalBytes < 153600, `docs/ total size ${totalBytes} B exceeds 150 KB limit`);
});
