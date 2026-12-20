import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { useClassHubData } from './hooks/useClassHubData';
import { useAuth } from './hooks/useAuth';
import { useDebouncedValue } from './hooks/useDebouncedValue';
import { useTheme } from './hooks/useTheme';
import { BATCH_OPTIONS } from './data/defaultTimetable';
import { BATCH_STORAGE_KEY } from './utils/formatters';
import { isSupabaseConfigured, supabase } from './lib/supabaseClient';
import Sidebar from './components/Sidebar';
import OverviewView from './components/OverviewView';
import WeeklyTimetableSection from './components/WeeklyTimetableSection';
import ClassTrackerView from './components/ClassTrackerView';
import NotesVaultView from './components/NotesVaultView';
import SyllabusView from './components/SyllabusView';
import ToastContainer from './components/ToastContainer';
import {
  ClassTrackerSkeleton,
  NotesVaultSkeleton,
  OverviewSkeleton,
} from './components/Skeletons';

const AuthModal = lazy(() => import('./components/AuthModal'));
const AdminStudioModal = lazy(() => import('./components/AdminStudioModal'));
const PreviewModal = lazy(() => import('./components/PreviewModal'));
const SubmitNoteModal = lazy(() => import('./components/SubmitNoteModal'));

function readStoredBatch() {
  try {
    const val = window.localStorage.getItem(BATCH_STORAGE_KEY);
    return BATCH_OPTIONS.includes(val) ? val : 'ALL';
  } catch {
    return 'ALL';
  }
}

