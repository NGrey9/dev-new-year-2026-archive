/**
 * Live public GitHub 2026 loader, discipline classifier, timeline aggregator,
 * and graceful rate-limit (403) / offline fallback engine.
 */

import { safeUrl, sanitizeGithubHandle, sanitizeText } from './security.mjs';
import { MONTH_LABELS, SAMPLE_PERSONAS } from './data-default.mjs';

const DISCIPLINE_PATTERNS = [
  { id: 'solana', re: /\b(solana|anchor|spl|soroban|stellar|blockchain|web3|wallet|escrow|token-2022|memo|validator|subnet|consensus)\b/i },
  { id: 'voice-ai', re: /\b(voice|twilio|audio|speech|agent|agentic|llm|gemini|ai|mcp-server|assistant|triage|chat)\b/i },
  { id: 'appsec', re: /\b(security|sec|audit|firewall|guard|fence|rls|owasp|webhook|vuln|scan|sarif|xss|csrf|auth|crypto|pentest|sandbox)\b/i },
  { id: 'compliance', re: /\b(compliance|invoice|einvoice|cra|tls|cert|ci|cli|infra|terraform|docker|k8s|postgres|sqlite|db|devops|monitor)\b/i },
  { id: 'labs', re: /\b(studio|lab|demo|3d|webgl|three|canvas|svg|ui|css|design|visual|game|interactive|portfolio|archive|a11y|wcag)\b/i },
];

export function classifyDiscipline(name, description, topics = [], language = '') {
  const hay = `${name || ''} ${description || ''} ${(topics || []).join(' ')} ${language || ''}`;
  for (const r of DISCIPLINE_PATTERNS) if (r.re.test(hay)) return r.id;
  const lang = String(language || '').toLowerCase();
  if (lang === 'html' || lang === 'css') return 'labs';
  if (lang === 'rust' || lang === 'go') return 'compliance';
  return 'appsec';
}

export function transformGithubPayload(user, repos, targetYear = 2026) {
  const handle = sanitizeGithubHandle(user?.login || '') || 'developer';
  const ownerName = sanitizeText(user?.name || handle, 72);
  const bio = sanitizeText(user?.bio || `Public GitHub engineering archive for @${handle} during ${targetYear}.`, 320);
  const list = Array.isArray(repos) ? repos : [];
  const sourceRepos = list.filter((r) => r && !r.fork && !r.archived);
  const pool = sourceRepos.length ? sourceRepos : list.filter(Boolean);
  const inYear = pool.filter((r) => String(r.pushed_at || r.updated_at || r.created_at || '').startsWith(`${targetYear}-`));

  const selectedRaw = (inYear.length ? inYear : pool)
    .slice()
    .sort((a, b) => {
      const sA = (Number(a.stargazers_count) || 0) * 3 + (a.description ? 2 : 0);
      const sB = (Number(b.stargazers_count) || 0) * 3 + (b.description ? 2 : 0);
      return sB !== sA ? sB - sA : String(b.pushed_at || '').localeCompare(String(a.pushed_at || ''));
    })
    .slice(0, 24);

  const artifacts = selectedRaw.map((repo, idx) => {
    const datePart = String(repo.pushed_at || repo.updated_at || repo.created_at || `${targetYear}-06-15`).slice(0, 10);
    const mMatch = /^\d{4}-(\d{2})/.exec(datePart);
    const month = mMatch ? Math.min(12, Math.max(1, parseInt(mMatch[1], 10))) : ((idx % 12) + 1);
    const stars = Math.max(0, Number(repo.stargazers_count) || 0);
    const forks = Math.max(0, Number(repo.forks_count) || 0);
    const topics = Array.isArray(repo.topics) ? repo.topics : [];
    const language = sanitizeText(repo.language || 'Code', 28);
    return {
      id: sanitizeText(repo.name || `repo-${idx + 1}`, 48).replace(/[^a-zA-Z0-9_-]/g, '-'),
      title: sanitizeText(repo.name || `Repository ${idx + 1}`, 80),
      subtitle: sanitizeText(`${language} · Updated ${datePart}`, 110),
      month, date: datePart,
      discipline: classifyDiscipline(repo.name, repo.description, topics, repo.language),
      language, scope: stars >= 25 ? 5 : stars >= 5 ? 4 : repo.description ? 4 : 3,
      summary: sanitizeText(repo.description || `Open-source ${language} repository active in ${targetYear}.`, 260),
      fieldNote: stars > 0 || forks > 0
        ? `Public signal: ${stars} star${stars === 1 ? '' : 's'}, ${forks} fork${forks === 1 ? '' : 's'}. Last pushed ${datePart}.`
        : `Shipped in ${language}; last updated ${datePart}. Click to inspect source on GitHub.`,
      url: safeUrl(repo.html_url || `https://github.com/${handle}/${repo.name || ''}`),
      tags: topics.slice(0, 4).map((t) => sanitizeText(t, 24)).filter(Boolean),
    };
  });
  artifacts.sort((a, b) => a.month - b.month || a.date.localeCompare(b.date));
  const topLangs = computeLanguageBreakdown(artifacts).slice(0, 3).map((l) => l.language).join(', ') || 'multiple languages';

  return {
    ownerName, handle,
    role: sanitizeText(user?.company || `GitHub Builder (@${handle})`, 96),
    location: sanitizeText(user?.location || 'GitHub Open Web', 64),
    editionTitle: `${ownerName}'s ${targetYear} Folio`,
    thesis: bio,
    sourceLabel: inYear.length
      ? `Live GitHub API (@${handle} · ${inYear.length} active ${targetYear} repos)`
      : `Live GitHub API (@${handle} · ${artifacts.length} recent public repos)`,
    statsOverride: { totalPublicRepos2026: inYear.length || Number(user?.public_repos) || artifacts.length, interactiveLabs: Number(user?.public_gists) || 0, externalRuntimeCdns: 0 },
    principles: [`Primary stack across ${targetYear}: ${topLangs}.`, `Built in the open across ${inYear.length || artifacts.length} public repositories.`],
    intentions2027: [`Carry the strongest ${targetYear} lessons into sustainable 2027 releases.`, 'Seal a verifiable snapshot of this archive before the new year begins.'],
    unlockYear: '2027-12-31',
    artifacts: artifacts.length ? artifacts : SAMPLE_PERSONAS.ngrey9.artifacts.slice(0, 4),
  };
}

