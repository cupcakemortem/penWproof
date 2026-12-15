import { get, set, del } from 'idb-keyval';

export type TelemetryEntry =
  | { type: 'type'; charDelta: number; timestamp: number }
  | { type: 'paste'; pastedChars: number; timestamp: number };

export interface SocraticCard {
  id: string;
  paragraphText: string;
  quote: string;
  tag: 'Coursework Check' | 'Voice Shift Check' | 'Argument Rigor';
  question: string;
  reply: string;
  status: 'open' | 'defended';
  createdAt: number;
}

export interface CourseworkState {
  notes: string;
  handwrittenBaseline: boolean;
  handwrittenNote: string;
  fileName: string;
}

export interface SessionStats {
  startedAt: number;
  edits: number;
  typedChars: number;
  pastedChars: number;
  keystrokes: TelemetryEntry[];
}

export interface WorkspaceSnapshot {
  draftHtml: string;
  title: string;
  fontFamily: string;
  coursework: CourseworkState;
  cards: SocraticCard[];
  stats: SessionStats;
  questionedParagraphs: string[];
}

export const EMPTY_SNAPSHOT: WorkspaceSnapshot = {
  draftHtml: '',
  title: 'Untitled Academic Paper',
  fontFamily: 'Times New Roman',
  coursework: {
    notes: '',
    handwrittenBaseline: false,
    handwrittenNote: '',
    fileName: '',
  },
  cards: [],
  stats: {
    startedAt: Date.now(),
    edits: 0,
    typedChars: 0,
    pastedChars: 0,
    keystrokes: [],
  },
  questionedParagraphs: [],
};

const KEY = 'inklytic-workspace-v1';

export async function loadSnapshot(): Promise<WorkspaceSnapshot> {
  try {
    const snap = (await get(KEY)) as WorkspaceSnapshot | undefined;
    if (snap) {
      return { ...EMPTY_SNAPSHOT, ...snap };
    }
  } catch {
    // IndexedDB unavailable; fall through to empty
  }
  return { ...EMPTY_SNAPSHOT, stats: { ...EMPTY_SNAPSHOT.stats, startedAt: Date.now() } };
}

export async function saveSnapshot(snap: WorkspaceSnapshot): Promise<void> {
  try {
    await set(KEY, snap);
  } catch {
    // ignore write failures; app still works in-memory
  }
}

export async function wipeSnapshot(): Promise<void> {
  try {
    await del(KEY);
  } catch {
    // ignore
  }
}
