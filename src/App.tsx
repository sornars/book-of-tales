import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CodexManagerModal } from './components/CodexManagerModal';
import { DrawerPanel } from './components/DrawerPanel';
import { HeaderBar } from './components/HeaderBar';
import { LookupBar } from './components/LookupBar';
import { SettingsModal } from './components/SettingsModal';
import { TableContextBar } from './components/TableContextBar';
import { TaleView } from './components/TaleView';
import { SAMPLE_TALES } from './data/sampleTales';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useResolvedTheme } from './hooks/useResolvedTheme';
import { useWakeLock } from './hooks/useWakeLock';
import {
  getBookmarkItem,
  hasBookmark,
  normalizeBookmarks,
  removeBookmarkItem,
  toggleBookmarkItem,
  updateBookmarkColor,
  updateBookmarkNote,
} from './lib/bookmarks';
import type { TableContext } from './lib/formulaEval';
import {
  getTaleEntry,
  loadCodexWithOrigin,
  normalizeEntryId,
  type CodexOrigin,
} from './lib/talesLoader';
import { normalizeThemeMode } from './lib/theme';
import type {
  BookmarkItem,
  FontScale,
  RibbonColor,
  TalesDataset,
  ThemeMode,
} from './types/tale';

function getInitialEntryId(): string {
  const hash = normalizeEntryId(window.location.hash);
  return hash || '1000';
}

