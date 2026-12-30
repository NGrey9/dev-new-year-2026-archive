/**
 * FOLIO // 2026 — Interactive Application Controller (Zero Dependencies)
 * Strict esc() + safeUrl() rendering across all dynamic DOM insertions.
 */

import { DISCIPLINE_META, MONTH_LABELS, SAMPLE_PERSONAS } from './data-default.mjs';
import { fetchGithubArchive } from './github-loader.mjs';
import { renderConstellationSvg, renderRhythmSvg } from './constellation.mjs';
import { generateArchivePosterSvg, renderSvgToPngBlob } from './poster.mjs';
import { buildLocalCuratorialNote, buildGeminiCuratorPrompt, requestGeminiCuratorNote } from './curator.mjs';
import {
  buildSolanaCliCommand,
  buildSolanaMemoText,
  buildUnsignedSolanaMemoMessage,
  computeArchiveDigest,
  fetchDevnetAnchorBeacon,
  inspectSolanaAddress2026,
  verifySolanaMemoTransaction,
} from './solana-capsule.mjs';
import { esc, safeParseArchiveJson, safeUrl, sanitizeText, toSafeCsv } from './security.mjs';

const state = {
  archive: structuredClone(SAMPLE_PERSONAS.ngrey9),
  activePreset: 'ngrey9',
  selectedId: SAMPLE_PERSONAS.ngrey9.artifacts[0].id,
  activeDiscipline: 'all',
  searchQuery: '',
  theme: 'light',
  motion: 'full',
  posterPalette: 'cotton',
  posterDensity: 'highlights',
  posterIncludeSeal: true,
  digest: { sha256: '', shortDigest: '', byteLength: 0 },
  solanaMemo: '',
  devnetBlockhash: '',
  curatorialNote: null,
  lastSolanaAddressResult: null,
};

const $ = (id) => document.getElementById(id);

function setStatus(id, message, level = 'ok') {
  const el = $(id);
  if (!el) return;
  el.textContent = message;
  el.classList.remove('is-warn', 'is-error');
  if (level === 'warn') el.classList.add('is-warn');
  if (level === 'error') el.classList.add('is-error');
}

function safeFileSlug() {
  return sanitizeText(state.archive.handle || 'archive', 32).replace(/[^a-zA-Z0-9_-]/g, '') || 'archive';
}

function getFilteredArtifacts() {
  const q = state.searchQuery.trim().toLowerCase();
  return state.archive.artifacts.filter((item) => {
    if (state.activeDiscipline !== 'all' && item.discipline !== state.activeDiscipline) return false;
    if (!q) return true;
    const hay = `${item.title} ${item.subtitle} ${item.language} ${item.summary} ${(item.tags || []).join(' ')}`.toLowerCase();
    return hay.includes(q);
  });
}

function triggerDownload(filename, content, mimeType) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function selectArtifact(id, focusNode = false) {
  if (!id) return;
  state.selectedId = id;
  renderConstellationAndRhythm();
  renderCatalog();
  if (focusNode) {
    $('constellation-mount').querySelector(`.star-node[data-artifact-id="${CSS.escape(id)}"]`)?.focus();
  }
}

function renderHero() {
  const a = state.archive;
  $('source-badge').textContent = a.sourceLabel || 'Local 2026 Archive';
  $('hero-title').textContent = a.editionTitle || 'The 2026 Engineering Folio';
  $('hero-byline').innerHTML = `${esc(a.ownerName)} (<span class="mono">@${esc(a.handle)}</span>) &mdash; ${esc(a.role)}`;
  $('hero-thesis').textContent = a.thesis;
  $('stat-plates').textContent = String(a.artifacts.length);
  $('stat-repos').textContent = String(a.statsOverride?.totalPublicRepos2026 || a.artifacts.length);
  const labsCount = Number(a.statsOverride?.interactiveLabs || 0);
  if (labsCount > 0) {
    $('stat-third-label').textContent = 'Live Browser Labs';
    $('stat-labs').textContent = String(labsCount);
  } else {
    $('stat-third-label').textContent = 'Core Languages';
    $('stat-labs').textContent = String(new Set(a.artifacts.map((x) => x.language).filter(Boolean)).size || 1);
  }
  $('stat-cdns').textContent = '0';
}

