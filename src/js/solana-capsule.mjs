/**
 * Zero-dependency Solana SPL Memo v2 Time-Capsule Seal & Devnet JSON-RPC Verifier.
 * Pure Base58/Base64 codecs, Web Crypto SHA-256 digest, Legacy wire encoder/decoder,
 * and live $0 Solana Devnet JSON-RPC 2.0 verification (zero private keys).
 */

import { sanitizeText } from './security.mjs';

export const SPL_MEMO_V2_PROGRAM_ID = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';
export const SOLANA_DEVNET_RPC = 'https://api.devnet.solana.com';
export const SOLANA_MAINNET_RPC = 'https://solana-rpc.publicnode.com';

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const B58_MAP = new Map(Array.from(B58, (ch, i) => [ch, i]));

export function encodeBase58(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError('encodeBase58 expects Uint8Array');
  if (!bytes.length) return '';
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros += 1;
  const digits = [0];
  for (let i = zeros; i < bytes.length; i += 1) {
    let carry = bytes[i];
    for (let j = 0; j < digits.length; j += 1) {
      carry += digits[j] << 8;
      digits[j] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry > 0) { digits.push(carry % 58); carry = (carry / 58) | 0; }
  }
  let out = '1'.repeat(zeros);
  for (let i = digits.length - 1; i >= 0; i -= 1) out += B58[digits[i]];
  return out;
}

export function decodeBase58(str) {
  const input = String(str || '').trim();
  if (!input) return new Uint8Array(0);
  let zeros = 0;
  while (zeros < input.length && input[zeros] === '1') zeros += 1;
  const bytes = [0];
  for (let i = zeros; i < input.length; i += 1) {
    const val = B58_MAP.get(input[i]);
    if (val === undefined) throw new Error(`Invalid Base58 character "${input[i]}"`);
    let carry = val;
    for (let j = 0; j < bytes.length; j += 1) {
      carry += bytes[j] * 58;
      bytes[j] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) { bytes.push(carry & 0xff); carry >>= 8; }
  }
  while (bytes.length > 1 && bytes[bytes.length - 1] === 0 && input.length > zeros) bytes.pop();
  const hasNonZero = input.length > zeros;
  const out = new Uint8Array(zeros + (hasNonZero ? bytes.length : 0));
  if (hasNonZero) {
    for (let i = 0; i < bytes.length; i += 1) out[zeros + i] = bytes[bytes.length - 1 - i];
  }
  return out;
}

export function isValidSolanaAddress(addr) {
  const s = String(addr || '').trim();
  if (s.length < 32 || s.length > 44) return false;
  try { return decodeBase58(s).length === 32; } catch { return false; }
}

export function isValidSolanaSignature(sig) {
  const s = String(sig || '').trim();
  if (s.length < 80 || s.length > 96) return false;
  try { return decodeBase58(s).length === 64; } catch { return false; }
}

export function bytesToBase64(bytes) {
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export function base64ToBytes(b64) {
  if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(b64, 'base64'));
  const bin = atob(b64);
  return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
}

export function encodeCompactU16(value) {
  let rem = value >>> 0;
  const out = [];
  while (true) {
    let elem = rem & 0x7f;
    rem >>= 7;
    if (rem === 0) { out.push(elem); break; }
    out.push(elem | 0x80);
  }
  return new Uint8Array(out);
}

export function decodeCompactU16(bytes, offset = 0) {
  let value = 0;
  let shift = 0;
  let pos = offset;
  while (pos < bytes.length) {
    const b = bytes[pos++];
    value |= (b & 0x7f) << shift;
    if ((b & 0x80) === 0) return { value, nextOffset: pos };
    shift += 7;
    if (shift > 21) throw new Error('Compact-u16 overflow');
  }
  throw new Error('Truncated compact-u16');
}

export function canonicalCapsuleSnapshot(archive) {
  const artifacts = (Array.isArray(archive?.artifacts) ? archive.artifacts : []).map((a) => ({
    id: String(a.id || ''), title: String(a.title || ''), month: Number(a.month || 1),
    discipline: String(a.discipline || ''), language: String(a.language || ''), url: String(a.url || ''),
  }));
  const intentions2027 = (Array.isArray(archive?.intentions2027) ? archive.intentions2027 : []).map((s) => String(s || '').trim());
  return JSON.stringify({
    schema: 'folio-2026-capsule-v1',
    handle: String(archive?.handle || 'archive'),
    ownerName: String(archive?.ownerName || ''),
    unlockYear: String(archive?.unlockYear || '2027-12-31'),
    artifacts,
    intentions2027,
  });
}

export async function computeArchiveDigest(archive) {
  const bytes = new TextEncoder().encode(canonicalCapsuleSnapshot(archive));
  const hashBytes = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes));
  const sha256 = Array.from(hashBytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return { sha256, shortDigest: sha256.slice(0, 24), byteLength: bytes.length };
}

