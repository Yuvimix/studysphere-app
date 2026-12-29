export type ThemeMode = 'light' | 'dark';
export type LangMode = 'en' | 'hi';
export type MainTab = 'home' | 'study' | 'quiz' | 'profile';
export type ChapterTab = 'notes' | 'video' | 'audio' | 'mcq';

export interface Subject {
  id: string;
  name: string;
  hiName: string;
  icon: string;
  grad: string;
  description: string;
}

export interface Chapter {
  id: string;
  subjectId: string;
  board: string;
  classLevel: string;
  examFocus: string;
  num: string;
  title: string;
  hiTitle: string;
  duration: string;
  summary: string;
  formulas: string[];
  pdfUrl: string;
  videoTitle: string;
  videoUrl: string;
  audioTitle: string;
  audioUrl: string;
  audioLength: string;
}

export interface McqItem {
  id: string;
  subjectId: string;
  chapterId?: string;
  board: string;
  classLevel: string;
  examFocus: string;
  language: LangMode;
  difficulty: 'easy' | 'medium' | 'hard';
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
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
}

export interface LeaderboardEntry {
  nickname: string;
  cls: string;
  xp: number;
  isMe?: boolean;
}

export interface UserState {
  theme: ThemeMode;
  lang: LangMode;
  nickname: string;
  email: string;
  selectedClass: string;
  selectedBoard: string;
  selectedExam: string;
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
}
