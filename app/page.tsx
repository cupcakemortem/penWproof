'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { get } from 'idb-keyval';
import {
  Calendar as CalendarIcon,
  Clock,
  FileText,
  Plus,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  BookOpen,
  ArrowLeft,
} from 'lucide-react';

// Dynamically import Workspace so TipTap only loads when entering the editor
const Workspace = dynamic(() => import('@/components/Workspace'), {
  ssr: false,
  loading: () => (
    <div className="h-screen flex items-center justify-center bg-[#F8F9FA] text-sm text-gray-500">
      Loading local writing workspace...
    </div>
  ),
});

interface DeadlineItem {
  id: string;
  title: string;
  course: string;
  dueDate: string; // YYYY-MM-DD
  wordTarget: number;
  completed: boolean;
}

const DEFAULT_DEADLINES: DeadlineItem[] = [
  {
    id: '1',
    title: 'Computational Functionalism vs. Embodied Agency',
    course: 'PHIL 204',
    dueDate: '2026-12-18',
    wordTarget: 1000,
    completed: false,
  },
  {
    id: '2',
    title: 'Somatic Marker Hypothesis — Critical Response',
    course: 'COGS 301',
    dueDate: '2026-12-22',
    wordTarget: 800,
    completed: false,
  },
  {
    id: '3',
    title: 'Personal Statement — Epistemic Autonomy Draft',
    course: 'Admissions Portfolio',
    dueDate: '2026-12-28',
    wordTarget: 650,
    completed: false,
  },
];