function renderConstellationAndRhythm() {
  const filtered = getFilteredArtifacts();
  const displayList = filtered.length ? filtered : state.archive.artifacts;
  if (!displayList.some((x) => x.id === state.selectedId) && displayList.length > 0) {
    state.selectedId = displayList[0].id;
  }
  $('constellation-mount').innerHTML = renderConstellationSvg({
    artifacts: state.archive.artifacts,
    selectedId: state.selectedId,
    activeDiscipline: state.activeDiscipline,
    theme: state.theme,
  });
  $('rhythm-mount').innerHTML = renderRhythmSvg({ artifacts: displayList, theme: state.theme });

  const nodes = Array.from($('constellation-mount').querySelectorAll('.star-node'));
  nodes.forEach((nodeEl, idx) => {
    const id = nodeEl.getAttribute('data-artifact-id');
    nodeEl.addEventListener('click', () => selectArtifact(id));
    nodeEl.addEventListener('keydown', (evt) => {
      if (evt.key === 'Enter' || evt.key === ' ') {
        evt.preventDefault();
        selectArtifact(id, true);
      } else if (evt.key === 'ArrowRight' || evt.key === 'ArrowDown') {
        evt.preventDefault();
        selectArtifact(nodes[(idx + 1) % nodes.length]?.getAttribute('data-artifact-id'), true);
      } else if (evt.key === 'ArrowLeft' || evt.key === 'ArrowUp') {
        evt.preventDefault();
        selectArtifact(nodes[(idx - 1 + nodes.length) % nodes.length]?.getAttribute('data-artifact-id'), true);
      }
    });
  });
  renderSpecimenInspector();
}

function renderSpecimenInspector() {
  const list = state.archive.artifacts;
  const idx = Math.max(0, list.findIndex((x) => x.id === state.selectedId));
  const item = list[idx];
  const mount = $('specimen-inspector');
  if (!item) { mount.innerHTML = '<p>No artifacts loaded yet.</p>'; return; }

  const plateNum = String(idx + 1).padStart(2, '0');
  const discMeta = DISCIPLINE_META[item.discipline] || DISCIPLINE_META.appsec;
  const link = safeUrl(item.url);
  const tagsHtml = (item.tags || []).map((t) => `<span class="micro-tag">#${esc(t)}</span>`).join('');

  mount.innerHTML = `
    <div class="inspector-top">
      <div>
        <div class="inspector-meta">
          <span>PLATE ${esc(plateNum)} / ${esc(String(list.length).padStart(2, '0'))}</span>
          <span class="disc-badge" data-disc="${esc(item.discipline)}">${esc(discMeta.label)}</span>
          <span>${esc(item.date || `${MONTH_LABELS[(item.month || 1) - 1]} 2026`)}</span>
          <span>${esc(item.language)}</span>
        </div>
        <h3 class="inspector-title">${esc(item.title)}</h3>
        ${item.subtitle ? `<p class="inspector-subtitle">${esc(item.subtitle)}</p>` : ''}
      </div>
      <div class="inspector-nav">
        <button type="button" class="btn-secondary" id="btn-prev-plate" aria-label="Previous plate">&larr; Prev</button>
        <button type="button" class="btn-secondary" id="btn-next-plate" aria-label="Next plate">Next &rarr;</button>
      </div>
    </div>
    <div class="inspector-body">
      <div>
        <span class="mono-label">Architectural Summary</span>
        <p>${esc(item.summary)}</p>
        <div class="tag-row">
          ${tagsHtml}
          ${link ? `<a class="micro-tag" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Inspect Source &nearr;</a>` : ''}
        </div>
      </div>
      <div class="field-note-box">
        <span class="mono-label">Field Note // What Broke &amp; What I Learned</span>
        <p>${esc(item.fieldNote)}</p>
      </div>
    </div>`;

  $('btn-prev-plate')?.addEventListener('click', () => selectArtifact(list[(idx - 1 + list.length) % list.length].id));
  $('btn-next-plate')?.addEventListener('click', () => selectArtifact(list[(idx + 1) % list.length].id));
}

