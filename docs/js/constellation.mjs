/**
 * Accessible SVG 2026 Commit Constellation with deterministic 2D collision
 * avoidance and crisp paint-order text halos + Language/Cadence strip.
 */

import { DISCIPLINE_META, MONTH_LABELS } from './data-default.mjs';
import { computeLanguageBreakdown, computeMonthlyCadence } from './github-loader.mjs';
import { escSvg } from './security.mjs';

export const THEME_PALETTES = Object.freeze({
  light: Object.freeze({
    canvas: '#F6F2E9',
    surface: '#FFFDF8',
    tint: '#EDE6D8',
    rule: '#C9BFA9',
    ruleSoft: '#DCD3C0',
    ink: '#141210',
    inkMuted: '#342F28',
    disciplines: {
      appsec: '#7E1710',
      solana: '#0C4A2D',
      'voice-ai': '#5C3300',
      labs: '#0B3A63',
      compliance: '#441C5C',
    },
    nodeCore: '#FFFDF8',
  }),
  dark: Object.freeze({
    canvas: '#0C1016',
    surface: '#131922',
    tint: '#1B2330',
    rule: '#39465B',
    ruleSoft: '#253042',
    ink: '#F4EFE6',
    inkMuted: '#CFC8BC',
    disciplines: {
      appsec: '#FFA291',
      solana: '#6EE7AC',
      'voice-ai': '#F5C76B',
      labs: '#82CBFF',
      compliance: '#DDAEFF',
    },
    nodeCore: '#0C1016',
  }),
});

const DISCIPLINE_ORDER = ['appsec', 'solana', 'voice-ai', 'labs', 'compliance'];
const ORBIT_Y = [104, 174, 244, 314, 384];
const X_START = 186;
const X_END = 954;
const MONO = "'JetBrains Mono','Cascadia Mono',Consolas,monospace";

function monthToX(month) {
  const m = Math.min(12, Math.max(1, Number(month) || 1));
  return X_START + ((m - 1) / 11) * (X_END - X_START);
}

function truncateLabel(text, maxChars = 16) {
  const s = String(text || '').trim();
  return s.length <= maxChars ? s : `${s.slice(0, maxChars - 1)}…`;
}

