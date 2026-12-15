'use client';

import { useState } from 'react';
import { Copy, Check, Download, Send, Lock, FileText, GraduationCap } from 'lucide-react';
import type { SocraticCard } from '@/lib/storage';
import { formatDuration } from '@/lib/text-analysis';

export interface ReceiptData {
  title: string;
  wordCount: number;
  hash: string;
  elapsedMs: number;
  edits: number;
  typedPct: number;
  typedChars: number;
  pastedChars: number;
  handwrittenBaseline: boolean;
  handwrittenNote: string;
  rubric: string;
  draftHtml: string;
  plainText: string;
  cards: SocraticCard[];
}

interface Props {
  receipt: ReceiptData;
  open: boolean;
  onClose: () => void;
  onExportAndWipe: () => Promise<void>;
}

function formatTimestamp(ms: number): string {
  return new Date(ms).toISOString();
}

function buildReceiptText(receipt: ReceiptData, instructor: string, courseId: string): string {
  const lines: string[] = [
    'INKLYTIC PROCESS VERIFICATION RECEIPT',
    '=====================================',
    '',
    `Generated: ${formatTimestamp(Date.now())}`,
    `Document title: ${receipt.title}`,
    `Word count: ${receipt.wordCount}`,
    `SHA-256 fingerprint: ${receipt.hash}`,
    '',
    'PROCESS METRICS',
    '---------------',
    `Active writing time: ${formatDuration(receipt.elapsedMs)}`,
    `Edit events: ${receipt.edits}`,
    `Typed characters: ${receipt.typedChars}`,
    `Pasted characters: ${receipt.pastedChars}`,
    `Organic typing ratio: ${receipt.typedPct}%`,
    `Handwritten baseline declared: ${receipt.handwrittenBaseline ? 'Yes' : 'No'}`,
    receipt.handwrittenBaseline && receipt.handwrittenNote
      ? `Handwritten note: ${receipt.handwrittenNote}`
      : '',
    '',
    'SOCRATIC DEFENSE TRANSCRIPT',
    '---------------------------',
  ];
  if (receipt.cards.length === 0) {
    lines.push('(No Socratic challenges were generated for this draft.)');
  }
  receipt.cards.forEach((card, i) => {
    lines.push('');
    lines.push(`[${i + 1}] ${card.tag} — ${card.status.toUpperCase()}`);
    lines.push(`Paragraph quote: "${card.quote}"`);
    lines.push(`Question: ${card.question}`);
    lines.push(`Student defense: ${card.reply.trim() || '(no defense submitted)'}`);
  });
  lines.push('');
  lines.push('COURSEWORK CONTEXT ON FILE');
  lines.push('--------------------------');
  lines.push(receipt.rubric.trim() || '(no rubric or coursework notes provided)');
  lines.push('');
  lines.push(
    'This receipt is generated entirely in the student\'s browser. The SHA-256 fingerprint is computed from the submitted document text and can be recomputed by the instructor to verify authenticity.',
  );
  if (instructor || courseId) {
    lines.push('');
    lines.push(`Intended for: ${instructor || '(instructor email not set)'} — Course: ${courseId || '(course ID not set)'}`);
  }
  return lines.filter((l) => l !== undefined).join('\n');
}

