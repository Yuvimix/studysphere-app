'use client';

import type { AdminStats, AppData, Chapter, ExamCountdown, McqItem, Subject } from '@/lib/types';
import {
  ADMIN_EMAIL,
  BOARDS,
  CLASSES,
  EXAMS,
  SAMPLE_MCQ_CSV,
  downloadTextFile,
  parseBulkMcqs,
  sanitizeHttpsUrl,
} from '@/lib/utils';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Bell,
  CalendarClock,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';

interface AdminPanelProps {
  data: AppData;
  isLiveSupabase: boolean;
  userEmail: string;
  isAdminVerified?: boolean;
  adminStats?: AdminStats | null;
  onRefreshStats?: () => void;
  onResolveFlag?: (id: string) => void;
  onBack: () => void;
  onAddSubject: (subj: Subject) => void;
  onAddChapter: (ch: Chapter) => void;
  onAddMcqs: (items: McqItem[]) => void;
  onDeleteMcq: (id: string) => void;
  onSendNotification: (title: string, body: string, targetBoard: string, targetClass: string) => void;
  onUpdateCountdown: (item: ExamCountdown) => void;
  onResolveBug: (id: string) => void;
  onExportBackup: () => void;
  onOpenAuth: () => void;
  onToast: (msg: string) => void;
}