export function buildSolanaMemoText(archive, digestHex) {
  const handle = sanitizeText(archive?.handle || 'builder', 32).replace(/[^a-zA-Z0-9_-]/g, '') || 'builder';
  const count = Array.isArray(archive?.artifacts) ? archive.artifacts.length : 0;
  const unlock = sanitizeText(archive?.unlockYear || '2027-12-31', 16).replace(/[^0-9-]/g, '') || '2027-12-31';
  const shortHash = String(digestHex || '').replace(/[^0-9a-f]/gi, '').slice(0, 24).toLowerCase();
  return `FOLIO2026|v1|@${handle}|plates=${count}|unlock=${unlock}|sha256=${shortHash}`;
}

export function buildUnsignedSolanaMemoMessage({ feePayer, recentBlockhash, memoText }) {
  const payer = isValidSolanaAddress(feePayer) ? decodeBase58(feePayer) : new Uint8Array(32).fill(1);
  const memoProgram = decodeBase58(SPL_MEMO_V2_PROGRAM_ID);
  const blockhash = isValidSolanaAddress(recentBlockhash) ? decodeBase58(recentBlockhash) : new Uint8Array(32).fill(2);
  const memoBytes = new TextEncoder().encode(String(memoText || ''));
  if (!memoBytes.length || memoBytes.length > 560) throw new Error('Memo text must be 1..560 UTF-8 bytes.');

  const parts = [
    new Uint8Array([1, 0, 1]),
    encodeCompactU16(2),
    payer,
    memoProgram,
    blockhash,
    encodeCompactU16(1),
    new Uint8Array([1, 1, 0]),
    encodeCompactU16(memoBytes.length),
    memoBytes,
  ];
  const msg = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let pos = 0;
  for (const p of parts) { msg.set(p, pos); pos += p.length; }
  return { messageBytes: msg, messageBase64: bytesToBase64(msg), memoProgramId: SPL_MEMO_V2_PROGRAM_ID, memoByteLength: memoBytes.length };
}

export function decodeUnsignedSolanaMemoMessage(messageBytes) {
  const bytes = typeof messageBytes === 'string' ? base64ToBytes(messageBytes) : messageBytes;
  if (!(bytes instanceof Uint8Array) || bytes.length < 104) throw new Error('Truncated Solana Legacy message.');
  const header = { numRequiredSignatures: bytes[0], numReadonlySigned: bytes[1], numReadonlyUnsigned: bytes[2] };
  let pos = 3;
  const keysMeta = decodeCompactU16(bytes, pos);
  pos = keysMeta.nextOffset;
  const accountKeys = [];
  for (let i = 0; i < keysMeta.value; i += 1) {
    accountKeys.push(encodeBase58(bytes.slice(pos, pos + 32)));
    pos += 32;
  }
  const recentBlockhash = encodeBase58(bytes.slice(pos, pos + 32));
  pos += 32;
  const ixCount = decodeCompactU16(bytes, pos);
  pos = ixCount.nextOffset;
  const instructions = [];
  for (let i = 0; i < ixCount.value; i += 1) {
    const programIdIndex = bytes[pos++];
    const accLen = decodeCompactU16(bytes, pos);
    pos = accLen.nextOffset;
    const accounts = Array.from(bytes.slice(pos, pos + accLen.value));
    pos += accLen.value;
    const dataLen = decodeCompactU16(bytes, pos);
    pos = dataLen.nextOffset;
    const data = bytes.slice(pos, pos + dataLen.value);
    pos += dataLen.value;
    const programId = accountKeys[programIdIndex] || '';
    instructions.push({ programId, accounts, memoText: programId === SPL_MEMO_V2_PROGRAM_ID ? new TextDecoder().decode(data) : null });
  }
  return { header, accountKeys, recentBlockhash, instructions };
}

export function buildSolanaCliCommand(memoText) {
  const safeMemo = String(memoText || '').replace(/[^a-zA-Z0-9|@=._-]/g, '');
  return `solana transfer --url devnet --allow-unfunded-recipient --with-memo "${safeMemo}" 11111111111111111111111111111111 0`;
}

