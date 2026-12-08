/**
 * A reply that announces a change no write made loses only the sentences that announce it (blind spots 2026-12-08,
 * multi.01: « je fais quoi avec mon frigo ? Ah et rajoute du pain » got a recipe and « J'ai ajouté du pain » without
 * the write, and the whole reply became « Je n'ai encore rien modifié »). The recipe stays; the claim goes.
 */

/** Below this, what is left is not an answer of its own and the reply is replaced as before. */
const MIN_KEPT_CHARS = 120;
const SENTENCE_END = /[.!?\n]/u;

function sentenceAround(text: string, index: number, length: number): [number, number] {
  let start = index;
  while (start > 0 && !SENTENCE_END.test(text[start - 1]!)) start -= 1;
  let end = index + length;
  while (end < text.length && !SENTENCE_END.test(text[end]!)) end += 1;
  return [start, end < text.length && text[end] !== '\n' ? end + 1 : end];
}

/** The reply without the sentences any pattern matches, or null when too little answer is left. */
export function withoutChangeClaims(message: string, patterns: readonly RegExp[]): string | null {
  const spans = patterns.flatMap(pattern => [...message.matchAll(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`))]
    .map(found => sentenceAround(message, found.index ?? 0, found[0].length)));
  if (!spans.length) return message;
  const kept = [...message].filter((_, position) => !spans.some(([start, end]) => start <= position && position < end)).join('')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/[ \t]{2,}/g, ' ').trim();
  return kept.replace(/\*\*Le plus du chef[^\n]*$/u, '').trim().length >= MIN_KEPT_CHARS ? kept : null;
}
