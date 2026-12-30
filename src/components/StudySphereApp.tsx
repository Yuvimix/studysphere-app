'use client';

import {
  awardFlashcardXpRemote,
  checkServerIsAdmin,
  completeChapterActivityRemote,
  completePomodoroRemote,
  deleteBugRemote,
  deleteChapterRemote,
  deleteFlashcardRemote,
  deleteMcqRemote,
  deleteMyAccountRemote,
  deleteNotificationRemote,
  deleteSubjectRemote,
  fetchAdminStatsRemote,
  fetchAndEnsureRemoteProfile,
  fetchRemoteContent,
  fetchRemoteLeaderboard,
  insertBugReportRemote,
  insertFlashcardsRemote,
  insertMcqsRemote,
  insertNotificationRemote,
  resolveBugRemote,
  resolveSuspiciousFlagRemote,
  startActivityRemote,
  submitMcqRemote,
  syncProfilePrefs,
  updateCountdownRemote,
  upsertChapterRemote,
  upsertChaptersBatchRemote,
  upsertSettingsRemote,
  upsertSubjectRemote,
} from '@/lib/cloud';
import {
  NATIVE_AUTH_CALLBACK,
  closeNativeBrowser,
  getCapacitorPlugins,
  isNativeApp,
  openNativeOAuthUrl,
  syncNativeStatusBar,
} from '@/lib/native';
import { DEFAULT_DATA, DEFAULT_SETTINGS, DEFAULT_USER } from '@/lib/seed';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import type {
  AdminStats,
  AppData,
  AppSettings,
  Chapter,
  ContentTag,
  ExamCountdown,
  Flashcard,
  LeaderboardEntry,
  MainTab,
  McqItem,
  Subject,
  UserState,
} from '@/lib/types';
import {
  ADMIN_EMAIL,
  CONTENT_TAGS,
  chapterMatchesTrack,
  computeLocalStreakUpdate,
  countdownMatchesTrack,
  daysUntil,
  downloadTextFile,
  formatShortTrack,
  getLevelInfo,
  getSyllabusStatus,
  getTodayKey,
  isSeniorClass,
  sanitizeHttpsUrl,
  subjectMatchesTrack,
  validateNickname,
} from '@/lib/utils';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  Bell,
  BookMarked,
  BookOpen,
  Bookmark,
  Bug,
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Flame,
  HelpCircle,
  Home,
  Layers,
  Lock,
  LogOut,
  Moon,
  Play,
  RotateCcw,
  Search,
  Send,
  Share2,
  Shield,
  Snowflake,
  Sparkles,
  Sun,
  Timer,
  Trash2,
  Trophy,
  User,
  X,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AdminPanel from './AdminPanel';
import ChapterReader from './ChapterReader';
import GlobalSearchModal from './GlobalSearchModal';
import MathText from './MathText';
import { ChapterRequestModal, ProfileSetupModal, QuickTrackModal, ShareCardModal } from './ProfileModals';
import { AuthGate, SplashScreen } from './SplashAndAuth';
import SubjectIcon from './SubjectIcon';
import WeeklyChart from './WeeklyChart';

const USER_KEY_PREFIX = 'studysphere_user_v2_';
const ONBOARDED_KEY_PREFIX = 'studysphere_onboarded_v1_';
const TERMS_KEY = 'studysphere_terms_accepted_v1';
const DATA_KEY = 'studysphere_data_v1';
const getUserKey = (uid?: string | null) => `${USER_KEY_PREFIX}${uid || 'guest'}`;
const getOnboardedKey = (uid?: string | null) => `${ONBOARDED_KEY_PREFIX}${uid || 'guest'}`;
const PAGE_SIZE = 20;

const NAV_ITEMS: { id: MainTab; en: string; hi: string; icon: typeof Home }[] = [
  { id: 'home', en: 'Home', hi: 'होम', icon: Home },
  { id: 'study', en: 'Study Hub', hi: 'स्टडी हब', icon: BookOpen },
  { id: 'quiz', en: 'MCQ Quiz', hi: 'MCQ क्विज़', icon: HelpCircle },
  { id: 'profile', en: 'Profile', hi: 'प्रोफ़ाइल', icon: User },
];

type ModalKind =
  | 'none'
  | 'onboarding'
  | 'editProfile'
  | 'quickTrack'
  | 'auth'
  | 'bug'
  | 'chapterReq'
  | 'privacy'
  | 'flash'
  | 'recovery'
  | 'deleteConfirm'
  | 'share';

