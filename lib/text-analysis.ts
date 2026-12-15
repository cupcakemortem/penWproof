export interface ParagraphStats {
  text: string;
  sentences: number;
  words: number;
  avgSentenceLength: number;
  punctuationDensity: number;
}

const PUNCTUATION = /[;:—–!?"']|\.\.\./g;

export function splitParagraphs(docText: string): string[] {
  return docText
    .split(/\n\s*\n|\r\n\s*\r\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter((p) => p.length > 0);
}

export function paragraphStats(text: string): ParagraphStats {
  const trimmed = text.trim();
  const sentenceParts = trimmed
    .split(/[.!?]+(?:\s|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
  const sentences = Math.max(sentenceParts.length, 1);
  const words = trimmed.split(/\s+/).filter(Boolean).length;
  const punctMatches = trimmed.match(PUNCTUATION) || [];
  return {
    text: trimmed,
    sentences,
    words,
    avgSentenceLength: words / sentences,
    punctuationDensity: trimmed.length > 0 ? punctMatches.length / trimmed.length : 0,
  };
}

export interface VoiceShiftResult {
  flagged: boolean;
  reason: string;
  deltaSentenceLength: number;
  deltaPunctDensity: number;
}

/**
 * Compares stylometry of the newest paragraph against the average of all
 * earlier ones. Flags large jumps in sentence rhythm or punctuation habits.
 */
export function detectVoiceShift(
  newest: ParagraphStats,
  earlier: ParagraphStats[],
): VoiceShiftResult {
  const noop = { flagged: false, reason: '', deltaSentenceLength: 0, deltaPunctDensity: 0 };
  if (earlier.length === 0) return noop;

  const baseSentLen =
    earlier.reduce((acc, p) => acc + p.avgSentenceLength, 0) / earlier.length;
  const basePunct =
    earlier.reduce((acc, p) => acc + p.punctuationDensity, 0) / earlier.length;

  const dSent = newest.avgSentenceLength - baseSentLen;
  const dPunct = newest.punctuationDensity - basePunct;

  // Relative change thresholds tuned to catch obvious "sudden style jumps"
  const sentJump = baseSentLen > 0 && Math.abs(dSent) / baseSentLen > 0.5 && Math.abs(dSent) > 5;
  const punctJump =
    basePunct > 0 && Math.abs(dPunct) / basePunct > 0.8 && Math.abs(dPunct) > 0.015;

  if (sentJump && punctJump) {
    return {
      flagged: true,
      reason: `Sentence length shifted ${dSent > 0 ? 'up' : 'down'} ${Math.abs(
        Math.round(dSent),
      )} words and punctuation density changed noticeably versus your earlier paragraphs.`,
      deltaSentenceLength: dSent,
      deltaPunctDensity: dPunct,
    };
  }
  if (sentJump) {
    return {
      flagged: true,
      reason: `Average sentence length moved from ~${baseSentLen.toFixed(
        1,
      )} words to ${newest.avgSentenceLength.toFixed(1)} words — a sharp change in rhythm.`,
      deltaSentenceLength: dSent,
      deltaPunctDensity: dPunct,
    };
  }
  if (punctJump) {
    return {
      flagged: true,
      reason: `Punctuation density jumped ${(dPunct > 0 ? '+' : '')}${(dPunct * 100).toFixed(
        1,
      )}% versus your earlier paragraphs.`,
      deltaSentenceLength: dSent,
      deltaPunctDensity: dPunct,
    };
  }
  return noop;
}

export function makeQuote(text: string, max = 75): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max - 1).trimEnd() + '…';
}

export function countWords(html: string): number {
  const text = htmlToPlainText(html);
  return text.split(/\s+/).filter(Boolean).length;
}

export function htmlToPlainText(html: string): string {
  if (typeof window === 'undefined') {
    return html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ');
  }
  const el = document.createElement('div');
  el.innerHTML = html;
  return (el.textContent || '').replace(/\u00a0/g, ' ');
}

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function formatDuration(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export function typedPercentage(typed: number, pasted: number): number {
  const total = typed + pasted;
  if (total === 0) return 100;
  return Math.round((typed / total) * 100);
}
