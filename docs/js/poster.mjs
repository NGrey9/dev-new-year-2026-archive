/**
 * Generative 1200 x 1600 Museum Broadsheet Exhibition Poster Exporter.
 * 3 WCAG 2.1 AAA verified print palettes (>= 7.5:1) · Zero CDNs · Strict escSvg().
 */

import { DISCIPLINE_META, MONTH_LABELS } from './data-default.mjs';
import { computeLanguageBreakdown } from './github-loader.mjs';
import { escSvg } from './security.mjs';

const SERIF = "'Iowan Old Style','Palatino Linotype',Georgia,serif";
const SANS = "'SF Pro Display','Segoe UI',system-ui,sans-serif";
const MONO = "'JetBrains Mono','Cascadia Mono',Consolas,monospace";

export const POSTER_PALETTES = Object.freeze({
  cotton: Object.freeze({
    id: 'cotton', name: 'Archival Cotton',
    canvas: '#F6F2E9', surface: '#FFFDF8', tint: '#EDE6D8',
    ink: '#141210', inkMuted: '#342F28',
    accent: '#7E1710', accentAlt: '#0B3A63', verified: '#0C4A2D',
    rule: '#B9AE96', sealText: '#FFFDF8',
  }),
  observatory: Object.freeze({
    id: 'observatory', name: 'Observatory Blueprint',
    canvas: '#0C1016', surface: '#131922', tint: '#1B2330',
    ink: '#F4EFE6', inkMuted: '#CFC8BC',
    accent: '#82CBFF', accentAlt: '#F5C76B', verified: '#6EE7AC',
    rule: '#39465B', sealText: '#0C1016',
  }),
  botanical: Object.freeze({
    id: 'botanical', name: 'Botanical Monograph',
    canvas: '#EDF2EA', surface: '#F8FBF6', tint: '#E1E9DC',
    ink: '#0F2117', inkMuted: '#273E31',
    accent: '#0C4A2D', accentAlt: '#5C3300', verified: '#0B3A63',
    rule: '#A9BAA3', sealText: '#F8FBF6',
  }),
});

