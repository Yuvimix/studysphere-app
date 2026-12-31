'use client';

import type { Chapter, ChapterTab, LangMode, McqItem, NotesReadMode, Subject } from '@/lib/types';
import {
  downloadTextFile,
  sanitizeHttpsUrl,
  toPdfDownloadUrl,
  toPdfPreviewUrl,
  toYouTubeEmbedUrl,
} from '@/lib/utils';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Flag,
  Headphones,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  Sparkles,
  StickyNote,
  Video,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import MathText from './MathText';

interface ChapterReaderProps {
  chapter: Chapter;
  siblingChapters?: Chapter[];
  subject?: Subject;
  lang: LangMode;
  mcqs: McqItem[];
  initialTab?: ChapterTab;
  isBookmarked: boolean;
  noteDone: boolean;
  videoDone: boolean;
  audioDone: boolean;
  onSelectChapter?: (chId: string) => void;
  onBack: () => void;
  onToggleBookmark: () => void;
  onSaveOffline: () => void;
  onMarkNote: () => void;
  onMarkVideo: () => void;
  onMarkAudio: () => void;
  onStartActivity?: (kind: 'note' | 'video' | 'audio') => void;
  onAnswerMcq: (mcq: McqItem, isRight: boolean) => void;
  onBestMcqScore?: (score: number, total: number) => void;
  onSubmitMcq?: (
    mcq: McqItem,
    selectedIndex: number,
  ) => Promise<{ isCorrect: boolean; correctIndex: number; explanation: string } | null>;
  onReportQuestion?: (mcq: McqItem) => void;
  onReportBrokenPdf?: (chapter: Chapter) => void;
  onToast: (msg: string) => void;
}

const TABS: { id: ChapterTab; label: string; hi: string; icon: typeof FileText }[] = [
  { id: 'notes', label: 'Notes', hi: 'नोट्स', icon: FileText },
  { id: 'formula', label: 'Formula', hi: 'फ़ॉर्मूला', icon: Sparkles },
  { id: 'video', label: 'Video', hi: 'वीडियो', icon: Video },
  { id: 'audio', label: 'Audio', hi: 'ऑडियो', icon: Headphones },
  { id: 'mcq', label: 'MCQ', hi: 'MCQ', icon: CheckCircle2 },
];

const QUICK_NOTE_PREFIX = 'studysphere_quicknote_v1_';

