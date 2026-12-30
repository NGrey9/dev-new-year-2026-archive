/**
 * Escaping, URL allowlisting, OWASP CWE-1236 CSV safety, prototype-pollution
 * guards, and exact WCAG 2.1 (0.04045 sRGB) contrast math.
 */

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const VALID_DISCIPLINES = new Set(['appsec', 'solana', 'voice-ai', 'labs', 'compliance']);

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function escSvg(value) {
  return esc(String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ''));
}

export function sanitizeText(value, maxLen = 280) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function safeUrl(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch { return ''; }
}

export function sanitizeGithubHandle(raw) {
  const s = String(raw ?? '').trim().replace(/^@+/, '');
  return /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(s) ? s : '';
}

export function sanitizeCsvCell(value) {
  let s = String(value ?? '').replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ').replace(/\u0000/g, '');
  if (/^[=+\-@\t\r]/.test(s) || (/^[\t\r =+\-@]/.test(s) && /^[=+\-@\t\r]/.test(s.trimStart()))) {
    s = `'${s}`;
  }
  return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toSafeCsv(archive) {
  const headers = ['CatalogNo', 'Title', 'Month', 'Date', 'Discipline', 'Language', 'Scope', 'Summary', 'FieldNote', 'Url'];
  const rows = [headers.map(sanitizeCsvCell).join(',')];
  (Array.isArray(archive?.artifacts) ? archive.artifacts : []).forEach((item, idx) => {
    rows.push([
      `PLATE-${String(idx + 1).padStart(2, '0')}`, item.title || '', item.month || '', item.date || '',
      item.discipline || '', item.language || '', item.scope ?? 1, item.summary || '', item.fieldNote || '',
      safeUrl(item.url || ''),
    ].map(sanitizeCsvCell).join(','));
  });
  return `${rows.join('\n')}\n`;
}

export function stripDangerousKeys(input, depth = 0) {
  if (depth > 8 || input === null || typeof input !== 'object') return input;
  if (Array.isArray(input)) return input.slice(0, 250).map((x) => stripDangerousKeys(x, depth + 1));
  const clean = Object.create(null);
  for (const key of Object.keys(input)) {
    if (!DANGEROUS_KEYS.has(key)) clean[key] = stripDangerousKeys(input[key], depth + 1);
  }
  return clean;
}

export function safeParseArchiveJson(rawText) {
  if (typeof rawText !== 'string' || !rawText.length) throw new Error('Archive JSON input is empty.');
  if (rawText.length > 262144) throw new Error('Archive JSON exceeds the 256 KB safety limit.');
  let parsed;
  try { parsed = JSON.parse(rawText); } catch { throw new Error('Invalid JSON syntax.'); }
  const safe = stripDangerousKeys(parsed);
  if (!safe || typeof safe !== 'object' || Array.isArray(safe)) throw new Error('Archive root must be an object.');
  const rawList = Array.isArray(safe.artifacts) ? safe.artifacts : [];
  if (!rawList.length) throw new Error('Archive JSON must contain at least one entry in "artifacts".');

  const artifacts = rawList.slice(0, 120).map((item, idx) => {
    const mNum = Number(item?.month);
    const month = Number.isInteger(mNum) && mNum >= 1 && mNum <= 12 ? mNum : ((idx % 12) + 1);
    const disc = VALID_DISCIPLINES.has(String(item?.discipline || '').toLowerCase()) ? String(item.discipline).toLowerCase() : 'appsec';
    const sNum = Number(item?.scope);
    return {
      id: sanitizeText(item?.id || `custom-${idx + 1}`, 48).replace(/[^a-zA-Z0-9_-]/g, '-'),
      title: sanitizeText(item?.title || `Artifact ${idx + 1}`, 80),
      subtitle: sanitizeText(item?.subtitle || '', 110),
      month, date: sanitizeText(item?.date || `2026-${String(month).padStart(2, '0')}`, 20),
      discipline: disc, language: sanitizeText(item?.language || 'JavaScript', 28),
      scope: Number.isFinite(sNum) ? Math.min(5, Math.max(1, Math.round(sNum))) : 3,
      summary: sanitizeText(item?.summary || 'Custom imported 2026 archive milestone.', 280),
      fieldNote: sanitizeText(item?.fieldNote || 'Imported via local JSON archive.', 280),
      url: safeUrl(item?.url || ''),
      tags: (Array.isArray(item?.tags) ? item.tags : []).slice(0, 6).map((t) => sanitizeText(t, 28)).filter(Boolean),
    };
  });

  const intentions2027 = (Array.isArray(safe.intentions2027) ? safe.intentions2027 : []).slice(0, 12).map((s) => sanitizeText(s, 180)).filter(Boolean);
  const principles = (Array.isArray(safe.principles) ? safe.principles : []).slice(0, 6).map((s) => sanitizeText(s, 180)).filter(Boolean);
  return {
    ownerName: sanitizeText(safe.ownerName || 'Independent Builder', 72),
    handle: sanitizeGithubHandle(safe.handle || '') || 'custom-archive',
    role: sanitizeText(safe.role || 'Software Engineer', 96),
    location: sanitizeText(safe.location || 'Global', 64),
    editionTitle: sanitizeText(safe.editionTitle || 'The 2026 Engineering Folio', 96),
    thesis: sanitizeText(safe.thesis || 'A personal, portable record of what shipped in 2026.', 340),
    sourceLabel: 'Imported Local JSON',
    statsOverride: {
      totalPublicRepos2026: artifacts.length,
      interactiveLabs: Number.isFinite(Number(safe.statsOverride?.interactiveLabs)) ? Math.max(0, Math.min(9999, Math.round(Number(safe.statsOverride.interactiveLabs)))) : 0,
    },
    principles: principles.length ? principles : ['Ship verifiable work offline.', 'Keep personal archives portable.'],
    intentions2027: intentions2027.length ? intentions2027 : ['Ship fewer, deeper tools in 2027.'],
    unlockYear: sanitizeText(safe.unlockYear || '2027-12-31', 16),
    artifacts,
  };
}

export function hexToRgb(hex) {
  const m = /^#([0-9a-fA-F]{6})$/.exec(String(hex || '').trim());
  if (!m) throw new Error(`Invalid hex color: ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((ch) => {
    const s = ch / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function wcagContrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