export async function fetchGithubArchive(rawHandle, fetchImpl = globalThis.fetch) {
  const handle = sanitizeGithubHandle(rawHandle);
  if (!handle) return { ok: false, reason: 'invalid-handle', message: 'Enter a valid GitHub handle (1–39 alphanumeric characters or hyphens).' };
  if (typeof fetchImpl !== 'function') return { ok: false, reason: 'offline', message: 'Network fetch unavailable. Use a sample preset or import JSON.' };

  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 9000) : null;
  const opts = { headers: { Accept: 'application/vnd.github+json' }, ...(ctrl ? { signal: ctrl.signal } : {}) };

  try {
    const [uRes, rRes] = await Promise.all([
      fetchImpl(`https://api.github.com/users/${encodeURIComponent(handle)}`, opts),
      fetchImpl(`https://api.github.com/users/${encodeURIComponent(handle)}/repos?per_page=100&sort=pushed&type=owner`, opts),
    ]);
    if (uRes.status === 404) return { ok: false, reason: 'not-found', message: `GitHub user "@${handle}" was not found.` };
    if (uRes.status === 403 || rRes.status === 403) {
      const reset = uRes.headers?.get?.('x-ratelimit-reset') || rRes.headers?.get?.('x-ratelimit-reset');
      const resetLabel = reset ? new Date(Number(reset) * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'shortly';
      if (handle.toLowerCase() === 'ngrey9') {
        return { ok: true, fallbackUsed: true, archive: structuredClone(SAMPLE_PERSONAS.ngrey9), message: `GitHub rate limit hit (resets ${resetLabel}). Loaded verified local @NGrey9 2026 snapshot.` };
      }
      return { ok: false, reason: 'rate-limit', message: `GitHub unauthenticated API rate limit reached (resets ${resetLabel}). Try an offline preset or JSON import.` };
    }
    if (!uRes.ok || !rRes.ok) return { ok: false, reason: 'http-error', message: `GitHub returned HTTP ${uRes.status}/${rRes.status}. Offline presets remain ready.` };

    const archive = transformGithubPayload(await uRes.json(), await rRes.json(), 2026);
    return { ok: true, fallbackUsed: false, archive, message: `Loaded live 2026 GitHub archive for @${archive.handle} (${archive.artifacts.length} plates).` };
  } catch (err) {
    if (handle.toLowerCase() === 'ngrey9') {
      return { ok: true, fallbackUsed: true, archive: structuredClone(SAMPLE_PERSONAS.ngrey9), message: 'Network unavailable; restored verified offline @NGrey9 2026 archive.' };
    }
    return { ok: false, reason: 'network', message: `${err?.name === 'AbortError' ? 'Request timed out' : 'Network offline'}. Explore sample presets or import JSON.` };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function computeLanguageBreakdown(artifacts) {
  const map = new Map();
  const list = Array.isArray(artifacts) ? artifacts : [];
  for (const item of list) map.set(item?.language || 'Other', (map.get(item?.language || 'Other') || 0) + 1);
  const total = list.length || 1;
  return Array.from(map.entries())
    .map(([language, count]) => ({ language, count, pct: Math.round((count / total) * 100) }))
    .sort((a, b) => b.count - a.count || a.language.localeCompare(b.language));
}

export function computeMonthlyCadence(artifacts) {
  const counts = new Array(12).fill(0);
  for (const item of Array.isArray(artifacts) ? artifacts : []) {
    const m = Number(item?.month);
    if (Number.isInteger(m) && m >= 1 && m <= 12) counts[m - 1] += 1;
  }
  return MONTH_LABELS.map((label, idx) => ({ month: idx + 1, label, count: counts[idx] }));
}