function renderCatalog() {
  const filtered = getFilteredArtifacts();
  const total = state.archive.artifacts.length;
  $('catalog-count').textContent = `Showing ${filtered.length} of ${total} plate${total === 1 ? '' : 's'}`;
  const grid = $('catalog-grid');
  if (!filtered.length) {
    grid.innerHTML = '<div class="card-panel"><p>No plates match that filter. Clear the search box or select "All Plates".</p></div>';
    return;
  }
  grid.innerHTML = filtered.map((item) => {
    const num = String(state.archive.artifacts.findIndex((x) => x.id === item.id) + 1).padStart(2, '0');
    const discMeta = DISCIPLINE_META[item.discipline] || DISCIPLINE_META.appsec;
    const isSel = item.id === state.selectedId;
    const link = safeUrl(item.url);
    return `
      <article class="plate-card${isSel ? ' is-selected' : ''}" data-disc="${esc(item.discipline)}" data-card-id="${esc(item.id)}" tabindex="0" role="button" aria-pressed="${isSel ? 'true' : 'false'}">
        <div>
          <div class="plate-card-meta">
            <span>PLATE ${esc(num)} &middot; ${esc(item.date || MONTH_LABELS[(item.month || 1) - 1])}</span>
            <span class="disc-badge" data-disc="${esc(item.discipline)}">${esc(discMeta.short)}</span>
          </div>
          <h3>${esc(item.title)}</h3>
          <p>${esc(item.summary)}</p>
        </div>
        <div class="plate-card-foot">
          <span>${esc(item.language)}</span>
          ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" data-stop-card="1">Source &nearr;</a>` : '<span>Local Moment</span>'}
        </div>
      </article>`;
  }).join('');

  grid.querySelectorAll('.plate-card').forEach((card) => {
    const id = card.getAttribute('data-card-id');
    card.addEventListener('click', (evt) => { if (!evt.target.closest('[data-stop-card]')) selectArtifact(id); });
    card.addEventListener('keydown', (evt) => {
      if (evt.key === 'Enter' || evt.key === ' ') { evt.preventDefault(); selectArtifact(id); }
    });
  });
}

function renderTimeCapsuleLists() {
  $('intentions-list').innerHTML = (state.archive.intentions2027 || []).map((s) => `<li>${esc(s)}</li>`).join('');
  $('principles-list').innerHTML = (state.archive.principles || []).map((s) => `<li>${esc(s)}</li>`).join('');
  const sel = $('unlock-year-select');
  if (sel && ['2027-12-31', '2028-01-01', '2030-01-01'].includes(state.archive.unlockYear)) sel.value = state.archive.unlockYear;
}

function renderCuratorNote() {
  const note = state.curatorialNote || buildLocalCuratorialNote(state.archive);
  $('curator-mode-badge').textContent =
    note.mode === 'google-ai-gemini' ? 'GOOGLE AI · GEMINI 2.5 FLASH CURATOR' : 'LOCAL DETERMINISTIC CURATOR (OFFLINE)';
  $('curator-headline').textContent = note.headline;
  $('curator-essay').textContent = note.essay;
  $('curator-prompt').textContent = note.reflectionPrompt;
  $('gemini-prompt-preview').textContent = buildGeminiCuratorPrompt(state.archive);
}

function renderPosterPreview() {
  $('poster-preview-mount').innerHTML = generateArchivePosterSvg({
    archive: state.archive,
    paletteId: state.posterPalette,
    density: state.posterDensity,
    includeSeal: state.posterIncludeSeal,
    digestShort: state.digest.shortDigest || 'computing',
    solanaMemo: state.solanaMemo,
  });
}

async function refreshSealAndPoster() {
  state.digest = await computeArchiveDigest(state.archive);
  state.solanaMemo = buildSolanaMemoText(state.archive, state.digest.sha256);
  const wire = buildUnsignedSolanaMemoMessage({ recentBlockhash: state.devnetBlockhash, memoText: state.solanaMemo });
  $('capsule-sha256').textContent = state.digest.sha256;
  $('capsule-memo').textContent = state.solanaMemo;
  $('capsule-wire').textContent = `${wire.messageBase64} (${wire.messageBytes.length} B legacy wire · ${wire.memoByteLength} B memo)`;
  $('solana-cli-preview').textContent = buildSolanaCliCommand(state.solanaMemo);
  renderPosterPreview();
}

async function renderAll() {
  state.curatorialNote = null;
  renderHero();
  renderConstellationAndRhythm();
  renderCatalog();
  renderTimeCapsuleLists();
  renderCuratorNote();
  await refreshSealAndPoster();
}

function updateActiveButtons(selector, activeVal) {
  document.querySelectorAll(selector).forEach((el) => {
    const val = el.getAttribute('data-preset') || el.getAttribute('data-discipline') || el.getAttribute('data-palette');
    el.classList.toggle('is-active', val === activeVal);
  });
}

function bindEvents() {
  $('btn-theme').addEventListener('click', () => {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    $('btn-theme').setAttribute('aria-pressed', String(state.theme === 'dark'));
    $('theme-label').textContent = state.theme === 'dark' ? 'Slate Mode' : 'Linen Mode';
    renderConstellationAndRhythm();
  });

  $('btn-motion').addEventListener('click', () => {
    state.motion = state.motion === 'full' ? 'reduced' : 'full';
    document.documentElement.setAttribute('data-motion', state.motion);
    $('btn-motion').setAttribute('aria-pressed', String(state.motion === 'reduced'));
    $('motion-label').textContent = state.motion === 'reduced' ? 'Motion: Off' : 'Motion: On';
  });

  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    state.motion = 'reduced';
    document.documentElement.setAttribute('data-motion', 'reduced');
    $('btn-motion').setAttribute('aria-pressed', 'true');
    $('motion-label').textContent = 'Motion: Off';
  }

  $('github-form').addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const btn = $('btn-load-github');
    btn.disabled = true;
    btn.textContent = 'Loading...';
    setStatus('loader-status', `Querying public GitHub API for "${sanitizeText($('github-handle').value, 40)}"...`);
    try {
      const res = await fetchGithubArchive($('github-handle').value);
      if (res.ok) {
        state.archive = res.archive;
        state.activePreset = '';
        state.selectedId = res.archive.artifacts[0]?.id || '';
        state.activeDiscipline = 'all';
        state.searchQuery = '';
        $('catalog-search').value = '';
        updateActiveButtons('[data-preset]', '');
        updateActiveButtons('[data-discipline]', 'all');
        await renderAll();
        setStatus('loader-status', res.message, res.fallbackUsed ? 'warn' : 'ok');
      } else {
        setStatus('loader-status', res.message, 'warn');
      }
    } finally {
      btn.disabled = false;
      btn.textContent = 'Load 2026';
    }
  });

  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const key = btn.getAttribute('data-preset');
      if (!SAMPLE_PERSONAS[key]) return;
      state.archive = structuredClone(SAMPLE_PERSONAS[key]);
      state.activePreset = key;
      state.selectedId = state.archive.artifacts[0]?.id || '';
      state.activeDiscipline = 'all';
      state.searchQuery = '';
      $('catalog-search').value = '';
      updateActiveButtons('[data-preset]', key);
      updateActiveButtons('[data-discipline]', 'all');
      await renderAll();
      setStatus('loader-status', `Loaded edition: ${state.archive.sourceLabel}`);
    });
  });

  $('json-file-input').addEventListener('change', async (evt) => {
    const file = evt.target.files?.[0];
    if (!file) return;
    try {
      const parsed = safeParseArchiveJson(await file.text());
      state.archive = parsed;
      state.activePreset = '';
      state.selectedId = parsed.artifacts[0]?.id || '';
      state.activeDiscipline = 'all';
      updateActiveButtons('[data-preset]', '');
      updateActiveButtons('[data-discipline]', 'all');
      await renderAll();
      setStatus('loader-status', `Imported "${sanitizeText(file.name, 48)}" (${parsed.artifacts.length} plates validated).`);
    } catch (err) {
      setStatus('loader-status', err?.message || 'Unable to parse archive JSON.', 'error');
    } finally {
      evt.target.value = '';
    }
  });

  $('btn-export-json').addEventListener('click', () => {
    const slug = safeFileSlug();
    triggerDownload(`folio-2026-${slug}.json`, `${JSON.stringify(state.archive, null, 2)}\n`, 'application/json;charset=utf-8');
    setStatus('loader-status', `Exported portable archive JSON for @${slug}.`);
  });

  $('btn-export-csv').addEventListener('click', () => {
    const slug = safeFileSlug();
    triggerDownload(`folio-2026-${slug}.csv`, toSafeCsv(state.archive), 'text/csv;charset=utf-8');
    setStatus('loader-status', `Exported OWASP CWE-1236 formula-safe CSV for @${slug}.`);
  });

  document.querySelectorAll('[data-discipline]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeDiscipline = btn.getAttribute('data-discipline') || 'all';
      updateActiveButtons('[data-discipline]', state.activeDiscipline);
      renderConstellationAndRhythm();
      renderCatalog();
    });
  });

  $('catalog-search').addEventListener('input', (evt) => {
    state.searchQuery = evt.target.value;
    renderConstellationAndRhythm();
    renderCatalog();
  });

  $('moment-form').addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const title = sanitizeText($('moment-title').value, 72);
    const summary = sanitizeText($('moment-summary').value, 240);
    if (!title || !summary) return;
    const month = Math.min(12, Math.max(1, Number($('moment-month').value) || 12));
    const id = `moment-${Date.now().toString(36)}`;
    state.archive.artifacts.push({
      id,
      title,
      subtitle: `${MONTH_LABELS[month - 1]} 2026 · Personal Milestone`,
      month,
      date: `2026-${String(month).padStart(2, '0')}`,
      discipline: $('moment-discipline').value || 'appsec',
      language: sanitizeText($('moment-lang').value || 'Note', 24),
      scope: 4,
      summary,
      fieldNote: sanitizeText($('moment-note').value || 'Personal 2026 milestone added in browser.', 240),
      url: safeUrl($('moment-url').value),
      tags: ['personal-2026'],
    });
    state.archive.artifacts.sort((a, b) => a.month - b.month);
    state.selectedId = id;
    $('moment-form').reset();
    $('moment-drawer').open = false;
    await renderAll();
    setStatus('loader-status', `Added "${title}" and refreshed SHA-256 seal.`);
  });

  const tabs = [
    { btn: $('tab-intentions'), panel: $('panel-intentions') },
    { btn: $('tab-principles'), panel: $('panel-principles') },
  ];
  tabs.forEach(({ btn }) => {
    btn.addEventListener('click', () => {
      tabs.forEach((t) => {
        const active = t.btn === btn;
        t.btn.classList.toggle('is-active', active);
        t.btn.setAttribute('aria-selected', String(active));
        t.panel.hidden = !active;
      });
    });
  });

  $('unlock-year-select').addEventListener('change', async (evt) => {
    state.archive.unlockYear = evt.target.value;
    await refreshSealAndPoster();
  });

  $('intention-form').addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const goal = sanitizeText($('intention-input').value, 180);
    if (!goal) return;
    state.archive.intentions2027.push(goal);
    $('intention-input').value = '';
    renderTimeCapsuleLists();
    renderCuratorNote();
    await refreshSealAndPoster();
  });

  $('btn-run-gemini').addEventListener('click', async () => {
    setStatus('gemini-status', 'Requesting structured curatorial note from Gemini 2.5 Flash...');
    const res = await requestGeminiCuratorNote(state.archive, $('gemini-key').value);
    if (res.ok) {
      state.curatorialNote = res.note;
      renderCuratorNote();
      $('gemini-key').value = '';
      setStatus('gemini-status', 'Updated curatorial note via Gemini 2.5 Flash (key cleared from input).');
    } else {
      setStatus('gemini-status', res.message, 'warn');
    }
  });

  $('btn-devnet-beacon').addEventListener('click', async () => {
    setStatus('solana-status', 'Querying live Solana Devnet slot & latest blockhash...');
    const res = await fetchDevnetAnchorBeacon();
    if (res.ok) {
      state.devnetBlockhash = res.blockhash;
      await refreshSealAndPoster();
      setStatus('solana-status', `Live Solana Devnet slot #${res.slot.toLocaleString()} (epoch ${res.epoch}) bound into unsigned wire payload.`);
    } else {
      setStatus('solana-status', res.message, 'warn');
    }
  });

  $('btn-copy-cli').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(buildSolanaCliCommand(state.solanaMemo));
      setStatus('solana-status', 'Copied $0 Solana Devnet SPL Memo CLI command to clipboard.');
    } catch {
      setStatus('solana-status', 'Clipboard blocked; select and copy the CLI command box below.', 'warn');
    }
  });

  $('btn-wallet-seal').addEventListener('click', () => {
    const provider = window.solana || window.phantom?.solana || window.solflare;
    setStatus(
      'solana-status',
      provider
        ? 'Detected a Solana browser wallet extension. Switch wallet to Devnet and sign the SPL Memo payload ($0 test SOL).'
        : 'No browser wallet extension detected. Use the 1-line Solana CLI Devnet command above or verify any Devnet tx below.',
      provider ? 'ok' : 'warn'
    );
  });

  $('verify-tx-form').addEventListener('submit', async (evt) => {
    evt.preventDefault();
    setStatus('verify-tx-status', 'Verifying transaction on Solana Devnet JSON-RPC...');
    const res = await verifySolanaMemoTransaction($('solana-tx-sig').value, state.digest.shortDigest);
    setStatus('verify-tx-status', res.message, res.ok && res.verified ? 'ok' : res.ok ? 'warn' : 'error');
  });

  $('inspect-addr-form').addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const addr = $('solana-addr-input').value;
    const cluster = $('solana-cluster-select').value;
    const box = $('inspect-addr-status');
    box.textContent = `Inspecting 2026 signatures on Solana ${cluster}...`;
    const res = await inspectSolanaAddress2026(addr, cluster);
    if (!res.ok) { box.textContent = res.message; box.classList.add('is-warn'); return; }
    box.classList.remove('is-warn', 'is-error');
    state.lastSolanaAddressResult = res;
    box.innerHTML = `${esc(`Found ${res.count2026} tx in 2026 (${res.memoCount2026} memo-tagged) out of last ${res.totalInspected} on Solana ${res.cluster}.`)} <button type="button" id="btn-fold-solana" class="chip-btn">Add to 2026 Constellation</button>`;
    $('btn-fold-solana')?.addEventListener('click', async () => {
      const r = state.lastSolanaAddressResult;
      if (!r) return;
      const shortAddr = `${r.address.slice(0, 6)}...${r.address.slice(-4)}`;
      const id = `solana-${r.cluster}-${Date.now().toString(36)}`;
      state.archive.artifacts.push({
        id,
        title: `Solana ${r.cluster} Ledger (${shortAddr})`,
        subtitle: `${r.count2026} on-chain transactions in 2026`,
        month: Number(r.latestDate.slice(5, 7)) || 12,
        date: r.latestDate,
        discipline: 'solana',
        language: 'Solana',
        scope: r.count2026 >= 10 ? 5 : 4,
        summary: `Verified public Solana ${r.cluster} activity totaling ${r.count2026} transactions (${r.memoCount2026} memo-tagged) in 2026.`,
        fieldNote: 'Queried live via browser JSON-RPC getSignaturesForAddress with zero private keys.',
        url: safeUrl(r.explorerUrl),
        tags: ['solana', r.cluster, 'on-chain'],
      });
      state.archive.artifacts.sort((a, b) => a.month - b.month);
      state.selectedId = id;
      await renderAll();
      setStatus('loader-status', `Folded Solana ${r.cluster} activity (${shortAddr}) into your 2026 Constellation.`);
    });
  });

  document.querySelectorAll('[data-palette]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.posterPalette = btn.getAttribute('data-palette') || 'cotton';
      updateActiveButtons('[data-palette]', state.posterPalette);
      renderPosterPreview();
    });
  });

  $('poster-density').addEventListener('change', (evt) => { state.posterDensity = evt.target.value; renderPosterPreview(); });
  $('poster-seal-toggle').addEventListener('change', (evt) => { state.posterIncludeSeal = evt.target.checked; renderPosterPreview(); });

  $('btn-download-svg').addEventListener('click', () => {
    const svg = generateArchivePosterSvg({
      archive: state.archive, paletteId: state.posterPalette, density: state.posterDensity,
      includeSeal: state.posterIncludeSeal, digestShort: state.digest.shortDigest || 'local', solanaMemo: state.solanaMemo,
    });
    triggerDownload(`folio-2026-poster-${safeFileSlug()}.svg`, svg, 'image/svg+xml;charset=utf-8');
    setStatus('poster-status', `Downloaded standalone 1200x1600 print SVG (${state.posterPalette}).`);
  });

  $('btn-download-png').addEventListener('click', async () => {
    const svg = generateArchivePosterSvg({
      archive: state.archive, paletteId: state.posterPalette, density: state.posterDensity,
      includeSeal: state.posterIncludeSeal, digestShort: state.digest.shortDigest || 'local', solanaMemo: state.solanaMemo,
    });
    setStatus('poster-status', 'Rendering 1200x1600 PNG in browser canvas...');
    try {
      const pngBlob = await renderSvgToPngBlob(svg, 1200, 1600);
      triggerDownload(`folio-2026-poster-${safeFileSlug()}.png`, pngBlob, 'image/png');
      setStatus('poster-status', `Downloaded crisp 1200x1600 PNG poster (${Math.round(pngBlob.size / 1024)} KB).`);
    } catch (err) {
      setStatus('poster-status', err?.message || 'PNG export failed in this browser.', 'error');
    }
  });
}

bindEvents();
renderAll();
