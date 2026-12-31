'use client';

import { getSyllabusChapters } from '@/lib/syllabus';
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
  SAMPLE_FLASHCARD_CSV,
  SAMPLE_MCQ_CSV,
  STREAMS,
  downloadTextFile,
  exportChaptersCsv,
  getExamsForTrack,
  getStreamsForClass,
  getSubjectsForAdminTarget,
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
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Filter,
  Inbox,
  Layers,
  Megaphone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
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
  onAddChaptersBatch: (chapters: Chapter[]) => void;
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
  onAddChaptersBatch,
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

  // Shared cascading Filter + Auto-Prefill selectors
  const [board, setBoard] = useState<string>(BOARDS[0]);
  const [classLevel, setClassLevel] = useState<string>('Class 12');
  const [stream, setStream] = useState<string>('PCM');
  const [examFocus, setExamFocus] = useState<string>('Boards');
  const [tag, setTag] = useState<ContentTag | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [adminSearch, setAdminSearch] = useState('');
  const [subjectId, setSubjectId] = useState<string>(data.subjects[0]?.id || 'phy');
  const [chapterId, setChapterId] = useState<string>('');
  const [chapterShowLimit, setChapterShowLimit] = useState<number>(60);

  // Subject form
  const [editingSubjId, setEditingSubjId] = useState<string | null>(null);
  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjHi, setNewSubjHi] = useState('');
  const [newSubjBoards, setNewSubjBoards] = useState<string[]>(['UP Board', 'CBSE']);
  const [newSubjClasses, setNewSubjClasses] = useState<string[]>(['Class 11', 'Class 12']);
  const [newSubjStreams, setNewSubjStreams] = useState<string[]>(['PCM']);

  // Chapter form
  const [editingChId, setEditingChId] = useState<string | null>(null);
  const [chNum, setChNum] = useState('');
  const [chTitle, setChTitle] = useState('');
  const [chHiTitle, setChHiTitle] = useState('');
  const [chSummary, setChSummary] = useState('');
  const [chFormulas, setChFormulas] = useState('');
  const [chPdf, setChPdf] = useState('');
  const [chFormulaPdf, setChFormulaPdf] = useState('');
  const [chImage, setChImage] = useState('');
  const [chVideo, setChVideo] = useState('');
  const [chAudio, setChAudio] = useState('');
  const [chPublished, setChPublished] = useState(true);

  // MCQ form
  const [editingMcqId, setEditingMcqId] = useState<string | null>(null);
  const [mcqQ, setMcqQ] = useState('');
  const [mcqImage, setMcqImage] = useState('');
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

  // Settings (Notice banner, Recommended books, Pro banner, Telegram)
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
  const [tgEnabled, setTgEnabled] = useState(Boolean(data.settings.telegramEnabled));
  const [tgUrl, setTgUrl] = useState(data.settings.telegramUrl || '');

  // Inbox filter
  const [inboxFilter, setInboxFilter] = useState<'all' | 'bug' | 'question' | 'chapter_request'>('all');

  // Restore JSON ref
  const backupFileRef = useRef<HTMLInputElement | null>(null);

  const isAuthorized =
    !isLiveSupabase ||
    Boolean(isAdminVerified) ||
    (Boolean(ADMIN_EMAIL) && userEmail.toLowerCase() === ADMIN_EMAIL);

  // Cascading options derived from current target
  const availableStreams = useMemo(
    () => (classLevel === 'All' ? getStreamsForClass('Class 12') : getStreamsForClass(classLevel)),
    [classLevel],
  );
  const availableExams = useMemo(
    () => getExamsForTrack(classLevel, stream === 'All' ? '' : stream),
    [classLevel, stream],
  );
  const cascadingSubjects = useMemo(
    () => getSubjectsForAdminTarget(data.subjects, board, classLevel, stream),
    [data.subjects, board, classLevel, stream],
  );

  // Effective values for saving new records (never save 'All' as concrete record value)
  const targetBoard = board === 'All' ? 'UP Board' : board;
  const targetClass = classLevel === 'All' ? 'Class 12' : classLevel;
  const targetStream = isSeniorClass(targetClass) ? (stream === 'All' ? 'PCM' : stream) : '';
  const targetExam = examFocus === 'All' ? availableExams[0] || 'Boards' : examFocus;
  const targetTag: ContentTag = tag === 'All' ? 'Standard' : tag;

  useEffect(() => {
    if (availableStreams.length > 0 && stream !== 'All' && !availableStreams.includes(stream)) {
      setStream('All');
    }
  }, [availableStreams, stream]);

  useEffect(() => {
    if (examFocus !== 'All' && !availableExams.includes(examFocus)) {
      setExamFocus('All');
    }
  }, [availableExams, examFocus]);

  useEffect(() => {
    if (
      subjectId !== 'All' &&
      cascadingSubjects.length > 0 &&
      !cascadingSubjects.some((s) => s.id === subjectId)
    ) {
      setSubjectId(cascadingSubjects[0].id);
      setChapterId('');
    }
  }, [cascadingSubjects, subjectId]);

  const targetSubjectId =
    subjectId === 'All' ? cascadingSubjects[0]?.id || data.subjects[0]?.id || 'phy' : subjectId;

  const syllabusPresets = useMemo(
    () => getSyllabusChapters(targetClass, targetSubjectId),
    [targetClass, targetSubjectId],
  );

  const searchLow = adminSearch.trim().toLowerCase();

  // Filtered chapters for dropdown + visible management list
  const filteredChapters = useMemo(() => {
    return data.chapters.filter((c) => {
      if (board !== 'All' && c.board !== 'All' && c.board !== board) return false;
      if (classLevel !== 'All' && c.classLevel !== 'All' && c.classLevel !== classLevel) return false;
      if (
        classLevel !== 'All' &&
        isSeniorClass(classLevel) &&
        stream !== 'All' &&
        c.stream &&
        c.stream !== 'All' &&
        c.stream !== stream &&
        !(c.stream === 'PCMB' && (stream === 'PCM' || stream === 'PCB')) &&
        !(stream === 'PCMB' && (c.stream === 'PCM' || c.stream === 'PCB'))
      ) {
        return false;
      }
      if (examFocus !== 'All' && c.examFocus !== examFocus && c.examFocus !== 'All') {
        return false;
      }
      if (subjectId !== 'All' && c.subjectId !== subjectId) return false;
      if (tag !== 'All' && (c.tag || 'Standard') !== tag) return false;
      if (statusFilter === 'published' && c.published === false) return false;
      if (statusFilter === 'draft' && c.published !== false) return false;
      if (searchLow) {
        const hay = `${c.num} ${c.title} ${c.hiTitle} ${c.board} ${c.classLevel}`.toLowerCase();
        if (!hay.includes(searchLow)) return false;
      }
      return true;
    });
  }, [data.chapters, board, classLevel, stream, examFocus, subjectId, tag, statusFilter, searchLow]);

  const missingSyllabusCount = useMemo(() => {
    if (syllabusPresets.length === 0) return 0;
    const existingKeys = new Set(
      data.chapters
        .filter(
          (c) =>
            c.subjectId === targetSubjectId &&
            c.classLevel === targetClass &&
            (c.board === 'All' || c.board === targetBoard) &&
            c.examFocus === targetExam,
        )
        .map((c) => c.title.trim().toLowerCase()),
    );
    return syllabusPresets.filter((p) => !existingKeys.has(p.title.trim().toLowerCase())).length;
  }, [data.chapters, syllabusPresets, targetSubjectId, targetClass, targetBoard, targetExam]);

  const filteredMcqs = useMemo(() => {
    return data.mcqs.filter((m) => {
      if (board !== 'All' && m.board !== 'All' && m.board !== board) return false;
      if (classLevel !== 'All' && m.classLevel !== 'All' && m.classLevel !== classLevel) return false;
      if (
        classLevel !== 'All' &&
        isSeniorClass(classLevel) &&
        stream !== 'All' &&
        m.stream &&
        m.stream !== 'All' &&
        m.stream !== stream
      ) {
        return false;
      }
      if (examFocus !== 'All' && m.examFocus !== examFocus && m.examFocus !== 'All') return false;
      if (subjectId !== 'All' && m.subjectId !== subjectId) return false;
      if (chapterId && m.chapterId !== chapterId) return false;
      if (tag !== 'All' && (m.tag || 'Standard') !== tag) return false;
      if (statusFilter === 'published' && m.published === false) return false;
      if (statusFilter === 'draft' && m.published !== false) return false;
      if (searchLow && !`${m.question} ${m.explanation}`.toLowerCase().includes(searchLow)) return false;
      return true;
    });
  }, [data.mcqs, board, classLevel, stream, examFocus, subjectId, chapterId, tag, statusFilter, searchLow]);

  const filteredFlashcards = useMemo(() => {
    return data.flashcards.filter((f) => {
      if (subjectId !== 'All' && f.subjectId !== subjectId) return false;
      if (chapterId && f.chapterId !== chapterId) return false;
      if (searchLow && !`${f.front} ${f.back}`.toLowerCase().includes(searchLow)) return false;
      return true;
    });
  }, [data.flashcards, subjectId, chapterId, searchLow]);

  const bulkMcqPreview = useMemo(
    () =>
      parseBulkMcqs(bulkText, {
        subjectId: targetSubjectId,
        chapterId: chapterId || undefined,
        board: targetBoard,
        classLevel: targetClass,
        stream: targetStream,
        examFocus: targetExam,
        tag: targetTag,
      }),
    [bulkText, targetSubjectId, chapterId, targetBoard, targetClass, targetStream, targetExam, targetTag],
  );

  const bulkFcPreview = useMemo(
    () => parseBulkFlashcards(fcBulkText, targetSubjectId, chapterId || undefined),
    [fcBulkText, targetSubjectId, chapterId],
  );

  const openInbox = useMemo(() => {
    return data.bugs.filter((b) => {
      if (b.resolved) return false;
      if (inboxFilter === 'all') return true;
      return (b.reportType || 'bug') === inboxFilter;
    });
  }, [data.bugs, inboxFilter]);

  const resetFilters = () => {
    setBoard('All');
    setClassLevel('All');
    setStream('All');
    setExamFocus('All');
    setSubjectId('All');
    setChapterId('');
    setTag('All');
    setStatusFilter('all');
    setAdminSearch('');
    setChapterShowLimit(60);
  };

  const toggleArr = (list: string[], val: string, setter: (v: string[]) => void) => {
    setter(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
  };

  const handleSeedSyllabusDrafts = () => {
    if (syllabusPresets.length === 0) {
      return onToast('Select a Class & Subject with NCERT chapters first.');
    }
    const existingKeys = new Set(
      data.chapters
        .filter(
          (c) => c.subjectId === targetSubjectId && c.classLevel === targetClass && c.board === targetBoard,
        )
        .map((c) => c.title.trim().toLowerCase()),
    );
    const toCreate: Chapter[] = syllabusPresets
      .filter((p) => !existingKeys.has(p.title.trim().toLowerCase()))
      .map((p, idx) => ({
        id: `ch-${targetBoard.toLowerCase().replace(/\s+/g, '')}-${targetClass.toLowerCase().replace(/\s+/g, '')}-${targetSubjectId}-${idx + 1}-${p.num.toLowerCase().replace(/[^a-z0-9]+/g, '')}`,
        subjectId: targetSubjectId,
        board: targetBoard,
        classLevel: targetClass,
        stream: targetStream,
        examFocus: targetExam,
        tag: targetTag,
        published: false,
        num: p.num,
        title: p.title,
        hiTitle: p.hiTitle,
        duration: '15 min read',
        summary: 'Draft chapter — add notes, formulas, PDF, video & audio links then click Publish.',
        formulas: [],
        pdfUrl: '',
        videoTitle: `${p.title} Video Lecture`,
        videoUrl: '',
        audioTitle: `${p.title} Audio Recap`,
        audioUrl: '',
        audioLength: '04:30',
      }));
    if (toCreate.length === 0) {
      return onToast('All NCERT chapters for this selection already exist!');
    }
    onAddChaptersBatch(toCreate);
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
      subjectId: targetSubjectId,
      board: targetBoard,
      classLevel: targetClass,
      stream: targetStream,
      examFocus: targetExam,
      tag: targetTag,
      published: chPublished,
      num:
        chNum.trim() ||
        (editingChId
          ? data.chapters.find((c) => c.id === editingChId)?.num || 'Ch'
          : `Ch ${filteredChapters.length + 1}`),
      title: chTitle.trim(),
      hiTitle: chHiTitle.trim() || chTitle.trim(),
      duration: '15 min read',
      summary: chSummary.trim() || 'Notes coming soon.',
      formulas: chFormulas
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean),
      pdfUrl: sanitizeHttpsUrl(chPdf),
      formulaPdfUrl: sanitizeHttpsUrl(chFormulaPdf),
      imageUrl: sanitizeHttpsUrl(chImage),
      videoTitle: `${chTitle.trim()} Video Lecture`,
      videoUrl: sanitizeHttpsUrl(chVideo),
      audioTitle: `${chTitle.trim()} Audio Recap`,
      audioUrl: sanitizeHttpsUrl(chAudio),
      audioLength: '04:30',
    });
    setChapterId(id);
    setEditingChId(null);
    setChNum('');
    setChTitle('');
    setChHiTitle('');
    setChSummary('');
    setChFormulas('');
    setChPdf('');
    setChFormulaPdf('');
    setChImage('');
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
        subjectId: targetSubjectId,
        chapterId: chapterId || undefined,
        board: targetBoard,
        classLevel: targetClass,
        stream: targetStream,
        examFocus: targetExam,
        tag: targetTag,
        published: mcqPublished,
        language: mcqLang,
        difficulty: mcqDiff,
        question: mcqQ.trim(),
        imageUrl: sanitizeHttpsUrl(mcqImage),
        options: [opts[0].trim(), opts[1].trim(), opts[2].trim(), opts[3].trim()],
        correctIndex: correct,
        explanation: mcqExp.trim() || 'Verified explanation added by Admin.',
      },
    ]);
    setEditingMcqId(null);
    setMcqQ('');
    setMcqImage('');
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
      proBannerTitle: proTitle.trim() || 'StudySphere Plus',
      proBannerDesc: proDesc.trim(),
      telegramEnabled: tgEnabled,
      telegramUrl: sanitizeHttpsUrl(tgUrl),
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
            className="glass-btn rounded-full px-3 min-h-[40px] text-[14px] font-bold flex items-center gap-1 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div className="min-w-0">
            <div className="font-bold text-[15px] truncate">Admin Panel</div>
            <div className="text-[12.5px] truncate" style={{ color: 'var(--text-dim)' }}>
              Content, quizzes &amp; students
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
              className="glass-btn rounded-full px-3 min-h-[38px] text-[12.5px] font-bold hidden sm:flex items-center gap-1"
            >
              <Upload className="w-3.5 h-3.5" />
              Restore
            </button>
            <button
              onClick={onExportBackup}
              className="glass-btn rounded-full px-3 min-h-[38px] text-[12.5px] font-bold flex items-center gap-1.5"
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
          <div className="text-[14.5px] leading-relaxed" style={{ color: 'var(--text-sub)' }}>
            Please sign in with the authorized admin account to manage study material, MCQs, and settings.
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button onClick={onBack} className="glass-btn rounded-full px-4 py-2 text-[14px] font-bold">
              Go Back
            </button>
            <button onClick={onOpenAuth} className="primary-btn rounded-full px-5 py-2 text-[14px] font-bold">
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
                  className="glass-btn rounded-full px-3.5 min-h-[38px] text-[13.5px] font-bold flex items-center gap-1.5 shrink-0"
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
              {/* Universal Sticky Filter & Auto-Prefill Bar (Content, MCQs, Flashcards) */}
              {(adminTab === 'content' || adminTab === 'mcqs' || adminTab === 'flashcards') && (
                <div className="glass sticky top-0 z-10 rounded-[22px] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-bold text-[14px]">
                      <Filter className="w-3.5 h-3.5" style={{ color: 'var(--accent-1)' }} />
                      Filter &amp; Auto-Prefill
                      <span
                        className="ml-1 px-2 py-0.5 rounded-full text-[12px] font-bold"
                        style={{ background: 'var(--pill-active)', color: 'var(--accent-1)' }}
                      >
                        {adminTab === 'content'
                          ? `${filteredChapters.length} chapters · ${filteredChapters.filter((c) => c.published === false).length} drafts`
                          : adminTab === 'mcqs'
                            ? `${filteredMcqs.length} MCQs`
                            : `${filteredFlashcards.length} cards`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="glass-btn rounded-full px-2.5 py-1 text-[12px] font-bold flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset Filters
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                    <select
                      aria-label="Filter Board"
                      value={board}
                      onChange={(e) => setBoard(e.target.value)}
                      className="glass-input rounded-xl px-2.5 py-2 text-[13.5px]"
                    >
                      <option value="All">Board: All</option>
                      {BOARDS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter Class"
                      value={classLevel}
                      onChange={(e) => setClassLevel(e.target.value)}
                      className="glass-input rounded-xl px-2.5 py-2 text-[13.5px]"
                    >
                      <option value="All">Class: All</option>
                      {CLASSES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    {availableStreams.length > 0 && (
                      <select
                        aria-label="Filter Stream"
                        value={stream}
                        onChange={(e) => setStream(e.target.value)}
                        className="glass-input rounded-xl px-2.5 py-2 text-[13.5px]"
                      >
                        <option value="All">Stream: All</option>
                        {availableStreams.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    )}
                    <select
                      aria-label="Filter Exam"
                      value={examFocus}
                      onChange={(e) => setExamFocus(e.target.value)}
                      className="glass-input rounded-xl px-2.5 py-2 text-[13.5px]"
                    >
                      <option value="All">Exam: All</option>
                      {availableExams.map((ex) => (
                        <option key={ex} value={ex}>
                          {ex}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter Subject"
                      value={subjectId}
                      onChange={(e) => {
                        setSubjectId(e.target.value);
                        setChapterId('');
                      }}
                      className="glass-input rounded-xl px-2.5 py-2 text-[13.5px]"
                    >
                      <option value="All">Subject: All ({cascadingSubjects.length})</option>
                      {cascadingSubjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter Tag"
                      value={tag}
                      onChange={(e) => setTag(e.target.value as ContentTag | 'All')}
                      className="glass-input rounded-xl px-2.5 py-2 text-[13.5px]"
                    >
                      <option value="All">Tag: All</option>
                      {CONTENT_TAGS.map((tg) => (
                        <option key={tg} value={tg}>
                          Tag: {tg}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[180px]">
                      <Search
                        className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
                        style={{ color: 'var(--text-dim)' }}
                      />
                      <input
                        value={adminSearch}
                        onChange={(e) => setAdminSearch(e.target.value)}
                        placeholder="Search chapters, MCQs, or flashcards..."
                        className="glass-input w-full rounded-xl pl-8 pr-3 py-1.5 text-[13.5px]"
                      />
                    </div>
                    {adminTab !== 'flashcards' && (
                      <div className="flex items-center gap-1">
                        {(['all', 'published', 'draft'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setStatusFilter(st)}
                            className="glass-btn rounded-full px-2.5 py-1 text-[12px] font-bold capitalize"
                            style={
                              statusFilter === st
                                ? {
                                    background: 'var(--pill-active)',
                                    borderColor: 'var(--pill-active-border)',
                                  }
                                : undefined
                            }
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    )}
                    <span className="text-[12px] font-medium" style={{ color: 'var(--text-dim)' }}>
                      New saves to: <b>{targetBoard}</b> · <b>{targetClass}</b>
                      {targetStream ? ` · ${targetStream}` : ''} ·{' '}
                      <b>{data.subjects.find((s) => s.id === targetSubjectId)?.name || targetSubjectId}</b>
                    </span>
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
                        className="glass-btn rounded-full px-3 py-1.5 text-[12.5px] font-bold flex items-center gap-1"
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
                        <div className="text-[12px] font-semibold" style={{ color: 'var(--text-dim)' }}>
                          {s.label}
                        </div>
                      </div>
                    ))}
                  </div>

                  {adminStats && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1 text-[12.5px]">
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
                            className="font-bold text-[12px] uppercase"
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
                    <div className="text-[13.5px]" style={{ color: 'var(--text-dim)' }}>
                      Run <code>part1_tables.sql</code> → <code>part4_seed_subjects.sql</code> in Supabase SQL
                      Editor to enable live user stats.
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
                          className="glass-input rounded-xl px-3 py-2 text-[14px]"
                        />
                        <input
                          value={newSubjHi}
                          onChange={(e) => setNewSubjHi(e.target.value)}
                          placeholder="Hindi Name"
                          className="glass-input rounded-xl px-3 py-2 text-[14px]"
                        />
                      </div>
                      <div className="text-[12px] font-bold" style={{ color: 'var(--text-dim)' }}>
                        Boards:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {BOARDS.map((b) => (
                          <button
                            type="button"
                            key={b}
                            onClick={() => toggleArr(newSubjBoards, b, setNewSubjBoards)}
                            className="glass-btn rounded-full px-2.5 py-1 text-[12px] font-semibold"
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
                      <div className="text-[12px] font-bold" style={{ color: 'var(--text-dim)' }}>
                        Classes:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {CLASSES.map((c) => (
                          <button
                            type="button"
                            key={c}
                            onClick={() => toggleArr(newSubjClasses, c, setNewSubjClasses)}
                            className="glass-btn rounded-full px-2.5 py-1 text-[12px] font-semibold"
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
                      <div className="text-[12px] font-bold" style={{ color: 'var(--text-dim)' }}>
                        Streams (for 11–12):
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {STREAMS.map((st) => (
                          <button
                            type="button"
                            key={st}
                            onClick={() => toggleArr(newSubjStreams, st, setNewSubjStreams)}
                            className="glass-btn rounded-full px-2.5 py-1 text-[12px] font-semibold"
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
                          className="primary-btn rounded-full px-4 py-2 text-[13.5px] font-bold"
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
                            className="glass-btn rounded-full px-3 py-2 text-[13.5px] font-semibold"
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
                      {cascadingSubjects.length === 0 ? (
                        <div className="text-[13.5px] py-3 text-center" style={{ color: 'var(--text-dim)' }}>
                          No subjects match current filter. Click Reset Filters.
                        </div>
                      ) : (
                        cascadingSubjects.map((s) => (
                          <div
                            key={s.id}
                            className="flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-[13.5px]"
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
                        ))
                      )}
                    </div>
                  </div>

                  {/* Chapter Form + List */}
                  <div className="glass rounded-[24px] p-4 space-y-3">
                    <form onSubmit={handleSaveChapter} className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-bold text-[14.5px]">
                          {editingChId ? 'Edit Chapter' : 'Publish / Draft Chapter'}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {!editingChId &&
                            syllabusPresets.length > 0 &&
                            (missingSyllabusCount > 0 ? (
                              <button
                                type="button"
                                onClick={handleSeedSyllabusDrafts}
                                className="glass-btn rounded-full px-2.5 py-1 text-[12px] font-bold flex items-center gap-1"
                                style={{ color: 'var(--accent-1)' }}
                              >
                                <Sparkles className="w-3 h-3" />
                                Load {missingSyllabusCount} Missing
                              </button>
                            ) : (
                              <span
                                className="px-2.5 py-1 rounded-full text-[12px] font-bold"
                                style={{
                                  background: 'rgba(16,185,129,0.14)',
                                  color: 'var(--accent-2)',
                                }}
                              >
                                ✓ All {syllabusPresets.length} loaded
                              </span>
                            ))}
                          <button
                            type="button"
                            onClick={() => setChPublished((p) => !p)}
                            className="glass-btn rounded-full px-2.5 py-1 text-[12px] font-bold flex items-center gap-1"
                          >
                            {chPublished ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                            {chPublished ? 'Published' : 'Draft'}
                          </button>
                        </div>
                      </div>

                      {!editingChId && syllabusPresets.length > 0 && (
                        <select
                          aria-label="Pick NCERT Chapter"
                          defaultValue=""
                          onChange={(e) => {
                            const idx = Number(e.target.value);
                            if (Number.isNaN(idx) || !syllabusPresets[idx]) return;
                            const preset = syllabusPresets[idx];
                            setChNum(preset.num);
                            setChTitle(preset.title);
                            setChHiTitle(preset.hiTitle);
                          }}
                          className="glass-input w-full rounded-xl px-3 py-2 text-[13.5px] font-semibold"
                        >
                          <option value="">
                            Pick NCERT chapter ({targetClass} ·{' '}
                            {data.subjects.find((s) => s.id === targetSubjectId)?.name || targetSubjectId})
                          </option>
                          {syllabusPresets.map((p, idx) => (
                            <option key={`${p.num}-${p.title}`} value={idx}>
                              {p.num}: {p.title}
                            </option>
                          ))}
                        </select>
                      )}

                      <div className="grid grid-cols-[90px_1fr] gap-2">
                        <input
                          value={chNum}
                          onChange={(e) => setChNum(e.target.value)}
                          placeholder="Ch 1"
                          className="glass-input rounded-xl px-3 py-2 text-[14px]"
                        />
                        <input
                          required
                          value={chTitle}
                          onChange={(e) => setChTitle(e.target.value)}
                          placeholder="Chapter title (English)"
                          className="glass-input w-full rounded-xl px-3 py-2 text-[14px]"
                        />
                      </div>
                      <input
                        value={chHiTitle}
                        onChange={(e) => setChHiTitle(e.target.value)}
                        placeholder="Chapter title (Hindi)"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[14px]"
                      />
                      <textarea
                        rows={2}
                        value={chSummary}
                        onChange={(e) => setChSummary(e.target.value)}
                        placeholder="Short summary / notes"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[14px]"
                      />
                      <textarea
                        rows={2}
                        value={chFormulas}
                        onChange={(e) => setChFormulas(e.target.value)}
                        placeholder="Formulas (1 per line; supports \frac{a}{b}, \sqrt{x}, x^{2})"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[14px]"
                      />
                      <input
                        value={chPdf}
                        onChange={(e) => setChPdf(e.target.value)}
                        placeholder="Notes PDF link — Google Drive / NCERT (https://)"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[14px]"
                      />
                      <input
                        value={chFormulaPdf}
                        onChange={(e) => setChFormulaPdf(e.target.value)}
                        placeholder="Formula Sheet PDF link (optional https://)"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[13.5px]"
                      />
                      <div
                        className="text-[13.5px] rounded-xl px-3 py-2"
                        style={{
                          background: 'rgba(14,165,233,0.1)',
                          color: 'var(--text-sub)',
                          border: '1px solid var(--glass-border)',
                        }}
                      >
                        💡 PDF tip: Google Drive → Share → <b>Anyone with the link (Viewer)</b> → paste link
                        here. Direct NCERT/HTTPS `.pdf` links also work.
                      </div>
                      <input
                        value={chImage}
                        onChange={(e) => setChImage(e.target.value)}
                        placeholder="Chapter diagram image link (optional https://)"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[14px]"
                      />
                      <input
                        value={chVideo}
                        onChange={(e) => setChVideo(e.target.value)}
                        placeholder="YouTube video link (https://)"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[14px]"
                      />
                      <input
                        value={chAudio}
                        onChange={(e) => setChAudio(e.target.value)}
                        placeholder="Audio MP3 link (https://)"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[14px]"
                      />
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          className="primary-btn rounded-full px-4 py-2 text-[13.5px] font-bold"
                        >
                          {editingChId ? 'Save Chapter' : chPublished ? 'Publish Chapter' : 'Save Draft'}
                        </button>
                        {editingChId && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingChId(null);
                              setChNum('');
                              setChTitle('');
                              setChHiTitle('');
                              setChSummary('');
                              setChFormulas('');
                              setChPdf('');
                              setChFormulaPdf('');
                              setChImage('');
                              setChVideo('');
                              setChAudio('');
                            }}
                            className="glass-btn rounded-full px-3 py-2 text-[13.5px] font-semibold"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </form>

                    <div
                      className="border-t pt-3 space-y-2 max-h-80 scroll-pane"
                      style={{ borderColor: 'var(--glass-border)' }}
                    >
                      <div className="flex items-center justify-between gap-2 pb-1">
                        <span className="text-[14px] font-bold" style={{ color: 'var(--text-sub)' }}>
                          Chapters ({filteredChapters.length})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            downloadTextFile(
                              'studysphere_chapters.csv',
                              exportChaptersCsv(filteredChapters, data.subjects, data.mcqs),
                              'text/csv',
                            )
                          }
                          className="glass-btn rounded-full px-3 py-1 text-[13.5px] font-bold"
                        >
                          Export CSV
                        </button>
                      </div>
                      {filteredChapters.length === 0 ? (
                        <div className="text-[14.5px] py-3 text-center" style={{ color: 'var(--text-dim)' }}>
                          No chapters match this filter. Pick one above or click Load Drafts.
                        </div>
                      ) : (
                        filteredChapters.slice(0, chapterShowLimit).map((c) => {
                          const hasPdf = Boolean(c.pdfUrl);
                          const hasVideo = Boolean(c.videoUrl);
                          const hasMcq = data.mcqs.some((m) => m.chapterId === c.id && m.published !== false);
                          return (
                            <div
                              key={c.id}
                              className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[14.5px]"
                              style={{ background: 'var(--glass-soft)' }}
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="truncate">
                                  <span className="font-semibold">
                                    {c.num}: {c.title}
                                  </span>{' '}
                                  <span className="text-[13.5px]" style={{ color: 'var(--text-dim)' }}>
                                    {c.classLevel} · {c.board}
                                    {c.published === false ? ' · DRAFT' : ''}
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {!hasPdf && (
                                    <span
                                      className="px-2 py-0.5 rounded-full text-[13.5px] font-bold"
                                      style={{
                                        background: 'rgba(225,29,72,0.14)',
                                        color: 'var(--accent-danger)',
                                      }}
                                    >
                                      No PDF
                                    </span>
                                  )}
                                  {!hasVideo && (
                                    <span
                                      className="px-2 py-0.5 rounded-full text-[13.5px] font-bold"
                                      style={{
                                        background: 'rgba(245,158,11,0.16)',
                                        color: 'var(--accent-3)',
                                      }}
                                    >
                                      No Video
                                    </span>
                                  )}
                                  {!hasMcq && (
                                    <span
                                      className="px-2 py-0.5 rounded-full text-[13.5px] font-bold"
                                      style={{
                                        background: 'rgba(14,165,233,0.14)',
                                        color: 'var(--accent-1)',
                                      }}
                                    >
                                      No MCQ
                                    </span>
                                  )}
                                </div>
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
                                    setChNum(c.num);
                                    setChTitle(c.title);
                                    setChHiTitle(c.hiTitle);
                                    setChSummary(c.summary);
                                    setChFormulas(c.formulas.join('\n'));
                                    setChPdf(c.pdfUrl);
                                    setChFormulaPdf(c.formulaPdfUrl || '');
                                    setChImage(c.imageUrl || '');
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
                          );
                        })
                      )}
                      {filteredChapters.length > chapterShowLimit && (
                        <button
                          type="button"
                          onClick={() => setChapterShowLimit((n) => n + 60)}
                          className="glass-btn w-full rounded-full py-2 text-[13.5px] font-bold"
                        >
                          Show more ({filteredChapters.length - chapterShowLimit} remaining)
                        </button>
                      )}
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
                          className="glass-btn rounded-full px-2.5 py-1 text-[12px] font-bold"
                        >
                          {mcqPublished ? 'Published' : 'Draft'}
                        </button>
                      </div>
                      <select
                        value={chapterId}
                        onChange={(e) => setChapterId(e.target.value)}
                        className="glass-input w-full rounded-xl px-3 py-2 text-[13.5px]"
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
                        className="glass-input w-full rounded-xl px-3 py-2 text-[14px]"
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
                            className="glass-input rounded-xl px-3 py-2 text-[14px]"
                          />
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={correct}
                          onChange={(e) => setCorrect(Number(e.target.value))}
                          className="glass-input rounded-xl px-2 py-2 text-[13.5px]"
                        >
                          <option value={0}>Ans: A</option>
                          <option value={1}>Ans: B</option>
                          <option value={2}>Ans: C</option>
                          <option value={3}>Ans: D</option>
                        </select>
                        <select
                          value={mcqDiff}
                          onChange={(e) => setMcqDiff(e.target.value as 'easy' | 'medium' | 'hard')}
                          className="glass-input rounded-xl px-2 py-2 text-[13.5px]"
                        >
                          <option value="easy">Easy</option>
                          <option value="medium">Medium</option>
                          <option value="hard">Hard</option>
                        </select>
                        <select
                          value={mcqLang}
                          onChange={(e) => setMcqLang(e.target.value as 'en' | 'hi')}
                          className="glass-input rounded-xl px-2 py-2 text-[13.5px]"
                        >
                          <option value="en">EN</option>
                          <option value="hi">Hindi</option>
                        </select>
                      </div>
                      <input
                        value={mcqImage}
                        onChange={(e) => setMcqImage(e.target.value)}
                        placeholder="Diagram image link (optional https://)"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[14px]"
                      />
                      <input
                        value={mcqExp}
                        onChange={(e) => setMcqExp(e.target.value)}
                        placeholder="Short explanation"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[14px]"
                      />
                      <button
                        type="submit"
                        className="primary-btn rounded-full px-4 py-2 text-[14px] font-bold"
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
                            className="glass-btn rounded-full px-2.5 py-1 text-[12px] font-bold"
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
                            className="glass-btn rounded-full px-2.5 py-1 text-[12px] font-bold"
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
                        className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px] font-mono"
                      />
                      <div className="flex items-center justify-between">
                        <span className="text-[13.5px]" style={{ color: 'var(--text-sub)' }}>
                          Ready: <b>{bulkMcqPreview.length}</b> MCQs
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (bulkMcqPreview.length === 0) return onToast('No valid MCQs found!');
                            onAddMcqs(bulkMcqPreview);
                            setBulkText('');
                          }}
                          className="primary-btn rounded-full px-4 py-2 text-[13.5px] font-bold"
                        >
                          Publish All
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Manage MCQs */}
                  <div className="glass rounded-[24px] p-4 space-y-2">
                    <div className="font-bold text-[14.5px]">Matching MCQs ({filteredMcqs.length})</div>
                    <div className="space-y-1.5 max-h-64 scroll-pane">
                      {filteredMcqs.length === 0 ? (
                        <div className="text-[13.5px] py-3 text-center" style={{ color: 'var(--text-dim)' }}>
                          No MCQs match this filter.
                        </div>
                      ) : (
                        filteredMcqs.slice(0, 60).map((m) => (
                          <div
                            key={m.id}
                            className="rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-[13.5px]"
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
                                  setMcqImage(m.imageUrl || '');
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
                        ))
                      )}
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
                            subjectId: targetSubjectId,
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
                      <select
                        value={chapterId}
                        onChange={(e) => setChapterId(e.target.value)}
                        className="glass-input w-full rounded-xl px-3 py-2 text-[13.5px]"
                      >
                        <option value="">All / Optional chapter</option>
                        {filteredChapters.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.num}: {c.title}
                          </option>
                        ))}
                      </select>
                      <input
                        required
                        value={fcFront}
                        onChange={(e) => setFcFront(e.target.value)}
                        placeholder="Front (Question / Formula name)"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[14px]"
                      />
                      <input
                        required
                        value={fcBack}
                        onChange={(e) => setFcBack(e.target.value)}
                        placeholder="Back (Formula / Answer)"
                        className="glass-input w-full rounded-xl px-3 py-2 text-[14px]"
                      />
                      <button
                        type="submit"
                        className="primary-btn rounded-full px-4 py-2 text-[13.5px] font-bold"
                      >
                        Save Flashcard
                      </button>
                    </form>
                    <div
                      className="border-t pt-2.5 space-y-1.5 max-h-56 scroll-pane"
                      style={{ borderColor: 'var(--glass-border)' }}
                    >
                      {filteredFlashcards.length === 0 ? (
                        <div className="text-[13.5px] py-3 text-center" style={{ color: 'var(--text-dim)' }}>
                          No flashcards match this filter.
                        </div>
                      ) : (
                        filteredFlashcards.map((f) => (
                          <div
                            key={f.id}
                            className="rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-[13.5px]"
                            style={{ background: 'var(--glass-soft)' }}
                          >
                            <span className="truncate flex items-center gap-1">
                              <b>{f.front}:</b> <MathText text={f.back} className="text-[12.5px]" />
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
                        ))
                      )}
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
                          className="glass-btn rounded-full px-2.5 py-1 text-[12px] font-bold"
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
                          className="glass-btn rounded-full px-2.5 py-1 text-[12px] font-bold"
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
                      className="glass-input w-full rounded-xl px-3 py-2 text-[12.5px] font-mono"
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-[13.5px]">
                        Ready: <b>{bulkFcPreview.length}</b> cards
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (bulkFcPreview.length === 0) return onToast('No valid flashcards found!');
                          onAddFlashcards(bulkFcPreview);
                          setFcBulkText('');
                        }}
                        className="primary-btn rounded-full px-4 py-2 text-[13.5px] font-bold"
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
                        className="glass-input w-full rounded-xl px-3 py-2 text-[14px]"
                      />
                      <textarea
                        required
                        rows={2}
                        value={notifBody}
                        onChange={(e) => setNotifBody(e.target.value)}
                        placeholder="Message..."
                        className="glass-input w-full rounded-xl px-3 py-2 text-[14px]"
                      />
                      <button
                        type="submit"
                        className="primary-btn rounded-full px-4 py-2 text-[13.5px] font-bold"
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
                          className="rounded-xl px-3 py-1.5 flex items-center justify-between gap-2 text-[13.5px]"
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

                    <div className="border-t pt-3 space-y-2.5" style={{ borderColor: 'var(--glass-border)' }}>
                      <div className="font-bold text-[15px] flex items-center gap-1.5">
                        <CalendarClock className="w-4 h-4" /> Exam Countdown Dates (6 Separate)
                      </div>
                      <div className="space-y-2">
                        {data.countdowns.map((c) => (
                          <form
                            key={`${c.id}-${c.targetDate}`}
                            onSubmit={(e) => {
                              e.preventDefault();
                              const fd = new FormData(e.currentTarget);
                              const nextDate = String(fd.get('targetDate') || c.targetDate);
                              onUpdateCountdown({ ...c, targetDate: nextDate });
                            }}
                            className="flex flex-wrap items-center gap-2 rounded-xl px-3 py-2"
                            style={{ background: 'var(--glass-soft)' }}
                          >
                            <span className="text-[13.5px] font-semibold flex-1 min-w-[140px]">
                              {c.label}
                            </span>
                            <input
                              name="targetDate"
                              type="date"
                              defaultValue={c.targetDate}
                              className="glass-input rounded-xl px-3 py-1.5 text-[14.5px]"
                            />
                            <button
                              type="submit"
                              className="glass-btn rounded-full px-3.5 py-1.5 text-[14px] font-bold"
                            >
                              Save
                            </button>
                          </form>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Site Notice Banner + Monetization Toggles */}
                  <div className="glass rounded-[24px] p-4 space-y-3">
                    <div className="font-bold text-[14.5px] flex items-center gap-1.5">
                      <Megaphone className="w-4 h-4" /> Notice / Maintenance Banner
                    </div>
                    <label className="flex items-center gap-2 text-[14px] font-semibold">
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
                        className="glass-input rounded-xl px-3 py-2 text-[13.5px]"
                      >
                        <option value="info">Info</option>
                        <option value="warning">Maintenance</option>
                        <option value="success">Good News</option>
                      </select>
                      <input
                        value={bannerText}
                        onChange={(e) => setBannerText(e.target.value)}
                        placeholder="e.g., UP Board 2027 Model Papers updated!"
                        className="glass-input flex-1 rounded-xl px-3 py-2 text-[14px]"
                      />
                    </div>

                    <div className="border-t pt-2.5 space-y-2" style={{ borderColor: 'var(--glass-border)' }}>
                      <label className="flex items-center gap-2 text-[14px] font-semibold">
                        <input
                          type="checkbox"
                          checked={booksEnabled}
                          onChange={(e) => setBooksEnabled(e.target.checked)}
                        />
                        Show Recommended Books section (Affiliate ready)
                      </label>
                      <label className="flex items-center gap-2 text-[14px] font-semibold">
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
                        className="glass-input w-full rounded-xl px-3 py-1.5 text-[13.5px]"
                      />
                      <input
                        value={proDesc}
                        onChange={(e) => setProDesc(e.target.value)}
                        placeholder="Pro Card Description"
                        className="glass-input w-full rounded-xl px-3 py-1.5 text-[13.5px]"
                      />
                      <label className="flex items-center gap-2 text-[14px] font-semibold pt-1">
                        <input
                          type="checkbox"
                          checked={tgEnabled}
                          onChange={(e) => setTgEnabled(e.target.checked)}
                        />
                        Show Join Telegram Channel button in Profile
                      </label>
                      <input
                        value={tgUrl}
                        onChange={(e) => setTgUrl(e.target.value)}
                        placeholder="https://t.me/your_channel"
                        className="glass-input w-full rounded-xl px-3 py-1.5 text-[13.5px]"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveSettings}
                      className="primary-btn rounded-full px-4 py-2 text-[13.5px] font-bold"
                    >
                      Save Site Settings
                    </button>

                    <form
                      onSubmit={handleAddBook}
                      className="border-t pt-2.5 space-y-2"
                      style={{ borderColor: 'var(--glass-border)' }}
                    >
                      <div className="text-[13.5px] font-bold">Add Recommended Book Link</div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={bookTitle}
                          onChange={(e) => setBookTitle(e.target.value)}
                          placeholder="Book title"
                          className="glass-input rounded-xl px-2.5 py-1.5 text-[13.5px]"
                        />
                        <input
                          value={bookSub}
                          onChange={(e) => setBookSub(e.target.value)}
                          placeholder="Subtitle"
                          className="glass-input rounded-xl px-2.5 py-1.5 text-[13.5px]"
                        />
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={bookUrl}
                          onChange={(e) => setBookUrl(e.target.value)}
                          placeholder="https:// link"
                          className="glass-input flex-1 rounded-xl px-2.5 py-1.5 text-[13.5px]"
                        />
                        <button
                          type="submit"
                          className="glass-btn rounded-full px-3 py-1.5 text-[13.5px] font-bold"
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
                          className="flex items-center justify-between gap-2 text-[13.5px] rounded-xl px-3 py-2"
                          style={{ background: 'var(--glass-soft)' }}
                        >
                          <span>
                            <b>{f.nickname || 'Student'}</b> · {f.reason}
                          </span>
                          {onResolveFlag && (
                            <button
                              onClick={() => onResolveFlag(f.id)}
                              className="glass-btn rounded-full px-3 py-1 text-[12px] font-bold"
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
                            className="glass-btn rounded-full px-3 py-1 text-[12px] font-bold capitalize"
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
                      <div className="text-[14px] py-4 text-center" style={{ color: 'var(--text-dim)' }}>
                        Inbox zero 🎉
                      </div>
                    ) : (
                      openInbox.map((b) => (
                        <div
                          key={b.id}
                          className="rounded-xl px-3.5 py-2.5 flex items-start justify-between gap-3"
                          style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                        >
                          <div className="text-[14px]">
                            {b.reportType === 'question' && (
                              <span
                                className="inline-block mr-1.5 px-2 py-0.5 rounded-full text-[12px] font-bold"
                                style={{ background: 'rgba(245,158,11,0.2)', color: '#b45309' }}
                              >
                                Wrong MCQ{b.targetId ? ` · ${b.targetId}` : ''}
                              </span>
                            )}
                            {b.reportType === 'chapter_request' && (
                              <span
                                className="inline-block mr-1.5 px-2 py-0.5 rounded-full text-[12px] font-bold"
                                style={{ background: 'rgba(14,165,233,0.18)', color: 'var(--accent-1)' }}
                              >
                                Chapter Request
                              </span>
                            )}
                            {b.message}
                            <div className="text-[12px] mt-0.5" style={{ color: 'var(--text-dim)' }}>
                              {b.pageHint} · {b.time}
                            </div>
                          </div>
                          <div className="flex gap-1.5 shrink-0">
                            <button
                              onClick={() => onResolveBug(b.id)}
                              className="glass-btn rounded-full px-3 py-1 text-[12px] font-bold"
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
            <p className="text-[14.5px]" style={{ color: 'var(--text-sub)' }}>
              {confirmDel.label}
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => setConfirmDel(null)}
                className="glass-btn rounded-full py-2 text-[14px] font-bold"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  confirmDel.run();
                  setConfirmDel(null);
                }}
                className="rounded-full py-2 text-[14px] font-bold text-white"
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
