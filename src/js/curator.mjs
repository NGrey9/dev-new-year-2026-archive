/**
 * Curatorial Monograph Synthesizer: deterministic offline engine +
 * optional BYOK Google AI Studio (Gemini 2.5 Flash) enhancer.
 */

import { DISCIPLINE_META } from './data-default.mjs';
import { computeLanguageBreakdown, computeMonthlyCadence } from './github-loader.mjs';
import { sanitizeText } from './security.mjs';

export const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

export function buildLocalCuratorialNote(archive) {
  const artifacts = Array.isArray(archive?.artifacts) ? archive.artifacts : [];
  const langs = computeLanguageBreakdown(artifacts);
  const cadence = computeMonthlyCadence(artifacts);
  const discCounts = new Map();
  for (const item of artifacts) discCounts.set(item.discipline || 'appsec', (discCounts.get(item.discipline || 'appsec') || 0) + 1);
  const ranked = Array.from(discCounts.entries()).sort((a, b) => b[1] - a[1]);
  const topDisc = ranked[0] ? DISCIPLINE_META[ranked[0][0]]?.label || ranked[0][0] : 'Engineering Craft';
  const secondDisc = ranked[1] ? DISCIPLINE_META[ranked[1][0]]?.label || ranked[1][0] : null;
  const peak = cadence.slice().sort((a, b) => b.count - a.count)[0];
  const flagship = artifacts.slice().sort((a, b) => (b.scope || 0) - (a.scope || 0))[0];

  const headline = secondDisc ? `A year defined by ${topDisc} meeting ${secondDisc}` : `A focused year dedicated to ${topDisc}`;
  const essay =
    `Across ${artifacts.length} cataloged 2026 plate${artifacts.length === 1 ? '' : 's'}, ${archive?.ownerName || 'this builder'} ` +
    `leaned primarily on ${langs[0]?.language || 'Code'}${langs[1] ? ` and ${langs[1].language}` : ''}, peaking in ` +
    `${peak?.count > 0 ? `${peak.label} 2026 (${peak.count} milestones)` : 'late 2026'}. ` +
    `${flagship ? `Anchor work such as "${flagship.title}" reflects a preference for inspectable, resilient architecture.` : ''}`;
  const reflectionPrompt = `Looking toward ${archive?.unlockYear || '2027-12-31'}: Which single 2026 prototype deserves deeper maintenance over starting three new repos?`;
  return { mode: 'deterministic-local', headline: sanitizeText(headline, 120), essay: sanitizeText(essay, 460), reflectionPrompt: sanitizeText(reflectionPrompt, 220) };
}

export function buildGeminiCuratorPrompt(archive) {
  const list = (Array.isArray(archive?.artifacts) ? archive.artifacts : []).slice(0, 16)
    .map((a) => `- [${a.date}] ${a.title} (${a.language}, ${a.discipline}): ${a.summary}`).join('\n');
  const goals = (Array.isArray(archive?.intentions2027) ? archive.intentions2027 : []).slice(0, 5).map((s) => `- ${s}`).join('\n');
  return [
    'You are chief curator for an annual developer monograph ("FOLIO // 2026").',
    'Write a concrete, zero-buzzword exhibition note based strictly on the provided 2026 artifacts.',
    'Do not invent metrics. Return strict JSON with keys: "headline" (<=110 chars), "essay" (<=420 chars, 2 sentences), "reflectionPrompt" (<=180 chars).',
    `Builder: ${sanitizeText(archive?.ownerName || '', 72)} (@${sanitizeText(archive?.handle || '', 39)})`,
    `Thesis: ${sanitizeText(archive?.thesis || '', 260)}`,
    '2026 Artifacts:', list,
    '2027 Intentions:', goals || '- Continue shipping inspectable open-source work.',
  ].join('\n');
}

export function parseGeminiCuratorResponse(rawJson) {
  const text = rawJson?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text !== 'string' || !text.trim()) throw new Error('Google AI returned an empty payload.');
  const stripped = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    const p = JSON.parse(stripped);
    return {
      mode: 'google-ai-gemini',
      headline: sanitizeText(p?.headline || 'Curatorial Monograph Note', 120),
      essay: sanitizeText(p?.essay || '', 460),
      reflectionPrompt: sanitizeText(p?.reflectionPrompt || 'What single craft habit from 2026 will you keep in 2027?', 220),
    };
  } catch {
    return {
      mode: 'google-ai-gemini',
      headline: 'Curatorial Note (Gemini 2.5 Flash)',
      essay: sanitizeText(stripped, 460),
      reflectionPrompt: 'Which architectural constraint from 2026 will sharpen your 2027 work most?',
    };
  }
}

export async function requestGeminiCuratorNote(archive, apiKey, fetchImpl = globalThis.fetch) {
  const key = String(apiKey || '').trim();
  if (key.length < 12) return { ok: false, message: 'Paste a valid Google AI Studio key (kept strictly in memory, never saved).' };
  if (typeof fetchImpl !== 'function') return { ok: false, message: 'Fetch unavailable.' };
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 14000) : null;
  try {
    const res = await fetchImpl(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildGeminiCuratorPrompt(archive) }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 320, responseMimeType: 'application/json' },
      }),
      ...(ctrl ? { signal: ctrl.signal } : {}),
    });
    if (!res.ok) return { ok: false, message: `Google AI Studio returned HTTP ${res.status}. Offline curator remains active.` };
    return { ok: true, note: parseGeminiCuratorResponse(await res.json()) };
  } catch (err) {
    return { ok: false, message: `Google AI request failed (${err?.name === 'AbortError' ? 'timeout' : 'network'}).` };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
