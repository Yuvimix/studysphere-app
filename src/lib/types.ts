export type ThemeMode = 'light' | 'dark';
export type LangMode = 'en' | 'hi';
export type MainTab = 'home' | 'study' | 'saved' | 'profile';
export type ChapterTab = 'notes' | 'formula' | 'video' | 'audio' | 'mcq';
export type StreamType = 'PCM' | 'PCB' | 'PCMB' | 'Commerce' | 'Arts' | '';
export type ContentTag = 'Standard' | 'PYQ' | 'Board' | 'Important';
export type SyllabusStatus = 'not_started' | 'reading' | 'mastered';
export type NotesReadMode = 'glass' | 'sepia' | 'night';

export interface Subject {
  id: string;
  name: string;
  hiName: string;
  icon: string;
  grad: string;
  description: string;
  boards?: string[];
  classes?: string[];
  streams?: string[];
}

export interface Chapter {
  id: string;
  subjectId: string;
  board: string;
  classLevel: string;
  stream?: string;
  examFocus: string;
  tag?: ContentTag;
  published?: boolean;
  num: string;
  title: string;
  hiTitle: string;
  duration: string;
  summary: string;
  formulas: string[];
  pdfUrl: string;
  formulaPdfUrl?: string;
  imageUrl?: string;
  videoTitle: string;
  videoUrl: string;
  audioTitle: string;
  audioUrl: string;
  audioLength: string;
  /** Exams this chapter was matched for (populated by the deduped student chapter view). */
  matchedExams?: string[];
  /** Stable identity across Board / JEE / NEET copies of the same NCERT chapter. */
  masterKey?: string;
  /** All catalog chapter IDs merged into this row, for progress lookup. */
  aliasIds?: string[];
}

export interface McqItem {
  id: string;
  subjectId: string;
  chapterId?: string;
  board: string;
  classLevel: string;
  stream?: string;
  examFocus: string;
  tag?: ContentTag;
  published?: boolean;
  language: LangMode;
  difficulty: 'easy' | 'medium' | 'hard';
  question: string;
  imageUrl?: string;
  options: [string, string, string, string];
  correctIndex: number; // -1 when fetched from public_mcqs (graded server-side)
  explanation: string;
  serverGraded?: boolean;
  /** Real previous-year-question metadata; PYQ view only shows MCQs with a year. */
  pyqYear?: number;
  pyqExam?: string;
  pyqShift?: string;
}

export interface Flashcard {
  id: string;
  subjectId: string;
  chapterId?: string;
  front: string;
  back: string;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  targetBoard: string;
  targetClass: string;
  time: string;
  read: boolean;
}

export interface ExamCountdown {
  id: string;
  label: string;
  targetDate: string;
}

export interface BugReport {
  id: string;
  message: string;
  pageHint: string;
  time: string;
  resolved: boolean;
  reportType?: 'bug' | 'question' | 'chapter_request';
  targetId?: string;
}

export interface RecommendedBook {
  id: string;
  title: string;
  subtitle: string;
  url: string;
  tag: string;
}

export interface AppSettings {
  bannerEnabled: boolean;
  bannerText: string;
  bannerType: 'info' | 'warning' | 'success';
  booksEnabled: boolean;
  recommendedBooks: RecommendedBook[];
  proBannerEnabled: boolean;
  proBannerTitle: string;
  proBannerDesc: string;
  telegramEnabled?: boolean;
  telegramUrl?: string;
}

export interface SuspiciousFlag {
  id: string;
  reason: string;
  meta: Record<string, unknown>;
  created_at: string;
  nickname: string | null;
}

export interface AdminStats {
  total_users: number;
  signups_today: number;
  signups_7d: number;
  active_today: number;
  total_chapters: number;
  draft_chapters?: number;
  total_mcqs: number;
  total_flashcards: number;
  total_mcqs_solved: number;
  open_bugs: number;
  question_reports: number;
  chapter_requests?: number;
  suspicious_count: number;
  by_class: Record<string, number>;
  by_board: Record<string, number>;
  by_stream?: Record<string, number>;
  by_exam: Record<string, number>;
  recent_flags: SuspiciousFlag[];
}

export interface LeaderboardEntry {
  nickname: string;
  avatar?: string;
  cls: string;
  xp: number;
  streak?: number;
  isMe?: boolean;
}

export interface UserState {
  theme: ThemeMode;
  liteMode?: boolean;
  lang: LangMode;
  contentMedium?: LangMode;
  hideOnLeaderboard?: boolean;
  focusSubjectId?: string;
  nickname: string;
  avatar?: string;
  email: string;
  selectedClass: string;
  selectedBoard: string;
  selectedStream?: string;
  selectedExam: string;
  /** Active exams for combined tracks (e.g. Board + JEE, or Dropper JEE + NEET). */
  selectedExams?: string[];
  onboardingDone?: boolean;
  lastStudyDate?: string;
  studyDays?: string[];
  weeklyMinutes?: Record<string, number>;
  dailyGoalMin?: number;
  lastChapterId?: string;
  xp: number;
  streak: number;
  freezes: number;
  negMark: boolean;
  bookmarks: string[];
  offlineSaved: string[];
  completedNotes: string[];
  completedVideos: string[];
  completedAudios: string[];
  mistakeIds: string[];
  chapterQuizBest?: Record<string, { score: number; total: number }>;
  solvedQuizCount: number;
  pomoDoneCount: number;
  missionsDone: { note: boolean; quiz: boolean; audio: boolean };
}

export interface AppData {
  subjects: Subject[];
  chapters: Chapter[];
  mcqs: McqItem[];
  flashcards: Flashcard[];
  notifications: AppNotification[];
  countdowns: ExamCountdown[];
  bugs: BugReport[];
  settings: AppSettings;
}