export default function ChapterReader({
  chapter,
  siblingChapters = [],
  subject,
  lang,
  mcqs,
  initialTab = 'notes',
  isBookmarked,
  noteDone,
  videoDone,
  audioDone,
  onSelectChapter,
  onBack,
  onToggleBookmark,
  onSaveOffline,
  onMarkNote,
  onMarkVideo,
  onMarkAudio,
  onStartActivity,
  onAnswerMcq,
  onBestMcqScore,
  onSubmitMcq,
  onReportQuestion,
  onReportBrokenPdf,
  onToast,
}: ChapterReaderProps) {
  const [tabIdx, setTabIdx] = useState(() => {
    const idx = TABS.findIndex((t) => t.id === initialTab);
    return idx >= 0 ? idx : 0;
  });
  const [dir, setDir] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [progress, setProgress] = useState(24);
  const [noteFontSize, setNoteFontSize] = useState(16);
  const [readMode, setReadMode] = useState<NotesReadMode>('glass');
  const [focusMode, setFocusMode] = useState(false);
  const [showSidePanel, setShowSidePanel] = useState(true);
  const [pdfChoice, setPdfChoice] = useState<'notes' | 'formula'>(
    initialTab === 'formula' ? 'formula' : 'notes',
  );
  const [mobilePane, setMobilePane] = useState<'pdf' | 'summary'>('pdf');
  const [quickNote, setQuickNote] = useState('');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [gradedMap, setGradedMap] = useState<
    Record<string, { isCorrect: boolean; correctIndex: number; explanation: string }>
  >({});
  const [gradingId, setGradingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const edgeStart = useRef<number | null>(null);

  const safeNotesPdf = sanitizeHttpsUrl(chapter.pdfUrl);
  const safeFormulaPdf = sanitizeHttpsUrl(chapter.formulaPdfUrl || '');
  const safeImage = sanitizeHttpsUrl(chapter.imageUrl || '');
  const hasAnyPdf = Boolean(safeNotesPdf || safeFormulaPdf);
  const activeRawPdf =
    pdfChoice === 'formula' && safeFormulaPdf ? safeFormulaPdf : safeNotesPdf || safeFormulaPdf;
  const activePreviewUrl = toPdfPreviewUrl(activeRawPdf);
  const activeDownloadUrl = toPdfDownloadUrl(activeRawPdf);

  useEffect(() => {
    try {
      setQuickNote(localStorage.getItem(`${QUICK_NOTE_PREFIX}${chapter.id}`) || '');
    } catch {
      // Ignore storage errors
    }
  }, [chapter.id]);

  const handleQuickNoteChange = (val: string) => {
    setQuickNote(val);
    try {
      localStorage.setItem(`${QUICK_NOTE_PREFIX}${chapter.id}`, val);
    } catch {
      // Ignore storage errors
    }
  };

  const switchTab = (next: number) => {
    const clamped = Math.max(0, Math.min(TABS.length - 1, next));
    setDir(clamped >= tabIdx ? 1 : -1);
    setTabIdx(clamped);
  };

  const startedActivitiesRef = useRef<Set<string>>(new Set());
  const reportedBestRef = useRef<string>('');

  useEffect(() => {
    const activeTabId = TABS[tabIdx]?.id;
    if (activeTabId === 'formula' && safeFormulaPdf) setPdfChoice('formula');
    else if (activeTabId === 'notes' && safeNotesPdf) setPdfChoice('notes');
    const kind =
      activeTabId === 'notes' || activeTabId === 'formula'
        ? 'note'
        : activeTabId === 'video'
          ? 'video'
          : activeTabId === 'audio'
            ? 'audio'
            : null;
    if (!kind) return;
    const key = `${chapter.id}:${kind}`;
    if (startedActivitiesRef.current.has(key)) return;
    startedActivitiesRef.current.add(key);
    onStartActivity?.(kind);
  }, [tabIdx, chapter.id, onStartActivity, safeFormulaPdf, safeNotesPdf]);

  useEffect(() => {
    if (!onBestMcqScore || mcqs.length === 0) return;
    const answeredCount = mcqs.filter((m) => answers[m.id] !== undefined).length;
    if (answeredCount < mcqs.length) return;
    const score = mcqs.reduce((acc, m) => {
      const graded = gradedMap[m.id];
      const ok = graded ? graded.isCorrect : answers[m.id] === m.correctIndex;
      return acc + (ok ? 1 : 0);
    }, 0);
    const key = `${chapter.id}:${score}:${mcqs.length}`;
    if (reportedBestRef.current === key) return;
    reportedBestRef.current = key;
    onBestMcqScore(score, mcqs.length);
  }, [answers, gradedMap, mcqs, chapter.id, onBestMcqScore]);

  useEffect(() => {
    if (!playing || chapter.audioUrl) return;
    const id = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + speed * 2 >= 100) {
          setPlaying(false);
          onMarkAudio();
          return 100;
        }
        return prev + speed * 2;
      });
    }, 500);
    return () => window.clearInterval(id);
  }, [playing, speed, chapter.audioUrl, onMarkAudio]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  const toggleAudio = () => {
    if (chapter.audioUrl && audioRef.current) {
      if (playing) {
        audioRef.current.pause();
        setPlaying(false);
      } else {
        audioRef.current.play().catch(() => onToast('Tap play again to start audio'));
        setPlaying(true);
      }
      return;
    }
    setPlaying((p) => !p);
  };

  const cycleSpeed = () => {
    const list = [1, 1.25, 1.5, 2];
    setSpeed(list[(list.indexOf(speed) + 1) % list.length]);
  };

  const cacheUrlViaSw = (rawUrl: string) => {
    const safe = sanitizeHttpsUrl(rawUrl);
    if (!safe || typeof navigator === 'undefined' || !navigator.serviceWorker?.controller) return;
    navigator.serviceWorker.controller.postMessage({ type: 'CACHE_ASSET', url: safe });
  };

  const handleDownloadAction = () => {
    onSaveOffline();
    if (activeRawPdf) {
      cacheUrlViaSw(activeRawPdf);
      window.open(activeDownloadUrl || activeRawPdf, '_blank', 'noopener,noreferrer');
      onToast(pdfChoice === 'formula' ? 'Opening Formula PDF download…' : 'Opening Notes PDF download…');
      return;
    }
    const lines = [
      'StudySphere Formula Sheet',
      `${chapter.num}: ${chapter.title}`,
      `${chapter.classLevel} | ${chapter.board}${chapter.stream ? ` | ${chapter.stream}` : ''} | ${chapter.examFocus}`,
      '',
      'Summary:',
      chapter.summary,
      '',
      'Key Formulas:',
      ...chapter.formulas.map((f) => `- ${f}`),
    ].join('\n');
    downloadTextFile(`${chapter.title.replace(/[^a-z0-9]+/gi, '_')}_FormulaSheet.txt`, lines);
  };

  const currentIdx = siblingChapters.findIndex((c) => c.id === chapter.id);
  const prevChapter = currentIdx > 0 ? siblingChapters[currentIdx - 1] : null;
  const nextChapter =
    currentIdx >= 0 && currentIdx < siblingChapters.length - 1 ? siblingChapters[currentIdx + 1] : null;

  const embedUrl = toYouTubeEmbedUrl(chapter.videoUrl);
  const safeAudio = sanitizeHttpsUrl(chapter.audioUrl);
  const tab = TABS[tabIdx].id;

  const doneCount = Number(noteDone) + Number(videoDone) + Number(audioDone);
  const syllabusLabel = doneCount >= 2 ? 'Mastered' : doneCount === 1 ? 'Reading' : 'In Progress';
  const syllabusColor =
    doneCount >= 2 ? 'var(--accent-2)' : doneCount === 1 ? 'var(--accent-1)' : 'var(--text-dim)';

  const summaryPanelClass =
    readMode === 'sepia'
      ? 'glass notes-sepia rounded-[24px] p-4 sm:p-5 space-y-4'
      : readMode === 'night'
        ? 'glass notes-night rounded-[24px] p-4 sm:p-5 space-y-4'
        : 'glass rounded-[24px] p-4 sm:p-5 space-y-4';

  const summaryContent = (
    <div className={summaryPanelClass}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className="text-[12px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full"
          style={{ background: 'var(--pill-active)', color: 'var(--accent-1)' }}
        >
          {lang === 'hi' ? 'सारांश और सूत्र' : 'Summary & Formulas'}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setNoteFontSize((s) => Math.max(12, s - 1))}
            className="glass-btn rounded-full px-2 py-1 text-[12px] font-bold"
            aria-label="Decrease text size"
          >
            A-
          </button>
          <button
            type="button"
            onClick={() => setNoteFontSize((s) => Math.min(20, s + 1))}
            className="glass-btn rounded-full px-2 py-1 text-[12px] font-bold"
            aria-label="Increase text size"
          >
            A+
          </button>
          {(['glass', 'sepia', 'night'] as const).map((rm) => (
            <button
              key={rm}
              type="button"
              onClick={() => setReadMode(rm)}
              className="rounded-full px-2 py-1 text-[12px] font-bold capitalize cursor-pointer"
              style={{
                background: readMode === rm ? 'var(--pill-active)' : 'rgba(148,163,184,0.16)',
                border: `1px solid ${readMode === rm ? 'var(--accent-1)' : 'transparent'}`,
              }}
            >
              {rm}
            </button>
          ))}
        </div>
      </div>

      {safeImage && (
        <div className="rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--glass-border)' }}>
          <img
            src={safeImage}
            alt={`${chapter.title} diagram`}
            className="w-full max-h-60 object-contain bg-white/80"
          />
        </div>
      )}

      <p className="leading-[1.7]" style={{ fontSize: `${noteFontSize}px` }}>
        {chapter.summary}
      </p>

      {chapter.formulas.length > 0 && (
        <div className="space-y-2">
          <div className="text-[12px] font-bold uppercase tracking-wider opacity-70">
            {lang === 'hi' ? 'मुख्य सूत्र (Key Formulas)' : 'Key Formulas'}
          </div>
          <div className="grid grid-cols-1 gap-2">
            {chapter.formulas.map((f, i) => (
              <div
                key={i}
                className="rounded-2xl px-3.5 py-2.5 leading-relaxed"
                style={{
                  fontSize: `${noteFontSize}px`,
                  background:
                    readMode === 'sepia'
                      ? 'rgba(120,82,34,0.08)'
                      : readMode === 'night'
                        ? 'rgba(255,255,255,0.06)'
                        : 'var(--glass-soft)',
                  border: '1px solid rgba(148,163,184,0.22)',
                }}
              >
                <MathText text={f} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Private Quick Note */}
      <div className="pt-3 border-t space-y-1.5" style={{ borderColor: 'var(--glass-border)' }}>
        <div className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider opacity-75">
          <StickyNote className="w-3.5 h-3.5" style={{ color: 'var(--accent-3)' }} />
          {lang === 'hi' ? 'मेरा निजी नोट' : 'My Quick Note'}
        </div>
        <textarea
          rows={2}
          value={quickNote}
          onChange={(e) => handleQuickNoteChange(e.target.value)}
          placeholder={lang === 'hi' ? 'अपने डाउट या ट्रिक यहाँ लिखें…' : 'Save a personal tip or doubt…'}
          className="glass-input w-full rounded-xl px-3 py-2 text-[14px] resize-none"
        />
      </div>

      {hasAnyPdf && onReportBrokenPdf && (
        <button
          type="button"
          onClick={() => onReportBrokenPdf(chapter)}
          className="flex items-center gap-1.5 text-[12.5px] font-semibold opacity-70 hover:opacity-100 cursor-pointer"
        >
          <Flag className="w-3 h-3" />
          {lang === 'hi' ? 'PDF नहीं खुल रहा? रिपोर्ट करें' : 'Report broken PDF link'}
        </button>
      )}
    </div>
  );

  return (
    <motion.div
      initial={{ x: '100%', opacity: 0.4 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: '100%', opacity: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.9 }}
      className="fixed inset-0 z-40 flex flex-col p-2 sm:p-3"
      style={{ background: 'var(--bg-base)' }}
      onPointerDown={(e) => {
        if (e.clientX < 24) edgeStart.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (edgeStart.current !== null && e.clientX - edgeStart.current > 85) {
          onBack();
        }
        edgeStart.current = null;
      }}
    >
      {/* Slim Top Bar (hidden in Focus Mode except Exit Focus chip) */}
      {!focusMode ? (
        <div className="glass rounded-[20px] px-2.5 sm:px-3.5 py-2 mb-2 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={onBack}
              className="glass-btn rounded-full px-3 min-h-[38px] text-[14px] font-bold flex items-center gap-1 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">{lang === 'hi' ? 'पीछे' : 'Back'}</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="font-bold text-[14px] sm:text-[15px] truncate">
                  {lang === 'hi' ? chapter.hiTitle : chapter.title}
                </div>
                {chapter.tag && chapter.tag !== 'Standard' && (
                  <span
                    className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[12px] font-bold shrink-0"
                    style={{ background: 'rgba(245,158,11,0.18)', color: 'var(--accent-3)' }}
                  >
                    {chapter.tag}
                  </span>
                )}
              </div>
              <div className="text-[12px] truncate" style={{ color: 'var(--text-dim)' }}>
                {subject ? (lang === 'hi' ? subject.hiName : subject.name) : ''} · {chapter.num} ·{' '}
                {chapter.duration} · <span style={{ color: syllabusColor }}>{syllabusLabel}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {tab === 'notes' && hasAnyPdf && (
              <>
                <button
                  type="button"
                  onClick={() => setShowSidePanel((v) => !v)}
                  className="hidden lg:flex glass-btn rounded-full w-9 h-9 items-center justify-center"
                  aria-label="Toggle summary panel"
                  title={showSidePanel ? 'Hide Summary Panel' : 'Show Summary Panel'}
                >
                  {showSidePanel ? (
                    <PanelRightClose className="w-4 h-4" />
                  ) : (
                    <PanelRightOpen className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setFocusMode(true)}
                  className="glass-btn rounded-full w-9 h-9 flex items-center justify-center"
                  aria-label="Fullscreen PDF"
                  title="Fullscreen Focus Mode"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              onClick={onToggleBookmark}
              className="glass-btn rounded-full w-9 h-9 flex items-center justify-center"
              style={
                isBookmarked
                  ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                  : undefined
              }
              aria-label="Bookmark chapter"
            >
              <Bookmark
                className="w-4 h-4"
                fill={isBookmarked ? 'currentColor' : 'none'}
                style={isBookmarked ? { color: 'var(--accent-1)' } : undefined}
              />
            </button>
            <button
              onClick={handleDownloadAction}
              className="glass-btn rounded-full px-3 min-h-[38px] text-[13.5px] font-semibold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {activeRawPdf ? (lang === 'hi' ? 'PDF डाउनलोड' : 'PDF') : lang === 'hi' ? 'सेव' : 'Save'}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 mb-2 px-1 shrink-0">
          <span className="glass rounded-full px-3 py-1.5 text-[13.5px] font-bold truncate max-w-[70%]">
            {chapter.num}: {lang === 'hi' ? chapter.hiTitle : chapter.title}
          </span>
          <button
            type="button"
            onClick={() => setFocusMode(false)}
            className="primary-btn rounded-full px-3.5 min-h-[36px] text-[13.5px] font-bold flex items-center gap-1.5"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            Exit Focus
          </button>
        </div>
      )}

      {/* Segmented Tabs */}
      {!focusMode && (
        <div className="flex items-center justify-center mb-2 shrink-0">
          <div
            className="inline-flex items-center p-1 rounded-full gap-0.5"
            style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
          >
            {TABS.map((t, i) => {
              const Icon = t.icon;
              const active = i === tabIdx;
              return (
                <button
                  key={t.id}
                  onClick={() => switchTab(i)}
                  className="relative px-3.5 min-h-[36px] rounded-full text-[13.5px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                  style={{ color: active ? 'var(--text-main)' : 'var(--text-sub)' }}
                >
                  {active && (
                    <motion.span
                      layoutId="chapterTabPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-full"
                      style={{
                        background: 'var(--pill-active)',
                        border: '1px solid var(--pill-active-border)',
                        boxShadow: '0 4px 14px rgba(14,165,233,0.18)',
                      }}
                    />
                  )}
                  <Icon className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10">{lang === 'hi' ? t.hi : t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Reader Body — Full Width on Tablet! */}
      <div
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
        onPointerDown={(e) => {
          if (tab === 'notes' && hasAnyPdf && mobilePane === 'pdf') return;
          dragStart.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          if (!dragStart.current) return;
          const dx = e.clientX - dragStart.current.x;
          const dy = e.clientY - dragStart.current.y;
          dragStart.current = null;
          if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            if (dx < 0 && tabIdx < TABS.length - 1) switchTab(tabIdx + 1);
            if (dx > 0 && tabIdx > 0) switchTab(tabIdx - 1);
          }
        }}
      >
        <AnimatePresence initial={false}>
          <motion.div
            key={`${chapter.id}-${tab}`}
            initial={{ opacity: 0.4, x: dir * 14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="flex-1 min-h-0 flex flex-col w-full max-w-[1440px] mx-auto"
          >
            {/* NOTES — Full-Screen PDF + Collapsible Summary Split View */}
            {tab === 'notes' &&
              (hasAnyPdf ? (
                <div className="flex-1 min-h-0 flex flex-col gap-2">
                  {/* Mobile toggle when PDF is present */}
                  {!focusMode && (
                    <div className="flex lg:hidden items-center justify-center gap-1.5 shrink-0">
                      {(
                        [
                          { id: 'pdf', label: 'PDF Reader' },
                          { id: 'summary', label: 'Summary & Notes' },
                        ] as const
                      ).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setMobilePane(p.id)}
                          className="glass-btn rounded-full px-3.5 py-1.5 text-[12.5px] font-bold"
                          style={
                            mobilePane === p.id
                              ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                              : undefined
                          }
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex-1 min-h-0 flex gap-2.5">
                    {/* Left ~70%: Embedded PDF Viewer */}
                    <div
                      className={`flex-1 min-w-0 min-h-0 flex flex-col glass rounded-[24px] overflow-hidden ${
                        !focusMode && mobilePane === 'summary' ? 'hidden lg:flex' : 'flex'
                      }`}
                    >
                      <div
                        className="flex items-center justify-between gap-2 px-3 py-2 border-b shrink-0"
                        style={{ borderColor: 'var(--glass-border)' }}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {safeNotesPdf && (
                            <button
                              type="button"
                              onClick={() => setPdfChoice('notes')}
                              className="glass-btn rounded-full px-3 py-1 text-[12.5px] font-bold"
                              style={
                                pdfChoice === 'notes' || !safeFormulaPdf
                                  ? {
                                      background: 'var(--pill-active)',
                                      borderColor: 'var(--pill-active-border)',
                                    }
                                  : undefined
                              }
                            >
                              Notes PDF
                            </button>
                          )}
                          {safeFormulaPdf && (
                            <button
                              type="button"
                              onClick={() => setPdfChoice('formula')}
                              className="glass-btn rounded-full px-3 py-1 text-[12.5px] font-bold"
                              style={
                                pdfChoice === 'formula' || !safeNotesPdf
                                  ? {
                                      background: 'var(--pill-active)',
                                      borderColor: 'var(--pill-active-border)',
                                    }
                                  : undefined
                              }
                            >
                              Formula Sheet PDF
                            </button>
                          )}
                        </div>
                        <a
                          href={activeRawPdf}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="glass-btn rounded-full px-2.5 py-1 text-[12px] font-semibold flex items-center gap-1 shrink-0"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Open
                        </a>
                      </div>
                      <iframe
                        key={activePreviewUrl}
                        src={activePreviewUrl}
                        title={`${chapter.title} PDF`}
                        className="flex-1 w-full h-full border-0 bg-white/95"
                        allow="autoplay"
                      />
                    </div>

                    {/* Right ~30%: Collapsible Summary, Formulas & Quick Note */}
                    {!focusMode && showSidePanel && (
                      <div
                        className={`scroll-pane shrink-0 w-full lg:w-[360px] xl:w-[400px] ${
                          mobilePane === 'pdf' ? 'hidden lg:block' : 'block'
                        }`}
                      >
                        {summaryContent}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="scroll-pane flex-1">
                  <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-3 pb-4">
                    {summaryContent}
                    <div className="glass rounded-[24px] p-5 flex flex-col justify-center items-center text-center space-y-2.5">
                      <div
                        className="w-14 h-14 rounded-2xl flex items-center justify-center"
                        style={{ background: 'var(--pill-active)', color: 'var(--accent-1)' }}
                      >
                        <FileText className="w-7 h-7" />
                      </div>
                      <div className="font-bold text-[15px]">
                        {lang === 'hi' ? 'PDF नोट्स जल्द आएंगे' : 'PDF Notes Coming Soon'}
                      </div>
                      <p className="text-[14px] max-w-xs" style={{ color: 'var(--text-sub)' }}>
                        {lang === 'hi'
                          ? 'इस अध्याय का PDF नोट्स या फ़ॉर्मूला शीट यहाँ सीधा खुलेगा। तब तक सारांश और सूत्र पढ़ें!'
                          : 'Attach a Google Drive or NCERT PDF link in Admin Panel and it will open right here inside the app.'}
                      </p>
                      <button
                        type="button"
                        onClick={handleDownloadAction}
                        className="glass-btn rounded-full px-4 py-2 text-[13.5px] font-bold flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Save Summary Sheet
                      </button>
                    </div>
                  </div>
                </div>
              ))}

            {/* FORMULA SHEET */}
            {tab === 'formula' && (
              <div className="scroll-pane flex-1">
                <div className="max-w-5xl mx-auto space-y-4 pb-4">
                  {safeFormulaPdf && (
                    <div className="glass rounded-[24px] p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                        <div className="font-bold text-[16px]">
                          {lang === 'hi' ? 'फ़ॉर्मूला शीट PDF' : 'Formula Sheet PDF'}
                        </div>
                        <div className="flex items-center gap-2">
                          <a
                            href={safeFormulaPdf}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="glass-btn rounded-full px-3.5 min-h-[38px] text-[14.5px] font-semibold flex items-center gap-1.5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            {lang === 'hi' ? 'खोलें' : 'Open'}
                          </a>
                          <a
                            href={toPdfDownloadUrl(safeFormulaPdf)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="primary-btn rounded-full px-3.5 min-h-[38px] text-[14.5px] font-bold flex items-center gap-1.5"
                          >
                            <Download className="w-3.5 h-3.5" />
                            {lang === 'hi' ? 'डाउनलोड' : 'Download'}
                          </a>
                        </div>
                      </div>
                      <iframe
                        src={toPdfPreviewUrl(safeFormulaPdf)}
                        title={`${chapter.title} formula sheet`}
                        className="w-full h-[65dvh] rounded-[18px] border-0 bg-white"
                      />
                    </div>
                  )}

                  <div className="glass rounded-[24px] p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-[18px]">
                        {lang === 'hi' ? 'मुख्य सूत्र (Key Formulas)' : 'Key Formulas'}
                      </h3>
                      <span
                        className="text-[13.5px] font-bold px-2.5 py-1 rounded-full tabular-nums"
                        style={{ background: 'var(--pill-active)', color: 'var(--accent-1)' }}
                      >
                        {chapter.formulas.length} {lang === 'hi' ? 'सूत्र' : 'formulas'}
                      </span>
                    </div>
                    {chapter.formulas.length === 0 ? (
                      <div className="py-6 text-center text-[15px]" style={{ color: 'var(--text-sub)' }}>
                        {lang === 'hi'
                          ? 'इस चैप्टर के लिए फ़ॉर्मूला शीट जल्द जोड़ी जाएगी।'
                          : 'Formula sheet for this chapter will be added soon.'}
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {chapter.formulas.map((f, idx) => (
                          <div
                            key={`${idx}-${f.slice(0, 12)}`}
                            className="rounded-2xl px-4 py-3 text-[15.5px] leading-relaxed font-medium"
                            style={{
                              background: 'var(--glass-soft)',
                              border: '1px solid var(--glass-border)',
                            }}
                          >
                            <MathText text={f} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* VIDEO */}
            {tab === 'video' && (
              <div className="scroll-pane flex-1">
                <div className="max-w-5xl mx-auto glass rounded-[24px] p-4 space-y-3">
                  {embedUrl ? (
                    <div className="rounded-[20px] overflow-hidden aspect-video bg-black">
                      <iframe
                        src={embedUrl}
                        title={chapter.videoTitle}
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  ) : (
                    <div
                      className="rounded-[20px] aspect-video flex flex-col items-center justify-center p-5 text-center"
                      style={{
                        background: 'linear-gradient(135deg, rgba(14,165,233,0.18), rgba(16,185,129,0.16))',
                        border: '1px solid var(--glass-border)',
                      }}
                    >
                      <button
                        onClick={onMarkVideo}
                        className="w-16 h-16 rounded-full flex items-center justify-center text-white shadow-xl"
                        style={{ background: 'var(--accent-grad)' }}
                      >
                        <Play className="w-7 h-7 ml-1" />
                      </button>
                      <div className="font-bold text-[15px] mt-3">{chapter.videoTitle}</div>
                      <div className="text-[14px] mt-1" style={{ color: 'var(--text-sub)' }}>
                        Video lecture coming soon.
                      </div>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[14px] font-medium" style={{ color: 'var(--text-sub)' }}>
                      {chapter.videoTitle}
                    </span>
                    <button
                      onClick={onMarkVideo}
                      className="primary-btn rounded-full px-4 min-h-[40px] text-[13.5px] font-bold"
                    >
                      {videoDone ? '✓ Watched' : 'Complete (+25 XP)'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* AUDIO */}
            {tab === 'audio' && (
              <div className="scroll-pane flex-1">
                <div className="max-w-3xl mx-auto glass rounded-[24px] p-5 space-y-4">
                  <div className="flex items-center gap-4">
                    <div
                      className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
                      style={{ background: 'var(--accent-grad)', color: '#fff' }}
                    >
                      <Headphones className="w-6 h-6" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-[15px] truncate">{chapter.audioTitle}</div>
                      <div className="text-[13.5px]" style={{ color: 'var(--text-sub)' }}>
                        {chapter.audioLength} · Speed Control Revision Audio
                      </div>
                    </div>
                    <div className={`flex items-end gap-1 h-6 shrink-0 ${playing ? '' : 'eq-paused'}`}>
                      <div className="eq-bar" style={{ animationDelay: '0s' }} />
                      <div className="eq-bar" style={{ animationDelay: '0.2s' }} />
                      <div className="eq-bar" style={{ animationDelay: '0.4s' }} />
                      <div className="eq-bar" style={{ animationDelay: '0.1s' }} />
                    </div>
                  </div>
                  {safeAudio && (
                    <audio
                      ref={audioRef}
                      src={safeAudio}
                      onEnded={() => {
                        setPlaying(false);
                        onMarkAudio();
                      }}
                    >
                      <track kind="captions" label="English" />
                    </audio>
                  )}
                  <div className="space-y-1.5">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={progress}
                      onChange={(e) => setProgress(Number(e.target.value))}
                      className="w-full accent-sky-500"
                    />
                    <div
                      className="flex justify-between text-[12px] font-mono"
                      style={{ color: 'var(--text-dim)' }}
                    >
                      <span>{Math.round(progress)}%</span>
                      <span>{chapter.audioLength}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={toggleAudio}
                        className="primary-btn rounded-full px-5 min-h-[42px] text-[14px] font-bold flex items-center gap-1.5"
                      >
                        {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        <span>{playing ? 'Pause' : 'Play'}</span>
                      </button>
                      <button
                        onClick={cycleSpeed}
                        className="glass-btn rounded-full px-3 min-h-[42px] text-[13.5px] font-mono font-bold"
                      >
                        {speed}x
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      {safeAudio && (
                        <button
                          onClick={() => {
                            cacheUrlViaSw(safeAudio);
                            onSaveOffline();
                            onToast('Audio cached for offline revision!');
                          }}
                          className="glass-btn rounded-full px-3 min-h-[42px] text-[13.5px] font-semibold"
                        >
                          Cache Audio
                        </button>
                      )}
                      <button
                        onClick={onMarkAudio}
                        className="glass-btn rounded-full px-3.5 min-h-[42px] text-[13.5px] font-bold"
                      >
                        {audioDone ? '✓ Listened' : 'Finish (+20 XP)'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* MCQ */}
            {tab === 'mcq' && (
              <div className="scroll-pane flex-1">
                <div className="max-w-4xl mx-auto space-y-3 pb-4">
                  {mcqs.length === 0 ? (
                    <div
                      className="glass rounded-[22px] p-6 text-center text-[14.5px]"
                      style={{ color: 'var(--text-sub)' }}
                    >
                      No MCQs yet for this chapter. New practice questions will appear here soon!
                    </div>
                  ) : (
                    mcqs.map((m, i) => {
                      const picked = answers[m.id];
                      const answered = picked !== undefined;
                      const graded = gradedMap[m.id];
                      const resolvedCorrectIdx = graded ? graded.correctIndex : m.correctIndex;
                      const resolvedExplanation = graded ? graded.explanation : m.explanation;
                      const isRight = graded ? graded.isCorrect : picked === m.correctIndex;
                      const mcqImg = sanitizeHttpsUrl(m.imageUrl || '');
                      return (
                        <div key={m.id} className="glass rounded-[22px] p-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-bold text-[13.5px]">
                              Q{i + 1}. {m.question}
                            </div>
                            {m.tag && m.tag !== 'Standard' && (
                              <span
                                className="px-2 py-0.5 rounded-full text-[12px] font-bold shrink-0"
                                style={{ background: 'rgba(245,158,11,0.18)', color: 'var(--accent-3)' }}
                              >
                                {m.tag}
                              </span>
                            )}
                          </div>
                          {mcqImg && (
                            <img
                              src={mcqImg}
                              alt={`Question ${i + 1} diagram`}
                              className="max-h-48 rounded-xl border object-contain bg-white/80"
                              style={{ borderColor: 'var(--glass-border)' }}
                            />
                          )}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {m.options.map((opt, oi) => {
                              let style: React.CSSProperties = {};
                              if (answered) {
                                if (oi === resolvedCorrectIdx) {
                                  style = {
                                    background: 'rgba(16,185,129,0.22)',
                                    borderColor: 'rgba(16,185,129,0.58)',
                                  };
                                } else if (oi === picked) {
                                  style = {
                                    background: 'rgba(251,113,133,0.20)',
                                    borderColor: 'rgba(251,113,133,0.55)',
                                  };
                                }
                              }
                              return (
                                <button
                                  key={oi}
                                  disabled={gradingId === m.id}
                                  onClick={async () => {
                                    if (answered || gradingId === m.id) return;
                                    if (m.serverGraded && onSubmitMcq) {
                                      setGradingId(m.id);
                                      const res = await onSubmitMcq(m, oi);
                                      setGradingId(null);
                                      if (!res) return;
                                      setGradedMap((prev) => ({ ...prev, [m.id]: res }));
                                      setAnswers((prev) => ({ ...prev, [m.id]: oi }));
                                      return;
                                    }
                                    setAnswers((prev) => ({ ...prev, [m.id]: oi }));
                                    onAnswerMcq(m, oi === m.correctIndex);
                                  }}
                                  className="glass-btn rounded-xl px-3 py-2.5 text-left text-[14px] font-medium disabled:opacity-60"
                                  style={style}
                                >
                                  {String.fromCharCode(65 + oi)}. {opt}
                                </button>
                              );
                            })}
                          </div>
                          {answered && (
                            <div
                              className="flex flex-wrap items-center justify-between gap-2 text-[13.5px] pt-1"
                              style={{ color: 'var(--text-sub)' }}
                            >
                              <span>
                                {isRight ? '✅ ' : '❌ Added to Mistake Book · '}
                                {resolvedExplanation}
                              </span>
                              {onReportQuestion && (
                                <button
                                  onClick={() => onReportQuestion(m)}
                                  className="text-[12px] font-semibold underline opacity-75 hover:opacity-100"
                                >
                                  Report question
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Slim Bottom Chapter Strip (Prev · Progress Dots · Mark Read · Next) */}
      {!focusMode && (
        <div className="glass rounded-[20px] px-3 py-2 mt-2 flex items-center justify-between gap-2 shrink-0 safe-bottom">
          <button
            type="button"
            disabled={!prevChapter || !onSelectChapter}
            onClick={() => prevChapter && onSelectChapter?.(prevChapter.id)}
            className="glass-btn rounded-full px-3 min-h-[38px] text-[13.5px] font-bold flex items-center gap-1 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{lang === 'hi' ? 'पिछला' : 'Prev'}</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden md:flex items-center gap-1.5" title="Chapter completion">
              {[
                { label: 'Notes', done: noteDone },
                { label: 'Video', done: videoDone },
                { label: 'Audio', done: audioDone },
              ].map((step) => (
                <span
                  key={step.label}
                  className="px-2 py-0.5 rounded-full text-[12px] font-bold"
                  style={{
                    background: step.done ? 'rgba(16,185,129,0.2)' : 'var(--glass-soft)',
                    color: step.done ? 'var(--accent-2)' : 'var(--text-dim)',
                  }}
                >
                  {step.done ? '✓ ' : ''}
                  {step.label}
                </span>
              ))}
            </div>
            {tab === 'notes' && (
              <button
                type="button"
                onClick={onMarkNote}
                className="primary-btn rounded-full px-4 min-h-[38px] text-[13.5px] font-bold"
              >
                {noteDone ? '✓ Completed' : 'Mark Read (+15 XP)'}
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={!nextChapter || !onSelectChapter}
            onClick={() => nextChapter && onSelectChapter?.(nextChapter.id)}
            className="glass-btn rounded-full px-3 min-h-[38px] text-[13.5px] font-bold flex items-center gap-1 disabled:opacity-40"
          >
            <span className="hidden sm:inline">{lang === 'hi' ? 'अगला' : 'Next'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </motion.div>
  );
}
