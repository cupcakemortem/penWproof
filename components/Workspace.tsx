'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TextStyle } from '@tiptap/extension-text-style';
import { FontFamily } from '@tiptap/extension-font-family';
import Underline from '@tiptap/extension-underline';
import { get, set } from 'idb-keyval';
import {
  ShieldCheck,
  Sparkles,
  Send,
  CheckCircle2,
  FileCheck2,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  X,
  Zap,
} from 'lucide-react';

interface SocraticChallenge {
  id: string;
  excerpt: string;
  tag: string;
  question: string;
  defense: string;
  defended: boolean;
  source?: string;
}

interface WorkspaceSnapshot {
  draftHtml: string;
  title: string;
  fontFamily: string;
  coursework: string;
  editCount: number;
  typedChars: number;
  pastedChars: number;
  challenges: SocraticChallenge[];
}

export default function Workspace() {
  const [hydrated, setHydrated] = useState(false);
  const [title, setTitle] = useState('Untitled Academic Paper');
  const [fontFamily, setFontFamily] = useState('Times New Roman');
  const [coursework, setCoursework] = useState('');
  const [editCount, setEditCount] = useState(0);
  const [typedChars, setTypedChars] = useState(0);
  const [pastedChars, setPastedChars] = useState(0);
  const [wordCount, setWordCount] = useState(0);

  // Socratic panel & Auto-Challenge state
  const [challenges, setChallenges] = useState<SocraticChallenge[]>([]);
  const [defenseInputs, setDefenseInputs] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState<'all' | 'open' | 'defended'>('all');
  const [isChallenging, setIsChallenging] = useState(false);
  const [autoChallenge, setAutoChallenge] = useState(true);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  // Receipt modal state
  const [showReceipt, setShowReceipt] = useState(false);
  const [receiptHash, setReceiptHash] = useState('');
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  const isPastingRef = useRef(false);
  const prevLenRef = useRef(0);
  const prevParaCountRef = useRef(0);
  const challengedTextsRef = useRef<Set<string>>(new Set());
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isChallengingRef = useRef(false);
  const courseworkRef = useRef('');
  const autoChallengeRef = useRef(true);

  useEffect(() => {
    isChallengingRef.current = isChallenging;
  }, [isChallenging]);

  useEffect(() => {
    courseworkRef.current = coursework;
  }, [coursework]);

  useEffect(() => {
    autoChallengeRef.current = autoChallenge;
  }, [autoChallenge]);

  // Core function to request a Socratic challenge for a specific paragraph
  const triggerChallengeForText = useCallback(
    async (rawParagraph: string, isAuto = false) => {
      const targetParagraph = rawParagraph.trim();
      if (targetParagraph.length < 25 || isChallengingRef.current) return;

      // Normalize key to avoid challenging the exact same paragraph twice automatically
      const fingerprint = targetParagraph.toLowerCase().slice(0, 140);
      if (isAuto && challengedTextsRef.current.has(fingerprint)) return;

      challengedTextsRef.current.add(fingerprint);
      setStatusNote(null);
      setIsChallenging(true);
      isChallengingRef.current = true;

      try {
        const res = await fetch('/api/socratic', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            paragraph: targetParagraph,
            rubric: courseworkRef.current,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Failed to generate Socratic challenge');
        }

        const excerpt =
          targetParagraph.length > 90
            ? `${targetParagraph.slice(0, 90).trim()}...`
            : targetParagraph;

        const newChallenge: SocraticChallenge = {
          id: Date.now().toString(),
          excerpt,
          tag: data.tag || 'Socratic Check',
          question: data.question,
          defense: '',
          defended: false,
          source: data.source,
        };

        setChallenges((prev) => [newChallenge, ...prev]);
        setActiveTab('open');
      } catch (err) {
        if (!isAuto) {
          setStatusNote(
            err instanceof Error ? err.message : 'Could not reach Socratic engine.'
          );
        }
      } finally {
        setIsChallenging(false);
        isChallengingRef.current = false;
      }
    },
    []
  );

  // 1. Initialize TipTap with auto-question triggers on paragraph completion, paste, or typing pause
  const editor = useEditor({
    extensions: [StarterKit, TextStyle, FontFamily, Underline],
    content: '<p></p>',
    editable: true,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          'ProseMirror focus:outline-none min-h-[860px] w-full text-[12pt] leading-[1.65] text-gray-900',
      },
      handlePaste: (_view, event) => {
        const text = event.clipboardData?.getData('text/plain') || '';
        if (text.length > 0) {
          isPastingRef.current = true;
          setPastedChars((prev) => prev + text.length);

          // Automatically challenge pasted blocks >= 120 chars after paste settles
          if (autoChallengeRef.current && text.trim().length >= 120) {
            const firstSubstantialPara =
              text
                .split(/\n+/)
                .map((p) => p.trim())
                .find((p) => p.length >= 80) || text.trim();

            setTimeout(() => {
              triggerChallengeForText(firstSubstantialPara, true);
            }, 600);
          }
        }
        return false;
      },
    },
    onUpdate: ({ editor: ed }) => {
      if (!ed || ed.isDestroyed) return;
      const plain = ed.getText();
      const words = plain.trim() ? plain.trim().split(/\s+/).length : 0;
      setWordCount(words);
      setEditCount((c) => c + 1);

      const delta = plain.length - prevLenRef.current;
      if (delta > 0 && !isPastingRef.current) {
        setTypedChars((prev) => prev + delta);
      }
      isPastingRef.current = false;
      prevLenRef.current = plain.length;

      // Auto-challenge logic
      if (!autoChallengeRef.current) return;

      const paragraphs = plain
        .split(/\n+/)
        .map((p) => p.trim())
        .filter((p) => p.length > 0);

      // Trigger A: Student pressed Enter to start a new paragraph after writing 80+ chars
      if (paragraphs.length > prevParaCountRef.current && paragraphs.length >= 2) {
        const completedPara = paragraphs[paragraphs.length - 2];
        if (completedPara && completedPara.length >= 80) {
          if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
          triggerChallengeForText(completedPara, true);
        }
      }
      prevParaCountRef.current = paragraphs.length;

      // Trigger B: Student pauses for 2.5s after writing a 100+ char paragraph
      if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
      const latestPara = paragraphs[paragraphs.length - 1] || '';
      if (latestPara.length >= 100) {
        autoTimerRef.current = setTimeout(() => {
          triggerChallengeForText(latestPara, true);
        }, 2500);
      }
    },
  });

  // 2. Hydrate from IndexedDB once editor mounts, then auto-focus the cursor
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;

    let cancelled = false;
    get<WorkspaceSnapshot>('inklytic_draft')
      .then((snap) => {
        if (cancelled || !editor || editor.isDestroyed) return;
        if (snap) {
          setTitle(snap.title || 'Untitled Academic Paper');
          setFontFamily(snap.fontFamily || 'Times New Roman');
          setCoursework(snap.coursework || '');
          setEditCount(snap.editCount || 0);
          setTypedChars(snap.typedChars || 0);
          setPastedChars(snap.pastedChars || 0);
          const loadedChallenges = Array.isArray(snap.challenges) ? snap.challenges : [];
          setChallenges(loadedChallenges);

          // Pre-populate challenged fingerprints so existing paragraphs don't re-trigger
          loadedChallenges.forEach((c) => {
            const cleanExcerpt = c.excerpt.replace(/\.\.\.$/, '').toLowerCase();
            if (cleanExcerpt) challengedTextsRef.current.add(cleanExcerpt);
          });

          if (snap.draftHtml) {
            editor?.commands?.setContent(snap.draftHtml, { emitUpdate: false });
            const plain = editor.getText();
            prevLenRef.current = plain.length;
            const paras = plain
              .split(/\n+/)
              .map((p) => p.trim())
              .filter((p) => p.length > 0);
            prevParaCountRef.current = paras.length;
            paras.forEach((p) =>
              challengedTextsRef.current.add(p.toLowerCase().slice(0, 140))
            );
            setWordCount(plain.trim() ? plain.trim().split(/\s+/).length : 0);
          }
        }
        setHydrated(true);

        requestAnimationFrame(() => {
          if (editor && !editor.isDestroyed) {
            editor.commands.focus('end');
          }
        });
      })
      .catch(() => {
        if (!cancelled) setHydrated(true);
      });

    return () => {
      cancelled = true;
      if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
    };
  }, [editor]);

  // 3. Null-safe debounced IndexedDB auto-save
  useEffect(() => {
    if (!hydrated || !editor || editor.isDestroyed) return;

    const timer = setTimeout(() => {
      if (!editor || editor.isDestroyed) return;
      const snap: WorkspaceSnapshot = {
        draftHtml: editor.getHTML(),
        title,
        fontFamily,
        coursework,
        editCount,
        typedChars,
        pastedChars,
        challenges,
      };
      set('inklytic_draft', snap).catch(() => {});
    }, 450);

    return () => clearTimeout(timer);
  }, [
    hydrated,
    editor,
    title,
    fontFamily,
    coursework,
    editCount,
    typedChars,
    pastedChars,
    challenges,
  ]);

  const runCommand = useCallback(
    (fn: () => void) => {
      if (!editor || editor.isDestroyed) return;
      fn();
    },
    [editor]
  );

  const handlePageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!editor || editor.isDestroyed) return;
    const target = e.target as HTMLElement;
    if (!target.closest('.ProseMirror')) {
      editor.commands.focus('end');
    }
  };

  const getTargetParagraph = (): string => {
    if (!editor || editor.isDestroyed) return '';

    const { $from } = editor.state.selection;
    const currentBlockText = $from.parent?.textContent?.trim() || '';
    if (currentBlockText.length >= 20) {
      return currentBlockText;
    }

    const paragraphs = editor
      .getText()
      .split(/\n+/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);

    return paragraphs[paragraphs.length - 1] || '';
  };

  const handleManualChallenge = () => {
    const targetParagraph = getTargetParagraph();
    if (targetParagraph.length < 25) {
      setStatusNote(
        'Write at least one full sentence (25+ characters) before requesting a challenge.'
      );
      return;
    }
    triggerChallengeForText(targetParagraph, false);
  };

  const handleDefenseSubmit = (id: string) => {
    const answer = (defenseInputs[id] || '').trim();
    if (!answer) return;

    setChallenges((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, defense: answer, defended: true } : c
      )
    );
  };

  const handleCompleteAndSubmit = async () => {
    if (!editor || editor.isDestroyed) return;
    const plainText = editor.getText().trim();
    const payload = JSON.stringify({
      title,
      text: plainText,
      typedChars,
      pastedChars,
      editCount,
      defendedCount: challenges.filter((c) => c.defended).length,
      timestamp: new Date().toISOString(),
    });

    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(payload));
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hexHash = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');

    setReceiptHash(hexHash);
    setShowReceipt(true);
  };

  const totalChars = typedChars + pastedChars;
  const typedPercentage =
    totalChars > 0 ? Math.round((typedChars / totalChars) * 100) : 100;

  const openChallenges = challenges.filter((c) => !c.defended);
  const defendedChallenges = challenges.filter((c) => c.defended);

  const visibleChallenges =
    activeTab === 'open'
      ? openChallenges
      : activeTab === 'defended'
      ? defendedChallenges
      : challenges;

  const copyReceiptPacket = () => {
    const transcript = challenges
      .map(
        (c, i) =>
          `[Challenge ${i + 1} - ${c.tag}]\nExcerpt: "${c.excerpt}"\nQuestion: ${c.question}\nStudent Defense: ${
            c.defense || '(Unanswered)'
          }`
      )
      .join('\n\n');

    const packet = [
      `INKLYTIC VERIFIABLE AUTHORSHIP RECEIPT`,
      `Document: ${title}`,
      `SHA-256 Fingerprint: ${receiptHash}`,
      `Word Count: ${wordCount} | Revision Events: ${editCount} | Typed Ratio: ${typedPercentage}%`,
      `Socratic Defenses Completed: ${defendedChallenges.length}/${challenges.length}`,
      `Generated (UTC): ${new Date().toISOString()}`,
      `----------------------------------------`,
      transcript || 'No Socratic challenges logged.',
    ].join('\n');

    navigator.clipboard.writeText(packet);
    setCopiedReceipt(true);
    setTimeout(() => setCopiedReceipt(false), 2000);
  };

  if (!editor) {
    return (
      <div className="h-full flex items-center justify-center bg-[#F8F9FA] text-sm text-gray-500">
        Initializing Inklytic local editor...
      </div>
    );
  }

  return (
    <div className="h-full overflow-hidden flex flex-col bg-[#F8F9FA] text-gray-900">
      {/* Top Document Header */}
      <header className="h-14 bg-white border-b border-gray-200 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white font-bold flex items-center justify-center text-sm shrink-0">
            I
          </div>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Document title"
            className="font-semibold text-sm text-gray-900 border border-transparent hover:border-gray-200 focus:border-indigo-500 focus:outline-none rounded px-2 py-1 truncate max-w-[260px]"
          />
          <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full">
            <ShieldCheck className="w-3.5 h-3.5" />
            Local IndexedDB • Zero-Retention
          </span>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="hidden sm:flex items-center gap-3 text-gray-500">
            <span>{wordCount} words</span>
            <span>•</span>
            <span>Typed: {typedPercentage}%</span>
            <span>•</span>
            <span>
              Defended: {defendedChallenges.length}/{challenges.length}
            </span>
          </div>

          <button
            onClick={handleManualChallenge}
            disabled={isChallenging}
            className="inline-flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-medium px-3 py-1.5 rounded-lg transition disabled:opacity-60"
          >
            {isChallenging ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {isChallenging ? 'Analyzing...' : 'Challenge My Paragraph'}
          </button>

          <button
            onClick={handleCompleteAndSubmit}
            className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-3.5 py-1.5 rounded-lg shadow-sm transition"
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            Complete & Submit
          </button>
        </div>
      </header>

      {/* Formatting & Auto-Question Toolbar */}
      <div className="h-10 bg-[#EDF2FA] border-b border-gray-200 px-4 flex items-center gap-2 shrink-0">
        <select
          value={fontFamily}
          onChange={(e) => setFontFamily(e.target.value)}
          className="text-xs bg-white border border-gray-300 rounded px-2 py-1 focus:outline-none"
        >
          <option value="Times New Roman">Times New Roman</option>
          <option value="Georgia">Georgia</option>
          <option value="Garamond">Garamond</option>
          <option value="Arial">Arial</option>
        </select>

        <div className="h-4 w-px bg-gray-300 mx-1" />

        <button
          type="button"
          onClick={() => runCommand(() => editor.chain().focus().toggleBold().run())}
          className={`px-2.5 py-1 text-xs rounded font-bold transition ${
            editor.isActive('bold')
              ? 'bg-indigo-600 text-white'
              : 'hover:bg-white text-gray-700'
          }`}
        >
          B
        </button>
        <button
          type="button"
          onClick={() => runCommand(() => editor.chain().focus().toggleItalic().run())}
          className={`px-2.5 py-1 text-xs rounded italic transition ${
            editor.isActive('italic')
              ? 'bg-indigo-600 text-white'
              : 'hover:bg-white text-gray-700'
          }`}
        >
          I
        </button>
        <button
          type="button"
          onClick={() => runCommand(() => editor.chain().focus().toggleUnderline().run())}
          className={`px-2.5 py-1 text-xs rounded underline transition ${
            editor.isActive('underline')
              ? 'bg-indigo-600 text-white'
              : 'hover:bg-white text-gray-700'
          }`}
        >
          U
        </button>

        <div className="h-4 w-px bg-gray-300 mx-1" />

        {/* Auto-Question Toggle */}
        <button
          type="button"
          onClick={() => setAutoChallenge((v) => !v)}
          title="Automatically generate a Socratic question when you finish a paragraph or pause writing"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md font-medium border transition ${
            autoChallenge
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
          }`}
        >
          <Zap className="w-3 h-3" />
          Auto-Question: {autoChallenge ? 'ON' : 'OFF'}
        </button>

        {statusNote && (
          <div className="ml-auto inline-flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{statusNote}</span>
          </div>
        )}
      </div>

      {/* 3-Panel Main Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel: Coursework & Rubric */}
        <aside className="w-[270px] bg-white border-r border-gray-200 p-4 flex flex-col shrink-0">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">
            Coursework & Rubric
          </h2>
          <p className="text-[11px] text-gray-400 mb-3">
            Paste your prompt or grading criteria so Socratic challenges target rubric gaps.
          </p>
          <textarea
            value={coursework}
            onChange={(e) => setCoursework(e.target.value)}
            placeholder="Paste assignment rubric, seminar prompt, or thesis goals here..."
            className="flex-1 w-full text-xs leading-relaxed border border-gray-200 rounded-lg p-3 resize-none focus:outline-none focus:border-indigo-500 bg-gray-50/50"
          />
        </aside>

        {/* Center Panel: 8.5" x 11" Click-Anywhere Document Page */}
        <main className="flex-1 overflow-y-auto py-8 px-4 flex justify-center bg-[#F1F3F4]">
          <div
            onClick={handlePageClick}
            style={{ fontFamily }}
            className="relative z-10 w-[816px] min-h-[1056px] p-[96px] bg-white shadow-sm border border-gray-200 cursor-text"
          >
            <EditorContent editor={editor} />
          </div>
        </main>

        {/* Right Panel: Socratic Defense */}
        <aside className="w-[350px] bg-white border-l border-gray-200 p-4 flex flex-col shrink-0 overflow-y-auto">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-gray-900">Socratic Defense</h2>
            <span className="text-xs text-gray-400">{openChallenges.length} open</span>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 mb-4">
            {(['all', 'open', 'defended'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition ${
                  activeTab === tab
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Challenge Cards */}
          {visibleChallenges.length === 0 ? (
            <div className="border border-dashed border-gray-200 rounded-xl p-5 text-center my-auto">
              <Sparkles className="w-5 h-5 text-indigo-500 mx-auto mb-2" />
              <p className="text-xs font-medium text-gray-700">
                No {activeTab !== 'all' ? activeTab : ''} challenges yet
              </p>
              <p className="text-[11px] text-gray-400 mt-1">
                Start typing a paragraph—when{' '}
                <span className="font-medium text-gray-600">Auto-Question</span> is ON,
                Inklytic will challenge your claims automatically as you write.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleChallenges.map((item) => (
                <div
                  key={item.id}
                  className="border border-gray-200 rounded-xl p-3.5 bg-white shadow-sm space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-100 px-2.5 py-0.5 rounded-full">
                      {item.tag}
                    </span>
                    {item.defended ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Defended
                      </span>
                    ) : (
                      <span className="w-3.5 h-3.5 rounded-full border border-gray-300" />
                    )}
                  </div>

                  <blockquote className="border-l-2 border-gray-200 pl-2.5 text-[11px] italic text-gray-500">
                    &ldquo;{item.excerpt}&rdquo;
                  </blockquote>

                  <p className="text-xs font-medium text-gray-900 leading-relaxed">
                    {item.question}
                  </p>

                  {item.defended ? (
                    <div className="bg-emerald-50/70 border border-emerald-100 rounded-lg p-2.5 text-xs text-gray-800">
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-emerald-700 mb-0.5">
                        Your Defense
                      </span>
                      {item.defense}
                    </div>
                  ) : (
                    <div className="space-y-2 pt-1">
                      <textarea
                        rows={3}
                        value={defenseInputs[item.id] || ''}
                        onChange={(e) =>
                          setDefenseInputs((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        placeholder="Answer with evidence from your own thinking..."
                        className="w-full text-xs border border-gray-200 rounded-lg p-2.5 resize-none focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        onClick={() => handleDefenseSubmit(item.id)}
                        disabled={!(defenseInputs[item.id] || '').trim()}
                        className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white text-xs font-medium px-3 py-1.5 rounded-lg transition"
                      >
                        <Send className="w-3 h-3" />
                        Submit Defense
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* SHA-256 Verification Receipt Modal */}
      {showReceipt && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-gray-200 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Cryptographic Process Receipt
                </span>
                <h3 className="text-lg font-semibold text-gray-900 mt-1.5">
                  {title}
                </h3>
              </div>
              <button
                onClick={() => setShowReceipt(false)}
                className="text-gray-400 hover:text-gray-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-2.5">
                <p className="text-[11px] text-gray-500">Typed Ratio</p>
                <p className="text-base font-semibold text-gray-900">
                  {typedPercentage}%
                </p>
              </div>
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-2.5">
                <p className="text-[11px] text-gray-500">Defended</p>
                <p className="text-base font-semibold text-gray-900">
                  {defendedChallenges.length}/{challenges.length}
                </p>
              </div>
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-2.5">
                <p className="text-[11px] text-gray-500">Edit Events</p>
                <p className="text-base font-semibold text-gray-900">
                  {editCount}
                </p>
              </div>
            </div>

            <div>
              <p className="text-[11px] font-medium text-gray-500 mb-1">
                SHA-256 Document & Transcript Fingerprint
              </p>
              <code className="block text-[11px] bg-slate-900 text-emerald-400 p-3 rounded-lg break-all font-mono">
                {receiptHash}
              </code>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowReceipt(false)}
                className="text-xs text-gray-600 hover:bg-gray-100 px-3.5 py-2 rounded-lg"
              >
                Close
              </button>
              <button
                onClick={copyReceiptPacket}
                className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium px-4 py-2 rounded-lg"
              >
                {copiedReceipt ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copied Receipt Packet
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Verification Packet
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}