export default function StudySphereApp() {
  const [user, setUser] = useState<UserState>(DEFAULT_USER);
  const [data, setData] = useState<AppData>(DEFAULT_DATA);
  const [hydrated, setHydrated] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [authResolved, setAuthResolved] = useState(!isSupabaseConfigured);
  const [localDemoSignedIn, setLocalDemoSignedIn] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const [tabIdx, setTabIdx] = useState(0);
  const [slideDir, setSlideDir] = useState(1);
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showAllNotifs, setShowAllNotifs] = useState(false);
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [modal, setModal] = useState<ModalKind>('none');

  // Track & filter toggles
  const [showAllTracks, setShowAllTracks] = useState(false);
  const [tagFilter, setTagFilter] = useState<'All' | ContentTag>('All');
  const [chapterLimit, setChapterLimit] = useState(PAGE_SIZE);
  const [searchQuery, setSearchQuery] = useState('');
  const [savedOnly, setSavedOnly] = useState(false);

  // Leaderboard filter
  const [lbScope, setLbScope] = useState<'all' | 'track'>('all');
  const [remoteBoard, setRemoteBoard] = useState<LeaderboardEntry[] | null>(null);

  // Quiz & Timed Mock Test state
  const [mistakeMode, setMistakeMode] = useState(false);
  const [mistakeSubject, setMistakeSubject] = useState<string>('all');
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const [quizGrading, setQuizGrading] = useState(false);
  const [quizShake, setQuizShake] = useState(false);
  const [quizHistory, setQuizHistory] = useState<
    { mcq: McqItem; picked: number; correctIndex: number; isCorrect: boolean; explanation: string }[]
  >([]);
  const [quizGraded, setQuizGraded] = useState<{
    isCorrect: boolean;
    correctIndex: number;
    explanation: string;
  } | null>(null);
  const [mockMinutes, setMockMinutes] = useState(0); // 0 = untimed practice
  const [mockSecLeft, setMockSecLeft] = useState(0);

  // Flashcards state
  const [flashIdx, setFlashIdx] = useState(0);
  const [flashFlipped, setFlashFlipped] = useState(false);

  // Pomodoro state
  const [pomoMode, setPomoMode] = useState<'study' | 'break'>('study');
  const [pomoSec, setPomoSec] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);

  // PWA update toast
  const [swWaiting, setSwWaiting] = useState<ServiceWorker | null>(null);

  // Share card state
  const [sharePayload, setSharePayload] = useState<{ title: string; badge: string; text: string }>({
    title: 'Share Progress',
    badge: '🔥 1 Day Streak',
    text: '',
  });

  // Toasts
  const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([]);

  // Auth & session
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [sessionEmail, setSessionEmail] = useState('');
  const [sessionProvider, setSessionProvider] = useState('email');
  const [isAdminVerified, setIsAdminVerified] = useState(false);
  const [adminStats, setAdminStats] = useState<AdminStats | null>(null);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authNick, setAuthNick] = useState('Student');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authMsg, setAuthMsg] = useState('');
  const [bugText, setBugText] = useState('');
  const [reportTargetMcq, setReportTargetMcq] = useState<McqItem | null>(null);

  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const mainScrollRef = useRef<HTMLDivElement | null>(null);
  const [confettiBurst, setConfettiBurst] = useState(0);

  const canSeeAdmin =
    !isSupabaseConfigured ||
    Boolean(isAdminVerified) ||
    (Boolean(sessionEmail) && sessionEmail.toLowerCase() === ADMIN_EMAIL);

  const triggerConfetti = useCallback(() => {
    setConfettiBurst((n) => n + 1);
    window.setTimeout(() => setConfettiBurst(0), 1900);
  }, []);

  const toast = useCallback((msg: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, msg }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  const recordLocalStudyMinutes = useCallback(
    (mins: number) => {
      if (mins <= 0) return;
      const today = getTodayKey();
      setUser((u) => {
        const prevMap = u.weeklyMinutes || {};
        const nextMap = { ...prevMap, [today]: (prevMap[today] || 0) + mins };
        const streakPatch = computeLocalStreakUpdate(
          u.streak,
          u.freezes,
          u.lastStudyDate,
          u.studyDays || [],
          today,
        );
        return {
          ...u,
          weeklyMinutes: nextMap,
          ...(!sessionUserId ? streakPatch : { studyDays: streakPatch.studyDays, lastStudyDate: today }),
        };
      });
    },
    [sessionUserId],
  );

  const loadLocalUser = useCallback((uid?: string | null) => {
    try {
      const savedU = localStorage.getItem(getUserKey(uid));
      if (savedU) {
        const parsed = JSON.parse(savedU) as Partial<UserState>;
        setUser({ ...DEFAULT_USER, ...parsed });
        if (parsed.nickname) setAuthNick(parsed.nickname);
        if (parsed.email) setAuthEmail(parsed.email);
        return;
      }
    } catch {
      // Ignore storage errors
    }
    setUser(DEFAULT_USER);
  }, []);

  const refreshAdminStats = useCallback(async () => {
    const stats = await fetchAdminStatsRemote();
    setAdminStats(stats);
  }, []);

  const refreshLeaderboard = useCallback(
    async (scope: 'all' | 'track') => {
      if (!isSupabaseConfigured) return;
      const lb = await fetchRemoteLeaderboard(
        scope === 'track'
          ? { classLevel: user.selectedClass, board: user.selectedBoard, exam: user.selectedExam }
          : undefined,
      );
      if (lb) setRemoteBoard(lb);
    },
    [user.selectedClass, user.selectedBoard, user.selectedExam],
  );

  // Initial load + PWA Service Worker registration with Update Available detection
  useEffect(() => {
    loadLocalUser(null);
    try {
      const savedD = localStorage.getItem(DATA_KEY);
      if (savedD) {
        const parsedD = JSON.parse(savedD) as Partial<AppData>;
        setData((prev) => ({
          ...prev,
          ...parsedD,
          settings: { ...DEFAULT_SETTINGS, ...(parsedD.settings || {}) },
        }));
      }
    } catch {
      // Ignore storage errors
    }
    setHydrated(true);

    try {
      if (localStorage.getItem(TERMS_KEY)) {
        setTermsAccepted(true);
      }
    } catch {
      // Ignore storage errors
    }

    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const splashTimer = window.setTimeout(() => setSplashDone(true), prefersReduced ? 300 : 1250);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          if (reg.waiting) setSwWaiting(reg.waiting);
          reg.addEventListener('updatefound', () => {
            const nw = reg.installing;
            if (!nw) return;
            nw.addEventListener('statechange', () => {
              if (nw.state === 'installed' && navigator.serviceWorker.controller) {
                setSwWaiting(nw);
              }
            });
          });
        })
        .catch(() => {});
    }
    return () => window.clearTimeout(splashTimer);
  }, [loadLocalUser]);

  // Apply theme, Lite Mode & native Android Status Bar colors
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', user.theme);
    document.documentElement.setAttribute('data-lite', user.liteMode ? 'true' : 'false');
    syncNativeStatusBar(user.theme);
  }, [user.theme, user.liteMode]);

  // Native Android (Capacitor): deep-link Google OAuth callback & Hardware Back Button
  useEffect(() => {
    if (!isNativeApp()) return;
    const appPlugin = getCapacitorPlugins()?.App;
    if (!appPlugin) return;
    let urlHandle: { remove: () => void } | undefined;
    let backHandle: { remove: () => void } | undefined;

    appPlugin
      .addListener('appUrlOpen', async ({ url }) => {
        if (!url || !url.startsWith(NATIVE_AUTH_CALLBACK)) return;
        const sb = getSupabaseClient();
        if (!sb) return;
        await closeNativeBrowser();
        try {
          const parsed = new URL(url.replace('#', '?'));
          const code = parsed.searchParams.get('code');
          const accessToken = parsed.searchParams.get('access_token');
          const refreshToken = parsed.searchParams.get('refresh_token');
          if (code) {
            await sb.auth.exchangeCodeForSession(code);
          } else if (accessToken && refreshToken) {
            await sb.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
          }
          toast('Signed in with Google!');
        } catch {
          toast('Could not complete Google Sign-In.');
        }
      })
      .then((h) => {
        urlHandle = h;
      });

    appPlugin
      .addListener('backButton', () => {
        if (showGlobalSearch) return setShowGlobalSearch(false);
        if (modal !== 'none' && modal !== 'onboarding') return setModal('none');
        if (showNotifs) return setShowNotifs(false);
        if (activeChapterId) return setActiveChapterId(null);
        if (showAdmin) return setShowAdmin(false);
        if (activeSubjectId) return setActiveSubjectId(null);
        if (tabIdx > 0) return setTabIdx(0);
        appPlugin.exitApp();
      })
      .then((h) => {
        backHandle = h;
      });

    return () => {
      urlHandle?.remove();
      backHandle?.remove();
    };
  }, [showGlobalSearch, modal, showNotifs, activeChapterId, showAdmin, activeSubjectId, tabIdx, toast]);

  // Persist local state isolated per account
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(getUserKey(sessionUserId), JSON.stringify(user));
      localStorage.setItem(DATA_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors
    }
  }, [user, data, hydrated, sessionUserId]);

  // Debounced Supabase profile preferences sync
  useEffect(() => {
    if (!hydrated || !sessionUserId) return;
    const t = window.setTimeout(() => {
      syncProfilePrefs(sessionUserId, {
        nickname: user.nickname,
        avatar: user.avatar || '🎓',
        selected_class: user.selectedClass,
        selected_board: user.selectedBoard,
        selected_stream: user.selectedStream || '',
        selected_exam: user.selectedExam,
        lang: user.lang,
        bookmarks: user.bookmarks,
        onboarding_done: Boolean(user.onboardingDone),
        weekly_minutes: user.weeklyMinutes || {},
        last_chapter_id: user.lastChapterId || '',
      }).catch(() => {});
    }, 900);
    return () => window.clearTimeout(t);
  }, [
    hydrated,
    sessionUserId,
    user.nickname,
    user.avatar,
    user.selectedClass,
    user.selectedBoard,
    user.selectedStream,
    user.selectedExam,
    user.lang,
    user.bookmarks,
    user.onboardingDone,
    user.weeklyMinutes,
    user.lastChapterId,
  ]);

  // Full live Supabase session + content + profile + leaderboard sync
  useEffect(() => {
    const sb = getSupabaseClient();
    if (!sb) return;
    let cancelled = false;

    const hydrateForSession = async (
      session: {
        user: {
          id: string;
          email?: string;
          app_metadata?: { provider?: string };
          user_metadata?: Record<string, unknown>;
        };
      } | null,
    ) => {
      setIsSyncing(true);
      const uid = session?.user?.id || null;
      const email = session?.user?.email || '';
      const provider = String(session?.user?.app_metadata?.provider || 'email');
      const metaName = String(
        session?.user?.user_metadata?.full_name ||
          session?.user?.user_metadata?.name ||
          session?.user?.user_metadata?.nickname ||
          '',
      ).trim();

      if (cancelled) return;
      setSessionUserId(uid);
      setSessionEmail(email);
      setSessionProvider(provider);

      let adminFlag = false;
      if (uid) {
        loadLocalUser(uid);
        const serverAdmin = await checkServerIsAdmin();
        adminFlag = serverAdmin !== null ? serverAdmin : email.toLowerCase() === ADMIN_EMAIL;
      }
      if (cancelled) return;
      setIsAdminVerified(adminFlag);

      if (uid) {
        const fallbackNick = metaName.split(/\s+/)[0] || email.split('@')[0] || 'Student';
        const localDone = (() => {
          try {
            return localStorage.getItem(getOnboardedKey(uid)) === '1';
          } catch {
            return false;
          }
        })();
        const remoteProf = await fetchAndEnsureRemoteProfile(uid, fallbackNick);
        if (!cancelled && remoteProf) {
          const isDone = Boolean(remoteProf.onboardingDone) || localDone;
          if (remoteProf.onboardingDone) {
            try {
              localStorage.setItem(getOnboardedKey(uid), '1');
            } catch {
              // Ignore storage errors
            }
          }
          setUser((u) => ({
            ...u,
            ...remoteProf,
            onboardingDone: isDone,
            email,
            nickname: remoteProf.nickname || fallbackNick,
          }));
          if (remoteProf.nickname) setAuthNick(remoteProf.nickname);
          if (!isDone) {
            setModal('onboarding');
          }
        } else if (!cancelled) {
          setUser((u) => ({ ...u, email }));
        }
      } else {
        setAdminStats(null);
      }

      const [remoteContent, lb] = await Promise.all([
        fetchRemoteContent(adminFlag),
        fetchRemoteLeaderboard(),
      ]);
      if (cancelled) return;
      if (remoteContent) {
        setData((prev) => ({
          ...prev,
          ...(remoteContent.subjects ? { subjects: remoteContent.subjects } : {}),
          ...(remoteContent.chapters ? { chapters: remoteContent.chapters } : {}),
          ...(remoteContent.mcqs ? { mcqs: remoteContent.mcqs } : {}),
          ...(remoteContent.flashcards ? { flashcards: remoteContent.flashcards } : {}),
          ...(remoteContent.notifications ? { notifications: remoteContent.notifications } : {}),
          ...(remoteContent.countdowns ? { countdowns: remoteContent.countdowns } : {}),
          ...(remoteContent.bugs ? { bugs: remoteContent.bugs } : {}),
          ...(remoteContent.settings ? { settings: { ...DEFAULT_SETTINGS, ...remoteContent.settings } } : {}),
        }));
      }
      if (lb) setRemoteBoard(lb);

      if (adminFlag) {
        const stats = await fetchAdminStatsRemote();
        if (!cancelled) setAdminStats(stats);
      }
      if (!cancelled) setIsSyncing(false);
    };

    sb.auth
      .getSession()
      .then(({ data: sessionData }) => {
        if (!cancelled) setAuthResolved(true);
        hydrateForSession(sessionData.session);
      })
      .catch(() => {
        if (!cancelled) setAuthResolved(true);
      });

    const { data: authListener } = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setAuthError('');
        setAuthMsg('');
        setModal('recovery');
      }
      hydrateForSession(session);
    });

    return () => {
      cancelled = true;
      authListener.subscription.unsubscribe();
    };
  }, [loadLocalUser]);

  // Refetch leaderboard when scope toggle changes
  useEffect(() => {
    if (!hydrated || !isSupabaseConfigured) return;
    refreshLeaderboard(lbScope);
  }, [lbScope, hydrated, refreshLeaderboard]);

  const addXP = useCallback(
    (amount: number, reason: string) => {
      setUser((prev) => {
        const beforeLv = getLevelInfo(prev.xp).level;
        const nextXp = prev.xp + amount;
        const afterLv = getLevelInfo(nextXp).level;
        if (afterLv > beforeLv) {
          window.setTimeout(() => {
            triggerConfetti();
            toast(`Level Up! Now Level ${afterLv}`);
          }, 320);
        }
        const streakPatch = computeLocalStreakUpdate(
          prev.streak,
          prev.freezes,
          prev.lastStudyDate,
          prev.studyDays || [],
        );
        return { ...prev, xp: nextXp, ...streakPatch };
      });
      toast(`+${amount} XP · ${reason}`);
    },
    [toast, triggerConfetti],
  );

  // Pomodoro loop
  useEffect(() => {
    if (!pomoRunning) return;
    const id = window.setInterval(() => {
      setPomoSec((s) => {
        if (s <= 1) {
          setPomoRunning(false);
          if (pomoMode === 'study') {
            recordLocalStudyMinutes(25);
            if (sessionUserId) {
              completePomodoroRemote().then((res) => {
                if (res && !res.error && typeof res.new_xp === 'number') {
                  setUser((u) => ({ ...u, xp: res.new_xp ?? u.xp, pomoDoneCount: u.pomoDoneCount + 1 }));
                  toast(`+${res.xp_awarded || 25} XP · Focus complete`);
                } else if (res?.error === 'RPC_MISSING') {
                  setUser((u) => ({ ...u, pomoDoneCount: u.pomoDoneCount + 1 }));
                  addXP(25, 'Focus complete');
                } else {
                  toast('Timer finished.');
                }
              });
            } else {
              setUser((u) => ({ ...u, pomoDoneCount: u.pomoDoneCount + 1 }));
              addXP(25, 'Focus complete');
            }
            setPomoMode('break');
            return 5 * 60;
          }
          toast('Break over — back to study!');
          setPomoMode('study');
          return 25 * 60;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomoRunning, pomoMode, addXP, toast, sessionUserId, recordLocalStudyMinutes]);

  // Timed Mini Mock Test countdown
  useEffect(() => {
    if (mockMinutes <= 0 || quizDone || mockSecLeft <= 0) return;
    const id = window.setInterval(() => {
      setMockSecLeft((s) => {
        if (s <= 1) {
          setQuizDone(true);
          toast('Time up — test submitted.');
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mockMinutes, quizDone, mockSecLeft, toast]);

  const goTab = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(NAV_ITEMS.length - 1, next));
      setSlideDir(clamped >= tabIdx ? 1 : -1);
      setTabIdx(clamped);
      mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [tabIdx],
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        if (showGlobalSearch) return setShowGlobalSearch(false);
        if (modal !== 'none' && modal !== 'onboarding') return setModal('none');
        if (showNotifs) return setShowNotifs(false);
        if (activeChapterId) return setActiveChapterId(null);
        if (showAdmin) return setShowAdmin(false);
        if (activeSubjectId) return setActiveSubjectId(null);
      }
      if (
        splashDone &&
        authResolved &&
        (isSupabaseConfigured ? Boolean(sessionUserId) : localDemoSignedIn) &&
        !activeChapterId &&
        !showAdmin &&
        modal === 'none'
      ) {
        if (e.key === 'ArrowRight') goTab(tabIdx + 1);
        if (e.key === 'ArrowLeft') goTab(tabIdx - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    modal,
    showNotifs,
    activeChapterId,
    showAdmin,
    activeSubjectId,
    tabIdx,
    goTab,
    splashDone,
    authResolved,
    sessionUserId,
    localDemoSignedIn,
    showGlobalSearch,
  ]);

  const levelInfo = useMemo(() => getLevelInfo(user.xp), [user.xp]);
  const activeTab = NAV_ITEMS[tabIdx].id;

  const isHindi = user.lang === 'hi';
  const trackLabel = `${user.selectedClass} · ${user.selectedBoard}${isSeniorClass(user.selectedClass) && user.selectedStream ? ` · ${user.selectedStream}` : ''} · ${user.selectedExam}`;

  // Track-filtered Subjects, Countdowns, Chapters, MCQs, Notifications
  const visibleSubjects = useMemo(() => {
    if (showAllTracks) return data.subjects;
    const filtered = data.subjects.filter((s) =>
      subjectMatchesTrack(s, user.selectedBoard, user.selectedClass, user.selectedStream, user.selectedExam),
    );
    return filtered.length > 0 ? filtered : data.subjects;
  }, [
    data.subjects,
    showAllTracks,
    user.selectedBoard,
    user.selectedClass,
    user.selectedStream,
    user.selectedExam,
  ]);

  const visibleCountdowns = useMemo(() => {
    const filtered = data.countdowns.filter((cd) =>
      countdownMatchesTrack(cd, user.selectedClass, user.selectedStream, user.selectedExam),
    );
    return filtered.length > 0 ? filtered : data.countdowns;
  }, [data.countdowns, user.selectedClass, user.selectedStream, user.selectedExam]);

  const visibleNotifications = useMemo(() => {
    if (showAllNotifs) return data.notifications;
    return data.notifications.filter(
      (n) =>
        (n.targetBoard === 'All' || n.targetBoard === user.selectedBoard) &&
        (n.targetClass === 'All' || n.targetClass === user.selectedClass),
    );
  }, [data.notifications, showAllNotifs, user.selectedBoard, user.selectedClass]);

  const unreadCount = useMemo(
    () => visibleNotifications.filter((n) => !n.read).length,
    [visibleNotifications],
  );

  const filteredChapters = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return data.chapters.filter((c) => {
      if (c.published === false) return false;
      if (
        !showAllTracks &&
        !chapterMatchesTrack(
          c,
          user.selectedBoard,
          user.selectedClass,
          user.selectedStream,
          user.selectedExam,
        )
      ) {
        return false;
      }
      if (activeSubjectId && c.subjectId !== activeSubjectId) return false;
      if (tagFilter !== 'All' && (c.tag || 'Standard') !== tagFilter) return false;
      if (savedOnly && !user.bookmarks.includes(c.id)) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.hiTitle.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        c.board.toLowerCase().includes(q)
      );
    });
  }, [
    data.chapters,
    showAllTracks,
    user.selectedBoard,
    user.selectedClass,
    user.selectedStream,
    user.selectedExam,
    activeSubjectId,
    tagFilter,
    savedOnly,
    searchQuery,
    user.bookmarks,
  ]);

  const activeChapter = useMemo(
    () => data.chapters.find((c) => c.id === activeChapterId) || null,
    [data.chapters, activeChapterId],
  );
  const siblingChapters = useMemo(() => {
    if (!activeChapter) return [];
    return data.chapters.filter((c) => c.subjectId === activeChapter.subjectId && c.published !== false);
  }, [data.chapters, activeChapter]);
  const activeSubject = useMemo(
    () => data.subjects.find((s) => s.id === (activeChapter?.subjectId || activeSubjectId)) || null,
    [data.subjects, activeChapter, activeSubjectId],
  );

  const resumeChapter = useMemo(() => {
    if (user.lastChapterId) {
      const found = data.chapters.find((c) => c.id === user.lastChapterId && c.published !== false);
      if (found) return found;
    }
    return data.chapters.find((c) => c.published !== false) || null;
  }, [data.chapters, user.lastChapterId]);

  const quizPool = useMemo(() => {
    let base = data.mcqs.filter((m) => m.published !== false);
    if (mistakeMode) {
      base = base.filter((m) => user.mistakeIds.includes(m.id));
      if (mistakeSubject !== 'all') base = base.filter((m) => m.subjectId === mistakeSubject);
      return base;
    }
    if (!showAllTracks) {
      const trackFiltered = base.filter(
        (m) =>
          (m.board === 'All' || m.board === user.selectedBoard) &&
          (m.classLevel === 'All' || m.classLevel === user.selectedClass),
      );
      if (trackFiltered.length > 0) base = trackFiltered;
    }
    if (tagFilter !== 'All') {
      base = base.filter((m) => (m.tag || 'Standard') === tagFilter);
    }
    return base;
  }, [
    data.mcqs,
    mistakeMode,
    mistakeSubject,
    user.mistakeIds,
    showAllTracks,
    user.selectedBoard,
    user.selectedClass,
    tagFilter,
  ]);

  const syllabusMasteredPct = useMemo(() => {
    const relevant = data.chapters.filter(
      (c) =>
        c.published !== false &&
        chapterMatchesTrack(
          c,
          user.selectedBoard,
          user.selectedClass,
          user.selectedStream,
          user.selectedExam,
        ),
    );
    const pool = relevant.length > 0 ? relevant : data.chapters;
    if (pool.length === 0) return 0;
    const mastered = pool.filter((c) => getSyllabusStatus(c.id, user) === 'mastered').length;
    return Math.round((mastered / pool.length) * 100);
  }, [data.chapters, user]);

  const leaderboard = useMemo<LeaderboardEntry[]>(() => {
    if (remoteBoard && remoteBoard.length > 0) return remoteBoard;
    const sample: LeaderboardEntry[] = [
      { nickname: 'Riya_12JEE', avatar: '🚀', cls: 'Class 12 · CBSE', xp: 490 },
      { nickname: 'Kabir_NEET', avatar: '🔬', cls: 'Class 12 · CBSE', xp: 380 },
      { nickname: 'Ananya_UP', avatar: '📚', cls: 'Class 10 · UP Board', xp: 295 },
      {
        nickname: `${user.nickname} (You)`,
        avatar: user.avatar || '🎓',
        cls: `${user.selectedClass} · ${user.selectedBoard}`,
        xp: user.xp,
        isMe: true,
      },
      { nickname: 'Devansh_9', avatar: '⚡', cls: 'Class 9 · CBSE', xp: 110 },
    ].sort((a, b) => b.xp - a.xp);
    if (lbScope === 'track') {
      return sample.filter(
        (s) => s.isMe || (s.cls.includes(user.selectedClass) && s.cls.includes(user.selectedBoard)),
      );
    }
    return sample;
  }, [remoteBoard, user.nickname, user.avatar, user.selectedClass, user.selectedBoard, user.xp, lbScope]);

  const openChapter = (chId: string) => {
    setActiveChapterId(chId);
    setUser((u) => ({ ...u, lastChapterId: chId }));
  };

  const handleAnswerMcq = useCallback(
    (mcq: McqItem, isRight: boolean, skipXp = false) => {
      recordLocalStudyMinutes(1);
      if (isRight) {
        setUser((prev) => {
          const solved = prev.solvedQuizCount + 1;
          const gotMission = !prev.missionsDone.quiz && solved >= 2;
          return {
            ...prev,
            solvedQuizCount: solved,
            mistakeIds: prev.mistakeIds.filter((id) => id !== mcq.id),
            missionsDone: { ...prev.missionsDone, quiz: prev.missionsDone.quiz || gotMission },
          };
        });
        if (!skipXp) addXP(5, 'Correct Answer');
      } else {
        setQuizShake(true);
        window.setTimeout(() => setQuizShake(false), 380);
        setUser((prev) => ({
          ...prev,
          mistakeIds: prev.mistakeIds.includes(mcq.id) ? prev.mistakeIds : [...prev.mistakeIds, mcq.id],
        }));
      }
    },
    [addXP, recordLocalStudyMinutes],
  );

  const handleSubmitMcqServer = useCallback(
    async (mcq: McqItem, selectedIndex: number) => {
      const res = await submitMcqRemote(mcq.id, selectedIndex);
      if (!res || res.error === 'AUTH_REQUIRED') {
        toast('Sign in to save MCQ progress & earn verified XP!');
        return null;
      }
      if (res.error === 'COOLDOWN') {
        toast(res.message || 'Slow down — take 2 seconds to read the question!');
        return null;
      }
      if (res.error) {
        toast('Could not grade answer right now. Try again.');
        return null;
      }
      const isCorrect = Boolean(res.is_correct);
      if (typeof res.new_xp === 'number') {
        setUser((prev) => {
          const beforeLv = getLevelInfo(prev.xp).level;
          const nextXp = res.new_xp ?? prev.xp;
          const afterLv = getLevelInfo(nextXp).level;
          if (afterLv > beforeLv) {
            window.setTimeout(() => toast(`🎉 Level Up! Now Level ${afterLv}!`), 350);
          }
          return { ...prev, xp: nextXp };
        });
      }
      handleAnswerMcq(mcq, isCorrect, true);
      if (res.xp_awarded && res.xp_awarded > 0) {
        toast(`+${res.xp_awarded} XP · Verified Correct!`);
      } else if (isCorrect) {
        toast('Correct! (XP already claimed for this MCQ)');
      }
      return {
        isCorrect,
        correctIndex: typeof res.correct_index === 'number' ? res.correct_index : selectedIndex,
        explanation: res.explanation || mcq.explanation,
      };
    },
    [handleAnswerMcq, toast],
  );

  const handlePickQuiz = async (oi: number) => {
    if (quizPicked !== null || quizGrading) return;
    const item = quizPool[quizIdx];
    if (!item) return;

    if (item.serverGraded) {
      setQuizGrading(true);
      const graded = await handleSubmitMcqServer(item, oi);
      setQuizGrading(false);
      if (!graded) return;
      setQuizGraded(graded);
      setQuizPicked(oi);
      if (graded.isCorrect) setQuizScore((s) => s + 1);
      setQuizHistory((prev) => [
        ...prev,
        {
          mcq: item,
          picked: oi,
          correctIndex: graded.correctIndex,
          isCorrect: graded.isCorrect,
          explanation: graded.explanation,
        },
      ]);
      return;
    }

    setQuizGraded(null);
    setQuizPicked(oi);
    const isRight = oi === item.correctIndex;
    if (isRight) setQuizScore((s) => s + 1);
    setQuizHistory((prev) => [
      ...prev,
      {
        mcq: item,
        picked: oi,
        correctIndex: item.correctIndex,
        isCorrect: isRight,
        explanation: item.explanation,
      },
    ]);
    handleAnswerMcq(item, isRight);
  };

  const handleNextQuiz = () => {
    setQuizPicked(null);
    setQuizGraded(null);
    if (quizIdx + 1 < quizPool.length) {
      setQuizIdx((i) => i + 1);
    } else {
      setQuizDone(true);
      if (quizPool.length > 0 && quizScore / quizPool.length >= 0.8) {
        triggerConfetti();
        if (!isSupabaseConfigured) addXP(30, '80%+ Quiz Bonus');
      }
    }
  };

  const resetQuiz = (forMistakes?: boolean, timedMin = 0) => {
    if (typeof forMistakes === 'boolean') setMistakeMode(forMistakes);
    setQuizIdx(0);
    setQuizPicked(null);
    setQuizGraded(null);
    setQuizScore(0);
    setQuizHistory([]);
    setQuizDone(false);
    setMockMinutes(timedMin);
    setMockSecLeft(timedMin * 60);
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setAuthMsg('');
    const sb = getSupabaseClient();
    if (!sb) return setAuthError('Google Sign-In requires live cloud setup.');
    setAuthBusy(true);
    const native = isNativeApp();
    const { data: oauthData, error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: native ? NATIVE_AUTH_CALLBACK : window.location.origin,
        skipBrowserRedirect: native,
      },
    });
    if (error) {
      setAuthBusy(false);
      setAuthError(
        error.message.toLowerCase().includes('provider')
          ? 'Google Sign-In is not enabled yet. Please use Email & Password.'
          : error.message,
      );
      return;
    }
    if (native && oauthData?.url) {
      const opened = await openNativeOAuthUrl(oauthData.url);
      if (!opened) window.location.href = oauthData.url;
    }
    setAuthBusy(false);
  };

  const handleToggleTerms = useCallback((next: boolean) => {
    setTermsAccepted(next);
    try {
      if (next) localStorage.setItem(TERMS_KEY, new Date().toISOString());
      else localStorage.removeItem(TERMS_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthMsg('');
    if (!termsAccepted) {
      return setAuthError('Please accept Terms & Conditions and Privacy Policy first.');
    }
    const email = authEmail.trim();
    const nickCheck = validateNickname(authNick || 'Student');
    const nick = nickCheck.valid ? nickCheck.value : 'Student';
    const sb = getSupabaseClient();

    if (!sb) {
      setUser((u) => ({ ...u, nickname: nick, email }));
      setLocalDemoSignedIn(true);
      setModal(user.onboardingDone ? 'none' : 'onboarding');
      toast(`Welcome, ${nick}!`);
      return;
    }

    if (!email) return setAuthError('Please enter your email address.');
    if (authPassword.length < 6) return setAuthError('Password must be at least 6 characters.');

    setAuthBusy(true);
    if (authMode === 'signin') {
      const { data: signInData, error } = await sb.auth.signInWithPassword({ email, password: authPassword });
      setAuthBusy(false);
      if (error) return setAuthError(error.message);
      const verifiedEmail = signInData.user?.email || email;
      setSessionEmail(verifiedEmail);
      setAuthPassword('');
      toast('Signed in successfully!');
      setModal('none');
      return;
    }

    if (!nickCheck.valid) {
      setAuthBusy(false);
      return setAuthError(nickCheck.error || 'Choose a valid nickname');
    }
    const { data: signUpData, error } = await sb.auth.signUp({
      email,
      password: authPassword,
      options: { data: { nickname: nick } },
    });
    setAuthBusy(false);
    if (error) return setAuthError(error.message);
    if (signUpData.session?.user?.email) {
      setSessionEmail(signUpData.session.user.email);
      setUser((u) => ({ ...u, email: signUpData.session?.user?.email || email, nickname: nick }));
      setAuthPassword('');
      toast('Account created! Complete your quick track setup.');
      setModal('onboarding');
    } else {
      setAuthPassword('');
      setAuthMsg('Account created! Please check your email inbox to confirm, then sign in.');
    }
  };

  const handleForgotPassword = async () => {
    setAuthError('');
    setAuthMsg('');
    const sb = getSupabaseClient();
    const email = authEmail.trim();
    if (!sb) return;
    if (!email) return setAuthError('Enter your email address first.');
    setAuthBusy(true);
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    setAuthBusy(false);
    if (error) return setAuthError(error.message);
    setAuthMsg('Password reset link sent! Check your email inbox.');
  };

  const handleResendVerification = async () => {
    setAuthError('');
    setAuthMsg('');
    const sb = getSupabaseClient();
    const email = authEmail.trim();
    if (!sb || !email) return setAuthError('Enter your email address first.');
    setAuthBusy(true);
    const { error } = await sb.auth.resend({ type: 'signup', email });
    setAuthBusy(false);
    if (error) return setAuthError(error.message);
    setAuthMsg('Verification email resent! Check inbox & spam.');
  };

  const handleChangePassword = async (newPass: string): Promise<string | null> => {
    const sb = getSupabaseClient();
    if (!sb) return 'Password change requires cloud login.';
    const { error } = await sb.auth.updateUser({ password: newPass });
    return error ? error.message : null;
  };

  const handleUpdateRecoveryPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (recoveryPassword.length < 6) return setAuthError('New password must be at least 6 characters.');
    setAuthBusy(true);
    const err = await handleChangePassword(recoveryPassword);
    setAuthBusy(false);
    if (err) return setAuthError(err);
    setRecoveryPassword('');
    setModal('none');
    toast('Password updated successfully!');
  };

  const handleSignOut = async () => {
    const sb = getSupabaseClient();
    if (sb) await sb.auth.signOut();
    setSessionUserId(null);
    setSessionEmail('');
    setLocalDemoSignedIn(false);
    setTermsAccepted(false);
    try {
      localStorage.removeItem(TERMS_KEY);
    } catch {
      // Ignore storage errors
    }
    setIsAdminVerified(false);
    setAdminStats(null);
    setShowAdmin(false);
    loadLocalUser(null);
    setAuthPassword('');
    toast('Signed out');
    setModal('none');
  };

  const handleDeleteAccountConfirmed = async () => {
    setDeleteBusy(true);
    const uid = sessionUserId;
    if (uid && isSupabaseConfigured) {
      const res = await deleteMyAccountRemote();
      if (!res.ok) {
        setDeleteBusy(false);
        return toast('Could not delete account right now. Please try again later.');
      }
      const sb = getSupabaseClient();
      if (sb) await sb.auth.signOut();
    }
    try {
      localStorage.removeItem(getUserKey(uid));
      localStorage.removeItem(getOnboardedKey(uid));
      localStorage.removeItem(TERMS_KEY);
      localStorage.removeItem(DATA_KEY);
    } catch {
      // Ignore storage errors
    }
    setSessionUserId(null);
    setSessionEmail('');
    setLocalDemoSignedIn(false);
    setTermsAccepted(false);
    setIsAdminVerified(false);
    setAdminStats(null);
    setShowAdmin(false);
    setUser(DEFAULT_USER);
    setData(DEFAULT_DATA);
    setDeleteBusy(false);
    setModal('none');
    toast(uid ? 'Account and all data permanently deleted.' : 'All local data reset.');
  };

  const handleSubmitBug = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bugText.trim()) return;
    const newBug = {
      id: `b-${Date.now()}`,
      message: bugText.trim(),
      pageHint: reportTargetMcq ? 'MCQ Quiz' : NAV_ITEMS[tabIdx].en,
      time: 'Just now',
      resolved: false,
      reportType: (reportTargetMcq ? 'question' : 'bug') as 'question' | 'bug',
      targetId: reportTargetMcq?.id,
    };
    setData((d) => ({ ...d, bugs: [newBug, ...d.bugs] }));
    if (isSupabaseConfigured) {
      const err = await insertBugReportRemote(newBug, sessionUserId);
      if (err) toast(`Saved locally (${err})`);
      else toast(reportTargetMcq ? 'Question flagged for Admin review!' : 'Report sent to Admin!');
    } else {
      toast(reportTargetMcq ? 'Question flagged!' : 'Bug report sent!');
    }
    setBugText('');
    setReportTargetMcq(null);
    setModal('none');
  };

  const handleRequestChapter = async (message: string) => {
    const req = {
      id: `req-${Date.now()}`,
      message,
      pageHint: 'Study Hub',
      time: 'Just now',
      resolved: false,
      reportType: 'chapter_request' as const,
    };
    setData((d) => ({ ...d, bugs: [req, ...d.bugs] }));
    if (isSupabaseConfigured) await insertBugReportRemote(req, sessionUserId);
    toast('Chapter request sent to Admin! 🙏');
  };

  const handleEnableReminders = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return toast('Reminders are not supported on this browser.');
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      toast('Daily study reminders enabled! 🔔');
      new Notification('StudySphere Ready!', {
        body: 'Keep your daily streak alive with 1 quick quiz or formula card.',
        icon: '/icons/icon-192.png',
      });
    } else {
      toast('Notification permission denied in browser settings.');
    }
  };

  const handleExportBackup = () => {
    downloadTextFile('studysphere_backup.json', JSON.stringify({ user, data }, null, 2), 'application/json');
    toast('JSON backup downloaded!');
  };

  const handleImportBackup = (partial: Partial<AppData>) => {
    setData((prev) => ({
      ...prev,
      ...(partial.subjects ? { subjects: partial.subjects } : {}),
      ...(partial.chapters ? { chapters: partial.chapters } : {}),
      ...(partial.mcqs ? { mcqs: partial.mcqs } : {}),
      ...(partial.flashcards ? { flashcards: partial.flashcards } : {}),
      ...(partial.notifications ? { notifications: partial.notifications } : {}),
      ...(partial.countdowns ? { countdowns: partial.countdowns } : {}),
      ...(partial.settings ? { settings: { ...DEFAULT_SETTINGS, ...partial.settings } } : {}),
    }));
    toast('Backup restored! Click edit/save on items to sync to cloud.');
  };

  const pomoTotal = (pomoMode === 'study' ? 25 : 5) * 60;
  const pomoDash = 263.89 * (1 - pomoSec / pomoTotal);
  const mm = String(Math.floor(pomoSec / 60)).padStart(2, '0');
  const ss = String(pomoSec % 60).padStart(2, '0');
  const flashCard = data.flashcards[flashIdx % Math.max(1, data.flashcards.length)];

  const openShareStreak = () => {
    setSharePayload({
      title: 'Share Your Streak',
      badge: `🔥 ${user.streak} Day Streak`,
      text: `I'm on a ${user.streak}-day study streak on StudySphere (${user.xp} XP · Level ${levelInfo.level}) preparing for ${trackLabel}! 🚀`,
    });
    setModal('share');
  };

  const openShareScore = () => {
    const pct = Math.round((quizScore / Math.max(1, quizPool.length)) * 100);
    setSharePayload({
      title: 'Share Quiz Score',
      badge: `🏆 ${quizScore}/${quizPool.length} (${pct}%)`,
      text: `I just scored ${quizScore}/${quizPool.length} (${pct}%) on StudySphere Quiz (${trackLabel})! Can you beat my score? 🎯`,
    });
    setModal('share');
  };

  const showSplash = !splashDone || !authResolved;
  const needsAuthGate = isSupabaseConfigured ? !sessionUserId : !localDemoSignedIn;

  return (
    <div
      data-lang={user.lang}
      className="fixed inset-0 flex overflow-hidden"
      style={{ background: 'var(--bg-base)' }}
    >
      {/* Smooth App Logo Splash Intro + Mandatory Auth Gate */}
      <AnimatePresence>
        {showSplash && <SplashScreen key="studysphere-splash" />}
        {!showSplash && needsAuthGate && (
          <AuthGate
            key="studysphere-auth-gate"
            isSupabaseConfigured={isSupabaseConfigured}
            authMode={authMode}
            setAuthMode={setAuthMode}
            authNick={authNick}
            setAuthNick={setAuthNick}
            authEmail={authEmail}
            setAuthEmail={setAuthEmail}
            authPassword={authPassword}
            setAuthPassword={setAuthPassword}
            showPassword={showPassword}
            setShowPassword={setShowPassword}
            authBusy={authBusy}
            authError={authError}
            authMsg={authMsg}
            termsAccepted={termsAccepted}
            onToggleTerms={handleToggleTerms}
            onClearMessages={() => {
              setAuthError('');
              setAuthMsg('');
            }}
            onGoogleSignIn={handleGoogleSignIn}
            onEmailAuth={handleEmailAuth}
            onForgotPassword={handleForgotPassword}
            onResendVerification={handleResendVerification}
          />
        )}
      </AnimatePresence>

      {/* Subtle Celebration Confetti Burst */}
      {confettiBurst > 0 && (
        <div key={confettiBurst} className="fixed inset-0 pointer-events-none z-[95]" aria-hidden="true">
          {[
            { left: '12%', color: '#0ea5e9', delay: '0s' },
            { left: '24%', color: '#10b981', delay: '0.08s' },
            { left: '36%', color: '#f59e0b', delay: '0.14s' },
            { left: '48%', color: '#6366f1', delay: '0.04s' },
            { left: '58%', color: '#ec4899', delay: '0.12s' },
            { left: '70%', color: '#14b8a6', delay: '0.06s' },
            { left: '82%', color: '#f97316', delay: '0.16s' },
            { left: '90%', color: '#0284c7', delay: '0.1s' },
          ].map((c, idx) => (
            <span
              key={idx}
              className="confetti-piece"
              style={{ left: c.left, background: c.color, animationDelay: c.delay }}
            />
          ))}
        </div>
      )}

      {/* GPU-Safe Aurora Orbs */}
      <div className="orb-layer">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
        <div className="orb orb-4" />
      </div>

      {/* Floating Toasts + PWA Update Toast */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[90] flex flex-col gap-2 items-center">
        {swWaiting && (
          <button
            onClick={() => {
              swWaiting.postMessage({ type: 'SKIP_WAITING' });
              window.location.reload();
            }}
            className="primary-btn rounded-full px-4 py-2 text-[12px] font-bold shadow-xl pointer-events-auto"
          >
            New update available · Tap to Refresh
          </button>
        )}
        <div className="flex flex-col gap-2 items-center pointer-events-none">
          <AnimatePresence>
            {toasts.map((t) => (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: -14, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.94 }}
                className="glass-strong rounded-full px-4 py-2 text-[12.5px] font-bold"
              >
                {t.msg}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Desktop / Tablet Sidebar */}
      <aside className="hidden md:flex flex-col w-[228px] shrink-0 relative z-20 m-3.5 mr-0 rounded-[26px] glass p-4">
        <div
          className="flex items-center gap-3 px-2 pb-4 mb-3 border-b"
          style={{ borderColor: 'var(--glass-border)' }}
        >
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg shrink-0"
            style={{ background: 'var(--accent-grad)' }}
          >
            <Layers className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-[15.5px] tracking-tight truncate">StudySphere</div>
            <div className="text-[11px] font-medium truncate" style={{ color: 'var(--text-dim)' }}>
              Class 9–12
            </div>
          </div>
        </div>

        <nav className="flex flex-col gap-1 flex-1">
          {NAV_ITEMS.map((item, i) => {
            const Icon = item.icon;
            const active = i === tabIdx;
            return (
              <button
                key={item.id}
                onClick={() => goTab(i)}
                className="relative flex items-center gap-3 px-3.5 min-h-[44px] rounded-2xl text-[13.5px] font-semibold text-left cursor-pointer transition-colors"
                style={{ color: active ? 'var(--text-main)' : 'var(--text-sub)' }}
              >
                {active && (
                  <motion.span
                    layoutId="sideNavPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-2xl"
                    style={{
                      background: 'var(--pill-active)',
                      border: '1px solid var(--pill-active-border)',
                    }}
                  />
                )}
                <Icon className="w-[18px] h-[18px] relative z-10" />
                <span className="relative z-10">{isHindi ? item.hi : item.en}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-3 mt-3 border-t space-y-2.5" style={{ borderColor: 'var(--glass-border)' }}>
          {canSeeAdmin && (
            <button
              onClick={() => {
                setShowAdmin(true);
                if (isSupabaseConfigured) refreshAdminStats();
              }}
              className="glass-btn w-full flex items-center gap-2.5 px-3.5 min-h-[42px] rounded-2xl text-[13px] font-semibold"
            >
              <Shield className="w-[17px] h-[17px]" style={{ color: 'var(--accent-2)' }} />
              <span>{isHindi ? 'एडमिन पैनल' : 'Admin Panel'}</span>
            </button>
          )}
          <div
            className="rounded-2xl p-3"
            style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
          >
            <div className="flex justify-between text-[11px] font-bold mb-1">
              <span>Lv {levelInfo.level}</span>
              <span style={{ color: 'var(--accent-2)' }}>{user.xp} XP</span>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden bg-slate-400/20">
              <div className="xp-fill h-full rounded-full" style={{ width: `${levelInfo.pct}%` }} />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col relative z-10 min-w-0 p-2.5 sm:p-3.5">
        {/* Admin-controlled Notice / Maintenance Banner */}
        {data.settings.bannerEnabled && data.settings.bannerText && (
          <div
            className="rounded-2xl px-4 py-2 mb-2 text-[12.5px] font-semibold text-center shrink-0"
            style={{
              background:
                data.settings.bannerType === 'warning'
                  ? 'rgba(245,158,11,0.2)'
                  : data.settings.bannerType === 'success'
                    ? 'rgba(16,185,129,0.2)'
                    : 'rgba(14,165,233,0.18)',
              border: '1px solid var(--glass-border)',
            }}
          >
            {data.settings.bannerText}
          </div>
        )}

        {/* Top Bar */}
        <header className="glass rounded-[22px] px-3 py-2 mb-2 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className="md:hidden w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0"
              style={{ background: 'var(--accent-grad)' }}
            >
              <Layers className="w-4 h-4" />
            </div>
            <button
              onClick={() => setModal('quickTrack')}
              className="glass-btn rounded-full px-3 min-h-[38px] text-[12px] font-semibold flex items-center gap-1.5 truncate max-w-[230px] sm:max-w-[330px]"
            >
              <span>{user.avatar || '🎓'}</span>
              <span className="truncate">
                {formatShortTrack(user.selectedClass, user.selectedBoard, user.selectedStream)}
              </span>
              <ChevronDown className="w-3.5 h-3.5 opacity-60 shrink-0" />
            </button>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowGlobalSearch(true)}
              className="glass-btn rounded-full w-9 h-9 flex items-center justify-center"
              aria-label="Global search"
              title="Search chapters, formulas & MCQs"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              onClick={() => setUser((u) => ({ ...u, lang: u.lang === 'en' ? 'hi' : 'en' }))}
              className="glass-btn rounded-full px-2.5 min-h-[38px] text-[11.5px] font-bold"
            >
              {isHindi ? 'EN' : 'हिं'}
            </button>
            <button
              onClick={() => setUser((u) => ({ ...u, theme: u.theme === 'dark' ? 'light' : 'dark' }))}
              className="glass-btn rounded-full w-9 h-9 flex items-center justify-center"
              aria-label="Toggle theme"
            >
              {user.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setShowNotifs(true)}
              className="glass-btn rounded-full w-9 h-9 flex items-center justify-center relative"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[9.5px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Swipe indicator */}
        <div
          className="flex items-center justify-between px-1.5 mb-2 text-[11px] shrink-0"
          style={{ color: 'var(--text-dim)' }}
        >
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => goTab((tabIdx + 3) % 4)}
              className="glass-btn w-7 h-7 rounded-full flex items-center justify-center"
              aria-label="Previous tab"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-semibold px-1" style={{ color: 'var(--text-sub)' }}>
              {isHindi ? NAV_ITEMS[tabIdx].hi : NAV_ITEMS[tabIdx].en}
            </span>
            <button
              onClick={() => goTab((tabIdx + 1) % 4)}
              className="glass-btn w-7 h-7 rounded-full flex items-center justify-center"
              aria-label="Next tab"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1">
            {NAV_ITEMS.map((it, i) => (
              <button
                key={it.id}
                onClick={() => goTab(i)}
                className="h-1.5 rounded-full transition-all duration-300 border-0 cursor-pointer"
                style={{
                  width: i === tabIdx ? 18 : 6,
                  background: i === tabIdx ? 'var(--accent-1)' : 'rgba(148,163,184,0.42)',
                }}
                aria-label={it.en}
              />
            ))}
          </div>
        </div>

        {/* Skeleton Loading Bar while cloud syncs */}
        {isSyncing && (
          <div className="grid grid-cols-3 gap-2 mb-2 shrink-0">
            <div className="h-2 rounded-full skeleton-shimmer" />
            <div className="h-2 rounded-full skeleton-shimmer" />
            <div className="h-2 rounded-full skeleton-shimmer" />
          </div>
        )}

        {/* Main Swipeable Viewport */}
        <div
          ref={mainScrollRef}
          className="scroll-pane scroll-fade flex-1 pb-28 md:pb-6"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('input,textarea,select,button,a')) return;
            swipeStart.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={(e) => {
            if (!swipeStart.current) return;
            const dx = e.clientX - swipeStart.current.x;
            const dy = e.clientY - swipeStart.current.y;
            swipeStart.current = null;
            if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.25) {
              if (dx < 0 && tabIdx < 3) goTab(tabIdx + 1);
              if (dx > 0 && tabIdx > 0) goTab(tabIdx - 1);
            }
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: slideDir * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: slideDir * -20 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-5xl mx-auto space-y-4 px-0.5 py-1"
            >
              {/* ================= HOME ================= */}
              {activeTab === 'home' && (
                <>
                  {/* Hero Card */}
                  <div className="glass rounded-[26px] p-4 sm:p-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <span
                            className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                            style={{
                              background: 'var(--pill-active)',
                              border: '1px solid var(--pill-active-border)',
                              color: 'var(--accent-1)',
                            }}
                          >
                            {trackLabel}
                          </span>
                          <button
                            onClick={openShareStreak}
                            className="text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 cursor-pointer tabular-nums"
                            style={{
                              background: 'rgba(245,158,11,0.14)',
                              color: 'var(--accent-3)',
                              border: '1px solid rgba(245,158,11,0.32)',
                            }}
                          >
                            <Flame className="w-3 h-3" />
                            {user.streak}d <Share2 className="w-3 h-3" />
                          </button>
                        </div>
                        <h1 className="text-xl sm:text-2xl font-bold">
                          {isHindi ? `नमस्ते, ${user.nickname}` : `Namaste, ${user.nickname}`}
                        </h1>
                        <p className="text-[13px] mt-0.5 tabular-nums" style={{ color: 'var(--text-sub)' }}>
                          {isHindi
                            ? `सिलेबस पूर्ण: ${syllabusMasteredPct}%`
                            : `Syllabus progress: ${syllabusMasteredPct}%`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="glass-tile rounded-2xl px-4 py-2 text-center min-w-[82px]">
                          <div className="text-[11px] font-semibold" style={{ color: 'var(--text-dim)' }}>
                            {isHindi ? 'लेवल' : 'Level'}
                          </div>
                          <div
                            className="text-xl font-extrabold tabular-nums"
                            style={{ color: 'var(--accent-1)' }}
                          >
                            {levelInfo.level}
                          </div>
                        </div>
                        <div className="glass-tile rounded-2xl px-4 py-2 text-center min-w-[92px]">
                          <div className="text-[11px] font-semibold" style={{ color: 'var(--text-dim)' }}>
                            {isHindi ? 'कुल XP' : 'XP'}
                          </div>
                          <div
                            className="text-xl font-extrabold tabular-nums"
                            style={{ color: 'var(--accent-2)' }}
                          >
                            {user.xp}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3.5 pt-3 border-t" style={{ borderColor: 'var(--glass-border)' }}>
                      <div className="flex justify-between text-[12px] mb-1.5">
                        <span className="font-semibold" style={{ color: 'var(--text-sub)' }}>
                          {levelInfo.title}
                        </span>
                        <span className="font-bold tabular-nums">
                          {levelInfo.into} / 100 XP → Lv {levelInfo.level + 1}
                        </span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden bg-slate-400/20">
                        <div className="xp-fill h-full rounded-full" style={{ width: `${levelInfo.pct}%` }} />
                      </div>
                    </div>
                  </div>

                  {/* Continue Where You Left Off Card */}
                  {resumeChapter && (
                    <button
                      onClick={() => openChapter(resumeChapter.id)}
                      className="w-full glass-tile rounded-[22px] p-4 flex items-center justify-between gap-3 text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0"
                          style={{ background: 'var(--accent-grad)' }}
                        >
                          <Play className="w-5 h-5 ml-0.5" />
                        </div>
                        <div className="min-w-0">
                          <div
                            className="text-[10.5px] font-bold uppercase"
                            style={{ color: 'var(--accent-1)' }}
                          >
                            {isHindi ? 'जहाँ छोड़ा था वहाँ से जारी रखें' : 'Continue Learning'}
                          </div>
                          <div className="font-bold text-[14.5px] truncate">
                            {isHindi ? resumeChapter.hiTitle : resumeChapter.title}
                          </div>
                          <div className="text-[11px]" style={{ color: 'var(--text-dim)' }}>
                            {resumeChapter.num} · {resumeChapter.classLevel} · {resumeChapter.duration}
                          </div>
                        </div>
                      </div>
                      <span className="primary-btn rounded-full px-3.5 py-1.5 text-[12px] font-bold shrink-0">
                        Resume →
                      </span>
                    </button>
                  )}

                  {/* Filtered Exam Countdowns */}
                  <div
                    className={`grid grid-cols-1 gap-3 ${visibleCountdowns.length >= 3 ? 'sm:grid-cols-3' : visibleCountdowns.length === 2 ? 'sm:grid-cols-2' : ''}`}
                  >
                    {visibleCountdowns.map((cd) => (
                      <div
                        key={cd.id}
                        className="glass-tile rounded-[20px] px-4 py-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div
                            className="text-[11px] font-semibold flex items-center gap-1"
                            style={{ color: 'var(--text-dim)' }}
                          >
                            <CalendarClock className="w-3.5 h-3.5" style={{ color: 'var(--accent-3)' }} />
                            <span className="truncate">{cd.label}</span>
                          </div>
                          <div
                            className="text-[11.5px] font-mono mt-0.5"
                            style={{ color: 'var(--text-sub)' }}
                          >
                            {cd.targetDate}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div
                            className="text-xl font-extrabold font-mono"
                            style={{ color: 'var(--accent-1)' }}
                          >
                            {daysUntil(cd.targetDate)}
                          </div>
                          <div className="text-[10.5px] font-semibold" style={{ color: 'var(--text-dim)' }}>
                            days left
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Weekly Streak Dots + Chart + Pomodoro */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <WeeklyChart
                      studyDays={user.studyDays}
                      weeklyMinutes={user.weeklyMinutes}
                      streak={user.streak}
                      dailyGoalMin={user.dailyGoalMin || 30}
                      onChangeGoal={(mins) => {
                        setUser((u) => ({ ...u, dailyGoalMin: mins }));
                        toast(`Daily goal set to ${mins} min!`);
                      }}
                      isHindi={isHindi}
                    />

                    {/* Pomodoro Focus Timer */}
                    <div className="glass rounded-[24px] p-4 flex flex-col justify-between gap-3">
                      <div className="flex items-center justify-between">
                        <h2 className="font-bold text-[15px]">
                          {isHindi ? 'फोकस टाइमर (+25 XP)' : 'Focus Timer (+25 XP)'}
                        </h2>
                        <div className="flex gap-1">
                          {(['study', 'break'] as const).map((m) => (
                            <button
                              key={m}
                              onClick={() => {
                                setPomoRunning(false);
                                setPomoMode(m);
                                setPomoSec((m === 'study' ? 25 : 5) * 60);
                              }}
                              className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-bold"
                              style={
                                pomoMode === m
                                  ? {
                                      background: 'var(--pill-active)',
                                      borderColor: 'var(--pill-active-border)',
                                    }
                                  : undefined
                              }
                            >
                              {m === 'study' ? '25m' : '5m'}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="relative w-24 h-24 shrink-0">
                          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                            <circle
                              cx="50"
                              cy="50"
                              r="42"
                              fill="none"
                              stroke="rgba(148,163,184,0.25)"
                              strokeWidth="8"
                            />
                            <circle
                              cx="50"
                              cy="50"
                              r="42"
                              fill="none"
                              stroke="url(#pomoGrad)"
                              strokeWidth="8"
                              strokeLinecap="round"
                              strokeDasharray="263.89"
                              strokeDashoffset={pomoDash}
                            />
                            <defs>
                              <linearGradient id="pomoGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                                <stop offset="0%" stopColor="#0ea5e9" />
                                <stop offset="100%" stopColor="#10b981" />
                              </linearGradient>
                            </defs>
                          </svg>
                          <div className="absolute inset-0 flex items-center justify-center font-mono font-extrabold text-[17px]">
                            {mm}:{ss}
                          </div>
                        </div>
                        <div className="flex-1 space-y-2">
                          <div className="text-[12.5px]" style={{ color: 'var(--text-sub)' }}>
                            {pomoRunning
                              ? 'Deep focus mode active — stay off distractions!'
                              : 'Ready for a distraction-free study block.'}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              onClick={() => {
                                setPomoRunning((r) => {
                                  const next = !r;
                                  if (next && pomoMode === 'study' && sessionUserId) {
                                    startActivityRemote('pomodoro', 'active').catch(() => {});
                                  }
                                  return next;
                                });
                              }}
                              className="primary-btn rounded-full px-4 min-h-[40px] text-[12px] font-bold"
                            >
                              {pomoRunning ? 'Pause' : 'Start'}
                            </button>
                            <button
                              onClick={() => {
                                setPomoRunning(false);
                                setPomoSec((pomoMode === 'study' ? 25 : 5) * 60);
                              }}
                              className="glass-btn rounded-full px-3 min-h-[40px] text-[12px] font-semibold"
                            >
                              Reset
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Quick Tools */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      onClick={() => {
                        setFlashFlipped(false);
                        setModal('flash');
                      }}
                      className="glass-tile rounded-[22px] p-4 flex items-center gap-3.5 text-left"
                    >
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                        style={{ background: 'rgba(245,158,11,0.16)', color: 'var(--accent-3)' }}
                      >
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-[14.5px]">Formula Flashcards</div>
                        <div className="text-[12px] tabular-nums" style={{ color: 'var(--text-dim)' }}>
                          {data.flashcards.length} cards
                        </div>
                      </div>
                    </button>
                    <button
                      onClick={() => {
                        resetQuiz(true);
                        goTab(2);
                      }}
                      className="glass-tile rounded-[22px] p-4 flex items-center gap-3.5 text-left"
                    >
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                        style={{ background: 'rgba(225,29,72,0.12)', color: 'var(--accent-danger)' }}
                      >
                        <BookMarked className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-[14.5px]">Mistake Book</div>
                        <div className="text-[12px] tabular-nums" style={{ color: 'var(--text-dim)' }}>
                          {user.mistakeIds.length} saved to revise
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* Track-Filtered Subjects */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <h2 className="font-bold text-[16px]">{isHindi ? 'आपके विषय' : 'Your Subjects'}</h2>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setShowAllTracks((v) => !v)}
                          className="glass-btn rounded-full px-3 py-1 text-[11.5px] font-semibold"
                        >
                          {showAllTracks ? 'My Track' : 'Show All'}
                        </button>
                        <button
                          onClick={() => goTab(1)}
                          className="text-[12px] font-semibold cursor-pointer bg-transparent border-0"
                          style={{ color: 'var(--accent-1)' }}
                        >
                          {isHindi ? 'सभी देखें →' : 'See all →'}
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {visibleSubjects.map((s) => {
                        const cnt = data.chapters.filter(
                          (c) =>
                            c.subjectId === s.id &&
                            c.published !== false &&
                            (showAllTracks ||
                              chapterMatchesTrack(
                                c,
                                user.selectedBoard,
                                user.selectedClass,
                                user.selectedStream,
                                user.selectedExam,
                              )),
                        ).length;
                        return (
                          <button
                            key={s.id}
                            onClick={() => {
                              setActiveSubjectId(s.id);
                              goTab(1);
                            }}
                            className="glass-tile rounded-[22px] p-4 text-left"
                          >
                            <div
                              className="w-10 h-10 rounded-2xl flex items-center justify-center text-white mb-2.5 shadow-sm"
                              style={{ background: s.grad }}
                            >
                              <SubjectIcon subjectId={s.id} className="w-5 h-5" />
                            </div>
                            <div className="font-bold text-[14px] truncate">
                              {isHindi ? s.hiName : s.name}
                            </div>
                            <div
                              className="text-[11.5px] truncate tabular-nums"
                              style={{ color: 'var(--text-dim)' }}
                            >
                              {cnt} {cnt === 1 ? 'chapter' : 'chapters'}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Leaderboard */}
                  <div className="glass rounded-[24px] p-4 sm:p-5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-bold text-[15.5px] flex items-center gap-2">
                        <Trophy className="w-4 h-4" style={{ color: 'var(--accent-3)' }} />
                        {isHindi ? 'लीडरबोर्ड' : 'Leaderboard'}
                      </h2>
                      <div className="flex gap-1">
                        {(['all', 'track'] as const).map((sc) => (
                          <button
                            key={sc}
                            onClick={() => setLbScope(sc)}
                            className="glass-btn rounded-full px-3 py-1 text-[11px] font-bold"
                            style={
                              lbScope === sc
                                ? { background: 'var(--pill-active)', borderColor: 'var(--accent-1)' }
                                : undefined
                            }
                          >
                            {sc === 'all' ? 'All India' : 'My Track'}
                          </button>
                        ))}
                      </div>
                    </div>
                    {leaderboard.slice(0, 8).map((u, idx) => (
                      <div
                        key={`${u.nickname}-${idx}`}
                        className="rounded-2xl px-3.5 py-2 flex items-center justify-between gap-3"
                        style={{
                          background: u.isMe ? 'var(--pill-active)' : 'var(--glass-soft)',
                          border: `1px solid ${u.isMe ? 'var(--pill-active-border)' : 'var(--glass-border)'}`,
                        }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono font-extrabold text-[13px] w-6 text-center">
                            {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                          </span>
                          <span className="text-lg shrink-0">{u.avatar || '🎓'}</span>
                          <div className="min-w-0">
                            <div className="text-[13px] font-bold truncate">{u.nickname}</div>
                            <div className="text-[11px] truncate" style={{ color: 'var(--text-dim)' }}>
                              {u.cls}
                            </div>
                          </div>
                        </div>
                        <span
                          className="font-mono font-bold text-[12.5px] shrink-0"
                          style={{ color: 'var(--accent-2)' }}
                        >
                          {u.xp} XP
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* ================= STUDY HUB ================= */}
              {activeTab === 'study' && (
                <>
                  <div className="glass rounded-[24px] p-3.5 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <div className="relative flex-1 min-w-0">
                        <Search
                          className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
                          style={{ color: 'var(--text-dim)' }}
                        />
                        <input
                          value={searchQuery}
                          onChange={(e) => {
                            setSearchQuery(e.target.value);
                            setChapterLimit(PAGE_SIZE);
                          }}
                          placeholder={
                            isHindi ? 'चैप्टर या नोट्स खोजें...' : 'Search chapters, notes, formulas...'
                          }
                          className="glass-input w-full rounded-full pl-10 pr-4 min-h-[42px] text-[13px]"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5 shrink-0">
                        <button
                          onClick={() => setShowAllTracks((v) => !v)}
                          className="glass-btn rounded-full px-3 min-h-[40px] text-[11.5px] font-semibold"
                          style={
                            showAllTracks
                              ? { background: 'var(--pill-active)', borderColor: 'var(--accent-1)' }
                              : undefined
                          }
                        >
                          {showAllTracks ? 'All Tracks' : 'My Track'}
                        </button>
                        <button
                          onClick={() => setSavedOnly((v) => !v)}
                          className="glass-btn rounded-full px-3 min-h-[40px] text-[11.5px] font-semibold flex items-center gap-1"
                          style={
                            savedOnly
                              ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                              : undefined
                          }
                        >
                          <Bookmark className="w-3.5 h-3.5" />
                          Saved
                        </button>
                      </div>
                    </div>

                    {/* Tag Filter Chips */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['All', ...CONTENT_TAGS] as const).map((tg) => (
                        <button
                          key={tg}
                          onClick={() => setTagFilter(tg)}
                          className="glass-btn rounded-full px-3 py-1 text-[11px] font-bold"
                          style={
                            tagFilter === tg
                              ? { background: 'var(--pill-active)', borderColor: 'var(--accent-1)' }
                              : undefined
                          }
                        >
                          {tg}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Subject Cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {visibleSubjects.map((s) => {
                      const active = activeSubjectId === s.id;
                      return (
                        <button
                          key={s.id}
                          onClick={() => {
                            setActiveSubjectId(active ? null : s.id);
                            setChapterLimit(PAGE_SIZE);
                          }}
                          className="glass-tile rounded-[22px] p-3.5 text-left flex items-center gap-3"
                          style={active ? { borderColor: 'var(--pill-active-border)' } : undefined}
                        >
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-lg text-white shrink-0"
                            style={{ background: s.grad }}
                          >
                            <SubjectIcon subjectId={s.id} className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-[14px] truncate">
                              {isHindi ? s.hiName : s.name}
                            </div>
                            <div className="text-[11px] truncate" style={{ color: 'var(--text-dim)' }}>
                              {(() => {
                                const cnt = data.chapters.filter(
                                  (c) =>
                                    c.subjectId === s.id &&
                                    c.published !== false &&
                                    (showAllTracks ||
                                      chapterMatchesTrack(
                                        c,
                                        user.selectedBoard,
                                        user.selectedClass,
                                        user.selectedStream,
                                        user.selectedExam,
                                      )),
                                ).length;
                                return `${cnt} ${cnt === 1 ? 'chapter' : 'chapters'}`;
                              })()}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Chapters Grid + Syllabus Tracker + Empty State + Pagination */}
                  <div className="glass rounded-[24px] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-bold text-[15px]">
                        {activeSubject
                          ? `${activeSubject.icon} ${isHindi ? activeSubject.hiName : activeSubject.name}`
                          : isHindi
                            ? 'चैप्टर एवं स्टडी मटीरियल'
                            : 'Chapters & Study Material'}{' '}
                        ({filteredChapters.length})
                      </h2>
                      <div className="flex gap-1.5">
                        {activeSubjectId && (
                          <button
                            onClick={() => setActiveSubjectId(null)}
                            className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-semibold"
                          >
                            Clear subject
                          </button>
                        )}
                        <button
                          onClick={() => setModal('chapterReq')}
                          className="glass-btn rounded-full px-3 py-1 text-[11px] font-bold"
                          style={{ color: 'var(--accent-1)' }}
                        >
                          + Request Chapter
                        </button>
                      </div>
                    </div>

                    {filteredChapters.length === 0 ? (
                      <div className="py-8 text-center space-y-3">
                        <div className="text-3xl">📭</div>
                        <div className="font-bold text-[15px]">No chapters found for this filter yet!</div>
                        <p className="text-[12.5px] max-w-sm mx-auto" style={{ color: 'var(--text-sub)' }}>
                          We add new UP Board, CBSE, PCM, PCB, Commerce &amp; Arts chapters regularly.
                        </p>
                        <div className="flex flex-wrap justify-center gap-2">
                          <button
                            onClick={() => {
                              setShowAllTracks(true);
                              setTagFilter('All');
                              setActiveSubjectId(null);
                              setSavedOnly(false);
                              setSearchQuery('');
                            }}
                            className="glass-btn rounded-full px-4 py-2 text-[12px] font-bold"
                          >
                            Show All Chapters
                          </button>
                          <button
                            onClick={() => setModal('chapterReq')}
                            className="primary-btn rounded-full px-4 py-2 text-[12px] font-bold"
                          >
                            Request This Chapter
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {filteredChapters.slice(0, chapterLimit).map((ch) => {
                            const subj = data.subjects.find((s) => s.id === ch.subjectId);
                            const status = getSyllabusStatus(ch.id, user);
                            const statusLabel =
                              status === 'mastered'
                                ? 'Mastered ✓'
                                : status === 'reading'
                                  ? 'Reading'
                                  : 'Not Started';
                            const statusColor =
                              status === 'mastered'
                                ? 'var(--accent-2)'
                                : status === 'reading'
                                  ? 'var(--accent-1)'
                                  : 'var(--text-dim)';
                            return (
                              <button
                                key={ch.id}
                                onClick={() => openChapter(ch.id)}
                                className="glass-tile rounded-[20px] p-3.5 text-left flex items-center justify-between gap-3"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div
                                    className="w-10 h-10 rounded-xl flex items-center justify-center text-lg text-white shrink-0"
                                    style={{ background: subj?.grad || 'var(--accent-grad)' }}
                                  >
                                    <SubjectIcon subjectId={ch.subjectId} className="w-5 h-5" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-bold text-[13.5px] truncate">
                                      {isHindi ? ch.hiTitle : ch.title}
                                    </div>
                                    <div
                                      className="text-[11px] flex flex-wrap items-center gap-1"
                                      style={{ color: 'var(--text-dim)' }}
                                    >
                                      <span>
                                        {ch.board} · {ch.classLevel} · {ch.num}
                                      </span>
                                      {ch.tag && ch.tag !== 'Standard' && (
                                        <span style={{ color: 'var(--accent-3)', fontWeight: 700 }}>
                                          · {ch.tag}
                                        </span>
                                      )}
                                      <span style={{ color: statusColor, fontWeight: 700 }}>
                                        · {statusLabel}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                <ChevronRight
                                  className="w-4 h-4 shrink-0"
                                  style={{ color: 'var(--text-dim)' }}
                                />
                              </button>
                            );
                          })}
                        </div>
                        {filteredChapters.length > chapterLimit && (
                          <div className="text-center pt-2">
                            <button
                              onClick={() => setChapterLimit((l) => l + PAGE_SIZE)}
                              className="glass-btn rounded-full px-5 py-2 text-[12.5px] font-bold"
                            >
                              Load More ({filteredChapters.length - chapterLimit} left)
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </>
              )}

              {/* ================= QUIZ + MOCK TEST + MISTAKE BOOK ================= */}
              {activeTab === 'quiz' && (
                <div className="max-w-3xl mx-auto space-y-4">
                  <div className="glass rounded-[24px] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-bold text-[17px]">
                          {mistakeMode
                            ? '📕 Mistake Book Revision'
                            : mockMinutes > 0
                              ? `⏱ Mini Mock Test (${mockMinutes}m)`
                              : isHindi
                                ? 'MCQ प्रैक्टिस क्विज़'
                                : 'Practice MCQ Quiz'}
                        </h2>
                        <div className="text-[12px]" style={{ color: 'var(--text-sub)' }}>
                          +15 XP per new correct answer
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {mockMinutes > 0 && !quizDone && (
                          <span
                            className="px-3 py-1.5 rounded-full font-mono text-[12px] font-extrabold"
                            style={{ background: 'rgba(239,68,68,0.14)', color: '#dc2626' }}
                          >
                            {String(Math.floor(mockSecLeft / 60)).padStart(2, '0')}:
                            {String(mockSecLeft % 60).padStart(2, '0')}
                          </span>
                        )}
                        <button
                          onClick={() => resetQuiz(!mistakeMode, 0)}
                          className="glass-btn rounded-full px-3 min-h-[38px] text-[11.5px] font-bold"
                          style={
                            mistakeMode
                              ? {
                                  background: 'rgba(251,113,133,0.18)',
                                  borderColor: 'rgba(251,113,133,0.45)',
                                }
                              : undefined
                          }
                        >
                          📕 Mistakes ({user.mistakeIds.length})
                        </button>
                        <button
                          onClick={() => {
                            setUser((u) => ({ ...u, negMark: !u.negMark }));
                            resetQuiz(mistakeMode, mockMinutes);
                          }}
                          className="glass-btn rounded-full px-3 min-h-[38px] text-[11.5px] font-bold"
                        >
                          +4/-1: {user.negMark ? 'ON' : 'OFF'}
                        </button>
                        <button
                          onClick={() => resetQuiz(mistakeMode, 0)}
                          className="glass-btn rounded-full w-9 h-9 flex items-center justify-center"
                          aria-label="Restart quiz"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Mock Test Timer Quick Launch & Mistake Subject Filter */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span
                        className="text-[11px] font-bold mr-1 flex items-center gap-1"
                        style={{ color: 'var(--text-dim)' }}
                      >
                        <Timer className="w-3.5 h-3.5" /> Timed Mock:
                      </span>
                      {[5, 10, 15].map((m) => (
                        <button
                          key={m}
                          onClick={() => resetQuiz(false, m)}
                          className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-bold"
                          style={
                            mockMinutes === m
                              ? { background: 'var(--pill-active)', borderColor: 'var(--accent-1)' }
                              : undefined
                          }
                        >
                          {m} min
                        </button>
                      ))}
                      {mistakeMode && (
                        <select
                          value={mistakeSubject}
                          onChange={(e) => {
                            setMistakeSubject(e.target.value);
                            setQuizIdx(0);
                          }}
                          className="glass-input rounded-full px-3 py-1 text-[11px] ml-auto"
                        >
                          <option value="all">All Subjects</option>
                          {data.subjects.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                  <div className={`glass rounded-[26px] p-5 space-y-4 ${quizShake ? 'quiz-shake' : ''}`}>
                    {quizPool.length === 0 ? (
                      <div className="text-center py-8 space-y-3">
                        <div className="text-3xl">🎉</div>
                        <div className="font-bold text-[16px]">
                          {mistakeMode ? 'Your Mistake Book is Empty!' : 'No MCQs available for this filter.'}
                        </div>
                        <div className="flex justify-center gap-2">
                          <button
                            onClick={() => {
                              setShowAllTracks(true);
                              setTagFilter('All');
                              resetQuiz(false, 0);
                            }}
                            className="primary-btn rounded-full px-5 py-2 text-[12.5px] font-bold"
                          >
                            Practice All MCQs
                          </button>
                        </div>
                      </div>
                    ) : quizDone ? (
                      <div className="space-y-4 py-3">
                        <div className="text-center space-y-2.5">
                          <div className="text-4xl">{quizScore / quizPool.length >= 0.8 ? '🏆' : '🎯'}</div>
                          <div className="text-2xl font-extrabold tabular-nums">
                            Score: {quizScore} / {quizPool.length} (
                            {Math.round((quizScore / quizPool.length) * 100)}%)
                          </div>
                          {user.negMark && (
                            <div className="text-[13px]" style={{ color: 'var(--text-sub)' }}>
                              Exam Score: {quizScore * 4 - (quizPool.length - quizScore)} /{' '}
                              {quizPool.length * 4}
                            </div>
                          )}
                          <div className="flex flex-wrap justify-center gap-2 pt-1">
                            <button
                              onClick={openShareScore}
                              className="glass-btn rounded-full px-5 py-2.5 text-[13px] font-bold flex items-center gap-1.5"
                            >
                              <Share2 className="w-4 h-4" />
                              Share Score
                            </button>
                            <button
                              onClick={() => resetQuiz(mistakeMode, mockMinutes)}
                              className="primary-btn rounded-full px-6 py-2.5 text-[13px] font-bold"
                            >
                              Practice Again
                            </button>
                          </div>
                        </div>

                        {quizHistory.length > 0 && (
                          <div
                            className="border-t pt-3.5 space-y-2"
                            style={{ borderColor: 'var(--glass-border)' }}
                          >
                            <div className="font-bold text-[13.5px]">
                              {isHindi ? 'टेस्ट रिव्यू शीट' : 'Full Test Review'} ({quizHistory.length})
                            </div>
                            <div className="space-y-2 max-h-72 scroll-pane pr-1">
                              {quizHistory.map((row, idx) => (
                                <div
                                  key={`${row.mcq.id}-${idx}`}
                                  className="rounded-2xl p-3 text-left space-y-1 text-[12px]"
                                  style={{
                                    background: row.isCorrect
                                      ? 'rgba(16,185,129,0.1)'
                                      : 'rgba(244,63,94,0.1)',
                                    border: `1px solid ${row.isCorrect ? 'rgba(16,185,129,0.35)' : 'rgba(244,63,94,0.35)'}`,
                                  }}
                                >
                                  <div className="font-bold">
                                    {row.isCorrect ? '✅' : '❌'} Q{idx + 1}. {row.mcq.question}
                                  </div>
                                  <div style={{ color: 'var(--text-sub)' }}>
                                    Your answer:{' '}
                                    <b>
                                      {row.mcq.options[row.picked] || String.fromCharCode(65 + row.picked)}
                                    </b>
                                    {!row.isCorrect && (
                                      <>
                                        {' '}
                                        · Correct:{' '}
                                        <b>
                                          {row.mcq.options[row.correctIndex] ||
                                            String.fromCharCode(65 + row.correctIndex)}
                                        </b>
                                      </>
                                    )}
                                  </div>
                                  {row.explanation && (
                                    <div className="text-[11.5px]" style={{ color: 'var(--text-dim)' }}>
                                      {row.explanation}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between text-[12px]">
                          <span
                            className="font-bold px-2.5 py-1 rounded-full"
                            style={{ background: 'var(--pill-active)', color: 'var(--accent-1)' }}
                          >
                            Q{quizIdx + 1} / {quizPool.length} · {quizPool[quizIdx].difficulty.toUpperCase()}
                            {quizPool[quizIdx].tag && quizPool[quizIdx].tag !== 'Standard'
                              ? ` · ${quizPool[quizIdx].tag}`
                              : ''}
                          </span>
                          <span className="font-mono font-bold" style={{ color: 'var(--text-sub)' }}>
                            Correct: {quizScore}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full overflow-hidden bg-slate-400/20">
                          <div
                            className="xp-fill h-full rounded-full transition-all duration-300"
                            style={{ width: `${(quizIdx / quizPool.length) * 100}%` }}
                          />
                        </div>
                        <h3 className="text-[16px] sm:text-[17px] font-bold leading-snug">
                          {quizPool[quizIdx].question}
                        </h3>
                        {sanitizeHttpsUrl(quizPool[quizIdx].imageUrl || '') && (
                          <img
                            src={sanitizeHttpsUrl(quizPool[quizIdx].imageUrl || '')}
                            alt="Question diagram"
                            className="max-h-52 rounded-2xl border object-contain bg-white/80"
                            style={{ borderColor: 'var(--glass-border)' }}
                          />
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {quizPool[quizIdx].options.map((opt, oi) => {
                            const resolvedCorrect = quizGraded
                              ? quizGraded.correctIndex
                              : quizPool[quizIdx].correctIndex;
                            let style: React.CSSProperties = {};
                            if (quizPicked !== null) {
                              if (oi === resolvedCorrect) {
                                style = {
                                  background: 'rgba(16,185,129,0.22)',
                                  borderColor: 'rgba(16,185,129,0.6)',
                                };
                              } else if (oi === quizPicked) {
                                style = {
                                  background: 'rgba(251,113,133,0.22)',
                                  borderColor: 'rgba(251,113,133,0.6)',
                                };
                              }
                            }
                            return (
                              <button
                                key={oi}
                                disabled={quizGrading}
                                onClick={() => handlePickQuiz(oi)}
                                className="glass-btn rounded-2xl px-4 min-h-[48px] py-2.5 text-left text-[13.5px] font-semibold flex items-center gap-2.5 disabled:opacity-60"
                                style={style}
                              >
                                <span
                                  className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0"
                                  style={{
                                    background: 'var(--glass-soft)',
                                    border: '1px solid var(--glass-border)',
                                  }}
                                >
                                  {String.fromCharCode(65 + oi)}
                                </span>
                                <span>{opt}</span>
                              </button>
                            );
                          })}
                        </div>
                        {quizPicked !== null && (
                          <>
                            <div
                              className="rounded-2xl p-3.5 text-[13px] space-y-1.5"
                              style={{
                                background: 'var(--glass-soft)',
                                border: '1px solid var(--glass-border)',
                              }}
                            >
                              <div>
                                <b>
                                  {(
                                    quizGraded
                                      ? quizGraded.isCorrect
                                      : quizPicked === quizPool[quizIdx].correctIndex
                                  )
                                    ? '✅ Correct!'
                                    : '❌ Saved to Mistake Book:'}
                                </b>{' '}
                                {quizGraded ? quizGraded.explanation : quizPool[quizIdx].explanation}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setReportTargetMcq(quizPool[quizIdx]);
                                  setBugText('');
                                  setModal('bug');
                                }}
                                className="text-[11px] font-semibold underline opacity-75 hover:opacity-100"
                              >
                                Report wrong question / typo
                              </button>
                            </div>
                            <div className="flex justify-end">
                              <button
                                onClick={handleNextQuiz}
                                className="primary-btn rounded-full px-5 min-h-[42px] text-[13px] font-bold"
                              >
                                {quizIdx + 1 < quizPool.length ? 'Next Question →' : 'See Result'}
                              </button>
                            </div>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* ================= PROFILE ================= */}
              {activeTab === 'profile' && (
                <div className="max-w-4xl mx-auto space-y-4">
                  <div className="glass rounded-[26px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <div
                        className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shrink-0 shadow-lg"
                        style={{ background: 'var(--accent-grad)' }}
                      >
                        {user.avatar || '🎓'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="font-bold text-[17px] truncate">{user.nickname}</div>
                          {canSeeAdmin && isSupabaseConfigured && (
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                              style={{ background: 'var(--pill-active)', color: 'var(--accent-1)' }}
                            >
                              Admin Verified
                            </span>
                          )}
                        </div>
                        <div className="text-[12px] truncate" style={{ color: 'var(--text-sub)' }}>
                          {trackLabel}
                        </div>
                        <div
                          className="text-[11px] font-semibold mt-0.5"
                          style={{ color: 'var(--accent-2)' }}
                        >
                          {isSupabaseConfigured
                            ? sessionEmail
                              ? `Signed in · ${sessionEmail}`
                              : 'Tap Sign In to sync across devices'
                            : 'Local Mode · Demo Data'}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        onClick={() => setModal('editProfile')}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[12px] font-bold flex items-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit Profile
                      </button>
                      <button
                        onClick={() => {
                          setAuthError('');
                          setAuthMsg('');
                          setModal('auth');
                        }}
                        className="primary-btn rounded-full px-4 min-h-[40px] text-[12px] font-bold"
                      >
                        {sessionEmail ? 'Account' : 'Sign In'}
                      </button>
                      {canSeeAdmin && (
                        <button
                          onClick={() => {
                            setShowAdmin(true);
                            if (isSupabaseConfigured) refreshAdminStats();
                          }}
                          className="glass-btn rounded-full px-4 min-h-[40px] text-[12px] font-semibold flex items-center gap-1.5"
                        >
                          <Shield className="w-3.5 h-3.5" style={{ color: 'var(--accent-2)' }} />
                          Admin Panel
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Badges & Offline Downloads */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="glass rounded-[24px] p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="font-bold text-[15px]">Achievements</h2>
                        <span
                          className="px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 tabular-nums"
                          style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                        >
                          <Snowflake className="w-3.5 h-3.5" style={{ color: 'var(--accent-1)' }} />
                          {user.freezes} Freeze
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        {[
                          { Icon: Sparkles, name: 'First Step', unlocked: user.xp >= 10 },
                          { Icon: Flame, name: '3-Day Streak', unlocked: user.streak >= 3 },
                          { Icon: Award, name: 'Quiz Starter', unlocked: user.solvedQuizCount >= 2 },
                          { Icon: Zap, name: 'Level 2+', unlocked: levelInfo.level >= 2 },
                        ].map((b) => (
                          <div
                            key={b.name}
                            className="rounded-2xl p-3 flex flex-col items-center justify-center gap-1.5"
                            style={{
                              background: b.unlocked ? 'var(--pill-active)' : 'var(--glass-soft)',
                              border: `1px solid ${b.unlocked ? 'var(--pill-active-border)' : 'var(--glass-border)'}`,
                              opacity: b.unlocked ? 1 : 0.48,
                            }}
                          >
                            <b.Icon
                              className="w-5 h-5"
                              style={{ color: b.unlocked ? 'var(--accent-1)' : 'var(--text-dim)' }}
                            />
                            <div className="text-[12px] font-bold">{b.name}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="glass rounded-[24px] p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h2 className="font-bold text-[15px]">Saved Offline</h2>
                        <span
                          className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full tabular-nums"
                          style={{ background: 'rgba(16,185,129,0.14)', color: 'var(--accent-2)' }}
                        >
                          {user.offlineSaved.length} saved
                        </span>
                      </div>
                      {user.offlineSaved.length === 0 ? (
                        <div className="text-[12.5px] py-3" style={{ color: 'var(--text-dim)' }}>
                          Tap Save inside any chapter to keep sheets &amp; audio offline.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {user.offlineSaved
                            .map((id) => data.chapters.find((c) => c.id === id))
                            .filter((ch): ch is Chapter => Boolean(ch))
                            .map((ch) => (
                              <button
                                key={ch.id}
                                onClick={() => openChapter(ch.id)}
                                className="w-full glass-btn rounded-xl px-3 py-2 flex items-center justify-between text-[12.5px] font-semibold"
                              >
                                <span className="truncate">📄 {ch.title}</span>
                                <span className="text-[11px]" style={{ color: 'var(--accent-2)' }}>
                                  Offline
                                </span>
                              </button>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Optional Admin-Controlled Telegram Community Channel */}
                  {data.settings.telegramEnabled && sanitizeHttpsUrl(data.settings.telegramUrl || '') && (
                    <a
                      href={sanitizeHttpsUrl(data.settings.telegramUrl || '')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="glass rounded-[24px] p-4 flex items-center justify-between gap-3 hover:brightness-105 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0"
                          style={{ background: 'linear-gradient(135deg,#0284c7,#38bdf8)' }}
                        >
                          <Send className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-[14px]">
                            {isHindi ? 'ऑफ़िशियल Telegram चैनल' : 'Join Telegram Channel'}
                          </div>
                          <div className="text-[12px] truncate" style={{ color: 'var(--text-sub)' }}>
                            {isHindi ? 'रोज़ क्विज़, PDF अलर्ट और अपडेट्स' : 'Daily quizzes, PDF alerts & updates'}
                          </div>
                        </div>
                      </div>
                      <ExternalLink className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-1)' }} />
                    </a>
                  )}

                  {/* Admin-Controlled Recommended Books (Affiliate Ready) */}
                  {data.settings.booksEnabled && data.settings.recommendedBooks.length > 0 && (
                    <div className="glass rounded-[24px] p-4 space-y-2.5">
                      <h2 className="font-bold text-[15px]">Recommended Books &amp; Resources</h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {data.settings.recommendedBooks.map((bk) => (
                          <a
                            key={bk.id}
                            href={bk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="glass-tile rounded-2xl p-3 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-[13px] truncate">{bk.title}</div>
                              <div className="text-[11px] truncate" style={{ color: 'var(--text-dim)' }}>
                                {bk.subtitle}
                              </div>
                            </div>
                            <ExternalLink className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-1)' }} />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Admin-Controlled Pro / Support Card */}
                  {data.settings.proBannerEnabled && (
                    <div className="glass rounded-[24px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-[15px]">{data.settings.proBannerTitle}</div>
                        <div className="text-[12.5px]" style={{ color: 'var(--text-sub)' }}>
                          {data.settings.proBannerDesc}
                        </div>
                      </div>
                      <button
                        onClick={() => toast('Coming soon.')}
                        className="glass-btn rounded-full px-4 min-h-[40px] text-[12px] font-bold shrink-0"
                      >
                        Learn More
                      </button>
                    </div>
                  )}

                  {/* Preferences, Privacy, Terms & Help */}
                  <div className="glass rounded-[24px] p-4 space-y-3">
                    <h2 className="font-bold text-[15px]">Preferences, Privacy &amp; Help</h2>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => setUser((u) => ({ ...u, liteMode: !u.liteMode }))}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[12px] font-semibold flex items-center gap-1.5"
                        style={
                          user.liteMode
                            ? { background: 'var(--pill-active)', borderColor: 'var(--accent-1)' }
                            : undefined
                        }
                      >
                        <Zap className="w-3.5 h-3.5" />
                        Lite Mode: {user.liteMode ? 'ON' : 'OFF'}
                      </button>
                      <button
                        onClick={handleEnableReminders}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[12px] font-semibold flex items-center gap-1.5"
                      >
                        <Bell className="w-3.5 h-3.5" /> Enable Reminders
                      </button>
                      <button
                        onClick={() => setModal('bug')}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[12px] font-semibold flex items-center gap-1.5"
                      >
                        <Bug className="w-3.5 h-3.5" /> Report Bug
                      </button>
                      <Link
                        href="/privacy"
                        prefetch={false}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[12px] font-semibold flex items-center gap-1.5"
                      >
                        <Lock className="w-3.5 h-3.5" /> Privacy Policy
                      </Link>
                      <Link
                        href="/terms"
                        prefetch={false}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[12px] font-semibold flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" /> Terms
                      </Link>
                      <button
                        onClick={handleExportBackup}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[12px] font-semibold flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" /> Export Data
                      </button>
                      <button
                        onClick={() => setModal('deleteConfirm')}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[12px] font-semibold flex items-center gap-1.5"
                        style={{ color: 'var(--accent-danger)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />{' '}
                        {sessionUserId ? 'Delete Account & Data' : 'Delete My Data'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Mobile Bottom Dock (44px+ touch targets) */}
      <nav className="md:hidden fixed left-3 right-3 bottom-3 z-30 glass-strong rounded-[24px] p-1.5 flex">
        {NAV_ITEMS.map((item, i) => {
          const Icon = item.icon;
          const active = i === tabIdx;
          return (
            <button
              key={item.id}
              onClick={() => goTab(i)}
              className="relative flex-1 flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-[18px] text-[11px] font-semibold cursor-pointer"
              style={{ color: active ? 'var(--text-main)' : 'var(--text-sub)' }}
            >
              {active && (
                <motion.span
                  layoutId="dockNavPill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-[18px]"
                  style={{
                    background: 'var(--pill-active)',
                    border: '1px solid var(--pill-active-border)',
                  }}
                />
              )}
              <Icon className="w-[18px] h-[18px] relative z-10" />
              <span className="relative z-10">{isHindi ? item.hi : item.en}</span>
            </button>
          );
        })}
      </nav>

      {/* Chapter Reader Overlay (with Tablet Split-View) */}
      <AnimatePresence>
        {activeChapter && (
          <ChapterReader
            key={activeChapter.id}
            chapter={activeChapter}
            siblingChapters={siblingChapters}
            onSelectChapter={openChapter}
            subject={activeSubject || undefined}
            lang={user.lang}
            mcqs={data.mcqs.filter((m) => m.published !== false && m.chapterId === activeChapter.id)}
            isBookmarked={user.bookmarks.includes(activeChapter.id)}
            noteDone={user.completedNotes.includes(activeChapter.id)}
            videoDone={user.completedVideos.includes(activeChapter.id)}
            audioDone={user.completedAudios.includes(activeChapter.id)}
            onBack={() => setActiveChapterId(null)}
            onToggleBookmark={() => {
              const has = user.bookmarks.includes(activeChapter.id);
              setUser((u) => ({
                ...u,
                bookmarks: has
                  ? u.bookmarks.filter((id) => id !== activeChapter.id)
                  : [...u.bookmarks, activeChapter.id],
              }));
              toast(has ? 'Removed bookmark' : 'Bookmarked!');
            }}
            onSaveOffline={() => {
              setUser((u) => ({
                ...u,
                offlineSaved: u.offlineSaved.includes(activeChapter.id)
                  ? u.offlineSaved
                  : [...u.offlineSaved, activeChapter.id],
              }));
              toast('Saved offline + Downloads folder!');
            }}
            onMarkNote={async () => {
              if (user.completedNotes.includes(activeChapter.id)) return toast('Already completed ✓');
              recordLocalStudyMinutes(5);
              if (sessionUserId) {
                const res = await completeChapterActivityRemote('note', activeChapter.id);
                if (res?.error === 'TOO_FAST') {
                  return toast(`Keep reading ${res.remaining_sec || 10}s more for verified XP!`);
                }
                if (res && !res.error && typeof res.new_xp === 'number') {
                  setUser((u) => ({
                    ...u,
                    xp: res.new_xp ?? u.xp,
                    completedNotes: [...u.completedNotes, activeChapter.id],
                    missionsDone: { ...u.missionsDone, note: true },
                  }));
                  return toast(
                    res.already_claimed
                      ? 'Marked complete ✓ (XP already claimed)'
                      : `+${res.xp_awarded || 15} XP · Notes Verified!`,
                  );
                }
              }
              setUser((u) => ({
                ...u,
                completedNotes: [...u.completedNotes, activeChapter.id],
                missionsDone: { ...u.missionsDone, note: true },
              }));
              addXP(15, 'Notes Completed');
            }}
            onMarkVideo={async () => {
              if (user.completedVideos.includes(activeChapter.id)) return toast('Already watched ✓');
              recordLocalStudyMinutes(5);
              if (sessionUserId) {
                const res = await completeChapterActivityRemote('video', activeChapter.id);
                if (res?.error === 'TOO_FAST') {
                  return toast(`Watch ${res.remaining_sec || 15}s more for verified XP!`);
                }
                if (res && !res.error && typeof res.new_xp === 'number') {
                  setUser((u) => ({
                    ...u,
                    xp: res.new_xp ?? u.xp,
                    completedVideos: [...u.completedVideos, activeChapter.id],
                  }));
                  return toast(
                    res.already_claimed
                      ? 'Marked watched ✓ (XP already claimed)'
                      : `+${res.xp_awarded || 25} XP · Video Verified!`,
                  );
                }
              }
              setUser((u) => ({ ...u, completedVideos: [...u.completedVideos, activeChapter.id] }));
              addXP(25, 'Video Lecture Complete');
            }}
            onMarkAudio={async () => {
              if (user.completedAudios.includes(activeChapter.id)) return toast('Already listened ✓');
              recordLocalStudyMinutes(4);
              if (sessionUserId) {
                const res = await completeChapterActivityRemote('audio', activeChapter.id);
                if (res?.error === 'TOO_FAST') {
                  return toast(`Listen ${res.remaining_sec || 15}s more for verified XP!`);
                }
                if (res && !res.error && typeof res.new_xp === 'number') {
                  setUser((u) => ({
                    ...u,
                    xp: res.new_xp ?? u.xp,
                    completedAudios: [...u.completedAudios, activeChapter.id],
                    missionsDone: { ...u.missionsDone, audio: true },
                  }));
                  return toast(
                    res.already_claimed
                      ? 'Marked listened ✓ (XP already claimed)'
                      : `+${res.xp_awarded || 20} XP · Audio Verified!`,
                  );
                }
              }
              setUser((u) => ({
                ...u,
                completedAudios: [...u.completedAudios, activeChapter.id],
                missionsDone: { ...u.missionsDone, audio: true },
              }));
              addXP(20, 'Audio Revision Complete');
            }}
            onStartActivity={(kind) => {
              if (sessionUserId) startActivityRemote(kind, activeChapter.id).catch(() => {});
            }}
            onSubmitMcq={handleSubmitMcqServer}
            onReportQuestion={(mcq) => {
              setReportTargetMcq(mcq);
              setBugText('');
              setModal('bug');
            }}
            onReportBrokenPdf={(ch) => {
              setReportTargetMcq(null);
              setBugText(`[Broken PDF] ${ch.num}: ${ch.title} (${ch.classLevel} · ${ch.board}) — `);
              setModal('bug');
            }}
            onAnswerMcq={handleAnswerMcq}
            onToast={toast}
          />
        )}
      </AnimatePresence>

      {/* Global Instant Search Overlay */}
      <AnimatePresence>
        {showGlobalSearch && (
          <GlobalSearchModal
            data={data}
            isHindi={isHindi}
            onClose={() => setShowGlobalSearch(false)}
            onOpenChapter={(chId) => openChapter(chId)}
            onOpenQuiz={() => goTab(2)}
            onOpenFlashcards={() => {
              setFlashIdx(0);
              setFlashFlipped(false);
              setModal('flash');
            }}
          />
        )}
      </AnimatePresence>

      {/* Zero-Code Tabbed Admin Panel */}
      <AnimatePresence>
        {showAdmin && (
          <AdminPanel
            data={data}
            isLiveSupabase={isSupabaseConfigured}
            userEmail={isSupabaseConfigured ? sessionEmail : user.email}
            isAdminVerified={isAdminVerified}
            adminStats={adminStats}
            onRefreshStats={() => {
              refreshAdminStats();
              toast('Stats refreshed!');
            }}
            onResolveFlag={async (flagId) => {
              const ok = await resolveSuspiciousFlagRemote(flagId);
              if (ok) {
                toast('Flag marked reviewed ✓');
                refreshAdminStats();
              }
            }}
            onBack={() => setShowAdmin(false)}
            onOpenAuth={() => {
              setShowAdmin(false);
              setAuthError('');
              setAuthMsg('');
              setAuthMode('signin');
              setModal('auth');
            }}
            onAddSubject={async (s: Subject) => {
              setData((d) => ({
                ...d,
                subjects: d.subjects.some((x) => x.id === s.id)
                  ? d.subjects.map((x) => (x.id === s.id ? s : x))
                  : [...d.subjects, s],
              }));
              if (isSupabaseConfigured) {
                const err = await upsertSubjectRemote(s);
                if (err) return toast(`Cloud sync failed: ${err}`);
              }
              toast(`Saved subject: ${s.name}`);
            }}
            onDeleteSubject={async (id) => {
              setData((d) => ({
                ...d,
                subjects: d.subjects.filter((s) => s.id !== id),
                chapters: d.chapters.filter((c) => c.subjectId !== id),
              }));
              if (isSupabaseConfigured) {
                const err = await deleteSubjectRemote(id);
                if (err) return toast(`Cloud delete failed: ${err}`);
              }
              toast('Subject deleted');
            }}
            onAddChapter={async (ch: Chapter) => {
              setData((d) => ({
                ...d,
                chapters: d.chapters.some((x) => x.id === ch.id)
                  ? d.chapters.map((x) => (x.id === ch.id ? ch : x))
                  : [ch, ...d.chapters],
              }));
              if (isSupabaseConfigured) {
                const err = await upsertChapterRemote(ch);
                if (err) return toast(`Cloud sync failed: ${err}`);
              }
              toast(`Saved ${ch.title}`);
            }}
            onAddChaptersBatch={async (batch: Chapter[]) => {
              if (batch.length === 0) return;
              setData((d) => {
                const map = new Map(d.chapters.map((c) => [c.id, c]));
                for (const ch of batch) map.set(ch.id, ch);
                return { ...d, chapters: Array.from(map.values()) };
              });
              if (isSupabaseConfigured) {
                const err = await upsertChaptersBatchRemote(batch);
                if (err) return toast(`Cloud sync failed: ${err}`);
              }
              toast(`Loaded ${batch.length} chapters as drafts!`);
            }}
            onDeleteChapter={async (id) => {
              setData((d) => ({ ...d, chapters: d.chapters.filter((c) => c.id !== id) }));
              if (isSupabaseConfigured) {
                const err = await deleteChapterRemote(id);
                if (err) return toast(`Cloud delete failed: ${err}`);
              }
              toast('Chapter deleted');
            }}
            onAddMcqs={async (items: McqItem[]) => {
              setData((d) => {
                const map = new Map(d.mcqs.map((m) => [m.id, m]));
                for (const it of items) map.set(it.id, it);
                return { ...d, mcqs: Array.from(map.values()) };
              });
              if (isSupabaseConfigured) {
                const err = await insertMcqsRemote(items);
                if (err) return toast(`Cloud sync failed: ${err}`);
              }
              toast(`Saved ${items.length} MCQ${items.length > 1 ? 's' : ''}!`);
            }}
            onDeleteMcq={async (id) => {
              setData((d) => ({ ...d, mcqs: d.mcqs.filter((m) => m.id !== id) }));
              if (isSupabaseConfigured) {
                const err = await deleteMcqRemote(id);
                if (err) return toast(`Cloud delete failed: ${err}`);
              }
              toast('MCQ deleted');
            }}
            onAddFlashcards={async (items: Flashcard[]) => {
              setData((d) => ({ ...d, flashcards: [...items, ...d.flashcards] }));
              if (isSupabaseConfigured) {
                const err = await insertFlashcardsRemote(items);
                if (err) return toast(`Cloud sync failed: ${err}`);
              }
              toast(`Saved ${items.length} flashcard${items.length > 1 ? 's' : ''}!`);
            }}
            onDeleteFlashcard={async (id) => {
              setData((d) => ({ ...d, flashcards: d.flashcards.filter((f) => f.id !== id) }));
              if (isSupabaseConfigured) {
                const err = await deleteFlashcardRemote(id);
                if (err) return toast(`Cloud delete failed: ${err}`);
              }
              toast('Flashcard deleted');
            }}
            onSendNotification={async (title, body, targetBoard, targetClass) => {
              const notif = {
                id: `n-${Date.now()}`,
                title,
                body,
                targetBoard,
                targetClass,
                time: 'Just now',
                read: false,
              };
              setData((d) => ({ ...d, notifications: [notif, ...d.notifications] }));
              if (isSupabaseConfigured) {
                const err = await insertNotificationRemote(notif);
                if (err) return toast(`Cloud sync failed: ${err}`);
              }
              toast('Notification pushed 🔔');
            }}
            onDeleteNotification={async (id) => {
              setData((d) => ({ ...d, notifications: d.notifications.filter((n) => n.id !== id) }));
              if (isSupabaseConfigured) {
                const err = await deleteNotificationRemote(id);
                if (err) return toast(`Cloud delete failed: ${err}`);
              }
              toast('Notification deleted');
            }}
            onUpdateCountdown={async (item: ExamCountdown) => {
              setData((d) => ({
                ...d,
                countdowns: d.countdowns.map((c) => (c.id === item.id ? item : c)),
              }));
              if (isSupabaseConfigured) {
                const err = await updateCountdownRemote(item);
                if (err) return toast(`Cloud sync failed: ${err}`);
              }
              toast(`Updated ${item.label}`);
            }}
            onUpdateSettings={async (settings: AppSettings) => {
              setData((d) => ({ ...d, settings }));
              if (isSupabaseConfigured) {
                const err = await upsertSettingsRemote(settings);
                if (err) return toast(`Cloud settings failed: ${err}`);
              }
              toast('Site settings saved!');
            }}
            onResolveBug={async (id) => {
              setData((d) => ({
                ...d,
                bugs: d.bugs.map((b) => (b.id === id ? { ...b, resolved: true } : b)),
              }));
              if (isSupabaseConfigured) {
                const err = await resolveBugRemote(id);
                if (err) return toast(`Cloud update failed: ${err}`);
              }
              toast('Resolved ✓');
            }}
            onDeleteBug={async (id) => {
              setData((d) => ({ ...d, bugs: d.bugs.filter((b) => b.id !== id) }));
              if (isSupabaseConfigured) {
                const err = await deleteBugRemote(id);
                if (err) return toast(`Cloud delete failed: ${err}`);
              }
              toast('Report deleted');
            }}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onToast={toast}
          />
        )}
      </AnimatePresence>

      {/* Notifications Drawer */}
      <AnimatePresence>
        {showNotifs && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-sm"
              onClick={() => setShowNotifs(false)}
            />
            <motion.aside
              initial={{ x: '110%' }}
              animate={{ x: 0 }}
              exit={{ x: '110%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="fixed top-3 right-3 bottom-3 w-[min(390px,calc(100vw-24px))] z-[55] glass-strong rounded-[26px] p-4 flex flex-col"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-bold text-[16px]">Notifications</h3>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setShowAllNotifs((v) => !v)}
                    className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-semibold"
                  >
                    {showAllNotifs ? 'My Track' : 'Show All'}
                  </button>
                  <button
                    onClick={() =>
                      setData((d) => ({
                        ...d,
                        notifications: d.notifications.map((n) => ({ ...n, read: true })),
                      }))
                    }
                    className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-semibold"
                  >
                    Mark read
                  </button>
                  <button
                    onClick={() => setShowNotifs(false)}
                    className="glass-btn w-8 h-8 rounded-full flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="scroll-pane flex-1 space-y-2.5">
                {visibleNotifications.length === 0 ? (
                  <div className="text-[13px] py-8 text-center" style={{ color: 'var(--text-dim)' }}>
                    No new alerts for your track!
                  </div>
                ) : (
                  visibleNotifications.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-2xl p-3.5"
                      style={{
                        background: n.read ? 'var(--glass-soft)' : 'var(--pill-active)',
                        border: '1px solid var(--glass-border)',
                      }}
                    >
                      <div className="font-bold text-[13.5px]">{n.title}</div>
                      <div className="text-[12.5px] mt-1" style={{ color: 'var(--text-sub)' }}>
                        {n.body}
                      </div>
                      <div className="text-[10.5px] mt-1.5" style={{ color: 'var(--text-dim)' }}>
                        {n.targetBoard} · {n.targetClass} · {n.time}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Modals */}
      <AnimatePresence>
        {modal !== 'none' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-slate-950/38 backdrop-blur-sm flex items-end sm:items-center justify-center p-2.5 sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget && modal !== 'onboarding') setModal('none');
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 18 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32, mass: 0.85 }}
              className={`glass-strong rounded-[26px] p-5 w-[min(480px,100%)] max-h-[86dvh] ${
                modal === 'onboarding' || modal === 'editProfile' ? 'overflow-hidden' : 'scroll-pane'
              }`}
            >
              {(modal === 'onboarding' || modal === 'editProfile') && (
                <ProfileSetupModal
                  mode={modal === 'onboarding' ? 'onboarding' : 'edit'}
                  user={user}
                  hasPasswordAuth={Boolean(sessionUserId && sessionProvider === 'email')}
                  onClose={() => setModal('none')}
                  onSave={async (patch) => {
                    try {
                      localStorage.setItem(getOnboardedKey(sessionUserId), '1');
                    } catch {
                      // Ignore storage errors
                    }
                    setUser((u) => ({ ...u, ...patch, onboardingDone: true }));
                    if (sessionUserId) {
                      await syncProfilePrefs(sessionUserId, {
                        nickname: patch.nickname,
                        avatar: patch.avatar,
                        selected_class: patch.selectedClass,
                        selected_board: patch.selectedBoard,
                        selected_stream: patch.selectedStream || '',
                        selected_exam: patch.selectedExam,
                        lang: patch.lang || user.lang,
                        onboarding_done: true,
                      });
                    }
                    setModal('none');
                    toast(modal === 'onboarding' ? 'Study track saved!' : 'Profile updated!');
                  }}
                  onChangePassword={handleChangePassword}
                  onToast={toast}
                />
              )}

              {modal === 'quickTrack' && (
                <QuickTrackModal
                  user={user}
                  onClose={() => setModal('none')}
                  onOpenFullProfile={() => setModal('editProfile')}
                  onApply={async (patch) => {
                    setUser((u) => ({ ...u, ...patch }));
                    if (sessionUserId) {
                      await syncProfilePrefs(sessionUserId, {
                        selected_class: patch.selectedClass,
                        selected_board: patch.selectedBoard,
                        selected_stream: patch.selectedStream || '',
                        selected_exam: patch.selectedExam,
                        lang: patch.lang || user.lang,
                      });
                    }
                    toast('Track updated!');
                  }}
                />
              )}

              {modal === 'flash' && flashCard && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[17px]">
                      Formula Flashcards ({(flashIdx % data.flashcards.length) + 1}/{data.flashcards.length})
                    </h3>
                    <button
                      onClick={() => setModal('none')}
                      className="glass-btn w-9 h-9 rounded-full flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <motion.div
                    key={`${flashCard.id}-${flashFlipped}`}
                    drag="x"
                    dragConstraints={{ left: 0, right: 0 }}
                    dragElastic={0.45}
                    onDragEnd={async (_, info) => {
                      if (info.offset.x > 70) {
                        recordLocalStudyMinutes(1);
                        if (sessionUserId) {
                          const res = await awardFlashcardXpRemote(flashCard.id);
                          if (res && !res.error && typeof res.new_xp === 'number') {
                            setUser((u) => ({ ...u, xp: res.new_xp ?? u.xp }));
                            toast(
                              res.already_claimed
                                ? 'Revised ✓ (daily XP claimed for this card)'
                                : `+${res.xp_awarded || 10} XP · Flashcard Verified!`,
                            );
                          } else if (res?.error === 'RPC_MISSING') {
                            addXP(10, 'Flashcard Mastered!');
                          }
                        } else addXP(10, 'Flashcard Mastered!');
                        setFlashFlipped(false);
                        setFlashIdx((i) => i + 1);
                      } else if (info.offset.x < -70) {
                        toast('Added for quick repeat!');
                        setFlashFlipped(false);
                        setFlashIdx((i) => i + 1);
                      }
                    }}
                    onClick={() => setFlashFlipped((f) => !f)}
                    className="rounded-[24px] p-7 min-h-[190px] flex flex-col items-center justify-center text-center cursor-pointer select-none"
                    style={{
                      background: flashFlipped ? 'var(--pill-active)' : 'var(--glass-soft)',
                      border: `1px solid ${flashFlipped ? 'var(--pill-active-border)' : 'var(--glass-border)'}`,
                    }}
                  >
                    <div
                      className="text-[11px] font-bold uppercase mb-2"
                      style={{ color: 'var(--text-dim)' }}
                    >
                      {flashFlipped ? 'Answer / Formula' : 'Tap to Flip · Swipe Left/Right'}
                    </div>
                    <div className="text-[17px] font-bold leading-snug">
                      <MathText text={flashFlipped ? flashCard.back : flashCard.front} />
                    </div>
                  </motion.div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={() => {
                        setFlashFlipped(false);
                        setFlashIdx((i) => i + 1);
                      }}
                      className="glass-btn rounded-full py-2.5 text-[12.5px] font-bold"
                    >
                      ← Revise Again
                    </button>
                    <button
                      onClick={async () => {
                        recordLocalStudyMinutes(1);
                        if (sessionUserId) {
                          const res = await awardFlashcardXpRemote(flashCard.id);
                          if (res && !res.error && typeof res.new_xp === 'number') {
                            setUser((u) => ({ ...u, xp: res.new_xp ?? u.xp }));
                            toast(
                              res.already_claimed
                                ? 'Revised ✓ (daily XP claimed)'
                                : `+${res.xp_awarded || 10} XP · Verified!`,
                            );
                          } else if (res?.error === 'RPC_MISSING') {
                            addXP(10, 'Flashcard Mastered!');
                          }
                        } else addXP(10, 'Flashcard Mastered!');
                        setFlashFlipped(false);
                        setFlashIdx((i) => i + 1);
                      }}
                      className="primary-btn rounded-full py-2.5 text-[12.5px] font-bold"
                    >
                      Got It (+10 XP) →
                    </button>
                  </div>
                </div>
              )}

              {modal === 'auth' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[17px]">
                      {sessionEmail ? 'Account' : authMode === 'signin' ? 'Sign In' : 'Create Account'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setModal('none')}
                      className="glass-btn w-9 h-9 rounded-full flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {sessionEmail ? (
                    <div className="space-y-3 pt-1">
                      <div
                        className="rounded-2xl p-3.5 text-[13px]"
                        style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                      >
                        <div
                          className="text-[11px] font-bold uppercase mb-1"
                          style={{ color: 'var(--text-dim)' }}
                        >
                          Signed in as
                        </div>
                        <div className="font-bold break-all">{sessionEmail}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setModal('editProfile')}
                        className="primary-btn w-full rounded-full py-2.5 text-[13px] font-bold"
                      >
                        Edit Profile, Avatar &amp; Track
                      </button>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="glass-btn w-full rounded-full py-2.5 text-[13px] font-bold flex items-center justify-center gap-2"
                      >
                        <LogOut className="w-4 h-4" /> Sign Out
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleEmailAuth} className="space-y-3">
                      {isSupabaseConfigured && (
                        <div
                          className="grid grid-cols-2 p-1 rounded-full gap-1"
                          style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                        >
                          {(['signin', 'signup'] as const).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => {
                                setAuthMode(mode);
                                setAuthError('');
                                setAuthMsg('');
                              }}
                              className="rounded-full py-1.5 text-[12.5px] font-bold"
                              style={
                                authMode === mode
                                  ? {
                                      background: 'var(--pill-active)',
                                      border: '1px solid var(--pill-active-border)',
                                    }
                                  : { color: 'var(--text-sub)' }
                              }
                            >
                              {mode === 'signin' ? 'Sign In' : 'Sign Up'}
                            </button>
                          ))}
                        </div>
                      )}
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={handleGoogleSignIn}
                        className="glass-btn w-full rounded-full py-2.5 text-[13px] font-bold disabled:opacity-60"
                      >
                        Continue with Google
                      </button>
                      <div className="text-center text-[11px]" style={{ color: 'var(--text-dim)' }}>
                        — or continue with email —
                      </div>
                      {(!isSupabaseConfigured || authMode === 'signup') && (
                        <input
                          required
                          value={authNick}
                          onChange={(e) => setAuthNick(e.target.value)}
                          placeholder="Public nickname"
                          className="glass-input w-full rounded-xl px-3.5 py-2.5 text-[13px]"
                        />
                      )}
                      <input
                        required={isSupabaseConfigured}
                        type="email"
                        autoComplete="email"
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        placeholder="Email address"
                        className="glass-input w-full rounded-xl px-3.5 py-2.5 text-[13px]"
                      />
                      <div className="relative">
                        <input
                          required={isSupabaseConfigured}
                          type={showPassword ? 'text' : 'password'}
                          autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'}
                          value={authPassword}
                          onChange={(e) => setAuthPassword(e.target.value)}
                          placeholder="Password (min 6 characters)"
                          className="glass-input w-full rounded-xl pl-3.5 pr-10 py-2.5 text-[13px]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full opacity-70"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {authError && (
                        <div className="rounded-xl px-3 py-2 text-[12px] font-medium bg-rose-500/12 text-rose-600">
                          {authError}
                        </div>
                      )}
                      {authMsg && (
                        <div className="rounded-xl px-3 py-2 text-[12px] font-medium bg-emerald-500/12 text-emerald-700">
                          {authMsg}
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={authBusy}
                        className="primary-btn w-full rounded-full py-2.5 text-[13px] font-bold disabled:opacity-60"
                      >
                        {authBusy
                          ? 'Please wait...'
                          : !isSupabaseConfigured
                            ? 'Save Demo Profile'
                            : authMode === 'signin'
                              ? 'Sign In'
                              : 'Create Account'}
                      </button>
                      {isSupabaseConfigured && authMode === 'signin' && (
                        <div className="flex items-center justify-between text-[12px] font-semibold">
                          <button
                            type="button"
                            onClick={handleForgotPassword}
                            style={{ color: 'var(--accent-2)' }}
                          >
                            Forgot Password?
                          </button>
                          <button
                            type="button"
                            onClick={handleResendVerification}
                            style={{ color: 'var(--text-sub)' }}
                          >
                            Resend verify email
                          </button>
                        </div>
                      )}
                    </form>
                  )}
                </div>
              )}

              {modal === 'recovery' && (
                <form onSubmit={handleUpdateRecoveryPassword} className="space-y-3">
                  <h3 className="font-bold text-[17px]">Set New Password</h3>
                  <input
                    required
                    type="password"
                    value={recoveryPassword}
                    onChange={(e) => setRecoveryPassword(e.target.value)}
                    placeholder="New password (min 6 chars)"
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-[13px]"
                  />
                  {authError && (
                    <div className="rounded-xl px-3 py-2 text-[12px] bg-rose-500/12 text-rose-600">
                      {authError}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="primary-btn w-full rounded-full py-2.5 text-[13px] font-bold"
                  >
                    {authBusy ? 'Updating...' : 'Update Password'}
                  </button>
                </form>
              )}

              {modal === 'deleteConfirm' && (
                <div className="space-y-4">
                  <h3 className="font-bold text-[17px]" style={{ color: 'var(--accent-danger)' }}>
                    {sessionUserId ? 'Delete Account & Data?' : 'Reset Local Data?'}
                  </h3>
                  <p className="text-[13px]" style={{ color: 'var(--text-sub)' }}>
                    {sessionUserId
                      ? 'This permanently removes your account, XP, streak, bookmarks, and mistake book from StudySphere cloud and this device.'
                      : 'This clears all saved progress on this device.'}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setModal('none')}
                      className="glass-btn rounded-full py-2.5 text-[13px] font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={deleteBusy}
                      onClick={handleDeleteAccountConfirmed}
                      className="rounded-full py-2.5 text-[13px] font-bold text-white"
                      style={{ background: '#dc2626' }}
                    >
                      {deleteBusy ? 'Deleting...' : 'Yes, Delete'}
                    </button>
                  </div>
                </div>
              )}

              {modal === 'bug' && (
                <form onSubmit={handleSubmitBug} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[17px]">
                      {reportTargetMcq ? 'Report Wrong Question' : 'Report a Bug / Feedback'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setReportTargetMcq(null);
                        setModal('none');
                      }}
                      className="glass-btn w-9 h-9 rounded-full flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {reportTargetMcq && (
                    <div className="rounded-xl p-2.5 text-[12px]" style={{ background: 'var(--glass-soft)' }}>
                      <b>Question:</b> {reportTargetMcq.question}
                    </div>
                  )}
                  <textarea
                    required
                    rows={3}
                    value={bugText}
                    onChange={(e) => setBugText(e.target.value)}
                    placeholder={
                      reportTargetMcq
                        ? 'e.g., Option B should be correct / typo...'
                        : 'e.g., Class 10 UP Board PDF link broken...'
                    }
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-[13px]"
                  />
                  <button
                    type="submit"
                    className="primary-btn w-full rounded-full py-2.5 text-[13px] font-bold"
                  >
                    Submit to Admin Inbox
                  </button>
                </form>
              )}

              {modal === 'chapterReq' && (
                <ChapterRequestModal
                  trackLabel={trackLabel}
                  onClose={() => setModal('none')}
                  onSubmit={handleRequestChapter}
                />
              )}

              {modal === 'share' && (
                <ShareCardModal
                  title={sharePayload.title}
                  badge={sharePayload.badge}
                  text={sharePayload.text}
                  onClose={() => setModal('none')}
                  onToast={toast}
                />
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