export default function SubmissionModal({ receipt, open, onClose, onExportAndWipe }: Props) {
  const [instructor, setInstructor] = useState('');
  const [courseId, setCourseId] = useState('');
  const [copied, setCopied] = useState(false);
  const [sent, setSent] = useState(false);
  const [wiping, setWiping] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildReceiptText(receipt, instructor, courseId));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const handleSend = () => {
    const subject = encodeURIComponent(
      `Inklytic Verification Packet — ${receipt.title} (${courseId || 'no course ID'})`,
    );
    const body = encodeURIComponent(buildReceiptText(receipt, instructor, courseId));
    window.location.href = `mailto:${instructor}?subject=${subject}&body=${body}`;
    setSent(true);
  };

  const handleExport = async () => {
    setWiping(true);
    try {
      await onExportAndWipe();
    } finally {
      setWiping(false);
    }
  };

  const metric = (label: string, value: string) => (
    <div className="flex items-center justify-between text-xs py-1.5 border-b border-gray-100 last:border-0">
      <span className="text-gray-500">{label}</span>
      <span className="font-medium text-gray-800 tabular-nums text-right">{value}</span>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-gray-900/50" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-gray-900">Complete &amp; Submit</h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-sm px-2 py-1 rounded"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 grid md:grid-cols-2 gap-6">
          {/* Column 1: Student Copy */}
          <div className="border border-gray-200 rounded-lg p-5 flex flex-col">
            <div className="flex items-center gap-2 mb-1">
              <FileText className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-gray-900">Student Copy</h3>
            </div>
            <p className="text-xs text-gray-400 mb-4">
              Keep your editable draft (Google Drive, email, USB). Nothing here touches a server.
            </p>
            <div className="space-y-0.5 mb-4">
              {metric('Document title', receipt.title)}
              {metric('Word count', String(receipt.wordCount))}
              {metric('Fingerprint', receipt.hash.slice(0, 16) + '…')}
            </div>
            <p className="text-[11px] text-gray-500 leading-relaxed mb-4">
              Exporting downloads your draft as a Word-compatible document, then permanently
              clears the local browser copy.
            </p>
            <button
              onClick={handleExport}
              disabled={wiping}
              className="mt-auto flex items-center justify-center gap-2 border border-indigo-600 text-indigo-600 hover:bg-indigo-50 disabled:opacity-50 text-sm font-medium px-4 py-2 rounded-md transition-colors"
            >
              <Download className="w-4 h-4" />
              {wiping ? 'Exporting…' : 'Export & Wipe Browser Draft'}
            </button>
          </div>

          {/* Column 2: Professor Verification Packet */}
          <div className="border border-gray-200 rounded-lg p-5 flex flex-col">
            <div className="flex items-center gap-2 mb-1">
              <GraduationCap className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-gray-900">Professor Verification Packet</h3>
            </div>
            <p className="text-xs text-gray-400 mb-4">
              Tamper-proof proof-of-process for your instructor.
            </p>

            <div className="grid grid-cols-2 gap-2 mb-3">
              <input
                value={instructor}
                onChange={(e) => setInstructor(e.target.value)}
                placeholder="Instructor email"
                type="email"
                className="text-xs border border-gray-300 rounded-md px-2.5 py-2 outline-none focus:border-indigo-400"
              />
              <input
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                placeholder="Course ID (e.g. HIST 301)"
                className="text-xs border border-gray-300 rounded-md px-2.5 py-2 outline-none focus:border-indigo-400"
              />
            </div>

            <div className="space-y-0.5 mb-3">
              {metric('SHA-256 fingerprint', receipt.hash.slice(0, 20) + '…')}
              {metric('Active writing time', formatDuration(receipt.elapsedMs))}
              {metric('Edit events', String(receipt.edits))}
              {metric('Typed vs pasted', `${receipt.typedPct}% typed (${receipt.typedChars} / ${receipt.pastedChars} chars)`)}
              {metric(
                'Handwritten baseline',
                receipt.handwrittenBaseline
                  ? `Yes${receipt.handwrittenNote ? ` — ${receipt.handwrittenNote}` : ''}`
                  : 'No',
              )}
              {metric('Defended challenges', `${receipt.cards.filter((c) => c.status === 'defended').length}/${receipt.cards.length}`)}
            </div>

            <div className="bg-gray-50 rounded-md p-3 mb-4 max-h-40 overflow-y-auto">
              <p className="text-[11px] font-medium text-gray-600 mb-2">
                Socratic Q&amp;A transcript ({receipt.cards.length}{' '}
                {receipt.cards.length === 1 ? 'entry' : 'entries'})
              </p>
              {receipt.cards.length === 0 && (
                <p className="text-[11px] text-gray-400">No challenges were generated.</p>
              )}
              <div className="space-y-2.5">
                {receipt.cards.map((card, i) => (
                  <div key={card.id} className="text-[11px] leading-relaxed">
                    <span className="font-medium text-gray-700">
                      {i + 1}. [{card.tag}] {card.status === 'defended' ? '✓ Defended' : 'Open'}
                    </span>
                    <p className="text-gray-500 italic mt-0.5">&ldquo;{card.quote}&rdquo;</p>
                    <p className="text-gray-700">Q: {card.question}</p>
                    <p className="text-gray-700">
                      A: {card.reply.trim() || '(no defense submitted)'}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-auto flex gap-2">
              <button
                onClick={handleCopy}
                className="flex-1 flex items-center justify-center gap-1.5 border border-gray-300 text-gray-700 hover:bg-gray-50 text-xs font-medium px-3 py-2 rounded-md transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy Verification Receipt'}
              </button>
              <button
                onClick={handleSend}
                disabled={!instructor}
                className="flex-1 flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-medium px-3 py-2 rounded-md transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                {sent ? 'Opened mail app' : 'Send to Instructor'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