export function layoutConstellationNodes(artifacts) {
  const list = Array.isArray(artifacts) ? artifacts : [];
  const buckets = new Map();
  for (const item of list) {
    const dIdx = Math.max(0, DISCIPLINE_ORDER.indexOf(item.discipline));
    const key = `${dIdx}:${item.month}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(item);
  }
  const nodes = [];
  for (const [key, group] of buckets.entries()) {
    const [dStr, mStr] = key.split(':');
    const dIdx = Number(dStr);
    const baseX = monthToX(Number(mStr));
    const baseY = ORBIT_Y[dIdx] ?? ORBIT_Y[0];
    const count = group.length;
    group.forEach((item, idx) => {
      let dx = 0;
      let dy = 0;
      if (count === 2) {
        dx = idx === 0 ? -15 : 15;
        dy = idx === 0 ? -12 : 12;
      } else if (count >= 3) {
        const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
        dx = Math.cos(angle) * Math.min(24, 11 + count * 2.5);
        dy = Math.sin(angle) * Math.min(21, 10 + count * 2);
      }
      const x = Math.round(Math.min(970, Math.max(168, baseX + dx)) * 10) / 10;
      const y = Math.round((baseY + dy) * 10) / 10;
      const radius = 5.5 + Math.min(5, Math.max(1, Number(item.scope) || 3)) * 1.35;
      nodes.push({ item, x, y, radius, disciplineIndex: dIdx });
    });
  }
  nodes.sort((a, b) => a.item.month - b.item.month || a.disciplineIndex - b.disciplineIndex);
  return nodes;
}

function boxesOverlap(a, b, pad = 4) {
  return !(a.x + a.w + pad < b.x || b.x + b.w + pad < a.x || a.y + a.h + pad < b.y || b.y + b.h + pad < a.y);
}

export function renderConstellationSvg({ artifacts, selectedId, activeDiscipline = 'all', theme = 'light' }) {
  const pal = THEME_PALETTES[theme] || THEME_PALETTES.light;
  const nodes = layoutConstellationNodes(artifacts);

  const filaments = [];
  for (const dId of DISCIPLINE_ORDER) {
    const group = nodes.filter((n) => n.item.discipline === dId).sort((a, b) => a.x - b.x || a.y - b.y);
    if (group.length < 2) continue;
    const stroke = pal.disciplines[dId] || pal.ink;
    const opacity = activeDiscipline === 'all' || activeDiscipline === dId ? '0.42' : '0.12';
    for (let i = 0; i < group.length - 1; i += 1) {
      const a = group[i];
      const b = group[i + 1];
      const midX = Math.round(((a.x + b.x) / 2) * 10) / 10;
      const lift = (i % 2 === 0 ? -1 : 1) * Math.min(18, Math.abs(b.x - a.x) * 0.07 + 5);
      const midY = Math.round(((a.y + b.y) / 2 + lift) * 10) / 10;
      filaments.push(
        `<path d="M ${a.x} ${a.y} Q ${midX} ${midY} ${b.x} ${b.y}" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-dasharray="4 4" opacity="${opacity}"/>`
      );
    }
  }

  const monthGrid = MONTH_LABELS.map((label, idx) => {
    const x = Math.round(monthToX(idx + 1) * 10) / 10;
    return `<line x1="${x}" y1="64" x2="${x}" y2="414" stroke="${pal.ruleSoft}" stroke-width="1"/>` +
      `<text x="${x}" y="46" text-anchor="middle" fill="${pal.inkMuted}" font-family="${MONO}" font-size="11" font-weight="600" letter-spacing="1.2">${escSvg(label.toUpperCase())}</text>` +
      `<text x="${x}" y="440" text-anchor="middle" fill="${pal.inkMuted}" font-family="${MONO}" font-size="10">${String(idx + 1).padStart(2, '0')}</text>`;
  }).join('');

  const orbitTracks = DISCIPLINE_ORDER.map((dId, idx) => {
    const y = ORBIT_Y[idx];
    const meta = DISCIPLINE_META[dId];
    const color = pal.disciplines[dId];
    const isDim = activeDiscipline !== 'all' && activeDiscipline !== dId;
    return `<line x1="162" y1="${y}" x2="978" y2="${y}" stroke="${pal.rule}" stroke-width="1" opacity="${isDim ? '0.28' : '0.72'}"/>` +
      `<circle cx="24" cy="${y}" r="4.5" fill="${color}" opacity="${isDim ? '0.35' : '1'}"/>` +
      `<text x="36" y="${y + 4}" fill="${pal.ink}" font-family="'SF Pro Display','Segoe UI',system-ui,sans-serif" font-size="12" font-weight="600" opacity="${isDim ? '0.45' : '1'}">${escSvg(meta.label)}</text>`;
  }).join('');

  // Deterministic 2D collision-free label placement — prioritizes vertical offsets off horizontal track lines
  const placedBoxes = [];
  const labelPriority = nodes.slice().sort((a, b) => {
    if (a.item.id === selectedId) return -1;
    if (b.item.id === selectedId) return 1;
    return (b.item.scope || 0) - (a.item.scope || 0);
  });

  const labelMap = new Map();
  for (const node of labelPriority) {
    const text = truncateLabel(node.item.title.replace(/\s*\([^)]*\)/g, ''), 15);
    const estW = text.length * 6.3 + 8;
    const estH = 15;
    const candidates = [
      { lx: node.x, ly: node.y - node.radius - 9, anchor: 'middle' },
      { lx: node.x, ly: node.y + node.radius + 17, anchor: 'middle' },
      { lx: node.x - node.radius - 6, ly: node.y - 9, anchor: 'end' },
      { lx: node.x - node.radius - 6, ly: node.y + 18, anchor: 'end' },
      { lx: node.x + node.radius + 6, ly: node.y - 9, anchor: 'start' },
      { lx: node.x + node.radius + 6, ly: node.y + 18, anchor: 'start' },
    ];
    for (const cand of candidates) {
      const boxX = cand.anchor === 'middle' ? cand.lx - estW / 2 : cand.anchor === 'end' ? cand.lx - estW : cand.lx;
      const boxY = cand.ly - 11;
      if (boxX < 162 || boxX + estW > 986 || boxY < 58 || boxY + estH > 416) continue;
      const box = { x: boxX, y: boxY, w: estW, h: estH };
      const hitsNode = nodes.some(
        (o) =>
          o.item.id !== node.item.id &&
          o.x + o.radius + 2 > box.x && o.x - o.radius - 2 < box.x + box.w &&
          o.y + o.radius + 2 > box.y && o.y - o.radius - 2 < box.y + box.h
      );
      if (hitsNode || placedBoxes.some((b) => boxesOverlap(box, b, 4))) continue;
      placedBoxes.push(box);
      labelMap.set(node.item.id, { ...cand, text });
      break;
    }
  }

  const starMarkup = nodes.map((node) => {
    const { item, x, y, radius } = node;
    const color = pal.disciplines[item.discipline] || pal.ink;
    const isSelected = item.id === selectedId;
    const isDim = activeDiscipline !== 'all' && activeDiscipline !== item.discipline;
    const opacity = isDim ? '0.26' : '1';
    const label = labelMap.get(item.id);
    const aria = `${item.title}, ${MONTH_LABELS[(item.month || 1) - 1]} 2026, ${DISCIPLINE_META[item.discipline]?.label || item.discipline}, ${item.language}`;
    const reticle = isSelected
      ? `<circle cx="${x}" cy="${y}" r="${radius + 7}" fill="none" stroke="${color}" stroke-width="1.6" stroke-dasharray="3 2"/>` +
        `<circle cx="${x}" cy="${y}" r="${radius + 12}" fill="none" stroke="${color}" stroke-width="1" opacity="0.45"/>`
      : '';
    const labelSvg = label
      ? `<text x="${label.lx}" y="${label.ly}" text-anchor="${label.anchor}" fill="${isSelected ? color : pal.ink}" stroke="${pal.surface}" stroke-width="4" paint-order="stroke" stroke-linejoin="round" font-family="${MONO}" font-size="${isSelected ? '11' : '10'}" font-weight="${isSelected ? '700' : '600'}" opacity="${isDim ? '0.28' : '0.98'}">${escSvg(label.text)}</text>`
      : '';

    return `<g class="star-node${isSelected ? ' is-selected' : ''}" role="button" tabindex="0" data-artifact-id="${escSvg(item.id)}" aria-label="${escSvg(aria)}" aria-pressed="${isSelected ? 'true' : 'false'}">` +
      `<title>${escSvg(aria)}</title>` +
      `<circle cx="${x}" cy="${y}" r="20" fill="transparent"/>` +
      reticle +
      `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}" stroke="${pal.surface}" stroke-width="2" opacity="${opacity}"/>` +
      `<circle cx="${x}" cy="${y}" r="${Math.max(2, radius * 0.32)}" fill="${pal.nodeCore}" opacity="${opacity}"/>` +
      labelSvg +
      '</g>';
  }).join('');

  return `<svg class="constellation-svg" viewBox="0 0 1000 462" width="1000" height="462" role="img" aria-label="Interactive 2026 engineering commit constellation plotting ${nodes.length} artifacts across twelve months and five disciplines">` +
    `<rect x="0" y="0" width="1000" height="462" rx="8" fill="${pal.surface}" stroke="${pal.rule}" stroke-width="1"/>` +
    `<text x="20" y="28" fill="${pal.inkMuted}" font-family="${MONO}" font-size="10.5" font-weight="600" letter-spacing="1.4">FIG. 2026.A // ORBITAL DISCIPLINE CONSTELLATION (JAN – DEC 2026)</text>` +
    `<text x="980" y="28" text-anchor="end" fill="${pal.inkMuted}" font-family="${MONO}" font-size="10.5" font-weight="600">${nodes.length} PLATES INDEXED</text>` +
    `<line x1="16" y1="36" x2="984" y2="36" stroke="${pal.ruleSoft}" stroke-width="1"/>` +
    monthGrid + orbitTracks + filaments.join('') + starMarkup + '</svg>';
}

