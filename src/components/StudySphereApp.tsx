'use client';

import {
  awardFlashcardXpRemote,
  checkServerIsAdmin,
  completeChapterActivityRemote,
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
import {
  type OfflineAssetMeta,
  clearAllOfflineAssets,
  deleteOfflineAsset,
  formatStorageBytes,
  listOfflineAssets,
} from '@/lib/offlineStore';
import { DEFAULT_DATA, DEFAULT_SETTINGS, DEFAULT_USER } from '@/lib/seed';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  buildFullSyllabusChapters,
  getStudentChapters,
  isCatalogChapterId,
  mergeAllSubjects,
} from '@/lib/syllabus';
import type {
  AdminStats,
  AppData,
  AppSettings,
  Chapter,
  ChapterTab,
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
  computeLocalStreakUpdate,
  countdownMatchesTrack,
  daysUntil,
  downloadTextFile,
  formatExamDate,
  formatShortTrack,
  formatStudentTrack,
  getActiveExams,
  getChapterDisplayTitle,
  getChapterSyllabusStatus,
  getLevelInfo,
  getMediumOrderedChapters,
  getTodayKey,
  maskEmail,
  mcqMatchesTrack,
  mergeDefaultCountdowns,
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
  CheckCircle2,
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
  HardDrive,
  Headphones,
  Home,
  Layers,
  Lock,
  LogOut,
  Moon,
  Play,
  Search,
  Send,
  Share2,
  Shield,
  Snowflake,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  User,
  Video,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MathText from './MathText';
import PomodoroCard from './PomodoroCard';
import { ChapterRequestModal, ProfileSetupModal, QuickTrackModal, ShareCardModal } from './ProfileModals';
import { AuthGate, SplashScreen } from './SplashAndAuth';
import SubjectIcon from './SubjectIcon';
import WeeklyChart from './WeeklyChart';

const AdminPanel = dynamic(() => import('./AdminPanel'), { ssr: false });
const ChapterReader = dynamic(() => import('./ChapterReader'), { ssr: false });
const GlobalSearchModal = dynamic(() => import('./GlobalSearchModal'), { ssr: false });

const USER_KEY_PREFIX = 'studysphere_user_v2_';
const ONBOARDED_KEY_PREFIX = 'studysphere_onboarded_v1_';
const TERMS_KEY = 'studysphere_terms_accepted_v1';
const DATA_KEY = 'studysphere_data_v1';
const getUserKey = (uid?: string | null) => `${USER_KEY_PREFIX}${uid || 'guest'}`;
const getOnboardedKey = (uid?: string | null) => `${ONBOARDED_KEY_PREFIX}${uid || 'guest'}`;
const NAV_ITEMS: { id: MainTab; en: string; hi: string; icon: typeof Home }[] = [
  { id: 'home', en: 'Home', hi: 'होम', icon: Home },
  { id: 'study', en: 'Study', hi: 'पढ़ाई', icon: BookOpen },
  { id: 'saved', en: 'Saved', hi: 'सेव्ड', icon: Bookmark },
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
  | 'share'
  | 'xpGuide'
  | 'pyq';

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
  const [menuChapterId, setMenuChapterId] = useState<string | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);
  const [chapterInitialTab, setChapterInitialTab] = useState<ChapterTab>('notes');
  const [savedFilter, setSavedFilter] = useState<
    'all' | 'notes' | 'formulas' | 'audio' | 'bookmarks' | 'mistakes'
  >('all');
  const [offlineItems, setOfflineItems] = useState<OfflineAssetMeta[]>([]);
  const [isOnline, setIsOnline] = useState(true);
  const [confirmClearOffline, setConfirmClearOffline] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showAllNotifs, setShowAllNotifs] = useState(false);
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [modal, setModal] = useState<ModalKind>('none');

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');

  // Leaderboard filter
  const [lbScope, setLbScope] = useState<'all' | 'track'>('all');
  const [remoteBoard, setRemoteBoard] = useState<LeaderboardEntry[] | null>(null);

  // Mistake revision state
  const [mistakeMode, setMistakeMode] = useState(false);
  const [mistakeSubject, setMistakeSubject] = useState<string>('all');
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const [quizGrading, setQuizGrading] = useState(false);
  const [quizShake, setQuizShake] = useState(false);
  const [quizGraded, setQuizGraded] = useState<{
    isCorrect: boolean;
    correctIndex: number;
    explanation: string;
  } | null>(null);

  // Flashcards state
  const [flashIdx, setFlashIdx] = useState(0);
  const [flashFlipped, setFlashFlipped] = useState(false);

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
  const [showFullEmail, setShowFullEmail] = useState(false);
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
    (Boolean(ADMIN_EMAIL) && Boolean(sessionEmail) && sessionEmail.toLowerCase() === ADMIN_EMAIL);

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

  const refreshOfflineItems = useCallback(async () => {
    const items = await listOfflineAssets();
    setOfflineItems(items);
  }, []);

  useEffect(() => {
    void refreshOfflineItems();
    if (typeof window === 'undefined') return;
    setIsOnline(navigator.onLine);
    const goOn = () => setIsOnline(true);
    const goOff = () => setIsOnline(false);
    window.addEventListener('online', goOn);
    window.addEventListener('offline', goOff);
    return () => {
      window.removeEventListener('online', goOn);
      window.removeEventListener('offline', goOff);
    };
  }, [refreshOfflineItems]);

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
          countdowns: mergeDefaultCountdowns(parsedD.countdowns || prev.countdowns),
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
        if (menuChapterId) return setMenuChapterId(null);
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
  }, [
    showGlobalSearch,
    modal,
    showNotifs,
    activeChapterId,
    showAdmin,
    menuChapterId,
    activeSubjectId,
    tabIdx,
    toast,
  ]);

  // Mobile browser & PWA Back Button (gesture/hardware back via History API)
  const backStateRef = useRef({
    showGlobalSearch,
    modal,
    showNotifs,
    activeChapterId,
    showAdmin,
    menuChapterId,
    activeSubjectId,
    tabIdx,
  });
  backStateRef.current = {
    showGlobalSearch,
    modal,
    showNotifs,
    activeChapterId,
    showAdmin,
    menuChapterId,
    activeSubjectId,
    tabIdx,
  };
  const backGuardActiveRef = useRef(false);

  const isBackNested =
    showGlobalSearch ||
    (modal !== 'none' && modal !== 'onboarding') ||
    showNotifs ||
    Boolean(activeChapterId) ||
    showAdmin ||
    Boolean(menuChapterId) ||
    Boolean(activeSubjectId) ||
    tabIdx > 0;

  useEffect(() => {
    if (typeof window === 'undefined' || isNativeApp()) return;
    if (isBackNested && !backGuardActiveRef.current) {
      try {
        window.history.pushState({ studysphereGuard: true }, '');
        backGuardActiveRef.current = true;
      } catch {
        // Ignore history API restrictions
      }
    }
  }, [isBackNested]);

  useEffect(() => {
    if (typeof window === 'undefined' || isNativeApp()) return;
    const onPopState = () => {
      backGuardActiveRef.current = false;
      const s = backStateRef.current;
      let handled = false;
      let stillNestedAfter = false;

      if (s.showGlobalSearch) {
        setShowGlobalSearch(false);
        handled = true;
        stillNestedAfter =
          (s.modal !== 'none' && s.modal !== 'onboarding') ||
          s.showNotifs ||
          Boolean(s.activeChapterId) ||
          s.showAdmin ||
          Boolean(s.menuChapterId) ||
          Boolean(s.activeSubjectId) ||
          s.tabIdx > 0;
      } else if (s.modal !== 'none' && s.modal !== 'onboarding') {
        setModal('none');
        handled = true;
        stillNestedAfter =
          s.showNotifs ||
          Boolean(s.activeChapterId) ||
          s.showAdmin ||
          Boolean(s.menuChapterId) ||
          Boolean(s.activeSubjectId) ||
          s.tabIdx > 0;
      } else if (s.showNotifs) {
        setShowNotifs(false);
        handled = true;
        stillNestedAfter =
          Boolean(s.activeChapterId) ||
          s.showAdmin ||
          Boolean(s.menuChapterId) ||
          Boolean(s.activeSubjectId) ||
          s.tabIdx > 0;
      } else if (s.activeChapterId) {
        setActiveChapterId(null);
        handled = true;
        stillNestedAfter =
          s.showAdmin || Boolean(s.menuChapterId) || Boolean(s.activeSubjectId) || s.tabIdx > 0;
      } else if (s.showAdmin) {
        setShowAdmin(false);
        handled = true;
        stillNestedAfter = Boolean(s.menuChapterId) || Boolean(s.activeSubjectId) || s.tabIdx > 0;
      } else if (s.menuChapterId) {
        setMenuChapterId(null);
        handled = true;
        stillNestedAfter = Boolean(s.activeSubjectId) || s.tabIdx > 0;
      } else if (s.activeSubjectId) {
        setActiveSubjectId(null);
        handled = true;
        stillNestedAfter = s.tabIdx > 0;
      } else if (s.tabIdx > 0) {
        setTabIdx(0);
        handled = true;
        stillNestedAfter = false;
      }

      if (handled && stillNestedAfter) {
        try {
          window.history.pushState({ studysphereGuard: true }, '');
          backGuardActiveRef.current = true;
        } catch {
          // Ignore history API restrictions
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Persist local state isolated per account (split & debounced for mobile 120Hz fluidity)
  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(getUserKey(sessionUserId), JSON.stringify(user));
      } catch {
        // Ignore quota errors
      }
    }, 600);
    return () => window.clearTimeout(t);
  }, [user, hydrated, sessionUserId]);

  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(DATA_KEY, JSON.stringify(data));
      } catch {
        // Ignore quota errors
      }
    }, 600);
    return () => window.clearTimeout(t);
  }, [data, hydrated]);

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
        adminFlag =
          serverAdmin !== null ? serverAdmin : Boolean(ADMIN_EMAIL) && email.toLowerCase() === ADMIN_EMAIL;
        try {
          const acceptedAt = localStorage.getItem(TERMS_KEY);
          if (acceptedAt) {
            void syncProfilePrefs(uid, { terms_accepted_at: acceptedAt });
          }
        } catch {
          // Ignore storage errors
        }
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
          ...(remoteContent.countdowns
            ? { countdowns: mergeDefaultCountdowns(remoteContent.countdowns) }
            : {}),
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

  const handlePomoCompleteLocal = useCallback(() => {
    setUser((u) => ({ ...u, pomoDoneCount: u.pomoDoneCount + 1 }));
    addXP(25, 'Focus complete');
  }, [addXP]);

  const handlePomoCompleteRemoteXp = useCallback(
    (newXp?: number, awarded?: number) => {
      setUser((u) => {
        const beforeLv = getLevelInfo(u.xp).level;
        const nextXp = typeof newXp === 'number' ? newXp : u.xp;
        const afterLv = getLevelInfo(nextXp).level;
        if (afterLv > beforeLv) {
          window.setTimeout(() => {
            triggerConfetti();
            toast(`Level Up! Now Level ${afterLv}`);
          }, 320);
        }
        return { ...u, xp: nextXp, pomoDoneCount: u.pomoDoneCount + 1 };
      });
      toast(`+${awarded || 25} XP · Focus complete`);
    },
    [toast, triggerConfetti],
  );

  const handleStartChapterActivity = useCallback(
    (kind: 'note' | 'video' | 'audio') => {
      if (sessionUserId && activeChapterId) {
        startActivityRemote(kind, activeChapterId).catch(() => {});
      }
    },
    [sessionUserId, activeChapterId],
  );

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
        if (menuChapterId) return setMenuChapterId(null);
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
    menuChapterId,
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

  const contentMedium = user.contentMedium || user.lang;
  const isHindi = contentMedium === 'hi';
  const activeExams = useMemo(
    () => getActiveExams(user),
    [user.selectedClass, user.selectedBoard, user.selectedStream, user.selectedExam, user.selectedExams],
  );
  const trackLabel = formatStudentTrack(
    user.selectedClass,
    user.selectedBoard,
    user.selectedStream,
    user.selectedExam,
    activeExams,
  );

  // Full auto-seeded catalog merged with Supabase/Admin overrides (keeps localStorage lean)
  const catalogData = useMemo<AppData>(
    () => ({
      ...data,
      subjects: mergeAllSubjects(data.subjects),
      chapters: buildFullSyllabusChapters(data.chapters),
    }),
    [data],
  );

  // Track-filtered Subjects, Countdowns, Chapters, MCQs, Notifications
  const visibleSubjects = useMemo(() => {
    return catalogData.subjects.filter((s) =>
      subjectMatchesTrack(
        s,
        user.selectedBoard,
        user.selectedClass,
        user.selectedStream,
        user.selectedExam,
        activeExams,
      ),
    );
  }, [
    catalogData.subjects,
    user.selectedBoard,
    user.selectedClass,
    user.selectedStream,
    user.selectedExam,
    activeExams,
  ]);

  const visibleCountdowns = useMemo(() => {
    return data.countdowns.filter((cd) =>
      countdownMatchesTrack(cd, user.selectedClass, user.selectedBoard, user.selectedExam, activeExams),
    );
  }, [data.countdowns, user.selectedClass, user.selectedBoard, user.selectedExam, activeExams]);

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

  // One row per master chapter, deduped across Board / JEE / NEET, ordered by real content medium.
  const studentChapters = useMemo(
    () => getMediumOrderedChapters(getStudentChapters(catalogData.chapters, user), contentMedium),
    [catalogData.chapters, user, contentMedium],
  );

  const trackMcqs = useMemo(
    () =>
      data.mcqs.filter((m) =>
        mcqMatchesTrack(
          m,
          user.selectedBoard,
          user.selectedClass,
          user.selectedStream,
          user.selectedExam,
          activeExams,
        ),
      ),
    [data.mcqs, user.selectedBoard, user.selectedClass, user.selectedStream, user.selectedExam, activeExams],
  );

  // Global search only ever sees this student's own track content.
  const searchData = useMemo<AppData>(
    () => ({
      ...data,
      chapters: studentChapters,
      mcqs: trackMcqs,
      flashcards: data.flashcards.filter((f) => visibleSubjects.some((s) => s.id === f.subjectId)),
    }),
    [data, studentChapters, trackMcqs, visibleSubjects],
  );

  const pyqMcqs = useMemo(
    () => trackMcqs.filter((m) => m.tag === 'PYQ' && typeof m.pyqYear === 'number'),
    [trackMcqs],
  );

  const filteredChapters = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return studentChapters.filter((c) => {
      if (activeSubjectId && c.subjectId !== activeSubjectId) return false;
      if (!q) return true;
      return (
        getChapterDisplayTitle(c, contentMedium).toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.hiTitle.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q)
      );
    });
  }, [studentChapters, activeSubjectId, searchQuery, contentMedium]);

  const activeChapter = useMemo(
    () => catalogData.chapters.find((c) => c.id === activeChapterId) || null,
    [catalogData.chapters, activeChapterId],
  );
  const menuChapter = useMemo(
    () => catalogData.chapters.find((c) => c.id === menuChapterId) || null,
    [catalogData.chapters, menuChapterId],
  );
  const siblingChapters = useMemo(() => {
    if (!activeChapter) return [];
    return studentChapters.filter((c) => c.subjectId === activeChapter.subjectId);
  }, [studentChapters, activeChapter]);
  const activeSubject = useMemo(
    () =>
      catalogData.subjects.find(
        (s) => s.id === (activeChapter?.subjectId || menuChapter?.subjectId || activeSubjectId),
      ) || null,
    [catalogData.subjects, activeChapter, menuChapter, activeSubjectId],
  );

  // Track-scoped Continue Studying: uses only this student's deduped chapters.
  const resumeChapter = useMemo(() => {
    if (user.lastChapterId) {
      const found = studentChapters.find((c) => c.id === user.lastChapterId);
      if (found) return found;
    }
    return studentChapters[0] || null;
  }, [studentChapters, user.lastChapterId]);

  const quizPool = useMemo(() => {
    let base = trackMcqs;
    if (mistakeMode) {
      base = base.filter((m) => user.mistakeIds.includes(m.id));
      if (mistakeSubject !== 'all') base = base.filter((m) => m.subjectId === mistakeSubject);
      return base;
    }
    const mediumPool = base.filter((m) => m.language === contentMedium);
    return mediumPool.length > 0 ? mediumPool : base;
  }, [trackMcqs, mistakeMode, mistakeSubject, user.mistakeIds, contentMedium]);

  // Percent is calculated only over this student's own subjects & deduped chapters.
  const syllabusMasteredPct = useMemo(() => {
    const ownSubjectIds = new Set(visibleSubjects.map((s) => s.id));
    const relevant = studentChapters.filter((c) => ownSubjectIds.has(c.subjectId));
    if (relevant.length === 0) return 0;
    const mastered = relevant.filter((c) => getChapterSyllabusStatus(c, user) === 'mastered').length;
    return Math.round((mastered / relevant.length) * 100);
  }, [studentChapters, visibleSubjects, user]);

  const leaderboard = useMemo<LeaderboardEntry[]>(() => {
    // Never fabricate competitor rows: only real live Supabase leaderboard entries.
    const base = remoteBoard || [];
    const visible = user.hideOnLeaderboard ? base.filter((s) => !s.isMe) : base;
    if (lbScope === 'track') {
      const allowedTags = activeExams.map((e) => (e === 'Boards' ? user.selectedBoard : e));
      return visible.filter(
        (s) =>
          s.isMe || (s.cls.includes(user.selectedClass) && allowedTags.some((tag) => s.cls.includes(tag))),
      );
    }
    return visible;
  }, [remoteBoard, user.hideOnLeaderboard, lbScope, activeExams, user.selectedClass, user.selectedBoard]);

  const openChapter = (chId: string, initialTab: ChapterTab = 'notes') => {
    setChapterInitialTab(initialTab);
    setActiveChapterId(chId);
    setUser((u) => ({ ...u, lastChapterId: chId }));
  };

  const openChapterMenu = (chId: string) => {
    const found = catalogData.chapters.find((c) => c.id === chId);
    if (found) setActiveSubjectId(found.subjectId);
    setMenuChapterId(chId);
    setUser((u) => ({ ...u, lastChapterId: chId }));
    goTab(1);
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
      return;
    }

    setQuizGraded(null);
    setQuizPicked(oi);
    const isRight = oi === item.correctIndex;
    if (isRight) setQuizScore((s) => s + 1);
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

  const resetQuiz = (forMistakes?: boolean, _timedMin = 0) => {
    if (typeof forMistakes === 'boolean') setMistakeMode(forMistakes);
    setQuizIdx(0);
    setQuizPicked(null);
    setQuizGraded(null);
    setQuizScore(0);
    setQuizDone(false);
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
            className="primary-btn rounded-full px-4 py-2 text-[13.5px] font-bold shadow-xl pointer-events-auto"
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
                className="glass-strong rounded-full px-4 py-2 text-[14px] font-bold"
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
            <div className="text-[12px] font-medium truncate" style={{ color: 'var(--text-dim)' }}>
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
              className="glass-btn w-full flex items-center gap-2.5 px-3.5 min-h-[42px] rounded-2xl text-[14.5px] font-semibold"
            >
              <Shield className="w-[17px] h-[17px]" style={{ color: 'var(--accent-2)' }} />
              <span>{isHindi ? 'एडमिन पैनल' : 'Admin Panel'}</span>
            </button>
          )}
          <div
            className="rounded-2xl p-3"
            style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
          >
            <div className="flex justify-between text-[12px] font-bold mb-1">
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
        {!isOnline && (
          <div
            className="rounded-2xl px-4 py-2.5 mb-2 text-[13.5px] font-bold flex items-center justify-center gap-2 shrink-0"
            style={{
              background: 'rgba(245,158,11,0.2)',
              border: '1px solid rgba(245,158,11,0.45)',
              color: 'var(--text-main)',
            }}
          >
            <WifiOff className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-3)' }} />
            <span>
              {isHindi
                ? 'आप ऑफ़लाइन हैं — सेव्ड नोट्स, फ़ॉर्मूला और ऑडियो ऐप में खुलेंगे।'
                : "You're offline — your saved Notes, Formulas & Audio still open in-app."}
            </span>
          </div>
        )}
        {/* Admin-controlled Notice / Maintenance Banner */}
        {data.settings.bannerEnabled && data.settings.bannerText && (
          <div
            className="rounded-2xl px-4 py-2 mb-2 text-[14px] font-semibold text-center shrink-0"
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
        <header className="glass rounded-[22px] px-2.5 sm:px-3 py-2 mb-2 flex items-center justify-between gap-1.5 sm:gap-2 shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <div
              className="md:hidden w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0"
              style={{ background: 'var(--accent-grad)' }}
            >
              <Layers className="w-4 h-4" />
            </div>
            <button
              onClick={() => setModal('quickTrack')}
              className="glass-btn rounded-full px-2.5 sm:px-3.5 min-h-[38px] sm:min-h-[40px] text-[13px] sm:text-[13.5px] font-semibold flex items-center gap-1 sm:gap-1.5 min-w-0 max-w-[200px] sm:max-w-[340px]"
            >
              <span className="shrink-0">{user.avatar || '🎓'}</span>
              <span className="truncate whitespace-nowrap">
                {formatShortTrack(
                  user.selectedClass,
                  user.selectedBoard,
                  user.selectedStream,
                  user.selectedExam,
                  activeExams,
                )}
              </span>
              <ChevronDown className="w-3.5 h-3.5 opacity-60 shrink-0" />
            </button>
          </div>
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowGlobalSearch(true)}
              className="glass-btn rounded-full w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center"
              aria-label="Global search"
              title="Search chapters, formulas & MCQs"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              onClick={() =>
                setUser((u) => {
                  const next = (u.contentMedium || u.lang) === 'hi' ? 'en' : 'hi';
                  return { ...u, lang: next, contentMedium: next };
                })
              }
              className="glass-btn rounded-full min-w-[34px] sm:min-w-[38px] h-8 sm:h-9 px-2 sm:px-2.5 text-[12.5px] sm:text-[13.5px] font-bold flex items-center justify-center shrink-0"
            >
              {isHindi ? 'EN' : 'हिं'}
            </button>
            <button
              onClick={() => setUser((u) => ({ ...u, theme: u.theme === 'dark' ? 'light' : 'dark' }))}
              className="glass-btn rounded-full w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center"
              aria-label="Toggle theme"
            >
              {user.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setShowNotifs(true)}
              className="glass-btn rounded-full w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center relative"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[12px] font-bold flex items-center justify-center leading-none">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Swipe indicator */}
        <div
          className="flex items-center justify-between px-1.5 mb-2 text-[12px] shrink-0"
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
          className="scroll-pane flex-1 pb-28 md:pb-6"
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
          <AnimatePresence initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0.4, x: slideDir * 14 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-5xl mx-auto space-y-4 px-0.5 py-1"
            >
              {/* ================= HOME ================= */}
              {activeTab === 'home' && (
                <>
                  {/* Hero Card */}
                  <div className="glass rounded-[26px] p-4 sm:p-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <button
                            type="button"
                            onClick={() => setModal('quickTrack')}
                            className="text-[14px] font-bold px-3 py-1 rounded-full cursor-pointer flex items-center gap-1"
                            style={{
                              background: 'var(--pill-active)',
                              border: '1px solid var(--pill-active-border)',
                              color: 'var(--accent-1)',
                            }}
                          >
                            {trackLabel}
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={openShareStreak}
                            className="text-[14px] font-bold px-3 py-1 rounded-full flex items-center gap-1.5 cursor-pointer tabular-nums"
                            style={{
                              background: 'rgba(245,158,11,0.14)',
                              color: 'var(--accent-3)',
                              border: '1px solid rgba(245,158,11,0.32)',
                            }}
                          >
                            <Flame className="w-3.5 h-3.5" />
                            {user.streak} {isHindi ? 'दिन' : 'day'} <Share2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <h1 className="text-[22px] sm:text-[26px] font-bold leading-tight">
                          {isHindi ? `नमस्ते, ${user.nickname}` : `Namaste, ${user.nickname}`}
                        </h1>
                        <p className="text-[14.5px] mt-1 tabular-nums" style={{ color: 'var(--text-sub)' }}>
                          {isHindi
                            ? `सिलेबस पूर्ण: ${syllabusMasteredPct}%`
                            : `Syllabus complete: ${syllabusMasteredPct}%`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="glass-tile rounded-2xl px-4 py-2.5 text-center min-w-[84px]">
                          <div className="text-[13.5px] font-semibold" style={{ color: 'var(--text-dim)' }}>
                            {isHindi ? 'लेवल' : 'Level'}
                          </div>
                          <div
                            className="text-[22px] font-extrabold tabular-nums leading-tight"
                            style={{ color: 'var(--accent-1)' }}
                          >
                            {levelInfo.level}
                          </div>
                        </div>
                        <div className="glass-tile rounded-2xl px-4 py-2.5 text-center min-w-[96px]">
                          <div className="text-[13.5px] font-semibold" style={{ color: 'var(--text-dim)' }}>
                            {isHindi ? 'कुल XP' : 'XP'}
                          </div>
                          <div
                            className="text-[22px] font-extrabold tabular-nums leading-tight"
                            style={{ color: 'var(--accent-2)' }}
                          >
                            {user.xp}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--glass-border)' }}>
                      <div className="flex justify-between text-[13.5px] mb-1.5">
                        <span className="font-semibold" style={{ color: 'var(--text-sub)' }}>
                          {levelInfo.title}
                        </span>
                        <span className="font-bold tabular-nums">
                          {levelInfo.into} / 100 XP → Lv {levelInfo.level + 1}
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full overflow-hidden bg-slate-400/20">
                        <div className="xp-fill h-full rounded-full" style={{ width: `${levelInfo.pct}%` }} />
                      </div>
                    </div>
                  </div>

                  {/* Single Matching Exam Countdown */}
                  {visibleCountdowns.map((cd) => (
                    <div
                      key={cd.id}
                      className="glass rounded-[22px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div
                          className="text-[13.5px] font-semibold flex items-center gap-2"
                          style={{ color: 'var(--text-sub)' }}
                        >
                          <CalendarClock className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-3)' }} />
                          <span className="truncate">{cd.label}</span>
                        </div>
                        <div
                          className="text-[14.5px] font-mono mt-0.5 tabular-nums"
                          style={{ color: 'var(--text-dim)' }}
                        >
                          {formatExamDate(cd.targetDate)} · {isHindi ? 'संभावित' : 'Tentative'}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className="text-[24px] font-extrabold font-mono leading-tight tabular-nums"
                          style={{ color: 'var(--accent-1)' }}
                        >
                          {daysUntil(cd.targetDate)}
                        </div>
                        <div className="text-[13.5px] font-semibold" style={{ color: 'var(--text-dim)' }}>
                          {isHindi ? 'दिन बाकी' : 'days left'}
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Primary Home Shortcuts: Study + Saved & Downloads */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuChapterId(null);
                        setActiveSubjectId(null);
                        goTab(1);
                      }}
                      className="glass-tile rounded-[24px] p-5 flex items-center justify-between gap-3 text-left"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
                          style={{ background: 'var(--accent-grad)' }}
                        >
                          <BookOpen className="w-6 h-6" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-[18px]">{isHindi ? 'पढ़ाई (Study)' : 'Study'}</div>
                          <div className="text-[14px]" style={{ color: 'var(--text-sub)' }}>
                            {visibleSubjects.length} {isHindi ? 'विषय · सभी चैप्टर' : 'subjects · all chapters'}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 shrink-0" style={{ color: 'var(--text-dim)' }} />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSavedFilter('all');
                        goTab(2);
                      }}
                      className="glass-tile rounded-[24px] p-5 flex items-center justify-between gap-3 text-left"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
                          style={{ background: 'linear-gradient(135deg,#059669,#0d9488)' }}
                        >
                          <Bookmark className="w-6 h-6" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-[18px]">
                            {isHindi ? 'सेव्ड और डाउनलोड' : 'Saved & Downloads'}
                          </div>
                          <div className="text-[14px] tabular-nums" style={{ color: 'var(--text-sub)' }}>
                            {user.bookmarks.length + offlineItems.length} {isHindi ? 'सेव्ड' : 'saved'} ·{' '}
                            {user.mistakeIds.length} {isHindi ? 'गलतियाँ' : 'mistakes'}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 shrink-0" style={{ color: 'var(--text-dim)' }} />
                    </button>
                  </div>

                  {/* Today's Target & Quick Practice */}
                  <div className="glass rounded-[22px] p-3.5 sm:px-4 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold">
                        {isHindi ? 'आज का लक्ष्य:' : "Today's Target:"}{' '}
                        <span className="tabular-nums" style={{ color: 'var(--accent-1)' }}>
                          {Math.max(0, Number(user.weeklyMinutes?.[getTodayKey()] || 0))}/
                          {user.dailyGoalMin || 30}m
                        </span>
                      </div>
                      <div className="text-[12.5px]" style={{ color: 'var(--text-dim)' }}>
                        {user.mistakeIds.length > 0
                          ? isHindi
                            ? `${user.mistakeIds.length} गलतियाँ दोहराने के लिए तैयार`
                            : `${user.mistakeIds.length} mistake${user.mistakeIds.length === 1 ? '' : 's'} due for revision`
                          : isHindi
                            ? 'रोज़ 1 अध्याय + कुछ MCQ हल करें।'
                            : 'Complete 1 chapter & a few MCQs today.'}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      {user.mistakeIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setMistakeMode(true);
                            setSavedFilter('mistakes');
                            goTab(2);
                          }}
                          className="glass-btn rounded-full px-3.5 py-1.5 text-[13px] font-bold"
                        >
                          {isHindi ? 'गलतियाँ सुधारें' : 'Revise Mistakes'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setMistakeMode(false);
                          setModal('pyq');
                        }}
                        className="glass-btn rounded-full px-3.5 py-1.5 text-[13px] font-bold"
                      >
                        {isHindi ? 'PYQ अभ्यास' : 'PYQ Practice'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFlashFlipped(false);
                          setModal('flash');
                        }}
                        className="glass-btn rounded-full px-3.5 py-1.5 text-[13px] font-bold"
                      >
                        {isHindi ? 'फ़्लैशकार्ड' : 'Flashcards'}
                      </button>
                    </div>
                  </div>

                  {/* Track-locked Continue / Start Studying Card */}
                  {resumeChapter &&
                    (() => {
                      const resumeSubj = catalogData.subjects.find((s) => s.id === resumeChapter.subjectId);
                      const isFreshStart = user.xp === 0 && syllabusMasteredPct === 0;
                      return (
                        <button
                          type="button"
                          onClick={() => openChapterMenu(resumeChapter.id)}
                          className="w-full glass-tile rounded-[22px] p-4 flex items-center justify-between gap-3 text-left"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div
                              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0"
                              style={{ background: resumeSubj?.grad || 'var(--accent-grad)' }}
                            >
                              <Play className="w-5 h-5 ml-0.5" />
                            </div>
                            <div className="min-w-0">
                              <div
                                className="text-[13px] font-bold uppercase tracking-wide"
                                style={{ color: 'var(--accent-1)' }}
                              >
                                {isFreshStart
                                  ? isHindi
                                    ? 'पढ़ाई शुरू करें · पहला अध्याय'
                                    : 'Start Studying · First Step'
                                  : isHindi
                                    ? 'जहाँ छोड़ा था वहीं से जारी रखें'
                                    : 'Continue Studying'}
                              </div>
                              <div className="font-bold text-[16px] truncate">
                                {getChapterDisplayTitle(resumeChapter, contentMedium)}
                              </div>
                              <div className="text-[13.5px] truncate" style={{ color: 'var(--text-dim)' }}>
                                {resumeSubj ? `${isHindi ? resumeSubj.hiName : resumeSubj.name} · ` : ''}
                                {resumeChapter.num}
                                {resumeChapter.duration ? ` · ${resumeChapter.duration}` : ''}
                              </div>
                            </div>
                          </div>
                          <span className="primary-btn rounded-full px-4 min-h-[40px] flex items-center text-[14px] font-bold shrink-0">
                            {isFreshStart ? (isHindi ? 'शुरू करें →' : 'Start →') : isHindi ? 'खोलें →' : 'Open →'}
                          </span>
                        </button>
                      );
                    })()}

                  {/* Daily Goal Ring + Isolated Pomodoro Timer */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <WeeklyChart
                      studyDays={user.studyDays}
                      weeklyMinutes={user.weeklyMinutes}
                      streak={user.streak}
                      dailyGoalMin={user.dailyGoalMin || 30}
                      onChangeGoal={(mins) => {
                        setUser((u) => ({ ...u, dailyGoalMin: mins }));
                        toast(isHindi ? `दैनिक लक्ष्य ${mins} मिनट सेट हुआ!` : `Daily goal set to ${mins} min!`);
                      }}
                      isHindi={isHindi}
                    />

                    <PomodoroCard
                      isHindi={isHindi}
                      sessionUserId={sessionUserId}
                      subjects={visibleSubjects}
                      selectedSubjectId={user.focusSubjectId || ''}
                      onSelectSubject={(sid) => setUser((u) => ({ ...u, focusSubjectId: sid }))}
                      onCompleteLocal={handlePomoCompleteLocal}
                      onCompleteRemoteXp={handlePomoCompleteRemoteXp}
                      onToast={toast}
                      onRecordMinutes={recordLocalStudyMinutes}
                    />
                  </div>

                  {/* Quick Formula Flashcards Shortcut */}
                  <button
                    type="button"
                    onClick={() => {
                      setFlashFlipped(false);
                      setModal('flash');
                    }}
                    className="w-full glass-tile rounded-[22px] p-4 flex items-center justify-between gap-3.5 text-left"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                        style={{ background: 'rgba(245,158,11,0.16)', color: 'var(--accent-3)' }}
                      >
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-[16px]">
                          {isHindi ? 'फ़ॉर्मूला फ़्लैशकार्ड' : 'Formula Flashcards'}
                        </div>
                        <div className="text-[13.5px] tabular-nums" style={{ color: 'var(--text-dim)' }}>
                          {data.flashcards.length} {isHindi ? 'कार्ड रिवीज़न के लिए' : 'cards ready to revise'}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 shrink-0" style={{ color: 'var(--text-dim)' }} />
                  </button>
                </>
              )}

              {/* ================= STUDY (Vertical Drill-Down: Subjects -> ALL Chapters -> Chapter Menu) ================= */}
              {activeTab === 'study' && (
                <div className="space-y-3.5">
                  {/* Breadcrumb Bar */}
                  <div className="glass rounded-[20px] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[14px] font-semibold min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setMenuChapterId(null);
                          setActiveSubjectId(null);
                        }}
                        className="cursor-pointer bg-transparent border-0 p-0 font-bold"
                        style={{ color: activeSubjectId ? 'var(--accent-1)' : 'var(--text-main)' }}
                      >
                        {isHindi ? 'पढ़ाई' : 'Study'}
                      </button>
                      {activeSubject && (
                        <>
                          <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--text-dim)' }} />
                          <button
                            type="button"
                            onClick={() => setMenuChapterId(null)}
                            className="cursor-pointer bg-transparent border-0 p-0 font-bold truncate max-w-[160px]"
                            style={{ color: menuChapter ? 'var(--accent-1)' : 'var(--text-main)' }}
                          >
                            {isHindi ? activeSubject.hiName : activeSubject.name}
                          </button>
                        </>
                      )}
                      {menuChapter && (
                        <>
                          <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--text-dim)' }} />
                          <span
                            className="font-bold truncate max-w-[180px]"
                            style={{ color: 'var(--text-main)' }}
                          >
                            {menuChapter.num}
                          </span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setModal('chapterReq')}
                      className="glass-btn rounded-full px-3.5 min-h-[36px] text-[14.5px] font-bold shrink-0"
                      style={{ color: 'var(--accent-1)' }}
                    >
                      {isHindi ? '+ चैप्टर अनुरोध' : '+ Request'}
                    </button>
                  </div>

                  {/* LEVEL 1: Subjects List */}
                  {!activeSubjectId && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between px-1">
                        <h2 className="font-bold text-[20px]">
                          {isHindi ? 'अपने विषय चुनें' : 'Select Subject'}
                        </h2>
                        <span className="text-[14.5px] font-semibold" style={{ color: 'var(--text-dim)' }}>
                          {trackLabel}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {visibleSubjects.map((s) => {
                          const subjChapters = studentChapters.filter((c) => c.subjectId === s.id);
                          const doneCnt = subjChapters.filter(
                            (c) => getChapterSyllabusStatus(c, user) === 'mastered',
                          ).length;
                          const pct =
                            subjChapters.length > 0 ? Math.round((doneCnt / subjChapters.length) * 100) : 0;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                setActiveSubjectId(s.id);
                                setMenuChapterId(null);
                                setSearchQuery('');
                              }}
                              className="glass-tile rounded-[22px] p-4 text-left space-y-3"
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3.5 min-w-0">
                                  <div
                                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
                                    style={{ background: s.grad }}
                                  >
                                    <SubjectIcon subjectId={s.id} className="w-6 h-6" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-bold text-[17px] truncate">
                                      {isHindi ? s.hiName : s.name}
                                    </div>
                                    <div
                                      className="text-[13.5px] tabular-nums"
                                      style={{ color: 'var(--text-sub)' }}
                                    >
                                      {doneCnt} / {subjChapters.length}{' '}
                                      {isHindi ? 'चैप्टर पूर्ण' : 'chapters done'}
                                    </div>
                                  </div>
                                </div>
                                <ChevronRight
                                  className="w-5 h-5 shrink-0"
                                  style={{ color: 'var(--text-dim)' }}
                                />
                              </div>
                              <div className="h-2 rounded-full overflow-hidden bg-slate-400/20">
                                <div className="xp-fill h-full rounded-full" style={{ width: `${pct}%` }} />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* LEVEL 2: ALL Chapters Vertically (No Pagination Cutoff!) */}
                  {activeSubjectId && !menuChapter && (
                    <div className="space-y-3">
                      <div className="glass rounded-[22px] p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveSubjectId(null)}
                            className="glass-btn rounded-full px-3.5 min-h-[38px] text-[13.5px] font-bold flex items-center gap-1"
                          >
                            <ChevronLeft className="w-4 h-4" />
                            {isHindi ? 'विषय' : 'Subjects'}
                          </button>
                          <div className="font-bold text-[16px] truncate">
                            {activeSubject ? (isHindi ? activeSubject.hiName : activeSubject.name) : ''}{' '}
                            <span className="text-[13.5px] tabular-nums" style={{ color: 'var(--text-dim)' }}>
                              ({filteredChapters.length})
                            </span>
                          </div>
                        </div>
                        <div className="relative">
                          <Search
                            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
                            style={{ color: 'var(--text-dim)' }}
                          />
                          <input
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder={isHindi ? 'चैप्टर खोजें...' : 'Search chapters...'}
                            className="glass-input w-full rounded-full pl-10 pr-4 min-h-[44px] text-[15px]"
                          />
                        </div>
                      </div>

                      {filteredChapters.length === 0 ? (
                        <div className="glass rounded-[24px] p-8 text-center space-y-3">
                          <div className="text-4xl">📭</div>
                          <div className="font-bold text-[18px]">
                            {isHindi ? 'इस ट्रैक में अभी कोई चैप्टर नहीं है' : 'No chapters for this track yet'}
                          </div>
                          <p className="text-[14.5px] max-w-md mx-auto" style={{ color: 'var(--text-sub)' }}>
                            {isHindi
                              ? 'हम बोर्ड और JEE/NEET को अलग रखते हैं ताकि सही सिलेबस दिखे। जल्द ही नए चैप्टर जोड़े जाएंगे!'
                              : 'Board and JEE/NEET content are kept strictly separate. New chapters are added regularly!'}
                          </p>
                          <div className="flex flex-wrap justify-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setModal('chapterReq')}
                              className="primary-btn rounded-full px-5 min-h-[44px] text-[14px] font-bold"
                            >
                              {isHindi ? 'यह चैप्टर माँगें' : 'Request This Chapter'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {filteredChapters.map((ch) => {
                            const status = getChapterSyllabusStatus(ch, user);
                            const chMcqCount = data.mcqs.filter(
                              (m) => m.published !== false && m.chapterId === ch.id,
                            ).length;
                            const best = user.chapterQuizBest?.[ch.id];
                            return (
                              <button
                                key={ch.id}
                                type="button"
                                onClick={() => openChapterMenu(ch.id)}
                                className="w-full glass-tile rounded-[22px] p-4 text-left flex items-center justify-between gap-3"
                              >
                                <div className="flex items-center gap-3.5 min-w-0">
                                  <div
                                    className="w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-[14px] text-white shrink-0"
                                    style={{
                                      background:
                                        status === 'mastered'
                                          ? 'linear-gradient(135deg,#059669,#10b981)'
                                          : activeSubject?.grad || 'var(--accent-grad)',
                                    }}
                                  >
                                    {status === 'mastered' ? (
                                      <CheckCircle2 className="w-5 h-5" />
                                    ) : (
                                      ch.num.replace(/[^0-9]/g, '') || '•'
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-bold text-[16px] leading-snug">
                                      {getChapterDisplayTitle(ch, contentMedium)}
                                    </div>
                                    <div
                                      className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[14.5px] mt-0.5"
                                      style={{ color: 'var(--text-dim)' }}
                                    >
                                      <span>{ch.num}</span>
                                      {user.selectedClass === 'Dropper' &&
                                        (ch.classLevel === 'Class 11' || ch.classLevel === 'Class 12') && (
                                          <span
                                            className="px-1.5 py-0.5 rounded-full text-[12px] font-bold"
                                            style={{
                                              background: 'var(--pill-active)',
                                              color: 'var(--accent-1)',
                                            }}
                                          >
                                            {ch.classLevel === 'Class 11' ? '11th' : '12th'}
                                          </span>
                                        )}
                                      {ch.duration && <span>· {ch.duration}</span>}
                                      {ch.matchedExams && ch.matchedExams.length > 1 && (
                                        <span
                                          className="px-1.5 py-0.5 rounded-full text-[12px] font-bold"
                                          style={{
                                            background: 'var(--pill-active)',
                                            color: 'var(--accent-1)',
                                          }}
                                        >
                                          {ch.matchedExams.join(' + ')}
                                        </span>
                                      )}
                                      {chMcqCount > 0 && (
                                        <span className="tabular-nums">· {chMcqCount} MCQ</span>
                                      )}
                                      {best && (
                                        <span
                                          className="font-bold tabular-nums"
                                          style={{ color: 'var(--accent-2)' }}
                                        >
                                          · {isHindi ? 'बेस्ट' : 'Best'} {best.score}/{best.total}
                                        </span>
                                      )}
                                      {status === 'mastered' && (
                                        <span className="font-bold" style={{ color: 'var(--accent-2)' }}>
                                          · ✓ {isHindi ? 'पूर्ण' : 'Done'}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <ChevronRight
                                  className="w-5 h-5 shrink-0"
                                  style={{ color: 'var(--text-dim)' }}
                                />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* LEVEL 3: Chapter Menu Cards (Nothing auto-opened!) */}
                  {menuChapter && (
                    <div className="space-y-3">
                      <div className="glass rounded-[24px] p-4 sm:p-5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setMenuChapterId(null)}
                            className="glass-btn rounded-full px-3.5 min-h-[40px] text-[14px] font-bold flex items-center gap-1"
                          >
                            <ChevronLeft className="w-4 h-4" />
                            {isHindi ? 'चैप्टर सूची' : 'Chapters'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const has = user.bookmarks.includes(menuChapter.id);
                              setUser((u) => ({
                                ...u,
                                bookmarks: has
                                  ? u.bookmarks.filter((id) => id !== menuChapter.id)
                                  : [...u.bookmarks, menuChapter.id],
                              }));
                              toast(
                                has
                                  ? isHindi
                                    ? 'बुकमार्क हटाया गया'
                                    : 'Bookmark removed'
                                  : isHindi
                                    ? 'बुकमार्क सेव हुआ!'
                                    : 'Bookmarked!',
                              );
                            }}
                            className="glass-btn rounded-full px-3.5 min-h-[40px] text-[13.5px] font-bold flex items-center gap-1.5"
                            style={
                              user.bookmarks.includes(menuChapter.id)
                                ? {
                                    background: 'var(--pill-active)',
                                    borderColor: 'var(--pill-active-border)',
                                    color: 'var(--accent-1)',
                                  }
                                : undefined
                            }
                          >
                            <Bookmark className="w-4 h-4" />
                            {user.bookmarks.includes(menuChapter.id)
                              ? isHindi
                                ? 'सेव्ड'
                                : 'Saved'
                              : isHindi
                                ? 'सेव करें'
                                : 'Bookmark'}
                          </button>
                        </div>
                        <div>
                          <div className="text-[14px] font-bold" style={{ color: 'var(--accent-1)' }}>
                            {menuChapter.num} · {menuChapter.classLevel} ·{' '}
                            {menuChapter.matchedExams?.join(' + ') || menuChapter.examFocus}
                          </div>
                          <h2 className="font-bold text-[21px] leading-snug mt-0.5">
                            {getChapterDisplayTitle(menuChapter, contentMedium)}
                          </h2>
                        </div>
                      </div>

                      {(() => {
                        const chMcqCount = data.mcqs.filter(
                          (m) => m.published !== false && m.chapterId === menuChapter.id,
                        ).length;
                        const best = user.chapterQuizBest?.[menuChapter.id];
                        const menuItems: {
                          tab: ChapterTab;
                          title: string;
                          subtitle: string;
                          Icon: typeof Video;
                          bg: string;
                          done: boolean;
                        }[] = [
                          {
                            tab: 'video',
                            title: isHindi ? 'वीडियो लेक्चर' : 'Video Lecture',
                            subtitle: menuChapter.videoUrl
                              ? isHindi
                                ? 'YouTube क्लास देखें'
                                : 'Watch video explanation'
                              : isHindi
                                ? 'जल्द जोड़ा जाएगा'
                                : 'Coming soon',
                            Icon: Video,
                            bg: 'linear-gradient(135deg,#ef4444,#f97316)',
                            done: user.completedVideos.includes(menuChapter.id),
                          },
                          {
                            tab: 'notes',
                            title: isHindi ? 'नोट्स PDF और सारांश' : 'Notes PDF & Summary',
                            subtitle: menuChapter.pdfUrl
                              ? isHindi
                                ? 'नोट्स खोलें या ऑफ़लाइन सेव करें'
                                : 'Open full-screen notes & summary'
                              : isHindi
                                ? 'सारांश और मुख्य बिंदु पढ़ें'
                                : 'Read chapter summary & notes',
                            Icon: FileText,
                            bg: 'linear-gradient(135deg,#0ea5e9,#2563eb)',
                            done: user.completedNotes.includes(menuChapter.id),
                          },
                          {
                            tab: 'formula',
                            title: isHindi ? 'फ़ॉर्मूला शीट' : 'Formula Sheet',
                            subtitle: `${menuChapter.formulas.length} ${isHindi ? 'सूत्र' : 'formulas'}${menuChapter.formulaPdfUrl ? ' · PDF' : ''}`,
                            Icon: Sparkles,
                            bg: 'linear-gradient(135deg,#f59e0b,#ea580c)',
                            done: false,
                          },
                          {
                            tab: 'audio',
                            title: isHindi ? 'ऑडियो रिवीज़न' : 'Audio Revision',
                            subtitle: menuChapter.audioUrl
                              ? menuChapter.audioLength || (isHindi ? 'त्वरित रिवीज़न' : 'Quick listen')
                              : isHindi
                                ? 'अभी अपलोड नहीं हुआ'
                                : 'Not uploaded yet',
                            Icon: Headphones,
                            bg: 'linear-gradient(135deg,#8b5cf6,#6366f1)',
                            done: user.completedAudios.includes(menuChapter.id),
                          },
                          {
                            tab: 'mcq',
                            title: isHindi ? 'अभ्यास MCQs' : 'Practice MCQs',
                            subtitle:
                              chMcqCount > 0
                                ? `${chMcqCount} ${isHindi ? 'प्रश्न' : 'questions'}${best ? ` · ${isHindi ? 'बेस्ट' : 'Best'} ${best.score}/${best.total}` : ''}`
                                : isHindi
                                  ? 'जल्द जोड़े जाएंगे'
                                  : 'Coming soon',
                            Icon: CheckCircle2,
                            bg: 'linear-gradient(135deg,#059669,#10b981)',
                            done: Boolean(best && best.score === best.total && best.total > 0),
                          },
                        ];
                        return (
                          <div className="space-y-2.5">
                            {menuItems.map((it) => (
                              <button
                                key={it.tab}
                                type="button"
                                onClick={() => openChapter(menuChapter.id, it.tab)}
                                className="w-full glass-tile rounded-[22px] p-4 flex items-center justify-between gap-3 text-left"
                              >
                                <div className="flex items-center gap-3.5 min-w-0">
                                  <div
                                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
                                    style={{ background: it.bg }}
                                  >
                                    <it.Icon className="w-6 h-6" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-bold text-[16.5px] flex items-center gap-2">
                                      <span className="truncate">{it.title}</span>
                                      {it.done && (
                                        <span
                                          className="text-[13.5px] font-bold px-2 py-0.5 rounded-full shrink-0"
                                          style={{
                                            background: 'rgba(16,185,129,0.18)',
                                            color: 'var(--accent-2)',
                                          }}
                                        >
                                          ✓
                                        </span>
                                      )}
                                    </div>
                                    <div
                                      className="text-[13.5px] truncate"
                                      style={{ color: 'var(--text-sub)' }}
                                    >
                                      {it.subtitle}
                                    </div>
                                  </div>
                                </div>
                                <ChevronRight
                                  className="w-5 h-5 shrink-0"
                                  style={{ color: 'var(--text-dim)' }}
                                />
                              </button>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}

              {/* ================= SAVED (5 Sections: Notes, Formulas, Audio, Bookmarks, Mistakes) ================= */}
              {activeTab === 'saved' && (
                <div className="max-w-4xl mx-auto space-y-4">
                  <div className="glass rounded-[24px] p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="font-bold text-[21px]">
                          {isHindi ? 'सेव्ड और डाउनलोड' : 'Saved & Downloads'}
                        </h2>
                        <p className="text-[14px]" style={{ color: 'var(--text-sub)' }}>
                          {isHindi
                            ? 'नोट्स, फ़ॉर्मूला, ऑडियो, बुकमार्क और गलतियाँ — सब ऐप के अंदर प्राइवेट।'
                            : 'Notes, Formulas, Audio, Bookmarks & Mistakes — stored privately in-app.'}
                        </p>
                      </div>
                      <div
                        className="rounded-2xl px-3.5 py-2 flex items-center gap-2.5 shrink-0"
                        style={{
                          background: 'var(--glass-soft)',
                          border: '1px solid var(--glass-border)',
                        }}
                      >
                        <HardDrive className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-1)' }} />
                        <div className="text-[13px] font-bold tabular-nums">
                          {formatStorageBytes(offlineItems.reduce((s, x) => s + (x.sizeBytes || 0), 0))}{' '}
                          <span style={{ color: 'var(--text-dim)', fontWeight: 500 }}>
                            ({offlineItems.length})
                          </span>
                        </div>
                        {offlineItems.length > 0 &&
                          (confirmClearOffline ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await clearAllOfflineAssets();
                                  setConfirmClearOffline(false);
                                  setUser((u) => ({ ...u, offlineSaved: [] }));
                                  await refreshOfflineItems();
                                  toast(isHindi ? 'सभी डाउनलोड हटाए गए' : 'All downloads cleared');
                                }}
                                className="rounded-full px-2.5 py-1 text-[12px] font-bold bg-rose-500 text-white cursor-pointer border-0"
                              >
                                {isHindi ? 'पक्का?' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmClearOffline(false)}
                                className="glass-btn rounded-full px-2 py-1 text-[12px] font-semibold"
                              >
                                {isHindi ? 'नहीं' : 'No'}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmClearOffline(true)}
                              className="glass-btn rounded-full px-2.5 py-1 text-[12px] font-bold"
                              style={{ color: 'var(--accent-danger)' }}
                            >
                              {isHindi ? 'सब हटाएँ' : 'Clear All'}
                            </button>
                          ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          { id: 'all', label: isHindi ? 'सभी' : 'All' },
                          {
                            id: 'notes',
                            label: `${isHindi ? 'नोट्स' : 'Notes'} (${offlineItems.filter((x) => x.kind === 'note').length})`,
                          },
                          {
                            id: 'formulas',
                            label: `${isHindi ? 'फ़ॉर्मूला' : 'Formulas'} (${offlineItems.filter((x) => x.kind === 'formula').length})`,
                          },
                          {
                            id: 'audio',
                            label: `${isHindi ? 'ऑडियो' : 'Audio'} (${offlineItems.filter((x) => x.kind === 'audio').length})`,
                          },
                          {
                            id: 'bookmarks',
                            label: `${isHindi ? 'बुकमार्क' : 'Bookmarks'} (${user.bookmarks.length})`,
                          },
                          {
                            id: 'mistakes',
                            label: `${isHindi ? 'गलतियाँ' : 'Mistakes'} (${user.mistakeIds.length})`,
                          },
                        ] as const
                      ).map((pill) => (
                        <button
                          key={pill.id}
                          type="button"
                          onClick={() => {
                            setSavedFilter(pill.id);
                            if (pill.id === 'mistakes') resetQuiz(true, 0);
                          }}
                          className="glass-btn rounded-full px-3.5 min-h-[40px] text-[13.5px] font-bold"
                          style={
                            savedFilter === pill.id
                              ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                              : undefined
                          }
                        >
                          {pill.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Bookmarks Section */}
                  {(savedFilter === 'all' || savedFilter === 'bookmarks') && (
                    <div className="glass rounded-[24px] p-4 sm:p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="font-bold text-[18px] flex items-center gap-2">
                          <Bookmark className="w-5 h-5" style={{ color: 'var(--accent-1)' }} />
                          {isHindi ? 'बुकमार्क चैप्टर' : 'Bookmarked Chapters'}
                        </h3>
                        <span
                          className="text-[14px] font-bold px-2.5 py-0.5 rounded-full tabular-nums"
                          style={{ background: 'var(--pill-active)', color: 'var(--accent-1)' }}
                        >
                          {user.bookmarks.length}
                        </span>
                      </div>
                      {user.bookmarks.length === 0 ? (
                        <div className="text-[14.5px] py-3" style={{ color: 'var(--text-dim)' }}>
                          {isHindi
                            ? 'किसी भी चैप्टर में Bookmark दबाएँ — वह यहाँ दिखेगा।'
                            : 'Tap Bookmark inside any chapter to save it here.'}
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {user.bookmarks
                            .map((id) => catalogData.chapters.find((c) => c.id === id))
                            .filter((ch): ch is Chapter => Boolean(ch))
                            .map((ch) => (
                              <div
                                key={ch.id}
                                className="rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
                                style={{
                                  background: 'var(--glass-soft)',
                                  border: '1px solid var(--glass-border)',
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={() => openChapterMenu(ch.id)}
                                  className="min-w-0 flex-1 text-left bg-transparent border-0 p-0 cursor-pointer"
                                >
                                  <div className="font-bold text-[15.5px] truncate">
                                    {getChapterDisplayTitle(ch, contentMedium)}
                                  </div>
                                  <div className="text-[14.5px]" style={{ color: 'var(--text-dim)' }}>
                                    {ch.num} · {ch.classLevel} · {ch.examFocus}
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setUser((u) => ({
                                      ...u,
                                      bookmarks: u.bookmarks.filter((x) => x !== ch.id),
                                    }));
                                    toast(isHindi ? 'बुकमार्क हटाया गया' : 'Bookmark removed');
                                  }}
                                  className="glass-btn rounded-full w-10 h-10 flex items-center justify-center shrink-0"
                                  style={{ color: 'var(--accent-danger)' }}
                                  aria-label="Remove bookmark"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Private In-App Downloads: Notes, Formulas & Audio */}
                  {(
                    [
                      {
                        filter: 'notes',
                        kind: 'note',
                        tab: 'notes',
                        title: isHindi ? 'ऑफ़लाइन नोट्स' : 'Downloaded Notes',
                        empty: isHindi
                          ? 'किसी भी चैप्टर के Notes में "Save Offline" दबाएँ।'
                          : 'Tap "Save Offline" inside any chapter Notes tab.',
                        Icon: FileText,
                        color: 'var(--accent-1)',
                        bg: 'var(--pill-active)',
                      },
                      {
                        filter: 'formulas',
                        kind: 'formula',
                        tab: 'formula',
                        title: isHindi ? 'ऑफ़लाइन फ़ॉर्मूला शीट' : 'Downloaded Formulas',
                        empty: isHindi
                          ? 'किसी भी चैप्टर के Formula में "Download In-App" दबाएँ।'
                          : 'Tap "Download In-App" inside any chapter Formula tab.',
                        Icon: Sparkles,
                        color: 'var(--accent-3)',
                        bg: 'rgba(245,158,11,0.16)',
                      },
                      {
                        filter: 'audio',
                        kind: 'audio',
                        tab: 'audio',
                        title: isHindi ? 'ऑफ़लाइन ऑडियो' : 'Downloaded Audio',
                        empty: isHindi
                          ? 'ऑडियो रिवीज़न में "Save Offline" दबाएँ (वीडियो सिर्फ YouTube पर स्ट्रीम होगा)।'
                          : 'Tap "Save Offline" on Audio Revision (videos stream via YouTube only).',
                        Icon: Headphones,
                        color: 'var(--accent-2)',
                        bg: 'rgba(16,185,129,0.16)',
                      },
                    ] as const
                  )
                    .filter((sec) => savedFilter === 'all' || savedFilter === sec.filter)
                    .map((sec) => {
                      const items = offlineItems.filter((it) => it.kind === sec.kind);
                      return (
                        <div key={sec.kind} className="glass rounded-[24px] p-4 sm:p-5 space-y-3">
                          <div className="flex items-center justify-between">
                            <h3 className="font-bold text-[18px] flex items-center gap-2">
                              <sec.Icon className="w-5 h-5" style={{ color: sec.color }} />
                              {sec.title}
                            </h3>
                            <span
                              className="text-[13.5px] font-bold px-2.5 py-0.5 rounded-full tabular-nums"
                              style={{ background: sec.bg, color: sec.color }}
                            >
                              {items.length}
                            </span>
                          </div>
                          {items.length === 0 ? (
                            <div className="text-[14.5px] py-2" style={{ color: 'var(--text-dim)' }}>
                              {sec.empty}
                            </div>
                          ) : (
                            <div className="space-y-2.5">
                              {items.map((rec) => (
                                <div
                                  key={rec.id}
                                  className="rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
                                  style={{
                                    background: 'var(--glass-soft)',
                                    border: '1px solid var(--glass-border)',
                                  }}
                                >
                                  <button
                                    type="button"
                                    onClick={() => openChapter(rec.chapterId, sec.tab)}
                                    className="min-w-0 flex-1 text-left bg-transparent border-0 p-0 cursor-pointer"
                                  >
                                    <div className="font-bold text-[15.5px] truncate">
                                      {isHindi ? rec.hiTitle || rec.title : rec.title}
                                    </div>
                                    <div
                                      className="text-[13px] flex flex-wrap items-center gap-1.5"
                                      style={{ color: 'var(--text-dim)' }}
                                    >
                                      <span style={{ color: sec.color, fontWeight: 700 }}>
                                        {rec.hasBinary
                                          ? isHindi
                                            ? 'इन-ऐप PDF/ऑडियो'
                                            : 'In-app offline'
                                          : isHindi
                                            ? 'स्नैपशॉट'
                                            : 'Offline snapshot'}
                                      </span>
                                      <span>· {formatStorageBytes(rec.sizeBytes)}</span>
                                      <span>· {rec.metaLabel}</span>
                                    </div>
                                  </button>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => openChapter(rec.chapterId, sec.tab)}
                                      className="glass-btn rounded-full px-3 min-h-[38px] text-[13px] font-bold"
                                      style={{ color: sec.color }}
                                    >
                                      {isHindi ? 'खोलें' : 'Open'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await deleteOfflineAsset(rec.chapterId, rec.kind);
                                        await refreshOfflineItems();
                                        toast(isHindi ? 'डिलीट हो गया' : 'Deleted offline copy');
                                      }}
                                      className="glass-btn rounded-full w-9 h-9 flex items-center justify-center shrink-0"
                                      style={{ color: 'var(--accent-danger)' }}
                                      aria-label="Delete offline item"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}

                  {/* Mistakes Book Revision Section */}
                  {(savedFilter === 'all' || savedFilter === 'mistakes') && (
                    <div
                      className={`glass rounded-[24px] p-4 sm:p-5 space-y-3 ${quizShake ? 'quiz-shake' : ''}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-bold text-[18px] flex items-center gap-2">
                          <BookMarked className="w-5 h-5" style={{ color: 'var(--accent-danger)' }} />
                          {isHindi ? 'गलतियों की बुक (Mistakes)' : 'Mistake Book'}
                        </h3>
                        <span
                          className="text-[14px] font-bold px-2.5 py-0.5 rounded-full tabular-nums"
                          style={{ background: 'rgba(225,29,72,0.14)', color: 'var(--accent-danger)' }}
                        >
                          {user.mistakeIds.length}
                        </span>
                      </div>

                      {user.mistakeIds.length === 0 ? (
                        <div className="text-[14.5px] py-3" style={{ color: 'var(--text-dim)' }}>
                          {isHindi
                            ? 'बहुत बढ़िया! अभी कोई गलत प्रश्न सेव नहीं है। सही उत्तर देने पर गलती अपने-आप हट जाती है।'
                            : 'Awesome! No saved mistakes right now. Answering a mistake correctly clears it automatically.'}
                        </div>
                      ) : savedFilter !== 'mistakes' ? (
                        <div className="space-y-3">
                          <div className="text-[14.5px]" style={{ color: 'var(--text-sub)' }}>
                            {isHindi
                              ? `${user.mistakeIds.length} प्रश्न दोबारा अभ्यास के लिए सेव हैं।`
                              : `${user.mistakeIds.length} questions saved to retry and clear.`}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSavedFilter('mistakes');
                              resetQuiz(true, 0);
                            }}
                            className="primary-btn rounded-full px-5 min-h-[44px] text-[14.5px] font-bold"
                          >
                            {isHindi ? 'गलतियों का अभ्यास शुरू करें →' : 'Revise Mistakes →'}
                          </button>
                        </div>
                      ) : quizPool.length === 0 ? (
                        <div className="text-center py-6 space-y-2">
                          <div className="text-4xl">🎉</div>
                          <div className="font-bold text-[18px]">
                            {isHindi ? 'इस विषय में कोई गलती नहीं!' : 'No mistakes in this subject!'}
                          </div>
                        </div>
                      ) : quizDone ? (
                        <div className="text-center py-6 space-y-3">
                          <div className="text-4xl">
                            {quizScore / Math.max(1, quizPool.length) >= 0.8 ? '🏆' : '🎯'}
                          </div>
                          <div className="font-bold text-[21px] tabular-nums">
                            {isHindi ? 'स्कोर' : 'Score'}: {quizScore} / {quizPool.length}
                          </div>
                          <div className="flex flex-wrap justify-center gap-2">
                            <button
                              type="button"
                              onClick={openShareScore}
                              className="glass-btn rounded-full px-5 min-h-[44px] text-[14px] font-bold flex items-center gap-1.5"
                            >
                              <Share2 className="w-4 h-4" />
                              {isHindi ? 'शेयर करें' : 'Share Score'}
                            </button>
                            <button
                              type="button"
                              onClick={() => resetQuiz(true, 0)}
                              className="primary-btn rounded-full px-5 min-h-[44px] text-[14px] font-bold"
                            >
                              {isHindi ? 'दोबारा अभ्यास' : 'Practice Again'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[13.5px]">
                            <span className="font-bold tabular-nums" style={{ color: 'var(--text-sub)' }}>
                              Q{quizIdx + 1} / {quizPool.length}
                            </span>
                            <select
                              value={mistakeSubject}
                              onChange={(e) => {
                                setMistakeSubject(e.target.value);
                                setQuizIdx(0);
                                setQuizPicked(null);
                                setQuizGraded(null);
                              }}
                              className="glass-input rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold"
                            >
                              <option value="all">{isHindi ? 'सभी विषय' : 'All Subjects'}</option>
                              {catalogData.subjects.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {isHindi ? s.hiName : s.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <h4 className="text-[16.5px] font-bold leading-snug">
                            {quizPool[quizIdx].question}
                          </h4>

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
                                  type="button"
                                  disabled={quizGrading}
                                  onClick={() => handlePickQuiz(oi)}
                                  className="glass-btn rounded-2xl px-4 min-h-[48px] py-2.5 text-left text-[15px] font-semibold flex items-center gap-2.5 disabled:opacity-60"
                                  style={style}
                                >
                                  <span
                                    className="w-7 h-7 rounded-full flex items-center justify-center text-[13.5px] font-bold shrink-0"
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
                            <div className="space-y-3 pt-1">
                              <div
                                className="rounded-2xl p-3.5 text-[14.5px]"
                                style={{
                                  background: 'var(--glass-soft)',
                                  border: '1px solid var(--glass-border)',
                                }}
                              >
                                <b>
                                  {(
                                    quizGraded
                                      ? quizGraded.isCorrect
                                      : quizPicked === quizPool[quizIdx].correctIndex
                                  )
                                    ? isHindi
                                      ? '✅ सही! गलती लिस्ट से हट गई:'
                                      : '✅ Correct! Cleared from mistakes:'
                                    : isHindi
                                      ? '❌ फिर कोशिश करें:'
                                      : '❌ Review:'}
                                </b>{' '}
                                {quizGraded ? quizGraded.explanation : quizPool[quizIdx].explanation}
                              </div>
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={handleNextQuiz}
                                  className="primary-btn rounded-full px-5 min-h-[44px] text-[14.5px] font-bold"
                                >
                                  {quizIdx + 1 < quizPool.length
                                    ? isHindi
                                      ? 'अगला प्रश्न →'
                                      : 'Next Question →'
                                    : isHindi
                                      ? 'परिणाम देखें'
                                      : 'See Result'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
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
                              className="px-2 py-0.5 rounded-full text-[12px] font-bold shrink-0"
                              style={{ background: 'var(--pill-active)', color: 'var(--accent-1)' }}
                            >
                              Admin Verified
                            </span>
                          )}
                        </div>
                        <div className="text-[13.5px] truncate" style={{ color: 'var(--text-sub)' }}>
                          {trackLabel}
                        </div>
                        <div
                          className="text-[12.5px] font-semibold mt-0.5 flex flex-wrap items-center gap-1.5"
                          style={{ color: 'var(--accent-2)' }}
                        >
                          {isSupabaseConfigured ? (
                            sessionEmail ? (
                              <>
                                <span>
                                  {isHindi ? 'साइन इन:' : 'Signed in:'}{' '}
                                  {showFullEmail ? sessionEmail : maskEmail(sessionEmail)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setShowFullEmail((v) => !v)}
                                  className="underline bg-transparent border-0 p-0 cursor-pointer text-[12px] font-bold"
                                  style={{ color: 'var(--text-dim)' }}
                                >
                                  {showFullEmail ? (isHindi ? 'छुपाएँ' : 'Hide') : isHindi ? 'देखें' : 'Show'}
                                </button>
                              </>
                            ) : (
                              'Tap Sign In to sync across devices'
                            )
                          ) : (
                            'Local Mode · Demo Data'
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        onClick={() => setModal('editProfile')}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[13.5px] font-bold flex items-center gap-1.5"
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
                        className="primary-btn rounded-full px-4 min-h-[40px] text-[13.5px] font-bold"
                      >
                        {sessionEmail ? 'Account' : 'Sign In'}
                      </button>
                      {canSeeAdmin && (
                        <button
                          onClick={() => {
                            setShowAdmin(true);
                            if (isSupabaseConfigured) refreshAdminStats();
                          }}
                          className="glass-btn rounded-full px-4 min-h-[40px] text-[13.5px] font-semibold flex items-center gap-1.5"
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
                          title={
                            isHindi
                              ? 'एक दिन छूटे तो स्ट्रीक अपने आप बच जाती है'
                              : 'Protects your streak automatically if you miss 1 day'
                          }
                          className="px-2.5 py-1 rounded-full text-[12px] font-bold flex items-center gap-1 tabular-nums"
                          style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                        >
                          <Snowflake className="w-3.5 h-3.5" style={{ color: 'var(--accent-1)' }} />
                          {user.freezes} Freeze
                        </span>
                      </div>
                      <p className="text-[12.5px] -mt-1.5" style={{ color: 'var(--text-dim)' }}>
                        {isHindi
                          ? 'Freeze: 1 दिन पढ़ाई छूटने पर स्ट्रीक अपने आप सुरक्षित रहती है।'
                          : 'Freeze: saves your streak automatically if you miss 1 day.'}
                      </p>
                      <div className="grid grid-cols-2 gap-2.5">
                        {[
                          {
                            Icon: Sparkles,
                            name: 'First Step',
                            unlocked: user.xp >= 10,
                            progress: `${Math.min(user.xp, 10)}/10 XP`,
                            rule: isHindi ? '10 XP कमाएँ' : 'Earn 10 XP',
                          },
                          {
                            Icon: Flame,
                            name: '3-Day Streak',
                            unlocked: user.streak >= 3,
                            progress: `${Math.min(user.streak, 3)}/3d`,
                            rule: isHindi ? '3 दिन पढ़ाई' : 'Study 3 days',
                          },
                          {
                            Icon: Award,
                            name: 'Quiz Starter',
                            unlocked: user.solvedQuizCount >= 2,
                            progress: `${Math.min(user.solvedQuizCount, 2)}/2 MCQ`,
                            rule: isHindi ? '2 सही MCQ' : '2 correct MCQs',
                          },
                          {
                            Icon: Zap,
                            name: 'Level 2+',
                            unlocked: levelInfo.level >= 2,
                            progress: `${Math.min(user.xp, 100)}/100 XP`,
                            rule: isHindi ? 'लेवल 2 पहुँचें' : 'Reach Level 2',
                          },
                        ].map((b) => (
                          <div
                            key={b.name}
                            className="rounded-2xl p-3 flex flex-col items-center justify-center text-center gap-1"
                            style={{
                              background: b.unlocked ? 'var(--pill-active)' : 'var(--glass-soft)',
                              border: `1px solid ${b.unlocked ? 'var(--pill-active-border)' : 'var(--glass-border)'}`,
                              opacity: b.unlocked ? 1 : 0.72,
                            }}
                          >
                            <b.Icon
                              className="w-5 h-5"
                              style={{ color: b.unlocked ? 'var(--accent-1)' : 'var(--text-dim)' }}
                            />
                            <div className="text-[13.5px] font-bold leading-tight">{b.name}</div>
                            <div className="text-[12px]" style={{ color: 'var(--text-sub)' }}>
                              {b.unlocked ? (isHindi ? '✓ अनलॉक' : '✓ Unlocked') : b.rule}
                            </div>
                            <div
                              className="text-[12px] font-mono font-bold tabular-nums"
                              style={{ color: b.unlocked ? 'var(--accent-2)' : 'var(--text-dim)' }}
                            >
                              {b.progress}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Leaderboard (moved from Home for a clean Home screen) */}
                    <div className="glass rounded-[24px] p-4 sm:p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-bold text-[17px] flex items-center gap-2">
                          <Trophy className="w-5 h-5" style={{ color: 'var(--accent-3)' }} />
                          {isHindi ? 'लीडरबोर्ड' : 'Leaderboard'}
                        </h2>
                        <div className="flex gap-1.5">
                          {(['all', 'track'] as const).map((sc) => (
                            <button
                              key={sc}
                              type="button"
                              onClick={() => setLbScope(sc)}
                              className="glass-btn rounded-full px-3 py-1 text-[14px] font-bold"
                              style={
                                lbScope === sc
                                  ? { background: 'var(--pill-active)', borderColor: 'var(--accent-1)' }
                                  : undefined
                              }
                            >
                              {sc === 'all'
                                ? isHindi
                                  ? 'सभी'
                                  : 'All India'
                                : isHindi
                                  ? 'मेरा ट्रैक'
                                  : 'My Track'}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-2">
                        {leaderboard.slice(0, 8).map((u, idx) => (
                          <div
                            key={`${u.nickname}-${idx}`}
                            className="rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3"
                            style={{
                              background: u.isMe ? 'var(--pill-active)' : 'var(--glass-soft)',
                              border: `1px solid ${u.isMe ? 'var(--pill-active-border)' : 'var(--glass-border)'}`,
                            }}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="font-mono font-extrabold text-[14px] w-7 text-center shrink-0">
                                {u.xp <= 0
                                  ? '—'
                                  : idx === 0
                                    ? '🥇'
                                    : idx === 1
                                      ? '🥈'
                                      : idx === 2
                                        ? '🥉'
                                        : `#${idx + 1}`}
                              </span>
                              <span className="text-xl shrink-0">{u.avatar || '🎓'}</span>
                              <div className="min-w-0">
                                <div className="text-[14.5px] font-bold truncate">{u.nickname}</div>
                                <div className="text-[13.5px] truncate" style={{ color: 'var(--text-dim)' }}>
                                  {u.cls}
                                </div>
                              </div>
                            </div>
                            <span
                              className="font-mono font-bold text-[14px] shrink-0 tabular-nums"
                              style={{ color: 'var(--accent-2)' }}
                            >
                              {u.xp} XP
                            </span>
                          </div>
                        ))}
                        {leaderboard.length === 0 && (
                          <div
                            className="rounded-2xl px-3.5 py-4 text-[14px] text-center"
                            style={{ color: 'var(--text-dim)' }}
                          >
                            {isHindi ? 'अभी कोई लाइव रैंकिंग डेटा नहीं है।' : 'No live leaderboard data yet.'}
                          </div>
                        )}
                      </div>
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
                          <div className="text-[13.5px] truncate" style={{ color: 'var(--text-sub)' }}>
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
                              <div className="font-bold text-[14.5px] truncate">{bk.title}</div>
                              <div className="text-[12px] truncate" style={{ color: 'var(--text-dim)' }}>
                                {bk.subtitle}
                              </div>
                            </div>
                            <ExternalLink className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-1)' }} />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Pro / Support card retired: students are not shown a "Coming soon" upsell. */}

                  {/* Preferences, Privacy, Terms & Help */}
                  <div className="glass rounded-[24px] p-4 space-y-3">
                    <h2 className="font-bold text-[15px]">Preferences, Privacy &amp; Help</h2>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const next = contentMedium === 'hi' ? 'en' : 'hi';
                          setUser((u) => ({ ...u, contentMedium: next, lang: next }));
                          toast(
                            next === 'hi'
                              ? 'Study Medium: Hindi Medium (chapter list switched to Hindi)'
                              : 'Study Medium: English Medium (chapter list switched to English)',
                          );
                        }}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[13.5px] font-semibold flex items-center gap-1.5"
                      >
                        <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--accent-1)' }} />
                        {isHindi ? 'माध्यम:' : 'Medium:'}{' '}
                        {(user.contentMedium || user.lang) === 'hi' ? 'Hindi' : 'English'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !user.hideOnLeaderboard;
                          setUser((u) => ({ ...u, hideOnLeaderboard: next }));
                          toast(next ? 'Hidden from public leaderboard preview.' : 'Visible on leaderboard.');
                        }}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[13.5px] font-semibold flex items-center gap-1.5"
                      >
                        {user.hideOnLeaderboard ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                        {user.hideOnLeaderboard
                          ? isHindi
                            ? 'लीडरबोर्ड: छुपा हुआ'
                            : 'Leaderboard: Hidden'
                          : isHindi
                            ? 'लीडरबोर्ड: दिख रहा'
                            : 'Leaderboard: Visible'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setModal('xpGuide')}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[13.5px] font-semibold flex items-center gap-1.5"
                      >
                        <Zap className="w-3.5 h-3.5" style={{ color: 'var(--accent-3)' }} />
                        {isHindi ? 'XP गाइड' : 'XP Guide'}
                      </button>
                      <button
                        onClick={() => setUser((u) => ({ ...u, liteMode: !u.liteMode }))}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[13.5px] font-semibold flex items-center gap-1.5"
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
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[13.5px] font-semibold flex items-center gap-1.5"
                      >
                        <Bell className="w-3.5 h-3.5" /> Enable Reminders
                      </button>
                      <button
                        onClick={() => {
                          setReportTargetMcq(null);
                          setModal('bug');
                        }}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[13.5px] font-semibold flex items-center gap-1.5"
                      >
                        <Bug className="w-3.5 h-3.5" />{' '}
                        {isHindi ? 'मदद / गलती रिपोर्ट करें' : 'Help / Report Mistake'}
                      </button>
                      <Link
                        href="/privacy"
                        prefetch={false}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[13.5px] font-semibold flex items-center gap-1.5"
                      >
                        <Lock className="w-3.5 h-3.5" /> Privacy Policy
                      </Link>
                      <Link
                        href="/terms"
                        prefetch={false}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[13.5px] font-semibold flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" /> Terms
                      </Link>
                      <button
                        onClick={handleExportBackup}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[13.5px] font-semibold flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" /> Export Data
                      </button>
                      <button
                        onClick={() => setModal('deleteConfirm')}
                        className="glass-btn rounded-full px-3.5 min-h-[40px] text-[13.5px] font-semibold flex items-center gap-1.5"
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
              className="relative flex-1 flex flex-col items-center justify-center gap-0.5 min-h-[50px] rounded-[18px] text-[13.5px] font-bold cursor-pointer"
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
              <Icon className="w-[20px] h-[20px] relative z-10" />
              <span className="relative z-10">{isHindi ? item.hi : item.en}</span>
            </button>
          );
        })}
      </nav>

      {/* Chapter Reader Overlay (with Tablet Split-View) */}
      <AnimatePresence>
        {activeChapter && (
          <ChapterReader
            key={`${activeChapter.id}-${chapterInitialTab}`}
            chapter={activeChapter}
            siblingChapters={siblingChapters}
            onSelectChapter={(id) => openChapter(id, chapterInitialTab)}
            subject={activeSubject || undefined}
            lang={user.lang}
            studentName={user.nickname}
            initialTab={chapterInitialTab}
            mcqs={data.mcqs.filter((m) => m.published !== false && m.chapterId === activeChapter.id)}
            isBookmarked={user.bookmarks.includes(activeChapter.id)}
            noteDone={user.completedNotes.includes(activeChapter.id)}
            videoDone={user.completedVideos.includes(activeChapter.id)}
            audioDone={user.completedAudios.includes(activeChapter.id)}
            onBack={() => setActiveChapterId(null)}
            onOfflineChanged={() => void refreshOfflineItems()}
            onBestMcqScore={(score, total) => {
              setUser((u) => {
                const prevBest = u.chapterQuizBest?.[activeChapter.id];
                if (prevBest && prevBest.score / Math.max(1, prevBest.total) >= score / Math.max(1, total)) {
                  return u;
                }
                return {
                  ...u,
                  chapterQuizBest: { ...(u.chapterQuizBest || {}), [activeChapter.id]: { score, total } },
                };
              });
            }}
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
            onStartActivity={handleStartChapterActivity}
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
            data={searchData}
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
            data={catalogData}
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
              if (isCatalogChapterId(id)) {
                const target = catalogData.chapters.find((c) => c.id === id);
                if (!target) return;
                const hidden: Chapter = { ...target, published: false };
                setData((d) => ({
                  ...d,
                  chapters: d.chapters.some((x) => x.id === id)
                    ? d.chapters.map((x) => (x.id === id ? hidden : x))
                    : [hidden, ...d.chapters],
                }));
                if (isSupabaseConfigured) {
                  const err = await upsertChapterRemote(hidden);
                  if (err) return toast(`Cloud update failed: ${err}`);
                }
                return toast('Built-in chapter hidden as Draft');
              }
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
                    className="glass-btn rounded-full px-2.5 py-1 text-[12px] font-semibold"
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
                    className="glass-btn rounded-full px-2.5 py-1 text-[12px] font-semibold"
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
                  <div className="text-[14.5px] py-8 text-center" style={{ color: 'var(--text-dim)' }}>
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
                      <div className="text-[14px] mt-1" style={{ color: 'var(--text-sub)' }}>
                        {n.body}
                      </div>
                      <div className="text-[12px] mt-1.5" style={{ color: 'var(--text-dim)' }}>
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

              {modal === 'pyq' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-[18px]">
                      {isHindi ? 'वास्तविक PYQ प्रश्न' : 'Verified PYQ Questions'}
                    </h3>
                    <button
                      onClick={() => setModal('none')}
                      className="glass-btn w-9 h-9 rounded-full flex items-center justify-center"
                      aria-label="Close"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {pyqMcqs.length === 0 ? (
                    <div
                      className="rounded-2xl p-5 text-center text-[14.5px]"
                      style={{ color: 'var(--text-dim)' }}
                    >
                      {isHindi
                        ? 'अभी आपके ट्रैक के लिए कोई सत्यापित PYQ अपलोड नहीं हुआ है। सामान्य अभ्यास MCQs Practice टैब में उपलब्ध हैं।'
                        : 'No verified Previous Year Questions are uploaded for your track yet. Regular practice MCQs are available in the Practice tab.'}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {pyqMcqs.map((m) => (
                        <div
                          key={m.id}
                          className="rounded-2xl p-4 space-y-2"
                          style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                        >
                          <div className="flex flex-wrap items-center gap-2 text-[12.5px] font-bold">
                            <span
                              className="px-2 py-0.5 rounded-full"
                              style={{ background: 'var(--pill-active)', color: 'var(--accent-1)' }}
                            >
                              {m.pyqYear}
                            </span>
                            {m.pyqExam && <span>{m.pyqExam}</span>}
                            {m.pyqShift && <span>· {m.pyqShift}</span>}
                          </div>
                          <div className="font-semibold text-[14.5px]">{m.question}</div>
                          <div className="text-[13.5px]" style={{ color: 'var(--accent-2)' }}>
                            {isHindi ? 'सही उत्तर' : 'Answer'}: {m.options[m.correctIndex]}
                          </div>
                          {m.explanation && (
                            <div className="text-[13px]" style={{ color: 'var(--text-dim)' }}>
                              {m.explanation}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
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
                    {(() => {
                      const fcSubj = catalogData.subjects.find((s) => s.id === flashCard.subjectId);
                      return fcSubj ? (
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[12px] font-bold mb-2"
                          style={{
                            background: 'var(--pill-active)',
                            color: 'var(--accent-1)',
                            border: '1px solid var(--pill-active-border)',
                          }}
                        >
                          {isHindi ? fcSubj.hiName : fcSubj.name}
                        </span>
                      ) : null;
                    })()}
                    <div
                      className="text-[12px] font-bold uppercase mb-2"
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
                      className="glass-btn rounded-full py-2.5 text-[14px] font-bold"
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
                      className="primary-btn rounded-full py-2.5 text-[14px] font-bold"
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
                        className="rounded-2xl p-3.5 text-[14.5px]"
                        style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                      >
                        <div
                          className="text-[12px] font-bold uppercase mb-1"
                          style={{ color: 'var(--text-dim)' }}
                        >
                          Signed in as
                        </div>
                        <div className="font-bold break-all">{sessionEmail}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setModal('editProfile')}
                        className="primary-btn w-full rounded-full py-2.5 text-[14.5px] font-bold"
                      >
                        Edit Profile, Avatar &amp; Track
                      </button>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="glass-btn w-full rounded-full py-2.5 text-[14.5px] font-bold flex items-center justify-center gap-2"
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
                              className="rounded-full py-1.5 text-[14px] font-bold"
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
                        className="glass-btn w-full rounded-full py-2.5 text-[14.5px] font-bold disabled:opacity-60"
                      >
                        Continue with Google
                      </button>
                      <div className="text-center text-[12px]" style={{ color: 'var(--text-dim)' }}>
                        — or continue with email —
                      </div>
                      {(!isSupabaseConfigured || authMode === 'signup') && (
                        <input
                          required
                          value={authNick}
                          onChange={(e) => setAuthNick(e.target.value)}
                          placeholder="Public nickname"
                          className="glass-input w-full rounded-xl px-3.5 py-2.5 text-[14.5px]"
                        />
                      )}
                      <input
                        required={isSupabaseConfigured}
                        type="email"
                        autoComplete="email"
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        placeholder="Email address"
                        className="glass-input w-full rounded-xl px-3.5 py-2.5 text-[14.5px]"
                      />
                      <div className="relative">
                        <input
                          required={isSupabaseConfigured}
                          type={showPassword ? 'text' : 'password'}
                          autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'}
                          value={authPassword}
                          onChange={(e) => setAuthPassword(e.target.value)}
                          placeholder="Password (min 6 characters)"
                          className="glass-input w-full rounded-xl pl-3.5 pr-10 py-2.5 text-[14.5px]"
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
                        <div className="rounded-xl px-3 py-2 text-[13.5px] font-medium bg-rose-500/12 text-rose-600">
                          {authError}
                        </div>
                      )}
                      {authMsg && (
                        <div className="rounded-xl px-3 py-2 text-[13.5px] font-medium bg-emerald-500/12 text-emerald-700">
                          {authMsg}
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={authBusy}
                        className="primary-btn w-full rounded-full py-2.5 text-[14.5px] font-bold disabled:opacity-60"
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
                        <div className="flex items-center justify-between text-[13.5px] font-semibold">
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
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-[14.5px]"
                  />
                  {authError && (
                    <div className="rounded-xl px-3 py-2 text-[13.5px] bg-rose-500/12 text-rose-600">
                      {authError}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="primary-btn w-full rounded-full py-2.5 text-[14.5px] font-bold"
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
                  <p className="text-[14.5px]" style={{ color: 'var(--text-sub)' }}>
                    {sessionUserId
                      ? 'This permanently removes your account, XP, streak, bookmarks, and mistake book from StudySphere cloud and this device.'
                      : 'This clears all saved progress on this device.'}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setModal('none')}
                      className="glass-btn rounded-full py-2.5 text-[14.5px] font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={deleteBusy}
                      onClick={handleDeleteAccountConfirmed}
                      className="rounded-full py-2.5 text-[14.5px] font-bold text-white"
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
                    <div
                      className="rounded-xl p-2.5 text-[13.5px]"
                      style={{ background: 'var(--glass-soft)' }}
                    >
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
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-[14.5px]"
                  />
                  <button
                    type="submit"
                    className="primary-btn w-full rounded-full py-2.5 text-[14.5px] font-bold"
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

              {modal === 'xpGuide' && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[17px]">
                      {isHindi ? 'XP और लेवल गाइड' : 'XP & Levels Guide'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setModal('none')}
                      className="glass-btn w-9 h-9 rounded-full flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-[13.5px]" style={{ color: 'var(--text-sub)' }}>
                    {isHindi
                      ? 'रोज़ कोई XP लिमिट नहीं है — जितना सच में पढ़ेंगे, उतना XP मिलेगा।'
                      : 'No daily XP cap — genuine study always earns fair verified XP.'}
                  </p>
                  <div className="space-y-2 text-[14px]">
                    {[
                      { label: isHindi ? 'सही MCQ उत्तर' : 'Correct MCQ Answer', xp: '+5 XP' },
                      { label: isHindi ? 'फ़्लैशकार्ड रिवीज़न' : 'Flashcard Mastered', xp: '+10 XP' },
                      { label: isHindi ? 'ऑडियो / नोट्स पूर्ण' : 'Notes / Audio Complete', xp: '+15–20 XP' },
                      { label: isHindi ? '25m फोकस टाइमर पूर्ण' : '25m Focus Session', xp: '+25 XP' },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                        style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                      >
                        <span className="font-semibold">{row.label}</span>
                        <span
                          className="font-mono font-bold tabular-nums"
                          style={{ color: 'var(--accent-2)' }}
                        >
                          {row.xp}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div
                    className="rounded-2xl p-3 text-[13px]"
                    style={{ background: 'var(--pill-active)', color: 'var(--text-sub)' }}
                  >
                    {isHindi
                      ? 'हर 100 XP पर नया लेवल अनलॉक होता है: Beginner → Scholar (Lv 2) → Dedicated Scholar (Lv 5) → Board Master (Lv 10) → JEE/NEET Warrior (Lv 20)।'
                      : 'Every 100 XP unlocks the next level: Beginner → Scholar (Lv 2) → Dedicated Scholar (Lv 5) → Board Master (Lv 10) → JEE/NEET Warrior (Lv 20).'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setModal('none')}
                    className="primary-btn w-full rounded-full py-2.5 text-[14px] font-bold"
                  >
                    {isHindi ? 'समझ गया' : 'Got It'}
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
