'use client';

import type {
  AdminStats,
  AppData,
  AppSettings,
  Chapter,
  ContentTag,
  ExamCountdown,
  Flashcard,
  McqItem,
  RecommendedBook,
  Subject,
} from '@/lib/types';
import {
  ADMIN_EMAIL,
  BOARDS,
  CLASSES,
  CONTENT_TAGS,
  EXAMS,
  SAMPLE_FLASHCARD_CSV,
  SAMPLE_MCQ_CSV,
  STREAMS,
  downloadTextFile,
  isSeniorClass,
  parseBulkFlashcards,
  parseBulkMcqs,
  sanitizeHttpsUrl,
  validateBackupJson,
} from '@/lib/utils';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Bell,
  BookMarked,
  CalendarClock,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Inbox,
  Layers,
  Megaphone,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import MathText from './MathText';

type AdminTab = 'overview' | 'content' | 'mcqs' | 'flashcards' | 'site' | 'inbox';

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
  onDeleteSubject: (id: string) => void;
  onAddChapter: (ch: Chapter) => void;
  onDeleteChapter: (id: string) => void;
  onAddMcqs: (items: McqItem[]) => void;
  onDeleteMcq: (id: string) => void;
  onAddFlashcards: (items: Flashcard[]) => void;
  onDeleteFlashcard: (id: string) => void;
  onSendNotification: (title: string, body: string, targetBoard: string, targetClass: string) => void;
  onDeleteNotification: (id: string) => void;
  onUpdateCountdown: (item: ExamCountdown) => void;
  onUpdateSettings: (settings: AppSettings) => void;
  onResolveBug: (id: string) => void;
  onDeleteBug: (id: string) => void;
  onExportBackup: () => void;
  onImportBackup: (partial: Partial<AppData>) => void;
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
  onDeleteSubject,
  onAddChapter,
  onDeleteChapter,
  onAddMcqs,
  onDeleteMcq,
  onAddFlashcards,
  onDeleteFlashcard,
  onSendNotification,
  onDeleteNotification,
  onUpdateCountdown,
  onUpdateSettings,
  onResolveBug,
  onDeleteBug,
  onExportBackup,
  onImportBackup,
  onOpenAuth,
  onToast,
}: AdminPanelProps) {
  const [adminTab, setAdminTab] = useState<AdminTab>('overview');
  const [confirmDel, setConfirmDel] = useState<{ label: string; run: () => void } | null>(null);

  // Shared cascading selectors
  const [board, setBoard] = useState<string>(BOARDS[0]);
  const [classLevel, setClassLevel] = useState<string>('Class 12');
  const [stream, setStream] = useState<string>('PCM');
  const [examFocus, setExamFocus] = useState<string>('JEE');
  const [tag, setTag] = useState<ContentTag>('Standard');
  const [subjectId, setSubjectId] = useState<string>(data.subjects[0]?.id || 'phy');
  const [chapterId, setChapterId] = useState<string>('');

  // Subject form
  const [editingSubjId, setEditingSubjId] = useState<string | null>(null);
  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjHi, setNewSubjHi] = useState('');
  const [newSubjBoards, setNewSubjBoards] = useState<string[]>(['UP Board', 'CBSE']);
  const [newSubjClasses, setNewSubjClasses] = useState<string[]>(['Class 11', 'Class 12']);
  const [newSubjStreams, setNewSubjStreams] = useState<string[]>(['PCM']);

  // Chapter form
  const [editingChId, setEditingChId] = useState<string | null>(null);
  const [chTitle, setChTitle] = useState('');
  const [chHiTitle, setChHiTitle] = useState('');
  const [chSummary, setChSummary] = useState('');
  const [chFormulas, setChFormulas] = useState('');
  const [chPdf, setChPdf] = useState('');
  const [chVideo, setChVideo] = useState('');
  const [chAudio, setChAudio] = useState('');
  const [chPublished, setChPublished] = useState(true);

  // MCQ form
  const [editingMcqId, setEditingMcqId] = useState<string | null>(null);
  const [mcqQ, setMcqQ] = useState('');
  const [opts, setOpts] = useState<[string, string, string, string]>(['', '', '', '']);
  const [correct, setCorrect] = useState(0);
  const [mcqExp, setMcqExp] = useState('');
  const [mcqDiff, setMcqDiff] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [mcqLang, setMcqLang] = useState<'en' | 'hi'>('en');
  const [mcqPublished, setMcqPublished] = useState(true);

  // Bulk MCQ CSV
  const [bulkText, setBulkText] = useState('');
  const mcqFileRef = useRef<HTMLInputElement | null>(null);

  // Flashcards
  const [fcFront, setFcFront] = useState('');
  const [fcBack, setFcBack] = useState('');
  const [fcBulkText, setFcBulkText] = useState('');
  const fcFileRef = useRef<HTMLInputElement | null>(null);

  // Notifications & Countdowns
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [cdId, setCdId] = useState(data.countdowns[0]?.id || 'jee');
  const [cdDate, setCdDate] = useState(data.countdowns[0]?.targetDate || '2027-01-24');

  // Settings (Notice banner, Recommended books, Pro banner)
  const [bannerEnabled, setBannerEnabled] = useState(data.settings.bannerEnabled);
  const [bannerText, setBannerText] = useState(data.settings.bannerText);
  const [bannerType, setBannerType] = useState<'info' | 'warning' | 'success'>(data.settings.bannerType);
  const [booksEnabled, setBooksEnabled] = useState(data.settings.booksEnabled);
  const [bookTitle, setBookTitle] = useState('');
  const [bookSub, setBookSub] = useState('');
  const [bookUrl, setBookUrl] = useState('');
  const [proEnabled, setProEnabled] = useState(data.settings.proBannerEnabled);
  const [proTitle, setProTitle] = useState(data.settings.proBannerTitle);
  const [proDesc, setProDesc] = useState(data.settings.proBannerDesc);

  // Inbox filter
  const [inboxFilter, setInboxFilter] = useState<'all' | 'bug' | 'question' | 'chapter_request'>('all');

  // Restore JSON ref
  const backupFileRef = useRef<HTMLInputElement | null>(null);

  const isAuthorized = !isLiveSupabase || Boolean(isAdminVerified) || userEmail.toLowerCase() === ADMIN_EMAIL;

  const filteredChapters = useMemo(
    () => data.chapters.filter((c) => c.subjectId === subjectId),
    [data.chapters, subjectId],
  );

  const bulkMcqPreview = useMemo(
    () =>
      parseBulkMcqs(bulkText, {
        subjectId,
        chapterId: chapterId || undefined,
        board,
        classLevel,
        stream: isSeniorClass(classLevel) ? stream : '',
        examFocus,
        tag,
      }),
    [bulkText, subjectId, chapterId, board, classLevel, stream, examFocus, tag],
  );

  const bulkFcPreview = useMemo(
    () => parseBulkFlashcards(fcBulkText, subjectId, chapterId || undefined),
    [fcBulkText, subjectId, chapterId],
  );

  const openInbox = useMemo(() => {
    return data.bugs.filter((b) => {
      if (b.resolved) return false;
      if (inboxFilter === 'all') return true;
      return (b.reportType || 'bug') === inboxFilter;
    });
  }, [data.bugs, inboxFilter]);

  const toggleArr = (list: string[], val: string, setter: (v: string[]) => void) => {
    setter(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
  };

  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjName.trim()) return;
    const id =
      editingSubjId ||
      newSubjName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '')
        .slice(0, 12) ||
      `subj-${Date.now()}`;
    onAddSubject({
      id,
      name: newSubjName.trim(),
      hiName: newSubjHi.trim() || newSubjName.trim(),
      icon: '📘',
      grad: 'linear-gradient(135deg,#0ea5e9,#10b981)',
      description: `${newSubjClasses.join(', ')}${newSubjStreams.length ? ` · ${newSubjStreams.join('/')}` : ''}`,
      boards: newSubjBoards,
      classes: newSubjClasses,
      streams: newSubjStreams,
    });
    setSubjectId(id);
    setEditingSubjId(null);
    setNewSubjName('');
    setNewSubjHi('');
  };

  const handleSaveChapter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chTitle.trim()) return;
    const id = editingChId || `ch-${Date.now()}`;
    onAddChapter({
      id,
      subjectId,
      board,
      classLevel,
      stream: isSeniorClass(classLevel) ? stream : '',
      examFocus,
      tag,
      published: chPublished,
      num: editingChId
        ? data.chapters.find((c) => c.id === editingChId)?.num || 'Ch'
        : `Ch ${filteredChapters.length + 1}`,
      title: chTitle.trim(),
      hiTitle: chHiTitle.trim() || chTitle.trim(),
      duration: '15 min read',
      summary: chSummary.trim() || 'Added via Zero-Code Admin Panel.',
      formulas: chFormulas
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean),
      pdfUrl: sanitizeHttpsUrl(chPdf),
      videoTitle: `${chTitle.trim()} Video Lecture`,
      videoUrl: sanitizeHttpsUrl(chVideo),
      audioTitle: `${chTitle.trim()} Audio Recap`,
      audioUrl: sanitizeHttpsUrl(chAudio),
      audioLength: '04:30',
    });
    setChapterId(id);
    setEditingChId(null);
    setChTitle('');
    setChHiTitle('');
    setChSummary('');
    setChFormulas('');
    setChPdf('');
    setChVideo('');
    setChAudio('');
    setChPublished(true);
  };

  const handleSaveMcq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mcqQ.trim() || opts.some((o) => !o.trim())) {
      onToast('Fill question and all 4 options!');
      return;
    }
    onAddMcqs([
      {
        id: editingMcqId || `q-${Date.now()}`,
        subjectId,
        chapterId: chapterId || undefined,
        board,
        classLevel,
        stream: isSeniorClass(classLevel) ? stream : '',
        examFocus,
        tag,
        published: mcqPublished,
        language: mcqLang,
        difficulty: mcqDiff,
        question: mcqQ.trim(),
        options: [opts[0].trim(), opts[1].trim(), opts[2].trim(), opts[3].trim()],
        correctIndex: correct,
        explanation: mcqExp.trim() || 'Verified explanation added by Admin.',
      },
    ]);
    setEditingMcqId(null);
    setMcqQ('');
    setOpts(['', '', '', '']);
    setMcqExp('');
    setMcqPublished(true);
  };

  const handleSaveSettings = () => {
    onUpdateSettings({
      ...data.settings,
      bannerEnabled,
      bannerText: bannerText.trim(),
      bannerType,
      booksEnabled,
      proBannerEnabled: proEnabled,
      proBannerTitle: proTitle.trim() || 'StudySphere Pro',
      proBannerDesc: proDesc.trim(),
    });
  };

  const handleAddBook = (e: React.FormEvent) => {
    e.preventDefault();
    const safeUrl = sanitizeHttpsUrl(bookUrl);
    if (!bookTitle.trim() || !safeUrl) {
      onToast('Provide book title and a valid https:// link!');
      return;
    }
    const nextBook: RecommendedBook = {
      id: `bk-${Date.now()}`,
      title: bookTitle.trim(),
      subtitle: bookSub.trim() || 'Recommended Study Book',
      url: safeUrl,
      tag: 'Recommended',
    };
    onUpdateSettings({
      ...data.settings,
      booksEnabled,
      recommendedBooks: [...data.settings.recommendedBooks, nextBook],
    });
    setBookTitle('');
    setBookSub('');
    setBookUrl('');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const raw = await file.text();
    const res = validateBackupJson(raw);
    if (!res.ok || !res.data) {
      onToast(res.error || 'Invalid backup file');
      return;
    }
    onImportBackup(res.data);
    e.target.value = '';
  };

  const TABS: { id: AdminTab; label: string; icon: typeof Users }[] = [
    { id: 'overview', label: 'Overview', icon: Users },
    { id: 'content', label: 'Content', icon: BookMarked },
    { id: 'mcqs', label: 'MCQs', icon: FileSpreadsheet },
    { id: 'flashcards', label: 'Flashcards', icon: Layers },
    { id: 'site', label: 'Alerts & Site', icon: Megaphone },
    { id: 'inbox', label: `Inbox (${data.bugs.filter((b) => !b.resolved).length})`, icon: Inbox },
  ];

  return (
    <motion.div
      initial={{ x: '100%', opacity: 0.4 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: '100%', opacity: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.9 }}
      className="fixed inset-0 z-40 flex flex-col p-2.5 sm:p-4"
      style={{ background: 'var(--bg-base)' }}
    >
      {/* Header */}
      <div className="glass rounded-[22px] px-3 py-2.5 mb-2.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onBack}
            className="glass-btn rounded-full px-3 min-h-[40px] text-[12.5px] font-bold flex items-center gap-1 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div className="min-w-0">
            <div className="font-bold text-[15px] truncate">StudySphere Zero-Code Admin</div>
            <div className="text-[11px] truncate" style={{ color: 'var(--accent-2)' }}>
              {isLiveSupabase ? 'Protected by server-side access control (RLS)' : 'Demo Mode · Local preview'}
            </div>
          </div>
        </div>
        {isAuthorized && (
          <div className="flex items-center gap-1.5 shrink-0">
            <input
              ref={backupFileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleRestoreFile}
            />
            <button
              onClick={() => backupFileRef.current?.click()}
              className="glass-btn rounded-full px-3 min-h-[38px] text-[11.5px] font-bold hidden sm:flex items-center gap-1"
            >
              <Upload className="w-3.5 h-3.5" />
              Restore
            </button>
            <button
              onClick={onExportBackup}
              className="glass-btn rounded-full px-3 min-h-[38px] text-[11.5px] font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Backup
            </button>
          </div>
        )}
      </div>

      {!isAuthorized ? (
        <div className="glass rounded-[24px] p-8 max-w-md mx-auto mt-12 text-center space-y-4">
          <div className="text-3xl">🔒</div>
          <div className="font-bold text-[17px]">Admin Access Restricted</div>
          <div className="text-[13px] leading-relaxed" style={{ color: 'var(--text-sub)' }}>
            Please sign in with the authorized admin account to manage study material, MCQs, and settings.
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
        <>
          {/* Admin Navigation Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-1 shrink-0">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = adminTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setAdminTab(t.id)}
                  className="glass-btn rounded-full px-3.5 min-h-[38px] text-[12px] font-bold flex items-center gap-1.5 shrink-0"
                  style={
                    active
                      ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                      : undefined
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="scroll-pane flex-1 pb-8">
            <div className="max-w-5xl mx-auto space-y-4">
              {/* Target Selector Bar (shared by Content, MCQs, Flashcards) */}
              {(adminTab === 'content' || adminTab === 'mcqs' || adminTab === 'flashcards') && (
                <div className="glass rounded-[22px] p-3.5 space-y-2.5">
                  <div className="font-bold text-[13px]">Target: Board → Class → Stream → Subject</div>
                  <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
                    <select
                      value={board}
                      onChange={(e) => setBoard(e.target.value)}
                      className="glass-input rounded-xl px-2.5 py-2 text-[12px]"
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
                      className="glass-input rounded-xl px-2.5 py-2 text-[12px]"
                    >
                      {CLASSES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    {isSeniorClass(classLevel) && (
                      <select
                        value={stream}
                        onChange={(e) => setStream(e.target.value)}
                        className="glass-input rounded-xl px-2.5 py-2 text-[12px]"
                      >
                        {STREAMS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    )}
                    <select
                      value={examFocus}
                      onChange={(e) => setExamFocus(e.target.value)}
                      className="glass-input rounded-xl px-2.5 py-2 text-[12px]"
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
                      className="glass-input rounded-xl px-2.5 py-2 text-[12px]"
                    >
                      {data.subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={tag}
                      onChange={(e) => setTag(e.target.value as ContentTag)}
                      className="glass-input rounded-xl px-2.5 py-2 text-[12px]"
                    >
                      {CONTENT_TAGS.map((tg) => (
                        <option key={tg} value={tg}>
                          Tag: {tg}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* OVERVIEW */}
              {adminTab === 'overview' && (
                <div className="glass rounded-[24px] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-[15px]">
                      <Users className="w-4 h-4" style={{ color: 'var(--accent-1)' }} />
                      Overview &amp; Analytics
                    </div>
                    {onRefreshStats && (
                      <button
                        onClick={onRefreshStats}
                        className="glass-btn rounded-full px-3 py-1.5 text-[11.5px] font-bold flex items-center gap-1"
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
                      { label: 'Active Today', val: adminStats ? adminStats.active_today : '—' },
                      { label: 'MCQs Solved', val: adminStats ? adminStats.total_mcqs_solved : '—' },
                      {
                        label: 'Chapters (Drafts)',
                        val: `${adminStats?.total_chapters ?? data.chapters.length} (${adminStats?.draft_chapters ?? data.chapters.filter((c) => c.published === false).length})`,
                      },
                      { label: 'MCQs', val: adminStats?.total_mcqs ?? data.mcqs.length },
                      {
                        label: 'Bugs / MCQ / Req',
                        val: adminStats
                          ? `${adminStats.open_bugs} / ${adminStats.question_reports} / ${adminStats.chapter_requests ?? 0}`
                          : data.bugs.filter((b) => !b.resolved).length,
                      },
                      { label: 'Anti-Cheat Alerts', val: adminStats?.suspicious_count ?? 0 },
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

                  {adminStats && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1 text-[11.5px]">
                      {[
                        { title: 'By Class', map: adminStats.by_class },
                        { title: 'By Board', map: adminStats.by_board },
                        { title: 'By Stream', map: adminStats.by_stream || {} },
                        { title: 'By Exam', map: adminStats.by_exam },
                      ].map((grp) => (
                        <div
                          key={grp.title}
                          className="rounded-xl p-2.5 space-y-1.5"
                          style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                        >
                          <div
                            className="font-bold text-[10.5px] uppercase"
                            style={{ color: 'var(--text-dim)' }}
                          >
                            {grp.title}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {Object.entries(grp.map || {}).length === 0 ? (
                              <span style={{ color: 'var(--text-dim)' }}>No data yet</span>
                            ) : (
                              Object.entries(grp.map || {}).map(([k, v]) => (
                                <span
                                  key={k}
                                  className="px-2 py-0.5 rounded-full font-semibold"
                                  style={{ background: 'var(--pill-active)', color: 'var(--accent-1)' }}
                                >
                                  {k}: {v}
                                </span>
                              ))
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {isLiveSupabase && !adminStats && (
                    <div className="text-[12px]" style={{ color: 'var(--text-dim)' }}>
                      Run <code>supabase/migration_all_remaining.sql</code> in Supabase SQL Editor to activate
                      live user stats, streams, app banner settings, and anti-cheat analytics.
                    </div>
                  )}
                </div>
              )}

              {/* CONTENT (Subjects & Chapters CRUD) */}
              {adminTab === 'content' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Subject Form */}
                  <div className="glass rounded-[24px] p-4 space-y-3">
                    <form onSubmit={handleSaveSubject} className="space-y-2.5">
                      <div className="font-bold text-[14.5px] flex items-center gap-1.5">
                        <Plus className="w-4 h-4" /> {editingSubjId ? 'Edit Subject' : 'Add Subject'}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          required
                          value={newSubjName}
                          onChange={(e) => setNewSubjName(e.target.value)}
                          placeholder="Name (e.g. Biology)"
                          className="glass-input rounded-xl px-3 py-2 text-[12.5px]"
                        />
                        <input
                          value={newSubjHi}
                          onChange={(e) => setNewSubjHi(e.target.value)}
                          placeholder="Hindi Name"
                          className="glass-input rounded-xl px-3 py-2 text-[12.5px]"
                        />
                      </div>
                      <div className="text-[11px] font-bold" style={{ color: 'var(--text-dim)' }}>
                        Boards:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {BOARDS.map((b) => (
                          <button
                            type="button"
                            key={b}
                            onClick={() => toggleArr(newSubjBoards, b, setNewSubjBoards)}
                            className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-semibold"
                            style={
                              newSubjBoards.includes(b)
                                ? { background: 'var(--pill-active)', borderColor: 'var(--accent-1)' }
                                : undefined
                            }
                          >
                            {b}
                          </button>
                        ))}
                      </div>
                      <div className="text-[11px] font-bold" style={{ color: 'var(--text-dim)' }}>
                        Classes:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {CLASSES.map((c) => (
                          <button
                            type="button"
                            key={c}
                            onClick={() => toggleArr(newSubjClasses, c, setNewSubjClasses)}
                            className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-semibold"
                            style={
                              newSubjClasses.includes(c)
                                ? { background: 'var(--pill-active)', borderColor: 'var(--accent-1)' }
                                : undefined
                            }
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                      <div className="text-[11px] font-bold" style={{ color: 'var(--text-dim)' }}>
                        Streams (for 11–12):
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {STREAMS.map((st) => (
                          <button
                            type="button"
                            key={st}
                            onClick={() => toggleArr(newSubjStreams, st, setNewSubjStreams)}
                            className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-semibold"
                            style={
                              newSubjStreams.includes(st)
                                ? { background: 'var(--pill-active)', borderColor: 'var(--accent-1)' }
                                : undefined
                            }
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          className="primary-btn rounded-full px-4 py-2 text-[12px] font-bold"
                        >
                          {editingSubjId ? 'Save Subject' : 'Add Subject'}
                        </button>
                        {editingSubjId && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSubjId(null);
                              setNewSubjName('');
                              setNewSubjHi('');
                            }}
                            className="glass-btn rounded-full px-3 py-2 text-[12px] font-semibold"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </form>

                    <div
                      className="border-t pt-2.5 space-y-1.5 max-h-56 scroll-pane"
                      style={{ borderColor: 'var(--glass-border)' }}
                    >
                      {data.subjects.map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-[12px]"
                          style={{ background: 'var(--glass-soft)' }}
                        >
                          <span className="truncate font-semibold">
                            {s.icon} {s.name} ({s.hiName})
                          </span>
                          <div className="flex gap-1 shrink-0">
                            <button
                              onClick={() => {
                                setEditingSubjId(s.id);
                                setNewSubjName(s.name);
                                setNewSubjHi(s.hiName);
                                setNewSubjBoards(s.boards || ['UP Board', 'CBSE']);
                                setNewSubjClasses(s.classes || ['Class 11', 'Class 12']);
                                setNewSubjStreams(s.streams || []);
                              }}
                              className="glass-btn rounded-full p-1.5"
                              aria-label="Edit subject"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() =>
                                setConfirmDel({
                                  label: `Delete subject "${s.name}" and its chapters?`,
                                  run: () => onDeleteSubject(s.id),
                                })
                              }
                              className="glass-btn rounded-full p-1.5"
                              style={{ color: 'var(--accent-danger)' }}
                              aria-label="Delete subject"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Chapter Form + List */}
                  <div className="glass rounded-[24px] p-4 space-y-3">
                    <form onSubmit={handleSaveChapter} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="font-bold text-[14.5px]">
                          {editingChId ? 'Edit Chapter' : 'Publish / Draft Chapter'}
                        </div>
                        <button
                          type="button"
                          onClick={() => setChPublished((p) => !p)}
                          className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-bold flex items-center gap-1"
                        >
                          {chPublished ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          {chPublished ? 'Published' : 'Draft'}
                        </button>
                      </div>
                      <input
                        required
                        value={chTitle}
                        onChange={(e) => setChTitle(e.target.value)}
                        placeholder="Chapter title (English)"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px]"
                      />
                      <input
                        value={chHiTitle}
                        onChange={(e) => setChHiTitle(e.target.value)}
                        placeholder="Chapter title (Hindi)"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px]"
                      />
                      <textarea
                        rows={2}
                        value={chSummary}
                        onChange={(e) => setChSummary(e.target.value)}
                        placeholder="Short summary / notes"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px]"
                      />
                      <textarea
                        rows={2}
                        value={chFormulas}
                        onChange={(e) => setChFormulas(e.target.value)}
                        placeholder="Formulas (1 per line; supports \frac{a}{b}, \sqrt{x}, x^{2})"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px]"
                      />
                      <input
                        value={chPdf}
                        onChange={(e) => setChPdf(e.target.value)}
                        placeholder="NCERT / Drive PDF link (https://)"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px]"
                      />
                      <input
                        value={chVideo}
                        onChange={(e) => setChVideo(e.target.value)}
                        placeholder="YouTube video link (https://)"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px]"
                      />
                      <input
                        value={chAudio}
                        onChange={(e) => setChAudio(e.target.value)}
                        placeholder="Audio MP3 link (https://)"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px]"
                      />
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          className="primary-btn rounded-full px-4 py-2 text-[12px] font-bold"
                        >
                          {editingChId ? 'Save Chapter' : chPublished ? 'Publish Chapter' : 'Save Draft'}
                        </button>
                        {editingChId && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingChId(null);
                              setChTitle('');
                              setChHiTitle('');
                              setChSummary('');
                              setChFormulas('');
                              setChPdf('');
                              setChVideo('');
                              setChAudio('');
                            }}
                            className="glass-btn rounded-full px-3 py-2 text-[12px] font-semibold"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </form>

                    <div
                      className="border-t pt-2.5 space-y-1.5 max-h-56 scroll-pane"
                      style={{ borderColor: 'var(--glass-border)' }}
                    >
                      {data.chapters.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-[12px]"
                          style={{ background: 'var(--glass-soft)' }}
                        >
                          <div className="truncate">
                            <span className="font-semibold">{c.title}</span>{' '}
                            <span className="text-[10.5px]" style={{ color: 'var(--text-dim)' }}>
                              {c.classLevel} · {c.board}
                              {c.published === false ? ' · DRAFT' : ''}
                            </span>
                          </div>
                          <div className="flex gap-1 shrink-0">
                            <button
                              onClick={() => onAddChapter({ ...c, published: c.published === false })}
                              className="glass-btn rounded-full p-1.5"
                              aria-label="Toggle draft"
                            >
                              {c.published === false ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              onClick={() => {
                                setEditingChId(c.id);
                                setSubjectId(c.subjectId);
                                setBoard(c.board);
                                setClassLevel(c.classLevel);
                                if (c.stream) setStream(c.stream);
                                setExamFocus(c.examFocus);
                                setTag(c.tag || 'Standard');
                                setChTitle(c.title);
                                setChHiTitle(c.hiTitle);
                                setChSummary(c.summary);
                                setChFormulas(c.formulas.join('\n'));
                                setChPdf(c.pdfUrl);
                                setChVideo(c.videoUrl);
                                setChAudio(c.audioUrl);
                                setChPublished(c.published !== false);
                              }}
                              className="glass-btn rounded-full p-1.5"
                              aria-label="Edit chapter"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() =>
                                setConfirmDel({
                                  label: `Delete chapter "${c.title}"?`,
                                  run: () => onDeleteChapter(c.id),
                                })
                              }
                              className="glass-btn rounded-full p-1.5"
                              style={{ color: 'var(--accent-danger)' }}
                              aria-label="Delete chapter"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* MCQs */}
              {adminTab === 'mcqs' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <form onSubmit={handleSaveMcq} className="glass rounded-[24px] p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="font-bold text-[14.5px]">
                          {editingMcqId ? 'Edit MCQ' : 'Add Single MCQ'}
                        </div>
                        <button
                          type="button"
                          onClick={() => setMcqPublished((p) => !p)}
                          className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-bold"
                        >
                          {mcqPublished ? 'Published' : 'Draft'}
                        </button>
                      </div>
                      <select
                        value={chapterId}
                        onChange={(e) => setChapterId(e.target.value)}
                        className="glass-input w-full rounded-xl px-3 py-2 text-[12px]"
                      >
                        <option value="">All / Optional chapter</option>
                        {filteredChapters.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.num}: {c.title}
                          </option>
                        ))}
                      </select>
                      <textarea
                        required
                        rows={2}
                        value={mcqQ}
                        onChange={(e) => setMcqQ(e.target.value)}
                        placeholder="Question text..."
                        className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        {(['A', 'B', 'C', 'D'] as const).map((lbl, idx) => (
                          <input
                            key={lbl}
                            required
                            value={opts[idx]}
                            onChange={(e) => {
                              const next = [...opts] as [string, string, string, string];
                              next[idx] = e.target.value;
                              setOpts(next);
                            }}
                            placeholder={`Option ${lbl}`}
                            className="glass-input rounded-xl px-3 py-2 text-[12.5px]"
                          />
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={correct}
                          onChange={(e) => setCorrect(Number(e.target.value))}
                          className="glass-input rounded-xl px-2 py-2 text-[12px]"
                        >
                          <option value={0}>Ans: A</option>
                          <option value={1}>Ans: B</option>
                          <option value={2}>Ans: C</option>
                          <option value={3}>Ans: D</option>
                        </select>
                        <select
                          value={mcqDiff}
                          onChange={(e) => setMcqDiff(e.target.value as 'easy' | 'medium' | 'hard')}
                          className="glass-input rounded-xl px-2 py-2 text-[12px]"
                        >
                          <option value="easy">Easy</option>
                          <option value="medium">Medium</option>
                          <option value="hard">Hard</option>
                        </select>
                        <select
                          value={mcqLang}
                          onChange={(e) => setMcqLang(e.target.value as 'en' | 'hi')}
                          className="glass-input rounded-xl px-2 py-2 text-[12px]"
                        >
                          <option value="en">EN</option>
                          <option value="hi">Hindi</option>
                        </select>
                      </div>
                      <input
                        value={mcqExp}
                        onChange={(e) => setMcqExp(e.target.value)}
                        placeholder="Short explanation"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px]"
                      />
                      <button
                        type="submit"
                        className="primary-btn rounded-full px-4 py-2 text-[12.5px] font-bold"
                      >
                        {editingMcqId ? 'Save MCQ' : 'Publish MCQ'}
                      </button>
                    </form>

                    {/* Bulk CSV / Paste */}
                    <div className="glass rounded-[24px] p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-bold text-[14.5px] flex items-center gap-1.5">
                          <FileSpreadsheet className="w-4 h-4" style={{ color: 'var(--accent-1)' }} />
                          Bulk MCQ CSV / Paste
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              downloadTextFile('studysphere_mcq_sample.csv', SAMPLE_MCQ_CSV, 'text/csv')
                            }
                            className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-bold"
                          >
                            Sample CSV
                          </button>
                          <input
                            ref={mcqFileRef}
                            type="file"
                            accept=".csv,text/csv,text/plain"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              setBulkText(await file.text());
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => mcqFileRef.current?.click()}
                            className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-bold"
                          >
                            Upload
                          </button>
                        </div>
                      </div>
                      <textarea
                        rows={7}
                        value={bulkText}
                        onChange={(e) => setBulkText(e.target.value)}
                        placeholder="question,option_a,option_b,option_c,option_d,correct,explanation,difficulty,language"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[11.5px] font-mono"
                      />
                      <div className="flex items-center justify-between">
                        <span className="text-[12px]" style={{ color: 'var(--text-sub)' }}>
                          Ready: <b>{bulkMcqPreview.length}</b> MCQs
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (bulkMcqPreview.length === 0) return onToast('No valid MCQs found!');
                            onAddMcqs(bulkMcqPreview);
                            setBulkText('');
                          }}
                          className="primary-btn rounded-full px-4 py-2 text-[12px] font-bold"
                        >
                          Publish All
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Manage MCQs */}
                  <div className="glass rounded-[24px] p-4 space-y-2">
                    <div className="font-bold text-[14.5px]">Existing MCQs ({data.mcqs.length})</div>
                    <div className="space-y-1.5 max-h-64 scroll-pane">
                      {data.mcqs.slice(0, 40).map((m) => (
                        <div
                          key={m.id}
                          className="rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-[12px]"
                          style={{ background: 'var(--glass-soft)' }}
                        >
                          <span className="truncate">
                            <b>{m.tag && m.tag !== 'Standard' ? `[${m.tag}] ` : ''}</b>
                            {m.question}
                            {m.published === false ? ' · DRAFT' : ''}
                          </span>
                          <div className="flex gap-1 shrink-0">
                            <button
                              onClick={() => {
                                setEditingMcqId(m.id);
                                setSubjectId(m.subjectId);
                                setChapterId(m.chapterId || '');
                                setBoard(m.board);
                                setClassLevel(m.classLevel);
                                if (m.stream) setStream(m.stream);
                                setExamFocus(m.examFocus);
                                setTag(m.tag || 'Standard');
                                setMcqQ(m.question);
                                setOpts(m.options);
                                setCorrect(Math.max(0, m.correctIndex));
                                setMcqExp(m.explanation);
                                setMcqDiff(m.difficulty);
                                setMcqLang(m.language);
                                setMcqPublished(m.published !== false);
                              }}
                              className="glass-btn rounded-full p-1.5"
                              aria-label="Edit MCQ"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() =>
                                setConfirmDel({
                                  label: 'Delete this MCQ?',
                                  run: () => onDeleteMcq(m.id),
                                })
                              }
                              className="glass-btn rounded-full p-1.5"
                              style={{ color: 'var(--accent-danger)' }}
                              aria-label="Delete MCQ"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* FLASHCARDS */}
              {adminTab === 'flashcards' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="glass rounded-[24px] p-4 space-y-3">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!fcFront.trim() || !fcBack.trim()) return;
                        onAddFlashcards([
                          {
                            id: `fc-${Date.now()}`,
                            subjectId,
                            chapterId: chapterId || undefined,
                            front: fcFront.trim(),
                            back: fcBack.trim(),
                          },
                        ]);
                        setFcFront('');
                        setFcBack('');
                      }}
                      className="space-y-2.5"
                    >
                      <div className="font-bold text-[14.5px]">Add Single Flashcard</div>
                      <input
                        required
                        value={fcFront}
                        onChange={(e) => setFcFront(e.target.value)}
                        placeholder="Front (Question / Formula name)"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px]"
                      />
                      <input
                        required
                        value={fcBack}
                        onChange={(e) => setFcBack(e.target.value)}
                        placeholder="Back (Formula / Answer)"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px]"
                      />
                      <button
                        type="submit"
                        className="primary-btn rounded-full px-4 py-2 text-[12px] font-bold"
                      >
                        Save Flashcard
                      </button>
                    </form>
                    <div
                      className="border-t pt-2.5 space-y-1.5 max-h-56 scroll-pane"
                      style={{ borderColor: 'var(--glass-border)' }}
                    >
                      {data.flashcards.map((f) => (
                        <div
                          key={f.id}
                          className="rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-[12px]"
                          style={{ background: 'var(--glass-soft)' }}
                        >
                          <span className="truncate flex items-center gap-1">
                            <b>{f.front}:</b> <MathText text={f.back} className="text-[11.5px]" />
                          </span>
                          <button
                            onClick={() =>
                              setConfirmDel({
                                label: `Delete flashcard "${f.front}"?`,
                                run: () => onDeleteFlashcard(f.id),
                              })
                            }
                            className="glass-btn rounded-full p-1.5 shrink-0"
                            style={{ color: 'var(--accent-danger)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="glass rounded-[24px] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-[14.5px]">Bulk Flashcards CSV</div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            downloadTextFile(
                              'studysphere_flashcards_sample.csv',
                              SAMPLE_FLASHCARD_CSV,
                              'text/csv',
                            )
                          }
                          className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-bold"
                        >
                          Sample CSV
                        </button>
                        <input
                          ref={fcFileRef}
                          type="file"
                          accept=".csv,text/csv,text/plain"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            setFcBulkText(await file.text());
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => fcFileRef.current?.click()}
                          className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-bold"
                        >
                          Upload
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={6}
                      value={fcBulkText}
                      onChange={(e) => setFcBulkText(e.target.value)}
                      placeholder="front,back"
                      className="glass-input w-full rounded-xl px-3 py-2 text-[11.5px] font-mono"
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-[12px]">
                        Ready: <b>{bulkFcPreview.length}</b> cards
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (bulkFcPreview.length === 0) return onToast('No valid flashcards found!');
                          onAddFlashcards(bulkFcPreview);
                          setFcBulkText('');
                        }}
                        className="primary-btn rounded-full px-4 py-2 text-[12px] font-bold"
                      >
                        Import All
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ALERTS, COUNTDOWNS, BANNER & MONETIZATION */}
              {adminTab === 'site' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="glass rounded-[24px] p-4 space-y-3">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!notifTitle.trim() || !notifBody.trim()) return;
                        onSendNotification(notifTitle.trim(), notifBody.trim(), board, classLevel);
                        setNotifTitle('');
                        setNotifBody('');
                      }}
                      className="space-y-2.5"
                    >
                      <div className="font-bold text-[14.5px] flex items-center gap-1.5">
                        <Bell className="w-4 h-4" /> Push Notification ({board} · {classLevel})
                      </div>
                      <input
                        required
                        value={notifTitle}
                        onChange={(e) => setNotifTitle(e.target.value)}
                        placeholder="Alert Title"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px]"
                      />
                      <textarea
                        required
                        rows={2}
                        value={notifBody}
                        onChange={(e) => setNotifBody(e.target.value)}
                        placeholder="Message..."
                        className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px]"
                      />
                      <button
                        type="submit"
                        className="primary-btn rounded-full px-4 py-2 text-[12px] font-bold"
                      >
                        Send Alert
                      </button>
                    </form>
                    <div
                      className="border-t pt-2 space-y-1.5 max-h-40 scroll-pane"
                      style={{ borderColor: 'var(--glass-border)' }}
                    >
                      {data.notifications.map((n) => (
                        <div
                          key={n.id}
                          className="rounded-xl px-3 py-1.5 flex items-center justify-between gap-2 text-[12px]"
                          style={{ background: 'var(--glass-soft)' }}
                        >
                          <span className="truncate font-semibold">{n.title}</span>
                          <button
                            onClick={() =>
                              setConfirmDel({
                                label: `Delete notification "${n.title}"?`,
                                run: () => onDeleteNotification(n.id),
                              })
                            }
                            className="glass-btn rounded-full p-1"
                            style={{ color: 'var(--accent-danger)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const ex = data.countdowns.find((c) => c.id === cdId);
                        if (ex) onUpdateCountdown({ ...ex, targetDate: cdDate });
                      }}
                      className="border-t pt-3 space-y-2"
                      style={{ borderColor: 'var(--glass-border)' }}
                    >
                      <div className="font-bold text-[14px] flex items-center gap-1.5">
                        <CalendarClock className="w-4 h-4" /> Exam Countdown Date
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <select
                          value={cdId}
                          onChange={(e) => {
                            setCdId(e.target.value);
                            const m = data.countdowns.find((c) => c.id === e.target.value);
                            if (m) setCdDate(m.targetDate);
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
                        <button
                          type="submit"
                          className="glass-btn rounded-full px-4 py-2 text-[12px] font-bold"
                        >
                          Update
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Site Notice Banner + Monetization Toggles */}
                  <div className="glass rounded-[24px] p-4 space-y-3">
                    <div className="font-bold text-[14.5px] flex items-center gap-1.5">
                      <Megaphone className="w-4 h-4" /> Notice / Maintenance Banner
                    </div>
                    <label className="flex items-center gap-2 text-[12.5px] font-semibold">
                      <input
                        type="checkbox"
                        checked={bannerEnabled}
                        onChange={(e) => setBannerEnabled(e.target.checked)}
                      />
                      Show live banner to all students
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={bannerType}
                        onChange={(e) => setBannerType(e.target.value as 'info' | 'warning' | 'success')}
                        className="glass-input rounded-xl px-3 py-2 text-[12px]"
                      >
                        <option value="info">Info</option>
                        <option value="warning">Maintenance</option>
                        <option value="success">Good News</option>
                      </select>
                      <input
                        value={bannerText}
                        onChange={(e) => setBannerText(e.target.value)}
                        placeholder="e.g., UP Board 2027 Model Papers updated!"
                        className="glass-input flex-1 rounded-xl px-3 py-2 text-[12.5px]"
                      />
                    </div>

                    <div className="border-t pt-2.5 space-y-2" style={{ borderColor: 'var(--glass-border)' }}>
                      <label className="flex items-center gap-2 text-[12.5px] font-semibold">
                        <input
                          type="checkbox"
                          checked={booksEnabled}
                          onChange={(e) => setBooksEnabled(e.target.checked)}
                        />
                        Show Recommended Books section (Affiliate ready)
                      </label>
                      <label className="flex items-center gap-2 text-[12.5px] font-semibold">
                        <input
                          type="checkbox"
                          checked={proEnabled}
                          onChange={(e) => setProEnabled(e.target.checked)}
                        />
                        Show Optional Pro / Support card in Profile
                      </label>
                      <input
                        value={proTitle}
                        onChange={(e) => setProTitle(e.target.value)}
                        placeholder="Pro Card Title"
                        className="glass-input w-full rounded-xl px-3 py-1.5 text-[12px]"
                      />
                      <input
                        value={proDesc}
                        onChange={(e) => setProDesc(e.target.value)}
                        placeholder="Pro Card Description"
                        className="glass-input w-full rounded-xl px-3 py-1.5 text-[12px]"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveSettings}
                      className="primary-btn rounded-full px-4 py-2 text-[12px] font-bold"
                    >
                      Save Site Settings
                    </button>

                    <form
                      onSubmit={handleAddBook}
                      className="border-t pt-2.5 space-y-2"
                      style={{ borderColor: 'var(--glass-border)' }}
                    >
                      <div className="text-[12px] font-bold">Add Recommended Book Link</div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={bookTitle}
                          onChange={(e) => setBookTitle(e.target.value)}
                          placeholder="Book title"
                          className="glass-input rounded-xl px-2.5 py-1.5 text-[12px]"
                        />
                        <input
                          value={bookSub}
                          onChange={(e) => setBookSub(e.target.value)}
                          placeholder="Subtitle"
                          className="glass-input rounded-xl px-2.5 py-1.5 text-[12px]"
                        />
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={bookUrl}
                          onChange={(e) => setBookUrl(e.target.value)}
                          placeholder="https:// link"
                          className="glass-input flex-1 rounded-xl px-2.5 py-1.5 text-[12px]"
                        />
                        <button
                          type="submit"
                          className="glass-btn rounded-full px-3 py-1.5 text-[12px] font-bold"
                        >
                          Add
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* INBOX & ANTI-CHEAT QUEUE */}
              {adminTab === 'inbox' && (
                <div className="space-y-4">
                  {adminStats?.recent_flags && adminStats.recent_flags.length > 0 && (
                    <div
                      className="rounded-2xl p-4 space-y-2"
                      style={{
                        background: 'rgba(245,158,11,0.12)',
                        border: '1px solid rgba(245,158,11,0.38)',
                      }}
                    >
                      <div className="flex items-center gap-1.5 text-[13.5px] font-bold text-amber-700 dark:text-amber-300">
                        <ShieldAlert className="w-4 h-4" />
                        Anti-Cheat Review Queue ({adminStats.recent_flags.length})
                      </div>
                      {adminStats.recent_flags.map((f) => (
                        <div
                          key={f.id}
                          className="flex items-center justify-between gap-2 text-[12px] rounded-xl px-3 py-2"
                          style={{ background: 'var(--glass-soft)' }}
                        >
                          <span>
                            <b>{f.nickname || 'Student'}</b> · {f.reason}
                          </span>
                          {onResolveFlag && (
                            <button
                              onClick={() => onResolveFlag(f.id)}
                              className="glass-btn rounded-full px-3 py-1 text-[11px] font-bold"
                            >
                              Mark Reviewed
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="glass rounded-[24px] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-[14.5px]">Student Inbox</div>
                      <div className="flex flex-wrap gap-1.5">
                        {(['all', 'bug', 'question', 'chapter_request'] as const).map((f) => (
                          <button
                            key={f}
                            onClick={() => setInboxFilter(f)}
                            className="glass-btn rounded-full px-3 py-1 text-[11px] font-bold capitalize"
                            style={
                              inboxFilter === f
                                ? { background: 'var(--pill-active)', borderColor: 'var(--accent-1)' }
                                : undefined
                            }
                          >
                            {f.replace('_', ' ')}
                          </button>
                        ))}
                      </div>
                    </div>

                    {openInbox.length === 0 ? (
                      <div className="text-[12.5px] py-4 text-center" style={{ color: 'var(--text-dim)' }}>
                        Inbox zero 🎉
                      </div>
                    ) : (
                      openInbox.map((b) => (
                        <div
                          key={b.id}
                          className="rounded-xl px-3.5 py-2.5 flex items-start justify-between gap-3"
                          style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                        >
                          <div className="text-[12.5px]">
                            {b.reportType === 'question' && (
                              <span
                                className="inline-block mr-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold"
                                style={{ background: 'rgba(245,158,11,0.2)', color: '#b45309' }}
                              >
                                Wrong MCQ{b.targetId ? ` · ${b.targetId}` : ''}
                              </span>
                            )}
                            {b.reportType === 'chapter_request' && (
                              <span
                                className="inline-block mr-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold"
                                style={{ background: 'rgba(14,165,233,0.18)', color: 'var(--accent-1)' }}
                              >
                                Chapter Request
                              </span>
                            )}
                            {b.message}
                            <div className="text-[10.5px] mt-0.5" style={{ color: 'var(--text-dim)' }}>
                              {b.pageHint} · {b.time}
                            </div>
                          </div>
                          <div className="flex gap-1.5 shrink-0">
                            <button
                              onClick={() => onResolveBug(b.id)}
                              className="glass-btn rounded-full px-3 py-1 text-[11px] font-bold"
                              style={{ color: 'var(--accent-2)' }}
                            >
                              Resolve
                            </button>
                            <button
                              onClick={() =>
                                setConfirmDel({
                                  label: 'Delete this report?',
                                  run: () => onDeleteBug(b.id),
                                })
                              }
                              className="glass-btn rounded-full p-1.5"
                              style={{ color: 'var(--accent-danger)' }}
                              aria-label="Delete report"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Subtle status footer */}
              <div
                className="flex items-center justify-center gap-1.5 text-[11px]"
                style={{ color: 'var(--text-dim)' }}
              >
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-2)' }} />
                All changes sync directly with Supabase when configured.
              </div>
            </div>
          </div>
        </>
      )}

      {/* Confirmation Dialog */}
      {confirmDel && (
        <dialog
          open
          className="fixed inset-0 z-50 m-0 w-full h-full max-w-none max-h-none border-0 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmDel(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setConfirmDel(null);
          }}
        >
          <div className="glass-strong rounded-[24px] p-5 w-[min(380px,100%)] space-y-3 text-left">
            <div className="font-bold text-[15.5px]">Confirm Delete</div>
            <p className="text-[13px]" style={{ color: 'var(--text-sub)' }}>
              {confirmDel.label}
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => setConfirmDel(null)}
                className="glass-btn rounded-full py-2 text-[12.5px] font-bold"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  confirmDel.run();
                  setConfirmDel(null);
                }}
                className="rounded-full py-2 text-[12.5px] font-bold text-white"
                style={{ background: '#dc2626' }}
              >
                Delete
              </button>
            </div>
          </div>
        </dialog>
      )}
    </motion.div>
  );
}