export function renderRhythmSvg({ artifacts, theme = 'light' }) {
  const pal = THEME_PALETTES[theme] || THEME_PALETTES.light;
  const langs = computeLanguageBreakdown(artifacts).slice(0, 5);
  const cadence = computeMonthlyCadence(artifacts);
  const maxMonth = Math.max(1, ...cadence.map((m) => m.count));
  const swatches = [pal.disciplines.appsec, pal.disciplines.labs, pal.disciplines.solana, pal.disciplines['voice-ai'], pal.disciplines.compliance];

  let cursorX = 20;
  const totalDisp = langs.reduce((sum, l) => sum + l.count, 0) || 1;
  const segs = [];
  const legend = [];
  langs.forEach((l, idx) => {
    const segW = Math.max(8, (l.count / totalDisp) * 440);
    const color = swatches[idx % swatches.length];
    segs.push(`<rect x="${cursorX.toFixed(1)}" y="46" width="${Math.max(4, segW - 2).toFixed(1)}" height="18" rx="2" fill="${color}"/>`);
    cursorX += segW;
    const lx = 20 + (idx % 3) * 150;
    const ly = 88 + Math.floor(idx / 3) * 24;
    legend.push(
      `<rect x="${lx}" y="${ly - 9}" width="10" height="10" rx="2" fill="${color}"/>` +
      `<text x="${lx + 16}" y="${ly}" fill="${pal.ink}" font-family="${MONO}" font-size="11" font-weight="600">${escSvg(truncateLabel(l.language, 11))} ${l.pct}%</text>`
    );
  });

  const bars = cadence.map((m, idx) => {
    const bx = 524 + idx * 37.5;
    const bh = m.count > 0 ? Math.max(6, Math.round((m.count / maxMonth) * 56)) : 3;
    const by = 104 - bh;
    const fill = m.count > 0 ? pal.disciplines.appsec : pal.ruleSoft;
    const ct = m.count > 0
      ? `<text x="${(bx + 11).toFixed(1)}" y="${by - 5}" text-anchor="middle" fill="${pal.ink}" font-family="${MONO}" font-size="10" font-weight="700">${m.count}</text>`
      : '';
    return `<rect x="${bx.toFixed(1)}" y="${by}" width="22" height="${bh}" rx="2" fill="${fill}"/>` + ct +
      `<text x="${(bx + 11).toFixed(1)}" y="121" text-anchor="middle" fill="${pal.inkMuted}" font-family="${MONO}" font-size="10" font-weight="600">${escSvg(m.label[0])}</text>`;
  }).join('');

  return `<svg class="rhythm-svg" viewBox="0 0 1000 136" width="1000" height="136" role="img" aria-label="Language composition and twelve-month shipping cadence chart for 2026">` +
    `<rect x="0" y="0" width="1000" height="136" rx="8" fill="${pal.surface}" stroke="${pal.rule}" stroke-width="1"/>` +
    `<line x1="494" y1="16" x2="494" y2="120" stroke="${pal.ruleSoft}" stroke-width="1"/>` +
    `<text x="20" y="28" fill="${pal.inkMuted}" font-family="${MONO}" font-size="10.5" font-weight="600" letter-spacing="1.2">FIG. 2026.B // LANGUAGE SPECTRUM</text>` +
    segs.join('') + legend.join('') +
    `<text x="524" y="28" fill="${pal.inkMuted}" font-family="${MONO}" font-size="10.5" font-weight="600" letter-spacing="1.2">FIG. 2026.C // MONTHLY SHIPPING CADENCE (JAN – DEC)</text>` +
    bars + '</svg>';
}
