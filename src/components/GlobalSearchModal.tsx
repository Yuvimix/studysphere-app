'use client';

import type { AppData } from '@/lib/types';
import { motion } from 'framer-motion';
import { BookOpen, HelpCircle, Layers, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import MathText from './MathText';

interface GlobalSearchModalProps {
  data: AppData;
  isHindi: boolean;
  onClose: () => void;
  onOpenChapter: (chId: string) => void;
  onOpenQuiz: () => void;
  onOpenFlashcards: () => void;
}

export default function GlobalSearchModal({
  data,
  isHindi,
  onClose,
  onOpenChapter,
  onOpenQuiz,
  onOpenFlashcards,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const results = useMemo(() => {
    const pubChapters = data.chapters.filter((c) => c.published !== false);
    const pubMcqs = data.mcqs.filter((m) => m.published !== false);
    if (!q) {
      return {
        chapters: pubChapters.slice(0, 5),
        mcqs: pubMcqs.slice(0, 3),
        flashcards: data.flashcards.slice(0, 3),
      };
    }
    return {
      chapters: pubChapters
        .filter((c) =>
          `${c.num} ${c.title} ${c.hiTitle} ${c.summary} ${c.formulas.join(' ')} ${c.board} ${c.classLevel}`
            .toLowerCase()
            .includes(q),
        )
        .slice(0, 12),
      mcqs: pubMcqs.filter((m) => `${m.question} ${m.explanation}`.toLowerCase().includes(q)).slice(0, 8),
      flashcards: data.flashcards.filter((f) => `${f.front} ${f.back}`.toLowerCase().includes(q)).slice(0, 8),
    };
  }, [data, q]);

  const totalCount = results.chapters.length + results.mcqs.length + results.flashcards.length;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[75] bg-slate-950/45 backdrop-blur-sm flex items-start justify-center p-3 sm:p-6 pt-12 sm:pt-16"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: -16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -12, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        className="glass-strong rounded-[26px] w-[min(640px,100%)] max-h-[80dvh] flex flex-col overflow-hidden"
      >
        <div
          className="flex items-center gap-2.5 px-4 py-3 border-b shrink-0"
          style={{ borderColor: 'var(--glass-border)' }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-1)' }} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isHindi ? 'अध्याय, सूत्र, MCQ या फ़्लैशकार्ड खोजें…' : 'Search chapters, formulas, MCQs, or flashcards…'
            }
            className="flex-1 bg-transparent border-0 outline-none text-[14px] font-medium"
            style={{ color: 'var(--text-main)' }}
          />
          <button
            type="button"
            onClick={onClose}
            className="glass-btn w-8 h-8 rounded-full flex items-center justify-center shrink-0"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="scroll-pane flex-1 p-4 space-y-4">
          {totalCount === 0 ? (
            <div className="py-10 text-center text-[14.5px]" style={{ color: 'var(--text-dim)' }}>
              {isHindi ? 'कोई परिणाम नहीं मिला।' : `No matches found for "${query}".`}
            </div>
          ) : (
            <>
              {results.chapters.length > 0 && (
                <div className="space-y-1.5">
                  <div
                    className="text-[12px] font-bold uppercase tracking-wider px-1 flex items-center gap-1"
                    style={{ color: 'var(--text-dim)' }}
                  >
                    <BookOpen className="w-3 h-3" /> Chapters ({results.chapters.length})
                  </div>
                  {results.chapters.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onOpenChapter(c.id);
                        onClose();
                      }}
                      className="w-full text-left rounded-2xl px-3.5 py-2.5 glass-btn flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[14.5px] leading-snug line-clamp-2">
                          {c.num}: {isHindi ? c.hiTitle : c.title}
                        </div>
                        <div className="text-[12px] truncate" style={{ color: 'var(--text-dim)' }}>
                          {c.classLevel} · {c.matchedExams?.join(' + ') || c.examFocus || c.board}
                          {c.pdfUrl || c.formulaPdfUrl ? ' · PDF' : ''}
                        </div>
                      </div>
                      <span className="text-[12px] font-bold shrink-0" style={{ color: 'var(--accent-1)' }}>
                        Open →
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results.mcqs.length > 0 && (
                <div className="space-y-1.5">
                  <div
                    className="text-[12px] font-bold uppercase tracking-wider px-1 flex items-center gap-1"
                    style={{ color: 'var(--text-dim)' }}
                  >
                    <HelpCircle className="w-3 h-3" /> MCQs ({results.mcqs.length})
                  </div>
                  {results.mcqs.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        onOpenQuiz();
                        onClose();
                      }}
                      className="w-full text-left rounded-2xl px-3.5 py-2.5 glass-btn"
                    >
                      <div className="font-semibold text-[14px] line-clamp-2">{m.question}</div>
                      <div className="text-[12px] mt-0.5" style={{ color: 'var(--text-dim)' }}>
                        {m.classLevel} · {m.board} · {m.difficulty}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {results.flashcards.length > 0 && (
                <div className="space-y-1.5">
                  <div
                    className="text-[12px] font-bold uppercase tracking-wider px-1 flex items-center gap-1"
                    style={{ color: 'var(--text-dim)' }}
                  >
                    <Layers className="w-3 h-3" /> Flashcards ({results.flashcards.length})
                  </div>
                  {results.flashcards.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        onOpenFlashcards();
                        onClose();
                      }}
                      className="w-full text-left rounded-2xl px-3.5 py-2.5 glass-btn"
                    >
                      <div className="font-bold text-[14px]">{f.front}</div>
                      <div className="text-[12.5px] truncate mt-0.5" style={{ color: 'var(--text-sub)' }}>
                        <MathText text={f.back} />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
