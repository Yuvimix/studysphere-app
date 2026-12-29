'use client';

import type { Chapter, ChapterTab, LangMode, McqItem, NotesReadMode, Subject } from '@/lib/types';
import { downloadTextFile, sanitizeHttpsUrl, toYouTubeEmbedUrl } from '@/lib/utils';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Headphones,
  Pause,
  Play,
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
  onSubmitMcq?: (
    mcq: McqItem,
    selectedIndex: number,
  ) => Promise<{ isCorrect: boolean; correctIndex: number; explanation: string } | null>;
  onReportQuestion?: (mcq: McqItem) => void;
  onToast: (msg: string) => void;
}

const TABS: { id: ChapterTab; label: string; hi: string; icon: typeof FileText }[] = [
  { id: 'notes', label: 'Notes', hi: 'नोट्स', icon: FileText },
  { id: 'video', label: 'Video', hi: 'वीडियो', icon: Video },
  { id: 'audio', label: 'Audio', hi: 'ऑडियो', icon: Headphones },
  { id: 'mcq', label: 'MCQ', hi: 'MCQ', icon: CheckCircle2 },
];

export default function ChapterReader({
  chapter,
  siblingChapters = [],
  subject,
  lang,
  mcqs,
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
  onSubmitMcq,
  onReportQuestion,
  onToast,
}: ChapterReaderProps) {
  const [tabIdx, setTabIdx] = useState(0);
  const [dir, setDir] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [progress, setProgress] = useState(24);
  const [noteFontSize, setNoteFontSize] = useState(14);
  const [readMode, setReadMode] = useState<NotesReadMode>('glass');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [gradedMap, setGradedMap] = useState<
    Record<string, { isCorrect: boolean; correctIndex: number; explanation: string }>
  >({});
  const [gradingId, setGradingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const edgeStart = useRef<number | null>(null);

  const switchTab = (next: number) => {
    const clamped = Math.max(0, Math.min(TABS.length - 1, next));
    setDir(clamped >= tabIdx ? 1 : -1);
    setTabIdx(clamped);
  };

  useEffect(() => {
    const activeTabId = TABS[tabIdx]?.id;
    if (activeTabId === 'notes') onStartActivity?.('note');
    else if (activeTabId === 'video') onStartActivity?.('video');
    else if (activeTabId === 'audio') onStartActivity?.('audio');
  }, [tabIdx, onStartActivity]);

  // Simulated audio progress when no real MP3 URL is attached yet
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

  const handleSaveSheet = () => {
    onSaveOffline();
    if (chapter.audioUrl) cacheUrlViaSw(chapter.audioUrl);
    if (chapter.pdfUrl) cacheUrlViaSw(chapter.pdfUrl);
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

  const embedUrl = toYouTubeEmbedUrl(chapter.videoUrl);
  const safePdf = sanitizeHttpsUrl(chapter.pdfUrl);
  const safeAudio = sanitizeHttpsUrl(chapter.audioUrl);
  const tab = TABS[tabIdx].id;

  const doneCount = Number(noteDone) + Number(videoDone) + Number(audioDone);
  const syllabusLabel = doneCount >= 2 ? 'Mastered' : doneCount === 1 ? 'Reading' : 'In Progress';
  const syllabusColor =
    doneCount >= 2 ? 'var(--accent-2)' : doneCount === 1 ? 'var(--accent-1)' : 'var(--text-dim)';

  const notesCardClass =
    readMode === 'sepia'
      ? 'glass notes-sepia rounded-[24px] p-5 space-y-4'
      : readMode === 'night'
        ? 'glass notes-night rounded-[24px] p-5 space-y-4'
        : 'glass rounded-[24px] p-5 space-y-4';

  return (
    <motion.div
      initial={{ x: '100%', opacity: 0.4 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: '100%', opacity: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.9 }}
      className="fixed inset-0 z-40 flex flex-col p-2.5 sm:p-4"
      style={{ background: 'var(--bg-base)' }}
      onPointerDown={(e) => {
        if (e.clientX < 26) edgeStart.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (edgeStart.current !== null && e.clientX - edgeStart.current > 85) {
          onBack();
        }
        edgeStart.current = null;
      }}
    >
      {/* Top Bar */}
      <div className="glass rounded-[22px] px-3 py-2.5 mb-2.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onBack}
            className="glass-btn rounded-full px-3 min-h-[40px] text-[12.5px] font-bold flex items-center gap-1 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === 'hi' ? 'पीछे' : 'Back'}</span>
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="font-bold text-[14.5px] truncate">
                {lang === 'hi' ? chapter.hiTitle : chapter.title}
              </div>
              {chapter.tag && chapter.tag !== 'Standard' && (
                <span
                  className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                  style={{ background: 'rgba(245,158,11,0.18)', color: 'var(--accent-3)' }}
                >
                  {chapter.tag}
                </span>
              )}
            </div>
            <div className="text-[11px] truncate" style={{ color: 'var(--text-dim)' }}>
              {subject ? (lang === 'hi' ? subject.hiName : subject.name) : ''} · {chapter.num} ·{' '}
              {chapter.duration} · <span style={{ color: syllabusColor }}>{syllabusLabel}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={onToggleBookmark}
            className="glass-btn rounded-full w-10 h-10 flex items-center justify-center"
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
            onClick={handleSaveSheet}
            className="glass-btn rounded-full px-3 min-h-[40px] text-[12px] font-semibold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'सेव' : 'Save'}</span>
          </button>
        </div>
      </div>

      {/* Tablet Split-View Wrapper (Left Chapter Rail on lg+ landscape) */}
      <div className="flex-1 flex gap-3 min-h-0">
        {siblingChapters.length > 1 && onSelectChapter && (
          <aside className="hidden lg:flex flex-col w-[260px] shrink-0 glass rounded-[24px] p-3">
            <div
              className="text-[11px] font-bold uppercase tracking-wider px-2 pb-2"
              style={{ color: 'var(--text-dim)' }}
            >
              {lang === 'hi' ? 'अध्याय सूची' : 'Chapters'} ({siblingChapters.length})
            </div>
            <div className="scroll-pane flex-1 space-y-1.5 pr-1">
              {siblingChapters.map((c) => {
                const isActive = c.id === chapter.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => onSelectChapter(c.id)}
                    className="w-full text-left rounded-2xl px-3 py-2.5 transition-colors cursor-pointer"
                    style={{
                      background: isActive ? 'var(--pill-active)' : 'var(--glass-soft)',
                      border: `1px solid ${isActive ? 'var(--pill-active-border)' : 'transparent'}`,
                    }}
                  >
                    <div className="text-[10.5px] font-bold" style={{ color: 'var(--accent-1)' }}>
                      {c.num}
                      {c.tag && c.tag !== 'Standard' ? ` · ${c.tag}` : ''}
                    </div>
                    <div className="text-[12.5px] font-semibold line-clamp-2 mt-0.5">
                      {lang === 'hi' ? c.hiTitle : c.title}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* Right / Main Reader Pane */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Sliding Liquid Glass Segmented Tabs */}
          <div className="flex items-center justify-center mb-2.5 shrink-0">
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
                    className="relative px-3.5 min-h-[38px] rounded-full text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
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

          {/* Swipeable Content Body */}
          <div
            className="scroll-pane flex-1 pb-6"
            onPointerDown={(e) => {
              dragStart.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={(e) => {
              if (!dragStart.current) return;
              const dx = e.clientX - dragStart.current.x;
              const dy = e.clientY - dragStart.current.y;
              dragStart.current = null;
              if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.3) {
                if (dx < 0 && tabIdx < TABS.length - 1) switchTab(tabIdx + 1);
                if (dx > 0 && tabIdx > 0) switchTab(tabIdx - 1);
              }
            }}
          >
            <div className="max-w-3xl mx-auto">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${chapter.id}-${tab}`}
                  initial={{ opacity: 0, x: dir * 28, scale: 0.99 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: dir * -24, scale: 0.99 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-3"
                >
                  {tab === 'notes' && (
                    <div className={notesCardClass}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full"
                            style={{ background: 'var(--pill-active)', color: 'var(--accent-1)' }}
                          >
                            NCERT Notes & Formulas
                          </span>
                          {/* A- / A+ and Reading Mode */}
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setNoteFontSize((s) => Math.max(12, s - 1))}
                              className="glass-btn rounded-full px-2 py-1 text-[11px] font-bold"
                              aria-label="Decrease text size"
                            >
                              A-
                            </button>
                            <button
                              type="button"
                              onClick={() => setNoteFontSize((s) => Math.min(20, s + 1))}
                              className="glass-btn rounded-full px-2 py-1 text-[11px] font-bold"
                              aria-label="Increase text size"
                            >
                              A+
                            </button>
                            {(['glass', 'sepia', 'night'] as const).map((rm) => (
                              <button
                                key={rm}
                                type="button"
                                onClick={() => setReadMode(rm)}
                                className="rounded-full px-2 py-1 text-[10.5px] font-bold capitalize cursor-pointer"
                                style={{
                                  background:
                                    readMode === rm ? 'var(--pill-active)' : 'rgba(148,163,184,0.16)',
                                  border: `1px solid ${readMode === rm ? 'var(--accent-1)' : 'transparent'}`,
                                }}
                              >
                                {rm}
                              </button>
                            ))}
                          </div>
                        </div>
                        {safePdf && (
                          <a
                            href={safePdf}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="glass-btn rounded-full px-3 py-1.5 text-[11.5px] font-semibold flex items-center gap-1"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Open Official PDF
                          </a>
                        )}
                      </div>

                      <p className="leading-relaxed" style={{ fontSize: `${noteFontSize}px` }}>
                        {chapter.summary}
                      </p>

                      <div className="space-y-2">
                        <div className="text-[11.5px] font-bold uppercase tracking-wider opacity-70">
                          {lang === 'hi' ? 'मुख्य सूत्र (Key Formulas)' : 'Key Formulas'}
                        </div>
                        {chapter.formulas.map((f, i) => (
                          <div
                            key={i}
                            className="rounded-2xl px-4 py-3"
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

                      <div className="flex flex-wrap gap-2 pt-2">
                        <button
                          onClick={onMarkNote}
                          className="primary-btn rounded-full px-4 min-h-[42px] text-[12.5px] font-bold"
                        >
                          {noteDone ? '✓ Notes Completed' : 'Mark Read (+15 XP)'}
                        </button>
                        <button
                          onClick={handleSaveSheet}
                          className="glass-btn rounded-full px-4 min-h-[42px] text-[12.5px] font-semibold"
                        >
                          ⬇ Save Offline Sheet
                        </button>
                      </div>
                    </div>
                  )}

                  {tab === 'video' && (
                    <div className="glass rounded-[24px] p-4 space-y-3">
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
                            background:
                              'linear-gradient(135deg, rgba(14,165,233,0.18), rgba(16,185,129,0.16))',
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
                          <div className="font-bold text-[14.5px] mt-3">{chapter.videoTitle}</div>
                          <div className="text-[12px] mt-1" style={{ color: 'var(--text-sub)' }}>
                            Paste a YouTube link in Admin Panel to embed automatically (₹0 storage cost!).
                          </div>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[12px]" style={{ color: 'var(--text-sub)' }}>
                          {chapter.videoTitle}
                        </span>
                        <button
                          onClick={onMarkVideo}
                          className="primary-btn rounded-full px-4 min-h-[40px] text-[12px] font-bold"
                        >
                          {videoDone ? '✓ Watched' : 'Complete (+25 XP)'}
                        </button>
                      </div>
                    </div>
                  )}

                  {tab === 'audio' && (
                    <div className="glass rounded-[24px] p-5 space-y-4">
                      <div className="flex items-center gap-4">
                        <div
                          className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl shrink-0"
                          style={{ background: 'var(--accent-grad)', color: '#fff' }}
                        >
                          <Headphones className="w-6 h-6" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-[15px] truncate">{chapter.audioTitle}</div>
                          <div className="text-[12px]" style={{ color: 'var(--text-sub)' }}>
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
                          className="flex justify-between text-[11px] font-mono"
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
                            className="primary-btn rounded-full px-5 min-h-[42px] text-[12.5px] font-bold flex items-center gap-1.5"
                          >
                            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                            <span>{playing ? 'Pause' : 'Play'}</span>
                          </button>
                          <button
                            onClick={cycleSpeed}
                            className="glass-btn rounded-full px-3 min-h-[42px] text-[12px] font-mono font-bold"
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
                              className="glass-btn rounded-full px-3 min-h-[42px] text-[12px] font-semibold"
                            >
                              Cache Audio
                            </button>
                          )}
                          <button
                            onClick={onMarkAudio}
                            className="glass-btn rounded-full px-3.5 min-h-[42px] text-[12px] font-bold"
                          >
                            {audioDone ? '✓ Listened' : 'Finish (+20 XP)'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {tab === 'mcq' && (
                    <div className="space-y-3">
                      {mcqs.length === 0 ? (
                        <div
                          className="glass rounded-[22px] p-6 text-center text-[13px]"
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
                          return (
                            <div key={m.id} className="glass rounded-[22px] p-4 space-y-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="font-bold text-[13.5px]">
                                  Q{i + 1}. {m.question}
                                </div>
                                {m.tag && m.tag !== 'Standard' && (
                                  <span
                                    className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                                    style={{ background: 'rgba(245,158,11,0.18)', color: 'var(--accent-3)' }}
                                  >
                                    {m.tag}
                                  </span>
                                )}
                              </div>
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
                                      className="glass-btn rounded-xl px-3 py-2.5 text-left text-[12.5px] font-medium disabled:opacity-60"
                                      style={style}
                                    >
                                      {String.fromCharCode(65 + oi)}. {opt}
                                    </button>
                                  );
                                })}
                              </div>
                              {answered && (
                                <div
                                  className="flex flex-wrap items-center justify-between gap-2 text-[12px] pt-1"
                                  style={{ color: 'var(--text-sub)' }}
                                >
                                  <span>
                                    {isRight ? '✅ ' : '❌ Added to Mistake Book · '}
                                    {resolvedExplanation}
                                  </span>
                                  {onReportQuestion && (
                                    <button
                                      onClick={() => onReportQuestion(m)}
                                      className="text-[11px] font-semibold underline opacity-75 hover:opacity-100"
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
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