export function App() {
  const [dataset, setDataset] = useState<TalesDataset>(SAMPLE_TALES);
  const [codexOrigin, setCodexOrigin] = useState<CodexOrigin>('sample');
  const [rawTheme, setTheme] = useLocalStorage<ThemeMode>('fk-theme', 'system');
  const theme = normalizeThemeMode(rawTheme);
  const resolvedTheme = useResolvedTheme(theme);

  const [fontScale, setFontScale] = useLocalStorage<FontScale>('fk-font-scale', 'md');
  const [skillAssistEnabled, setSkillAssistEnabled] = useLocalStorage<boolean>(
    'fk-skill-assist',
    false,
  );
  const [autoJumpOnExactMatch, setAutoJumpOnExactMatch] = useLocalStorage<boolean>(
    'fk-lookup-autojump',
    true,
  );
  const [wakeLockEnabled, setWakeLockEnabled] = useLocalStorage<boolean>(
    'fk-wake-lock',
    false,
  );
  const { supported: wakeLockSupported, active: wakeLockActive } =
    useWakeLock(wakeLockEnabled);

  const [rawBookmarks, setBookmarks] = useLocalStorage<BookmarkItem[]>(
    'fk-bookmarks',
    [],
  );
  const bookmarks = useMemo(() => normalizeBookmarks(rawBookmarks), [rawBookmarks]);

  const initialIdRef = useRef<string>(getInitialEntryId());
  const [historyTrail, setHistoryTrail] = useLocalStorage<string[]>('fk-history', [
    initialIdRef.current,
  ]);
  const [tableContext, setTableContext] = useLocalStorage<TableContext>(
    'fk-table-context',
    { locationNumber: null, currentAge: null },
  );

  const [navStack, setNavStack] = useState<string[]>(() => [initialIdRef.current]);
  const [navIndex, setNavIndex] = useState<number>(0);
  const navStackRef = useRef(navStack);
  const navIndexRef = useRef(navIndex);
  navStackRef.current = navStack;
  navIndexRef.current = navIndex;

  const [drawerMode, setDrawerMode] = useState<'bookmarks' | 'history' | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [codexModalOpen, setCodexModalOpen] = useState(false);

  const activeId = navStack[navIndex] ?? '1000';
  const previousId = navIndex > 0 ? navStack[navIndex - 1] ?? null : null;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    const themeColor = resolvedTheme === 'candlelight' ? '#2c1816' : '#6d1b20';
    document.querySelectorAll('meta[name="theme-color"]').forEach((metaTheme) => {
      metaTheme.setAttribute('content', themeColor);
    });
  }, [resolvedTheme]);

  useEffect(() => {
    const id = initialIdRef.current;
    window.history.replaceState(
      { navIndex: 0, entryId: id },
      '',
      `#${encodeURIComponent(id)}`,
    );
  }, []);

  useEffect(() => {
    let active = true;
    loadCodexWithOrigin().then(({ dataset: loaded, origin }) => {
      if (active) {
        setDataset(loaded);
        setCodexOrigin(origin);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const state = event.state as { navIndex?: unknown; entryId?: unknown } | null;
      const currentStack = navStackRef.current;

      if (
        state &&
        typeof state.navIndex === 'number' &&
        Number.isInteger(state.navIndex) &&
        state.navIndex >= 0 &&
        state.navIndex < currentStack.length
      ) {
        const expectedId = currentStack[state.navIndex];
        if (!state.entryId || state.entryId === expectedId) {
          navIndexRef.current = state.navIndex;
          setNavIndex(state.navIndex);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
      }

      const nextId = normalizeEntryId(window.location.hash) || '1000';
      const nextStack = [...currentStack.slice(0, navIndexRef.current + 1), nextId];
      const nextIdx = nextStack.length - 1;
      navStackRef.current = nextStack;
      navIndexRef.current = nextIdx;
      setNavStack(nextStack);
      setNavIndex(nextIdx);
      window.history.replaceState(
        { navIndex: nextIdx, entryId: nextId },
        '',
        `#${encodeURIComponent(nextId)}`,
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const availableIds = useMemo(
    () => new Set(Object.keys(dataset.entries)),
    [dataset],
  );

  const recentIds = useMemo(
    () => historyTrail.filter((id) => id !== activeId).slice(0, 3),
    [historyTrail, activeId],
  );

  const historyDrawerItems = useMemo(
    () => historyTrail.map((id) => ({ id })),
    [historyTrail],
  );

  const navigateTo = useCallback(
    (rawId: string) => {
      const nextId = normalizeEntryId(rawId);
      if (!nextId) return;

      const currentStack = navStackRef.current;
      const currentIndex = navIndexRef.current;
      const currentId = currentStack[currentIndex] ?? '1000';

      if (nextId !== currentId) {
        const nextStack = [...currentStack.slice(0, currentIndex + 1), nextId];
        const nextIdx = currentIndex + 1;
        navStackRef.current = nextStack;
        navIndexRef.current = nextIdx;
        setNavStack(nextStack);
        setNavIndex(nextIdx);
        window.history.pushState(
          { navIndex: nextIdx, entryId: nextId },
          '',
          `#${encodeURIComponent(nextId)}`,
        );
      }

      setHistoryTrail((prev) => {
        const deduped = prev.filter((item) => item !== nextId);
        return [nextId, ...deduped].slice(0, 50);
      });

      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setHistoryTrail],
  );

  const goBack = useCallback(() => {
    if (navIndexRef.current > 0) {
      window.history.back();
    }
  }, []);

  const goForward = useCallback(() => {
    if (navIndexRef.current < navStackRef.current.length - 1) {
      window.history.forward();
    }
  }, []);

  const toggleBookmark = useCallback(() => {
    setBookmarks((prev) => toggleBookmarkItem(normalizeBookmarks(prev), activeId));
  }, [activeId, setBookmarks]);

  const handleUpdateBookmarkNote = useCallback(
    (id: string, note: string) => {
      setBookmarks((prev) => updateBookmarkNote(normalizeBookmarks(prev), id, note));
    },
    [setBookmarks],
  );

  const handleUpdateBookmarkColor = useCallback(
    (id: string, color: RibbonColor) => {
      setBookmarks((prev) => updateBookmarkColor(normalizeBookmarks(prev), id, color));
    },
    [setBookmarks],
  );

  const removeBookmark = useCallback(
    (id: string) => {
      setBookmarks((prev) => removeBookmarkItem(normalizeBookmarks(prev), id));
    },
    [setBookmarks],
  );

  const removeHistoryItem = useCallback(
    (id: string) => {
      setHistoryTrail((prev) => prev.filter((item) => item !== id));
    },
    [setHistoryTrail],
  );

  const handleCodexImported = useCallback((imported: TalesDataset) => {
    setDataset(imported);
    setCodexOrigin('indexeddb');
  }, []);

  const handleCodexCleared = useCallback(() => {
    loadCodexWithOrigin().then(({ dataset: loaded, origin }) => {
      setDataset(loaded);
      setCodexOrigin(origin);
    });
  }, []);

  const activeEntry = getTaleEntry(dataset, activeId);
  const activeBookmark = getBookmarkItem(bookmarks, activeId);

  return (
    <div className="safe-shell-pt min-h-dvh pb-[calc(3.5rem+env(safe-area-inset-bottom))]">
      <div
        className="safe-top-cap pointer-events-none fixed inset-x-0 top-0 z-40"
        aria-hidden="true"
      />
      <HeaderBar
        dataset={dataset}
        codexOrigin={codexOrigin}
        skillAssistEnabled={skillAssistEnabled}
        wakeLockActive={wakeLockActive}
        bookmarkCount={bookmarks.length}
        historyCount={historyTrail.length}
        onOpenBookmarks={() => setDrawerMode('bookmarks')}
        onOpenHistory={() => setDrawerMode('history')}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenCodexManager={() => setCodexModalOpen(true)}
      />

      <LookupBar
        dataset={dataset}
        activeId={activeId}
        canGoBack={navIndex > 0}
        canGoForward={navIndex < navStack.length - 1}
        previousId={previousId}
        autoJumpOnExactMatch={autoJumpOnExactMatch}
        recentIds={recentIds}
        onBack={goBack}
        onForward={goForward}
        onNavigate={navigateTo}
      />

      {skillAssistEnabled && (
        <TableContextBar value={tableContext} onChange={setTableContext} />
      )}

      <main className="mx-auto max-w-3xl px-3 pt-4 sm:px-5 sm:pt-6">
        <TaleView
          entry={activeEntry}
          requestedId={activeId}
          dataset={dataset}
          skillAssistEnabled={skillAssistEnabled}
          tableContext={tableContext}
          onUpdateTableContext={setTableContext}
          availableIds={availableIds}
          fontScale={fontScale}
          isBookmarked={hasBookmark(bookmarks, activeId)}
          bookmarkColor={activeBookmark?.color ?? 'crimson'}
          canGoBack={navIndex > 0}
          previousId={previousId}
          onToggleBookmark={toggleBookmark}
          onNavigate={navigateTo}
          onBack={goBack}
          onOpenCodexManager={() => setCodexModalOpen(true)}
        />
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={theme}
        resolvedTheme={resolvedTheme}
        onSelectTheme={setTheme}
        fontScale={fontScale}
        onSelectFontScale={setFontScale}
        autoJumpEnabled={autoJumpOnExactMatch}
        onToggleAutoJump={() => setAutoJumpOnExactMatch((prev) => !prev)}
        skillAssistEnabled={skillAssistEnabled}
        onToggleSkillAssist={() => setSkillAssistEnabled((prev) => !prev)}
        wakeLockEnabled={wakeLockEnabled}
        wakeLockSupported={wakeLockSupported}
        wakeLockActive={wakeLockActive}
        onToggleWakeLock={() => setWakeLockEnabled((prev) => !prev)}
        dataset={dataset}
        codexOrigin={codexOrigin}
        onOpenCodexManager={() => setCodexModalOpen(true)}
      />

      <CodexManagerModal
        open={codexModalOpen}
        dataset={dataset}
        origin={codexOrigin}
        onImported={handleCodexImported}
        onCleared={handleCodexCleared}
        onClose={() => setCodexModalOpen(false)}
      />

      <DrawerPanel
        mode={drawerMode}
        items={drawerMode === 'bookmarks' ? bookmarks : historyDrawerItems}
        dataset={dataset}
        activeId={activeId}
        onSelect={navigateTo}
        onUpdateNote={
          drawerMode === 'bookmarks' ? handleUpdateBookmarkNote : undefined
        }
        onUpdateColor={
          drawerMode === 'bookmarks' ? handleUpdateBookmarkColor : undefined
        }
        onRemoveItem={
          drawerMode === 'bookmarks'
            ? removeBookmark
            : drawerMode === 'history'
              ? removeHistoryItem
              : undefined
        }
        onClearAll={
          drawerMode === 'bookmarks'
            ? () => setBookmarks([])
            : drawerMode === 'history'
              ? () => setHistoryTrail([])
              : undefined
        }
        onClose={() => setDrawerMode(null)}
      />
    </div>
  );
}

export default App;