function ModalLoadingFallback() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#131313]/30 backdrop-blur-[2px] dark:bg-black/60">
      <div className="bento-card flex items-center gap-2.5 rounded-2xl px-5 py-3.5 text-sm font-semibold text-[#131313] dark:text-[#F5F4F0]">
        <Loader2 className="h-4 w-4 animate-spin text-[#F5A623]" />
        <span>Loading...</span>
      </div>
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 200);
  const [selectedBatch, setSelectedBatch] = useState(readStoredBatch);
  const [trackerSubject, setTrackerSubject] = useState('ALL');
  const [vaultSubject, setVaultSubject] = useState('ALL');
  const [syllabusSubject, setSyllabusSubject] = useState('MA11CT01');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isAdminStudioOpen, setIsAdminStudioOpen] = useState(false);
  const [isSubmitNoteOpen, setIsSubmitNoteOpen] = useState(false);
  const [submitNoteSubject, setSubmitNoteSubject] = useState('ALL');
  const [reopenSubmitAfterAuth, setReopenSubmitAfterAuth] = useState(false);
  const [timetableVersion, setTimetableVersion] = useState(0);
  const [syllabusVersion, setSyllabusVersion] = useState(0);
  const [previewResource, setPreviewResource] = useState(null);
  const [pendingNotesCount, setPendingNotesCount] = useState(null);
  const [toasts, setToasts] = useState([]);

  const {
    announcements,
    subjects,
    classLogs,
    notes,
    hasMoreLogs,
    hasMoreNotes,
    totalLogsCount,
    totalNotesCount,
    loading,
    isRefreshing,
    loadingMoreLogs,
    loadingMoreNotes,
    error,
    refetch,
    refreshTable,
    loadMoreClassLogs,
    loadMoreNotes,
  } = useClassHubData();

  const { user, profile, signIn, signUp, signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const isAdmin = profile?.role === 'admin';

  const handleBatchChange = useCallback((nextBatch) => {
    setSelectedBatch(nextBatch);
    try {
      window.localStorage.setItem(BATCH_STORAGE_KEY, nextBatch);
    } catch {
      // Ignore storage failures
    }
  }, []);

  // Fetch pending notes count only for admins (shown in KPI 2 subtext)
  const refreshPendingCount = useCallback(async () => {
    if (!isAdmin || !isSupabaseConfigured || !supabase) {
      setPendingNotesCount(null);
      return;
    }
    const { count, error: countErr } = await supabase
      .from('notes')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending');
    if (!countErr) {
      setPendingNotesCount(count ?? 0);
    }
  }, [isAdmin]);

  useEffect(() => {
    refreshPendingCount();
  }, [refreshPendingCount]);

  useEffect(() => {
    if (user && reopenSubmitAfterAuth) {
      setIsAuthModalOpen(false);
      setIsSubmitNoteOpen(true);
      setReopenSubmitAfterAuth(false);
    }
  }, [user, reopenSubmitAfterAuth]);

  const handleOpenSubmitNote = useCallback((subjectCode = 'ALL') => {
    setSubmitNoteSubject(subjectCode || 'ALL');
    setIsSubmitNoteOpen(true);
  }, []);

  const handleNoteSubmitted = useCallback(async () => {
    await refreshTable('notes');
    refreshPendingCount();
  }, [refreshTable, refreshPendingCount]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ type = 'success', title, message }) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, title, message }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4000);
    },
    [dismissToast]
  );

  const handleSignOut = async () => {
    try {
      await signOut();
      setIsAdminStudioOpen(false);
      setPendingNotesCount(null);
      addToast({
        type: 'success',
        title: 'Signed out',
        message: 'You have been signed out cleanly.',
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Sign out failed',
        message: err?.message,
      });
    }
  };

  const handleNavigateToSubject = (targetTab, subjectCode) => {
    if (targetTab === 'tracker') {
      setTrackerSubject(subjectCode);
    } else if (targetTab === 'vault') {
      setVaultSubject(subjectCode);
    } else if (targetTab === 'syllabus') {
      setSyllabusSubject(subjectCode);
    }
    setActiveTab(targetTab);
    window.scrollTo(0, 0);
  };

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    window.scrollTo(0, 0);
  };

  const handleStudioDataChanged = useCallback(
    async (tableName) => {
      if (tableName === 'timetable_overrides') {
        setTimetableVersion((v) => v + 1);
        return;
      }
      await refreshTable(tableName);
      if (tableName === 'notes') {
        refreshPendingCount();
      }
    },
    [refreshTable, refreshPendingCount]
  );

  return (
    <div className="min-h-screen bg-[#F6F6F3] p-3 text-[#131313] transition-colors duration-200 dark:bg-[#121210] dark:text-[#F5F4F0] sm:p-4 lg:p-5">
      <div className="mx-auto flex max-w-[1440px] flex-col md:flex-row md:gap-4 lg:gap-5">
        <Sidebar
          activeTab={activeTab}
          onTabChange={handleTabChange}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedBatch={selectedBatch}
          onBatchChange={handleBatchChange}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          user={user}
          profile={profile}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onSignOut={handleSignOut}
          onOpenAdminStudio={() => setIsAdminStudioOpen(true)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <main className="flex-1">
            {error && !loading && (
              <div className="mb-5 flex flex-col justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-red-900/50 dark:bg-red-950/35 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B01212] dark:text-[#F87171]" />
                  <div>
                    <p className="text-sm font-semibold text-[#B01212] dark:text-red-300">
                      Failed to fetch live Supabase data
                    </p>
                    <p className="mt-0.5 text-xs text-rose-700 dark:text-red-300/80">{error}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={refetch}
                  disabled={isRefreshing}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#B01212] transition-colors hover:bg-rose-100 disabled:opacity-60 dark:border-red-900/50 dark:bg-[#1C1B18] dark:text-[#F87171] dark:hover:bg-red-950/50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                  />
                  <span>Retry</span>
                </button>
              </div>
            )}

            {loading ? (
              <>
                {activeTab === 'overview' && <OverviewSkeleton />}
                {activeTab === 'tracker' && <ClassTrackerSkeleton />}
                {activeTab === 'vault' && <NotesVaultSkeleton />}
                {(activeTab === 'timetable' || activeTab === 'syllabus') && (
                  <OverviewSkeleton />
                )}
              </>
            ) : (
              <>
                {activeTab === 'overview' && (
                  <OverviewView
                    announcements={announcements}
                    classLogs={classLogs}
                    notesVault={notes}
                    totalLogsCount={totalLogsCount}
                    totalNotesCount={totalNotesCount}
                    pendingNotesCount={pendingNotesCount}
                    isAdmin={isAdmin}
                    selectedBatch={selectedBatch}
                    onBatchChange={handleBatchChange}
                    timetableVersion={timetableVersion}
                    syllabusVersion={syllabusVersion}
                    searchQuery={debouncedSearchQuery}
                    onNavigateToSubject={handleNavigateToSubject}
                    onSwitchTab={handleTabChange}
                    onToast={addToast}
                    onPreviewResource={setPreviewResource}
                    onOpenSubmitNote={handleOpenSubmitNote}
                  />
                )}

                {activeTab === 'timetable' && (
                  <WeeklyTimetableSection
                    timetableVersion={timetableVersion}
                    selectedBatch={selectedBatch}
                    onBatchChange={handleBatchChange}
                    onSelectSlot={(code) =>
                      handleNavigateToSubject('syllabus', code)
                    }
                  />
                )}

                {activeTab === 'tracker' && (
                  <ClassTrackerView
                    subjects={subjects}
                    classLogs={classLogs}
                    totalLogsCount={totalLogsCount}
                    hasMoreLogs={hasMoreLogs}
                    loadingMoreLogs={loadingMoreLogs}
                    onLoadMoreLogs={loadMoreClassLogs}
                    selectedSubject={trackerSubject}
                    onSubjectChange={setTrackerSubject}
                    searchQuery={searchQuery}
                    debouncedSearchQuery={debouncedSearchQuery}
                    onSearchChange={setSearchQuery}
                    onToast={addToast}
                    onPreviewResource={setPreviewResource}
                  />
                )}

                {activeTab === 'vault' && (
                  <NotesVaultView
                    subjects={subjects}
                    notesVault={notes}
                    totalNotesCount={totalNotesCount}
                    hasMoreNotes={hasMoreNotes}
                    loadingMoreNotes={loadingMoreNotes}
                    onLoadMoreNotes={loadMoreNotes}
                    selectedSubject={vaultSubject}
                    onSubjectChange={setVaultSubject}
                    searchQuery={searchQuery}
                    debouncedSearchQuery={debouncedSearchQuery}
                    onSearchChange={setSearchQuery}
                    onToast={addToast}
                    onPreviewResource={setPreviewResource}
                    onOpenSubmitNote={handleOpenSubmitNote}
                  />
                )}

                {activeTab === 'syllabus' && (
                  <SyllabusView
                    selectedCode={syllabusSubject}
                    onSelectCode={setSyllabusSubject}
                    notesVault={notes}
                    onNavigateToSubject={handleNavigateToSubject}
                    onProgressChange={() => setSyllabusVersion((v) => v + 1)}
                    onPreviewResource={setPreviewResource}
                  />
                )}
              </>
            )}
          </main>

          <footer className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-[#E8E5DF] pt-4 text-xs text-[#737373] dark:border-[#2C2A24] dark:text-[#A19E95] sm:flex-row">
            <p>
              <span className="font-semibold text-[#131313] dark:text-[#F5F4F0]">ClassHub</span> · UVCE AI &amp; DS Batch 2030
            </p>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#178E17] dark:text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-[#25CD25]" />
                {isRefreshing ? 'Syncing...' : 'Supabase Connected'}
              </span>
              <button
                type="button"
                onClick={refetch}
                disabled={loading || isRefreshing}
                className="inline-flex items-center gap-1 rounded-lg border border-[#EFECE6] bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-[#131313] transition-colors hover:border-[#FFCD71] hover:bg-[#FFF7E8] disabled:opacity-50 dark:border-[#2C2A24] dark:bg-[#1C1B18] dark:text-[#F5F4F0] dark:hover:border-[#F5A623] dark:hover:bg-[#2B2316]"
              >
                <RefreshCw
                  className={`h-3 w-3 ${isRefreshing ? 'animate-spin' : ''}`}
                />
                <span>Refresh</span>
              </button>
            </div>
          </footer>
        </div>
      </div>

      {isAuthModalOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <AuthModal
            isOpen={isAuthModalOpen}
            onClose={() => {
              setIsAuthModalOpen(false);
              setReopenSubmitAfterAuth(false);
            }}
            onSignIn={signIn}
            onSignUp={signUp}
            onToast={addToast}
          />
        </Suspense>
      )}

      {isSubmitNoteOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <SubmitNoteModal
            isOpen={isSubmitNoteOpen}
            onClose={() => setIsSubmitNoteOpen(false)}
            subjects={subjects}
            initialSubjectCode={submitNoteSubject}
            user={user}
            profile={profile}
            onSubmitted={handleNoteSubmitted}
            onOpenAuth={() => {
              setIsSubmitNoteOpen(false);
              setReopenSubmitAfterAuth(true);
              setIsAuthModalOpen(true);
            }}
            onToast={addToast}
          />
        </Suspense>
      )}

      {isAdmin && isAdminStudioOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <AdminStudioModal
            isOpen={isAdminStudioOpen}
            onClose={() => setIsAdminStudioOpen(false)}
            profile={profile}
            subjects={subjects}
            classLogs={classLogs}
            onDataChanged={handleStudioDataChanged}
            onPreviewResource={setPreviewResource}
            onToast={addToast}
          />
        </Suspense>
      )}

      {previewResource && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <PreviewModal
            resource={previewResource}
            onClose={() => setPreviewResource(null)}
          />
        </Suspense>
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