function wrapLines(text, maxChars, maxLines) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= maxChars) {
      cur = next;
    } else {
      if (cur) lines.push(cur);
      cur = w.slice(0, maxChars);
      if (lines.length === maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length + 2) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, Math.max(4, maxChars - 1))}…`;
  }
  return lines;
}

function clipText(str, max) {
  const s = String(str || '').trim();
  return s.length <= max ? s : `${s.slice(0, max - 1)}…`;
}

export function generateArchivePosterSvg({
  archive,
  paletteId = 'cotton',
  density = 'highlights',
  includeSeal = true,
  digestShort = 'pending-local-digest',
  solanaMemo = '',
}) {
  const pal = POSTER_PALETTES[paletteId] || POSTER_PALETTES.cotton;
  const artifacts = Array.isArray(archive?.artifacts) ? archive.artifacts : [];
  const maxPlates = density === 'full' ? 10 : 6;

  // For highlights mode, pick flagship plates by scope (keeping chronological order)
  const shown =
    density === 'highlights' && artifacts.length > maxPlates
      ? artifacts
          .map((item, origIdx) => ({ item, origIdx }))
          .sort((a, b) => (b.item.scope || 0) - (a.item.scope || 0) || b.item.month - a.item.month)
          .slice(0, maxPlates)
          .sort((a, b) => a.origIdx - b.origIdx)
          .map((x) => x.item)
      : artifacts.slice(0, maxPlates);

  const langs = computeLanguageBreakdown(artifacts).slice(0, 4);
  const totalRepos = archive?.statsOverride?.totalPublicRepos2026 || artifacts.length;
  const labsCount = archive?.statsOverride?.interactiveLabs || 0;

  const titleLines = wrapLines(archive?.editionTitle || 'The 2026 Engineering Folio', 27, 2);
  const bylineY = titleLines.length === 1 ? 236 : 298;
  const thesisStartY = bylineY + 34;
  const thesisLines = wrapLines(archive?.thesis || '', 96, 3);
  const firstIntention = (archive?.intentions2027 || [])[0] || 'Keep shipping durable, verifiable software in 2027.';
  const intentionLines = wrapLines(firstIntention, 68, 2);

  // Mini constellation plate (y=446..704)
  const discOrder = ['appsec', 'solana', 'voice-ai', 'labs', 'compliance'];
  const miniOrbitY = [500, 538, 576, 614, 652];
  const miniOrbits = discOrder.map((dId, i) => {
    const y = miniOrbitY[i];
    return `<line x1="210" y1="${y}" x2="1084" y2="${y}" stroke="${pal.rule}" stroke-width="1" opacity="0.6"/>` +
      `<text x="108" y="${y + 4}" fill="${pal.inkMuted}" font-family="${MONO}" font-size="11" font-weight="600">${escSvg(DISCIPLINE_META[dId].short.toUpperCase())}</text>`;
  }).join('');

  const miniMonths = MONTH_LABELS.map((m, i) => {
    const x = 228 + (i / 11) * 836;
    return `<line x1="${x.toFixed(1)}" y1="480" x2="${x.toFixed(1)}" y2="668" stroke="${pal.rule}" stroke-width="0.7" opacity="0.45"/>` +
      `<text x="${x.toFixed(1)}" y="688" text-anchor="middle" fill="${pal.inkMuted}" font-family="${MONO}" font-size="10.5" font-weight="600">${escSvg(m.toUpperCase())}</text>`;
  }).join('');

  const miniPts = artifacts.map((item, idx) => {
    const dIdx = Math.max(0, discOrder.indexOf(item.discipline));
    const m = Math.min(12, Math.max(1, Number(item.month) || 1));
    const x = Math.min(1074, Math.max(220, 228 + ((m - 1) / 11) * 836 + ((idx % 3) - 1) * 11));
    const y = miniOrbitY[dIdx] + ((idx % 2 === 0 ? -1 : 1) * 5);
    const r = 4.5 + Math.min(5, Math.max(1, Number(item.scope) || 3)) * 1.1;
    return { x, y, r, dIdx };
  });

  const miniFilaments = [];
  for (let d = 0; d < 5; d += 1) {
    const grp = miniPts.filter((p) => p.dIdx === d).sort((a, b) => a.x - b.x);
    for (let i = 0; i < grp.length - 1; i += 1) {
      miniFilaments.push(
        `<line x1="${grp[i].x.toFixed(1)}" y1="${grp[i].y.toFixed(1)}" x2="${grp[i + 1].x.toFixed(1)}" y2="${grp[i + 1].y.toFixed(1)}" stroke="${d % 2 === 0 ? pal.accent : pal.accentAlt}" stroke-width="1.3" stroke-dasharray="3 3" opacity="0.6"/>`
      );
    }
  }
  const miniDots = miniPts
    .map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.r.toFixed(1)}" fill="${p.dIdx % 2 === 0 ? pal.accent : pal.accentAlt}" stroke="${pal.surface}" stroke-width="1.8"/>`)
    .join('');

  const colRows = Math.ceil(shown.length / 2);
  const rowStep = density === 'full' ? 88 : 132;
  const plateRows = shown.map((item, idx) => {
    const col = idx < colRows ? 0 : 1;
    const row = col === 0 ? idx : idx - colRows;
    const x = col === 0 ? 88 : 624;
    const y = 782 + row * rowStep;
    const num = String(idx + 1).padStart(2, '0');
    const monthName = MONTH_LABELS[(item.month || 1) - 1] || 'Dec';
    const cleanTitle = clipText(item.title.replace(/\s*\([^)]*\)/g, ''), 24);
    const summaryLine = clipText(item.summary || item.subtitle || '', 58);
    return `<line x1="${x}" y1="${y}" x2="${x + 488}" y2="${y}" stroke="${pal.rule}" stroke-width="1"/>` +
      `<text x="${x}" y="${y + 26}" fill="${pal.accent}" font-family="${MONO}" font-size="13" font-weight="700">NO. ${num}</text>` +
      `<text x="${x + 70}" y="${y + 26}" fill="${pal.ink}" font-family="${SERIF}" font-size="19" font-weight="700">${escSvg(cleanTitle)}</text>` +
      `<text x="${x + 488}" y="${y + 26}" text-anchor="end" fill="${pal.inkMuted}" font-family="${MONO}" font-size="11.5" font-weight="600">${escSvg(monthName.toUpperCase())} · ${escSvg(clipText(item.language, 10))}</text>` +
      `<text x="${x + 70}" y="${y + 52}" fill="${pal.inkMuted}" font-family="${SANS}" font-size="13.8">${escSvg(summaryLine)}</text>`;
  }).join('');

  const sealBlock = includeSeal
    ? `<rect x="88" y="1276" width="1024" height="174" rx="6" fill="${pal.tint}" stroke="${pal.rule}" stroke-width="1.2"/>` +
      `<rect x="112" y="1300" width="134" height="126" rx="4" fill="${pal.accent}"/>` +
      `<text x="179" y="1338" text-anchor="middle" fill="${pal.sealText}" font-family="${MONO}" font-size="11" font-weight="700" letter-spacing="1.5">CAPSULE SEAL</text>` +
      `<text x="179" y="1376" text-anchor="middle" fill="${pal.sealText}" font-family="${SERIF}" font-size="30" font-weight="700">2027</text>` +
      `<text x="179" y="1405" text-anchor="middle" fill="${pal.sealText}" font-family="${MONO}" font-size="10.5" font-weight="600">SPL MEMO v2</text>` +
      `<text x="272" y="1326" fill="${pal.accent}" font-family="${MONO}" font-size="12" font-weight="700" letter-spacing="1.2">2027 SEALED INTENTION · UNLOCK ${escSvg(archive?.unlockYear || '2027-12-31')}</text>` +
      intentionLines.map((l, i) => `<text x="272" y="${1358 + i * 25}" fill="${pal.ink}" font-family="${SERIF}" font-size="18.5" font-weight="600">${escSvg(l)}</text>`).join('') +
      `<text x="272" y="1422" fill="${pal.inkMuted}" font-family="${MONO}" font-size="11.5" font-weight="600">SHA-256: ${escSvg(clipText(digestShort, 24))}  |  ${escSvg(clipText(solanaMemo || 'FOLIO2026|v1', 54))}</text>`
    : `<rect x="88" y="1308" width="1024" height="110" rx="6" fill="${pal.tint}" stroke="${pal.rule}" stroke-width="1.2"/>` +
      `<text x="118" y="1350" fill="${pal.accent}" font-family="${MONO}" font-size="12" font-weight="700" letter-spacing="1.4">ARCHIVAL COLOPHON // EDITION MMXXVI</text>` +
      `<text x="118" y="1386" fill="${pal.ink}" font-family="${SERIF}" font-size="20">Compiled locally without telemetry, watermarks, or external CDNs.</text>`;

  const langStrip = langs.map((l) => `${l.language} ${l.pct}%`).join('  ·  ') || 'Multi-language';

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1600" width="1200" height="1600" role="img" aria-label="2026 Archival Exhibition Poster for ${escSvg(archive?.ownerName || 'Builder')}">`,
    `<rect x="0" y="0" width="1200" height="1600" fill="${pal.canvas}"/>`,
    `<rect x="38" y="38" width="1124" height="1524" fill="none" stroke="${pal.rule}" stroke-width="1.5"/>`,
    `<rect x="50" y="50" width="1100" height="1500" fill="none" stroke="${pal.rule}" stroke-width="0.8"/>`,
    `<path d="M 26 38 L 38 38 M 38 26 L 38 38 M 1162 26 L 1162 38 M 1162 38 L 1174 38 M 26 1562 L 38 1562 M 38 1562 L 38 1574 M 1162 1562 L 1174 1562 M 1162 1562 L 1162 1574" stroke="${pal.inkMuted}" stroke-width="1.2"/>`,
    `<text x="88" y="96" fill="${pal.accent}" font-family="${MONO}" font-size="13" font-weight="700" letter-spacing="2.2">FOLIO // 2026  ·  EXHIBITION BROADSHEET</text>`,
    `<text x="1112" y="96" text-anchor="end" fill="${pal.inkMuted}" font-family="${MONO}" font-size="13" font-weight="600" letter-spacing="1.4">VOL. MMXXVI  ·  @${escSvg(archive?.handle || 'builder')}</text>`,
    `<line x1="88" y1="112" x2="1112" y2="112" stroke="${pal.ink}" stroke-width="2"/>`,
    ...titleLines.map((l, i) => `<text x="88" y="${184 + i * 66}" fill="${pal.ink}" font-family="${SERIF}" font-size="60" font-weight="700" letter-spacing="-0.8">${escSvg(l)}</text>`),
    `<text x="88" y="${bylineY}" fill="${pal.accentAlt}" font-family="${MONO}" font-size="15" font-weight="700" letter-spacing="0.6">${escSvg(clipText(archive?.ownerName || '', 40))}  —  ${escSvg(clipText(archive?.role || '', 62))}</text>`,
    ...thesisLines.map((l, i) => `<text x="88" y="${thesisStartY + i * 25}" fill="${pal.inkMuted}" font-family="${SANS}" font-size="16.5">${escSvg(l)}</text>`),
    `<line x1="88" y1="398" x2="1112" y2="398" stroke="${pal.rule}" stroke-width="1"/>`,
    `<text x="88" y="426" fill="${pal.ink}" font-family="${MONO}" font-size="13.5" font-weight="700">${artifacts.length} EXHIBITION PLATES   ·   ${totalRepos} PUBLIC 2026 REPOS${labsCount > 0 ? `   ·   ${labsCount} BROWSER LABS` : ''}   ·   ${escSvg(langStrip)}</text>`,
    `<rect x="88" y="450" width="1024" height="254" rx="6" fill="${pal.surface}" stroke="${pal.rule}" stroke-width="1.2"/>`,
    `<text x="108" y="474" fill="${pal.inkMuted}" font-family="${MONO}" font-size="11" font-weight="700" letter-spacing="1.4">PLATE I // 2026 DISCIPLINE CONSTELLATION</text>`,
    miniOrbits, miniMonths, miniFilaments.join(''), miniDots,
    `<text x="88" y="752" fill="${pal.accent}" font-family="${MONO}" font-size="12.5" font-weight="700" letter-spacing="1.8">PLATE II // CURATED ARTIFACT INDEX (${shown.length} OF ${artifacts.length})</text>`,
    plateRows, sealBlock,
    `<line x1="88" y1="1484" x2="1112" y2="1484" stroke="${pal.rule}" stroke-width="1"/>`,
    `<text x="88" y="1518" fill="${pal.inkMuted}" font-family="${MONO}" font-size="11.5" font-weight="600">GENERATED 100% CLIENT-SIDE · ZERO TELEMETRY · WCAG 2.1 AAA PRINT PALETTE (${escSvg(pal.name.toUpperCase())})</text>`,
    `<text x="1112" y="1518" text-anchor="end" fill="${pal.inkMuted}" font-family="${MONO}" font-size="11.5" font-weight="600">FOLIO-2026 // OPEN ARCHIVE</text>`,
    '</svg>',
  ].join('\n');
}

export function renderSvgToPngBlob(svgString, width = 1200, height = 1600) {
  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG export failed.'))), 'image/png');
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('SVG decode failed.')); };
    img.src = url;
  });
}