async function solanaRpcCall(rpcUrl, method, params, fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== 'function') throw new Error('Fetch unavailable.');
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 8500) : null;
  try {
    const res = await fetchImpl(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      ...(ctrl ? { signal: ctrl.signal } : {}),
    });
    if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
    const data = await res.json();
    if (data.error) throw new Error(data.error.message || 'Solana RPC error');
    return data.result;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function fetchDevnetAnchorBeacon(fetchImpl = globalThis.fetch, rpcUrl = SOLANA_DEVNET_RPC) {
  try {
    const [bh, epoch] = await Promise.all([
      solanaRpcCall(rpcUrl, 'getLatestBlockhash', [{ commitment: 'confirmed' }], fetchImpl),
      solanaRpcCall(rpcUrl, 'getEpochInfo', [{ commitment: 'confirmed' }], fetchImpl),
    ]);
    return {
      ok: true, network: 'Solana Devnet',
      blockhash: bh?.value?.blockhash || '',
      slot: Number(bh?.context?.slot || epoch?.absoluteSlot || 0),
      epoch: Number(epoch?.epoch || 0),
    };
  } catch (err) {
    return {
      ok: false, network: 'Solana Devnet (Offline Mode)',
      message: `Devnet RPC unreachable (${err?.name === 'AbortError' ? 'timeout' : err?.message || 'offline'}); local wire builder remains active.`,
    };
  }
}

export async function verifySolanaMemoTransaction(signature, expectedShortDigest, fetchImpl = globalThis.fetch, rpcUrl = SOLANA_DEVNET_RPC) {
  const cleanSig = String(signature || '').trim();
  if (!isValidSolanaSignature(cleanSig)) {
    return { ok: false, status: 'invalid-signature', message: 'Signature must be a valid 64-byte Base58 Solana tx signature.' };
  }
  try {
    const tx = await solanaRpcCall(rpcUrl, 'getTransaction', [cleanSig, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }], fetchImpl);
    if (!tx) return { ok: false, status: 'not-found', message: 'Transaction not found on Solana Devnet.' };
    const memos = [];
    for (const ix of tx?.transaction?.message?.instructions || []) {
      if (ix?.programId === SPL_MEMO_V2_PROGRAM_ID && typeof ix?.parsed === 'string') memos.push(ix.parsed);
    }
    for (const line of Array.isArray(tx?.meta?.logMessages) ? tx.meta.logMessages : []) {
      const m = /Memo \(len \d+\): "([^"]+)"/.exec(line);
      if (m) memos.push(m[1]);
    }
    const foundMemo = memos[0] || '';
    const verified = Boolean(foundMemo && expectedShortDigest && foundMemo.toLowerCase().includes(String(expectedShortDigest).toLowerCase()));
    return {
      ok: true, verified, status: verified ? 'verified' : foundMemo ? 'digest-mismatch' : 'no-memo',
      slot: Number(tx.slot || 0),
      blockTime: tx.blockTime ? new Date(tx.blockTime * 1000).toISOString() : null,
      memo: foundMemo,
      explorerUrl: `https://explorer.solana.com/tx/${encodeURIComponent(cleanSig)}?cluster=devnet`,
      message: verified
        ? `Verified on Solana Devnet slot #${tx.slot}: on-chain SPL Memo matches this archive's SHA-256.`
        : foundMemo
          ? `Found on-chain SPL Memo at slot #${tx.slot}, but digest differs from the loaded archive.`
          : `Confirmed at slot #${tx.slot}, but no SPL Memo v2 payload was found.`,
    };
  } catch (err) {
    return { ok: false, status: 'rpc-error', message: `Solana Devnet RPC error (${err?.message || 'network'}).` };
  }
}

export async function inspectSolanaAddress2026(address, cluster = 'devnet', fetchImpl = globalThis.fetch) {
  const cleanAddr = String(address || '').trim();
  if (!isValidSolanaAddress(cleanAddr)) return { ok: false, message: 'Address must be a valid 32-byte Base58 Solana public key.' };
  const rpcUrl = cluster === 'mainnet' ? SOLANA_MAINNET_RPC : SOLANA_DEVNET_RPC;
  try {
    const sigs = await solanaRpcCall(rpcUrl, 'getSignaturesForAddress', [cleanAddr, { limit: 100 }], fetchImpl);
    const list = Array.isArray(sigs) ? sigs : [];
    const s2026 = Date.UTC(2026, 0, 1) / 1000;
    const e2026 = Date.UTC(2027, 0, 1) / 1000;
    const in2026 = list.filter((s) => Number(s.blockTime) >= s2026 && Number(s.blockTime) < e2026);
    const latest = in2026[0] || list[0] || null;
    return {
      ok: true, address: cleanAddr, cluster, totalInspected: list.length,
      count2026: in2026.length, memoCount2026: in2026.filter((s) => Boolean(s.memo)).length,
      latestDate: latest?.blockTime ? new Date(latest.blockTime * 1000).toISOString().slice(0, 10) : '2026-12-30',
      explorerUrl: `https://explorer.solana.com/address/${encodeURIComponent(cleanAddr)}${cluster === 'devnet' ? '?cluster=devnet' : ''}`,
    };
  } catch (err) {
    return { ok: false, message: `Solana ${cluster} lookup unavailable (${err?.message || 'offline'}).` };
  }
}