export default function InklyticHome() {
  const [view, setView] = useState<'dashboard' | 'workspace'>('dashboard');
  const [deadlines, setDeadlines] = useState<DeadlineItem[]>(DEFAULT_DEADLINES);
  const [savedDraftTitle, setSavedDraftTitle] = useState<string | null>(null);
  const [savedEditCount, setSavedEditCount] = useState<number>(0);

  // Add-deadline form state
  const [newTitle, setNewTitle] = useState('');
  const [newCourse, setNewCourse] = useState('');
  const [newDate, setNewDate] = useState('2026-12-20');
  const [newTarget, setNewTarget] = useState('800');
  const [showAddForm, setShowAddForm] = useState(false);

  // Calendar state (defaults to December 2026)
  const [calYear, setCalYear] = useState(2026);
  const [calMonth, setCalMonth] = useState(11); // 0-indexed: 11 = December
  const [selectedDate, setSelectedDate] = useState<string>('2026-12-18');

  // Load deadlines from localStorage + active draft summary from IndexedDB
  useEffect(() => {
    try {
      const raw = localStorage.getItem('inklytic_deadlines_v1');
      if (raw) setDeadlines(JSON.parse(raw));
    } catch {
      // ignore storage errors
    }

    get<{ title?: string; editCount?: number }>('inklytic_draft')
      .then((snap) => {
        if (snap?.title) setSavedDraftTitle(snap.title);
        if (typeof snap?.editCount === 'number') setSavedEditCount(snap.editCount);
      })
      .catch(() => {});
  }, [view]);

  const persistDeadlines = (updated: DeadlineItem[]) => {
    setDeadlines(updated);
    try {
      localStorage.setItem('inklytic_deadlines_v1', JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const handleAddDeadline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDate) return;
    const item: DeadlineItem = {
      id: Date.now().toString(),
      title: newTitle.trim(),
      course: newCourse.trim() || 'Independent Essay',
      dueDate: newDate,
      wordTarget: Math.max(100, parseInt(newTarget, 10) || 800),
      completed: false,
    };
    persistDeadlines([...deadlines, item]);
    setNewTitle('');
    setNewCourse('');
    setShowAddForm(false);
  };

  const toggleDeadline = (id: string) => {
    persistDeadlines(
      deadlines.map((d) => (d.id === id ? { ...d, completed: !d.completed } : d))
    );
  };

  const deleteDeadline = (id: string) => {
    persistDeadlines(deadlines.filter((d) => d.id !== id));
  };

  // Helper: days remaining relative to Dec 14, 2026 (or current date)
  const getDaysLeft = (isoDate: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(`${isoDate}T00:00:00`);
    const diff = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diff < 0) return `${Math.abs(diff)}d overdue`;
    if (diff === 0) return 'Due today';
    if (diff === 1) return 'Due tomorrow';
    return `${diff}d left`;
  };

  // Calendar grid builder
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const firstDayOfMonth = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  const prevMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const formatCellDate = (day: number) => {
    const m = String(calMonth + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${calYear}-${m}-${d}`;
  };

  // Workspace view with a floating "Back to Dashboard" bar
  if (view === 'workspace') {
    return (
      <div className="relative h-screen overflow-hidden flex flex-col">
        <div className="bg-slate-900 text-white text-xs px-4 py-1.5 flex items-center justify-between">
          <button
            onClick={() => setView('dashboard')}
            className="inline-flex items-center gap-1.5 text-slate-200 hover:text-white font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Dashboard & Deadlines
          </button>
          <span className="text-slate-400">
            Zero-Retention Mode • Drafts saved strictly in your browser
          </span>
        </div>
        <div className="flex-1 overflow-hidden">
          <Workspace />
        </div>
      </div>
    );
  }

  const sortedDeadlines = [...deadlines].sort((a, b) =>
    a.dueDate.localeCompare(b.dueDate)
  );
  const openCount = deadlines.filter((d) => !d.completed).length;
  const completedCount = deadlines.filter((d) => d.completed).length;
  const selectedDayDeadlines = sortedDeadlines.filter((d) => d.dueDate === selectedDate);

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-900">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white font-bold flex items-center justify-center text-base shadow-sm">
              I
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-base tracking-tight">Inklytic</span>
                <span className="text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  Zero-Retention Local Vault
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Process-over-product academic writing & Socratic defense workspace
              </p>
            </div>
          </div>

          <button
            onClick={() => setView('workspace')}
            className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-lg shadow-sm transition"
          >
            <FileText className="w-4 h-4" />
            Open Writing Workspace
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Dashboard Container */}
      <main className="max-w-7xl mx-auto px-6 py-8 space-y-6">
        {/* Hero / Quick Launch Banner */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-6 shadow-sm">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Active Local Session</span>
            </div>
            <h1 className="text-xl font-semibold text-slate-900">
              {savedDraftTitle ? `Resume: "${savedDraftTitle}"` : 'Start a Verified Academic Draft'}
            </h1>
            <p className="text-sm text-slate-600">
              Your essays stay inside browser IndexedDB—never uploaded to external servers.
              Defend your claims against Socratic cross-questioning and export a tamper-proof SHA-256 receipt on submission.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setView('workspace')}
              className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium px-5 py-2.5 rounded-lg transition"
            >
              {savedDraftTitle ? 'Continue Drafting' : 'Launch Editor'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* 3 Stat Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                Upcoming Deadlines
              </p>
              <p className="text-2xl font-semibold text-slate-900 mt-1">{openCount}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                Completed Submissions
              </p>
              <p className="text-2xl font-semibold text-slate-900 mt-1">{completedCount}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                Local Revision Events
              </p>
              <p className="text-2xl font-semibold text-slate-900 mt-1">{savedEditCount}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>
        </section>

        {/* Main 2-Column Grid: Deadlines Tracker + Interactive Calendar */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 7 Cols: Deadlines & Assignment Queue */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Assignment Deadlines
                </h2>
                <p className="text-xs text-slate-500">
                  Track upcoming essays and launch directly into the Socratic editor
                </p>
              </div>
              <button
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-3 py-1.5 rounded-lg transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Deadline
              </button>
            </div>

            {/* Add Deadline Form */}
            {showAddForm && (
              <form
                onSubmit={handleAddDeadline}
                className="mb-4 p-4 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <input
                  type="text"
                  required
                  placeholder="Essay or assignment title..."
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="sm:col-span-2 text-xs bg-white border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  placeholder="Course (e.g., PHIL 204)"
                  value={newCourse}
                  onChange={(e) => setNewCourse(e.target.value)}
                  className="text-xs bg-white border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:border-indigo-500"
                />
                <div className="flex gap-2">
                  <input
                    type="date"
                    required
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="flex-1 text-xs bg-white border border-slate-300 rounded-md px-2.5 py-2 focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    type="number"
                    min={100}
                    step={50}
                    placeholder="Words"
                    value={newTarget}
                    onChange={(e) => setNewTarget(e.target.value)}
                    className="w-20 text-xs bg-white border border-slate-300 rounded-md px-2.5 py-2 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="text-xs text-slate-600 px-3 py-1.5 rounded hover:bg-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="text-xs font-medium bg-indigo-600 text-white px-3.5 py-1.5 rounded hover:bg-indigo-700"
                  >
                    Save Deadline
                  </button>
                </div>
              </form>
            )}

            {/* Deadlines List */}
            <div className="space-y-2.5 flex-1">
              {sortedDeadlines.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No deadlines added yet. Click &ldquo;Add Deadline&rdquo; above to schedule an essay.
                </p>
              ) : (
                sortedDeadlines.map((item) => {
                  const statusLabel = getDaysLeft(item.dueDate);
                  const isUrgent =
                    !item.completed &&
                    (statusLabel.includes('today') ||
                      statusLabel.includes('tomorrow') ||
                      statusLabel.includes('overdue'));

                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-lg border transition flex items-center justify-between gap-3 ${
                        item.completed
                          ? 'bg-slate-50 border-slate-200 opacity-65'
                          : 'bg-white border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={item.completed}
                          onChange={() => toggleDeadline(item.id)}
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                              {item.course}
                            </span>
                            <span
                              className={`text-[11px] font-medium px-2 py-0.5 rounded ${
                                item.completed
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : isUrgent
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-indigo-50 text-indigo-700'
                              }`}
                            >
                              {item.completed ? 'Submitted' : statusLabel}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {item.dueDate} • {item.wordTarget} words
                            </span>
                          </div>
                          <p
                            className={`text-sm font-medium mt-1 truncate ${
                              item.completed ? 'line-through text-slate-500' : 'text-slate-900'
                            }`}
                          >
                            {item.title}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!item.completed && (
                          <button
                            onClick={() => setView('workspace')}
                            className="text-xs font-medium text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1.5 rounded-md transition"
                          >
                            Write
                          </button>
                        )}
                        <button
                          onClick={() => deleteDeadline(item.id)}
                          title="Delete deadline"
                          className="text-slate-400 hover:text-rose-600 p-1 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right 5 Cols: Interactive Monthly Calendar */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-indigo-600" />
                <h2 className="text-base font-semibold text-slate-900">
                  {monthNames[calMonth]} {calYear}
                </h2>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={prevMonth}
                  className="p-1.5 rounded-md hover:bg-slate-100 text-slate-600"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={nextMonth}
                  className="p-1.5 rounded-md hover:bg-slate-100 text-slate-600"
                  aria-label="Next month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Weekday Headers */}
            <div className="grid grid-cols-7 text-center text-[11px] font-medium text-slate-400 mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1 text-center text-xs">
              {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
                <div key={`empty-${idx}`} className="h-9" />
              ))}

              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const day = idx + 1;
                const cellIso = formatCellDate(day);
                const dayEvents = deadlines.filter((d) => d.dueDate === cellIso);
                const isSelected = selectedDate === cellIso;

                return (
                  <button
                    key={cellIso}
                    onClick={() => setSelectedDate(cellIso)}
                    className={`h-9 rounded-lg flex flex-col items-center justify-center relative transition ${
                      isSelected
                        ? 'bg-indigo-600 text-white font-semibold'
                        : 'hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <span>{day}</span>
                    {dayEvents.length > 0 && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                          isSelected ? 'bg-white' : 'bg-rose-500'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected Day Agenda */}
            <div className="mt-5 pt-4 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Schedule for {selectedDate}
              </p>
              {selectedDayDeadlines.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No essays due on this date. Select a marked date or add a deadline.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedDayDeadlines.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between"
                    >
                      <div>
                        <p className="text-xs font-medium text-slate-900">{ev.title}</p>
                        <p className="text-[11px] text-slate-500">
                          {ev.course} • Target: {ev.wordTarget} words
                        </p>
                      </div>
                      <button
                        onClick={() => setView('workspace')}
                        className="text-xs font-medium text-indigo-600 hover:underline"
                      >
                        Open
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
} 