export default function AdminPanel({
  data,
  isLiveSupabase,
  userEmail,
  isAdminVerified,
  adminStats,
  onRefreshStats,
  onResolveFlag,
  onBack,
  onAddSubject,
  onAddChapter,
  onAddMcqs,
  onDeleteMcq,
  onSendNotification,
  onUpdateCountdown,
  onResolveBug,
  onExportBackup,
  onOpenAuth,
  onToast,
}: AdminPanelProps) {
  const [board, setBoard] = useState<string>(BOARDS[0]);
  const [classLevel, setClassLevel] = useState<string>('Class 12');
  const [examFocus, setExamFocus] = useState<string>('JEE');
  const [subjectId, setSubjectId] = useState<string>(data.subjects[0]?.id || 'phy');
  const [chapterId, setChapterId] = useState<string>('');

  // Quick add subject
  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjHi, setNewSubjHi] = useState('');

  // Chapter form
  const [chTitle, setChTitle] = useState('');
  const [chHiTitle, setChHiTitle] = useState('');
  const [chSummary, setChSummary] = useState('');
  const [chFormulas, setChFormulas] = useState('');
  const [chPdf, setChPdf] = useState('');
  const [chVideo, setChVideo] = useState('');
  const [chAudio, setChAudio] = useState('');

  // Single MCQ form
  const [mcqQ, setMcqQ] = useState('');
  const [opts, setOpts] = useState<[string, string, string, string]>(['', '', '', '']);
  const [correct, setCorrect] = useState(0);
  const [mcqExp, setMcqExp] = useState('');
  const [mcqDiff, setMcqDiff] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [mcqLang, setMcqLang] = useState<'en' | 'hi'>('en');

  // Bulk CSV / Paste MCQ
  const [bulkText, setBulkText] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Notifications
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');

  // Countdown editing
  const [cdId, setCdId] = useState(data.countdowns[0]?.id || 'jee');
  const [cdDate, setCdDate] = useState(data.countdowns[0]?.targetDate || '2027-01-24');

  const isAuthorized = !isLiveSupabase || Boolean(isAdminVerified) || userEmail.toLowerCase() === ADMIN_EMAIL;

  const filteredChapters = useMemo(
    () => data.chapters.filter((c) => c.subjectId === subjectId),
    [data.chapters, subjectId],
  );

  const bulkPreview = useMemo(
    () =>
      parseBulkMcqs(bulkText, {
        subjectId,
        chapterId: chapterId || undefined,
        board,
        classLevel,
        examFocus,
      }),
    [bulkText, subjectId, chapterId, board, classLevel, examFocus],
  );

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjName.trim()) return;
    const id = newSubjName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    onAddSubject({
      id: id || `subj-${Date.now()}`,
      name: newSubjName.trim(),
      hiName: newSubjHi.trim() || newSubjName.trim(),
      icon: '📘',
      grad: 'linear-gradient(135deg,#0ea5e9,#10b981)',
      description: `${board} · ${classLevel}`,
    });
    setSubjectId(id || subjectId);
    setNewSubjName('');
    setNewSubjHi('');
  };

  const handleAddChapter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chTitle.trim()) return;
    const safePdf = sanitizeHttpsUrl(chPdf);
    const safeVideo = sanitizeHttpsUrl(chVideo);
    const safeAudio = sanitizeHttpsUrl(chAudio);
    const num = `Ch ${filteredChapters.length + 1}`;
    const newCh: Chapter = {
      id: `ch-${Date.now()}`,
      subjectId,
      board,
      classLevel,
      examFocus,
      num,
      title: chTitle.trim(),
      hiTitle: chHiTitle.trim() || chTitle.trim(),
      duration: '15 min read',
      summary: chSummary.trim() || 'Added from StudySphere Zero-Code Admin Panel.',
      formulas: chFormulas
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      pdfUrl: safePdf,
      videoTitle: `${chTitle.trim()} (Video)`,
      videoUrl: safeVideo,
      audioTitle: `${chTitle.trim()} Audio Revision`,
      audioUrl: safeAudio,
      audioLength: '04:00',
    };
    onAddChapter(newCh);
    setChapterId(newCh.id);
    setChTitle('');
    setChHiTitle('');
    setChSummary('');
    setChFormulas('');
    setChPdf('');
    setChVideo('');
    setChAudio('');
  };

  const handleAddSingleMcq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mcqQ.trim() || opts.some((o) => !o.trim())) return;
    onAddMcqs([
      {
        id: `q-${Date.now()}`,
        subjectId,
        chapterId: chapterId || undefined,
        board,
        classLevel,
        examFocus,
        language: mcqLang,
        difficulty: mcqDiff,
        question: mcqQ.trim(),
        options: [opts[0].trim(), opts[1].trim(), opts[2].trim(), opts[3].trim()],
        correctIndex: correct,
        explanation: mcqExp.trim() || 'Added from Admin Panel.',
      },
    ]);
    setMcqQ('');
    setOpts(['', '', '', '']);
    setMcqExp('');
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setBulkText(text);
      onToast(`Loaded ${file.name} — check preview below!`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePublishBulk = () => {
    if (bulkPreview.length === 0) {
      onToast('No valid MCQs found — check CSV format!');
      return;
    }
    onAddMcqs(bulkPreview);
    setBulkText('');
  };

  const handleSendNotif = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifBody.trim()) return;
    onSendNotification(notifTitle.trim(), notifBody.trim(), board, classLevel);
    setNotifTitle('');
    setNotifBody('');
  };

  const handleUpdateCd = (e: React.FormEvent) => {
    e.preventDefault();
    const existing = data.countdowns.find((c) => c.id === cdId);
    if (!existing) return;
    onUpdateCountdown({ ...existing, targetDate: cdDate });
  };

  return (
    <motion.div
      initial={{ x: '100%', opacity: 0.4 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: '100%', opacity: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.9 }}
      className="fixed inset-0 z-40 flex flex-col p-2.5 sm:p-4"
      style={{ background: 'var(--bg-base)' }}
    >
      <div className="glass rounded-[22px] px-3 py-2.5 mb-3 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onBack}
            className="glass-btn rounded-full px-3 py-1.5 text-[12.5px] font-bold flex items-center gap-1 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div className="min-w-0">
            <div className="font-bold text-[15px] truncate">StudySphere Zero-Code Admin</div>
            <div className="text-[11px] truncate" style={{ color: 'var(--accent-2)' }}>
              {isLiveSupabase
                ? 'Protected by server-side access control (RLS)'
                : 'Demo Mode · Connect Supabase keys in Vercel for live cloud lock'}
            </div>
          </div>
        </div>
        {isAuthorized && (
          <button
            onClick={onExportBackup}
            className="glass-btn rounded-full px-3 py-1.5 text-[11.5px] font-bold flex items-center gap-1.5 shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Backup JSON
          </button>
        )}
      </div>

      {!isAuthorized ? (
        <div className="glass rounded-[24px] p-8 max-w-md mx-auto mt-12 text-center space-y-4">
          <div className="text-3xl">🔒</div>
          <div className="font-bold text-[17px]">Admin Access Restricted</div>
          <div className="text-[13px] leading-relaxed" style={{ color: 'var(--text-sub)' }}>
            {userEmail
              ? 'This account does not have admin permission. Sign in with the authorized admin account to manage study material, MCQs, and notifications.'
              : 'Please sign in with the authorized admin account to manage study material, MCQs, and notifications.'}
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button onClick={onBack} className="glass-btn rounded-full px-4 py-2 text-[12.5px] font-bold">
              Go Back
            </button>
            <button
              onClick={onOpenAuth}
              className="primary-btn rounded-full px-5 py-2 text-[12.5px] font-bold"
            >
              Sign In
            </button>
          </div>
        </div>
      ) : (
        <div className="scroll-pane flex-1 pb-8">
          <div className="max-w-5xl mx-auto space-y-4">
            {/* Admin Overview Analytics */}
            <div className="glass rounded-[24px] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-[15px]">
                  <Users className="w-4 h-4" style={{ color: 'var(--accent-1)' }} />
                  Overview & Analytics
                </div>
                {onRefreshStats && (
                  <button
                    onClick={onRefreshStats}
                    className="glass-btn rounded-full px-3 py-1 text-[11.5px] font-bold flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Refresh
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  {
                    label: 'Total Users',
                    val: adminStats ? adminStats.total_users : isLiveSupabase ? '—' : 'Local',
                  },
                  {
                    label: 'New (Today / 7d)',
                    val: adminStats ? `${adminStats.signups_today} / ${adminStats.signups_7d}` : '—',
                  },
                  {
                    label: 'Active Today',
                    val: adminStats ? adminStats.active_today : '—',
                  },
                  {
                    label: 'MCQs Solved',
                    val: adminStats ? adminStats.total_mcqs_solved : '—',
                  },
                  { label: 'Chapters', val: adminStats?.total_chapters ?? data.chapters.length },
                  { label: 'MCQs', val: adminStats?.total_mcqs ?? data.mcqs.length },
                  {
                    label: 'Open Bugs / Flags',
                    val: adminStats
                      ? `${adminStats.open_bugs} / ${adminStats.question_reports}`
                      : data.bugs.filter((b) => !b.resolved).length,
                  },
                  {
                    label: 'Anti-Cheat Alerts',
                    val: adminStats ? adminStats.suspicious_count : 0,
                  },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="rounded-2xl p-3 text-center"
                    style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                  >
                    <div className="text-lg font-extrabold" style={{ color: 'var(--accent-1)' }}>
                      {s.val}
                    </div>
                    <div className="text-[11px] font-semibold" style={{ color: 'var(--text-dim)' }}>
                      {s.label}
                    </div>
                  </div>
                ))}
              </div>

              {adminStats &&
                (Object.keys(adminStats.by_class || {}).length > 0 ||
                  Object.keys(adminStats.by_board || {}).length > 0 ||
                  Object.keys(adminStats.by_exam || {}).length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-[11.5px]">
                    {[
                      { title: 'By Class', map: adminStats.by_class },
                      { title: 'By Board', map: adminStats.by_board },
                      { title: 'By Exam', map: adminStats.by_exam },
                    ].map((grp) => (
                      <div
                        key={grp.title}
                        className="rounded-xl p-2.5 space-y-1"
                        style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                      >
                        <div className="font-bold text-[11px] uppercase" style={{ color: 'var(--text-dim)' }}>
                          {grp.title}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {Object.entries(grp.map || {}).map(([k, v]) => (
                            <span
                              key={k}
                              className="px-2 py-0.5 rounded-full font-semibold"
                              style={{ background: 'var(--pill-active)', color: 'var(--accent-1)' }}
                            >
                              {k}: {v}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

              {adminStats?.recent_flags && adminStats.recent_flags.length > 0 && (
                <div
                  className="rounded-2xl p-3 space-y-2"
                  style={{
                    background: 'rgba(245,158,11,0.10)',
                    border: '1px solid rgba(245,158,11,0.35)',
                  }}
                >
                  <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-amber-700 dark:text-amber-300">
                    <ShieldAlert className="w-4 h-4" />
                    Anti-Cheat Review Queue ({adminStats.recent_flags.length})
                  </div>
                  {adminStats.recent_flags.map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-2 text-[12px] rounded-xl px-3 py-1.5"
                      style={{ background: 'var(--glass-soft)' }}
                    >
                      <span>
                        <b>{f.nickname || 'Student'}</b> · {f.reason}
                      </span>
                      {onResolveFlag && (
                        <button
                          onClick={() => onResolveFlag(f.id)}
                          className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-bold shrink-0"
                        >
                          Mark Reviewed
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {isLiveSupabase && !adminStats && (
                <div className="text-[11.5px]" style={{ color: 'var(--text-dim)' }}>
                  Run <code>supabase/migration_batch1.sql</code> in Supabase SQL Editor to unlock live user
                  analytics &amp; 5-layer anti-cheat XP.
                </div>
              )}
            </div>

            {/* 4 Cascading Target Dropdowns */}
            <div className="glass rounded-[24px] p-4 space-y-3">
              <div className="font-bold text-[14.5px]">
                1. Choose Target: Board → Class → Subject → Chapter
              </div>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
                <select
                  value={board}
                  onChange={(e) => setBoard(e.target.value)}
                  className="glass-input rounded-xl px-3 py-2 text-[12.5px]"
                >
                  {BOARDS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
                <select
                  value={classLevel}
                  onChange={(e) => setClassLevel(e.target.value)}
                  className="glass-input rounded-xl px-3 py-2 text-[12.5px]"
                >
                  {CLASSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={examFocus}
                  onChange={(e) => setExamFocus(e.target.value)}
                  className="glass-input rounded-xl px-3 py-2 text-[12.5px]"
                >
                  {EXAMS.map((ex) => (
                    <option key={ex} value={ex}>
                      {ex}
                    </option>
                  ))}
                </select>
                <select
                  value={subjectId}
                  onChange={(e) => {
                    setSubjectId(e.target.value);
                    setChapterId('');
                  }}
                  className="glass-input rounded-xl px-3 py-2 text-[12.5px]"
                >
                  {data.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.icon} {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={chapterId}
                  onChange={(e) => setChapterId(e.target.value)}
                  className="glass-input rounded-xl px-3 py-2 text-[12.5px] col-span-2 md:col-span-1"
                >
                  <option value="">All / Subject Level</option>
                  {filteredChapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.num}: {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <form onSubmit={handleAddSubject} className="flex flex-wrap gap-2 pt-1">
                <input
                  value={newSubjName}
                  onChange={(e) => setNewSubjName(e.target.value)}
                  placeholder="New Subject (English)"
                  className="glass-input rounded-xl px-3 py-1.5 text-[12px] flex-1 min-w-[140px]"
                />
                <input
                  value={newSubjHi}
                  onChange={(e) => setNewSubjHi(e.target.value)}
                  placeholder="Hindi Name (optional)"
                  className="glass-input rounded-xl px-3 py-1.5 text-[12px] flex-1 min-w-[140px]"
                />
                <button
                  type="submit"
                  className="glass-btn rounded-full px-3.5 py-1.5 text-[12px] font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Subject
                </button>
              </form>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Bulk CSV / Copy-Paste Multiple MCQs */}
              <div className="glass rounded-[24px] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-[15px] flex items-center gap-1.5">
                    <FileSpreadsheet className="w-4 h-4" style={{ color: 'var(--accent-1)' }} />
                    Bulk Multiple MCQs (CSV / Paste)
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() =>
                        downloadTextFile('studysphere_mcq_sample.csv', SAMPLE_MCQ_CSV, 'text/csv')
                      }
                      className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-semibold"
                    >
                      ⬇ Sample CSV
                    </button>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-bold flex items-center gap-1"
                    >
                      <Upload className="w-3 h-3" /> Upload CSV
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv,.txt"
                      onChange={handleCsvUpload}
                      className="hidden"
                    />
                  </div>
                </div>
                <textarea
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  rows={5}
                  placeholder={
                    'Paste rows (no code needed):\nquestion,option_a,option_b,option_c,option_d,A,explanation,easy,en'
                  }
                  className="glass-input w-full rounded-xl p-3 font-mono text-[11.5px]"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px]" style={{ color: 'var(--text-sub)' }}>
                    Preview ready: <b>{bulkPreview.length}</b> valid MCQs → {board} · {classLevel}
                  </span>
                  <button
                    onClick={handlePublishBulk}
                    disabled={bulkPreview.length === 0}
                    className="primary-btn rounded-full px-4 py-2 text-[12px] font-bold disabled:opacity-40"
                  >
                    Publish All ({bulkPreview.length})
                  </button>
                </div>
              </div>

              {/* Add Chapter (Notes/PDF/Video/Audio) */}
              <form onSubmit={handleAddChapter} className="glass rounded-[24px] p-4 space-y-2.5">
                <div className="font-bold text-[15px]">+ Add Chapter (Notes, PDF, Video, Audio)</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    required
                    value={chTitle}
                    onChange={(e) => setChTitle(e.target.value)}
                    placeholder="Chapter Title (English)"
                    className="glass-input rounded-xl px-3 py-2 text-[12.5px]"
                  />
                  <input
                    value={chHiTitle}
                    onChange={(e) => setChHiTitle(e.target.value)}
                    placeholder="Hindi Title (optional)"
                    className="glass-input rounded-xl px-3 py-2 text-[12.5px]"
                  />
                </div>
                <textarea
                  rows={2}
                  value={chSummary}
                  onChange={(e) => setChSummary(e.target.value)}
                  placeholder="Summary / Key chapter notes..."
                  className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px]"
                />
                <textarea
                  rows={2}
                  value={chFormulas}
                  onChange={(e) => setChFormulas(e.target.value)}
                  placeholder="One formula per line (optional)"
                  className="glass-input w-full rounded-xl px-3 py-2 font-mono text-[11.5px]"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    value={chPdf}
                    onChange={(e) => setChPdf(e.target.value)}
                    placeholder="PDF https:// link"
                    className="glass-input rounded-xl px-2.5 py-1.5 text-[11.5px]"
                  />
                  <input
                    value={chVideo}
                    onChange={(e) => setChVideo(e.target.value)}
                    placeholder="YouTube https:// link"
                    className="glass-input rounded-xl px-2.5 py-1.5 text-[11.5px]"
                  />
                  <input
                    value={chAudio}
                    onChange={(e) => setChAudio(e.target.value)}
                    placeholder="Audio MP3 https://"
                    className="glass-input rounded-xl px-2.5 py-1.5 text-[11.5px]"
                  />
                </div>
                <button
                  type="submit"
                  className="primary-btn w-full rounded-full py-2 text-[12.5px] font-bold"
                >
                  Publish Chapter to {board} · {classLevel}
                </button>
              </form>

              {/* Single MCQ Form */}
              <form onSubmit={handleAddSingleMcq} className="glass rounded-[24px] p-4 space-y-2.5">
                <div className="font-bold text-[15px] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--accent-2)' }} />
                  Add Single MCQ
                </div>
                <input
                  required
                  value={mcqQ}
                  onChange={(e) => setMcqQ(e.target.value)}
                  placeholder="Question text..."
                  className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px]"
                />
                <div className="grid grid-cols-2 gap-2">
                  {([0, 1, 2, 3] as const).map((i) => (
                    <input
                      key={i}
                      required
                      value={opts[i]}
                      onChange={(e) => {
                        const next = [...opts] as [string, string, string, string];
                        next[i] = e.target.value;
                        setOpts(next);
                      }}
                      placeholder={`Option ${String.fromCharCode(65 + i)}`}
                      className="glass-input rounded-xl px-2.5 py-1.5 text-[12px]"
                    />
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={correct}
                    onChange={(e) => setCorrect(Number(e.target.value))}
                    className="glass-input rounded-xl px-2.5 py-1.5 text-[12px]"
                  >
                    <option value={0}>Ans: A</option>
                    <option value={1}>Ans: B</option>
                    <option value={2}>Ans: C</option>
                    <option value={3}>Ans: D</option>
                  </select>
                  <select
                    value={mcqDiff}
                    onChange={(e) => setMcqDiff(e.target.value as 'easy' | 'medium' | 'hard')}
                    className="glass-input rounded-xl px-2.5 py-1.5 text-[12px]"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                  <select
                    value={mcqLang}
                    onChange={(e) => setMcqLang(e.target.value as 'en' | 'hi')}
                    className="glass-input rounded-xl px-2.5 py-1.5 text-[12px]"
                  >
                    <option value="en">English</option>
                    <option value="hi">Hindi</option>
                  </select>
                </div>
                <input
                  value={mcqExp}
                  onChange={(e) => setMcqExp(e.target.value)}
                  placeholder="Short explanation..."
                  className="glass-input w-full rounded-xl px-3 py-1.5 text-[12px]"
                />
                <button type="submit" className="glass-btn w-full rounded-full py-2 text-[12.5px] font-bold">
                  Save MCQ
                </button>
              </form>

              {/* Notifications + Exam Countdown */}
              <div className="space-y-4">
                <form onSubmit={handleSendNotif} className="glass rounded-[24px] p-4 space-y-2.5">
                  <div className="font-bold text-[15px] flex items-center gap-1.5">
                    <Bell className="w-4 h-4" style={{ color: 'var(--accent-1)' }} />
                    Send Notification
                  </div>
                  <input
                    required
                    value={notifTitle}
                    onChange={(e) => setNotifTitle(e.target.value)}
                    placeholder="Alert title (e.g., New UP Board PDFs Added)"
                    className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px]"
                  />
                  <input
                    required
                    value={notifBody}
                    onChange={(e) => setNotifBody(e.target.value)}
                    placeholder="Short message for students..."
                    className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px]"
                  />
                  <button
                    type="submit"
                    className="primary-btn w-full rounded-full py-2 text-[12.5px] font-bold"
                  >
                    Push to Bell ({board} · {classLevel})
                  </button>
                </form>

                <form onSubmit={handleUpdateCd} className="glass rounded-[24px] p-4 space-y-2.5">
                  <div className="font-bold text-[15px] flex items-center gap-1.5">
                    <CalendarClock className="w-4 h-4" style={{ color: 'var(--accent-3)' }} />
                    Update Exam Countdown Date
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={cdId}
                      onChange={(e) => {
                        setCdId(e.target.value);
                        const match = data.countdowns.find((c) => c.id === e.target.value);
                        if (match) setCdDate(match.targetDate);
                      }}
                      className="glass-input rounded-xl px-3 py-2 text-[12px] flex-1"
                    >
                      {data.countdowns.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={cdDate}
                      onChange={(e) => setCdDate(e.target.value)}
                      className="glass-input rounded-xl px-3 py-2 text-[12px]"
                    />
                    <button type="submit" className="glass-btn rounded-full px-4 py-2 text-[12px] font-bold">
                      Update
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {/* Manage Existing MCQs (Quick Delete) */}
            <div className="glass rounded-[24px] p-4 space-y-2.5">
              <div className="font-bold text-[14.5px]">Recent MCQs ({data.mcqs.length})</div>
              <div className="space-y-2 max-h-56 scroll-pane">
                {data.mcqs.slice(0, 12).map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl px-3 py-2 flex items-center justify-between gap-3 text-[12px]"
                    style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                  >
                    <span className="truncate">{m.question}</span>
                    <button
                      onClick={() => onDeleteMcq(m.id)}
                      className="glass-btn rounded-full p-1.5 shrink-0"
                      style={{ color: 'var(--accent-danger)' }}
                      aria-label="Delete MCQ"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Bug Reports Inbox */}
            <div className="glass rounded-[24px] p-4 space-y-2.5">
              <div className="font-bold text-[14.5px]">🐞 Student Bug Reports & Feedback</div>
              {data.bugs.filter((b) => !b.resolved).length === 0 ? (
                <div className="text-[12.5px]" style={{ color: 'var(--text-dim)' }}>
                  Inbox zero — no open bugs! 🎉
                </div>
              ) : (
                data.bugs
                  .filter((b) => !b.resolved)
                  .map((b) => (
                    <div
                      key={b.id}
                      className="rounded-xl px-3.5 py-2.5 flex items-start justify-between gap-3"
                      style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                    >
                      <div className="text-[12.5px]">
                        {b.reportType === 'question' && (
                          <span
                            className="inline-block mr-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold"
                            style={{ background: 'rgba(245,158,11,0.18)', color: '#b45309' }}
                          >
                            Wrong MCQ{b.targetId ? ` · ${b.targetId}` : ''}
                          </span>
                        )}
                        {b.message}
                        <div className="text-[10.5px] mt-0.5" style={{ color: 'var(--text-dim)' }}>
                          {b.pageHint} · {b.time}
                        </div>
                      </div>
                      <button
                        onClick={() => onResolveBug(b.id)}
                        className="glass-btn rounded-full px-3 py-1 text-[11px] font-bold shrink-0"
                        style={{ color: 'var(--accent-2)' }}
                      >
                        Resolve
                      </button>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
