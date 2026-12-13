import { useCallback, useEffect, useMemo, useState } from 'react';
import { CodexManagerModal } from './components/CodexManagerModal';
import { DrawerPanel } from './components/DrawerPanel';
import { HeaderBar } from './components/HeaderBar';
import { LookupBar } from './components/LookupBar';
import { NumpadModal } from './components/NumpadModal';
import { TableContextBar } from './components/TableContextBar';
import { TaleView } from './components/TaleView';
import { SAMPLE_TALES } from './data/sampleTales';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useResolvedTheme } from './hooks/useResolvedTheme';
import type { TableContext } from './lib/formulaEval';
import {
  getTaleEntry,
  loadCodexWithOrigin,
  normalizeEntryId,
  type CodexOrigin,
} from './lib/talesLoader';
import { nextThemeMode, normalizeThemeMode } from './lib/theme';
import type { FontScale, TalesDataset, ThemeMode } from './types/tale';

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
  const [skillAssistEnabled, setSkillAssistEnabled] = useLocalStorage<boolean>(
    'fk-skill-assist',
    false,
  );
  const [fontScale, setFontScale] = useLocalStorage<FontScale>('fk-font-scale', 'md');
  const [bookmarks, setBookmarks] = useLocalStorage<string[]>('fk-bookmarks', []);
  const [historyTrail, setHistoryTrail] = useLocalStorage<string[]>('fk-history', [
    getInitialEntryId(),
  ]);
  const [tableContext, setTableContext] = useLocalStorage<TableContext>(
    'fk-table-context',
    { locationNumber: null, currentAge: null },
  );

  const [navStack, setNavStack] = useState<string[]>(() => [getInitialEntryId()]);
  const [navIndex, setNavIndex] = useState<number>(0);
  const [drawerMode, setDrawerMode] = useState<'bookmarks' | 'history' | null>(null);
  const [numpadOpen, setNumpadOpen] = useState(false);
  const [codexModalOpen, setCodexModalOpen] = useState(false);

  const activeId = navStack[navIndex] ?? '1000';

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme);
  }, [resolvedTheme]);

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
    const targetHash = `#${encodeURIComponent(activeId)}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
  }, [activeId]);

  useEffect(() => {
    const onHashChange = () => {
      const nextId = normalizeEntryId(window.location.hash) || '1000';
      setNavStack((prev) => {
        if (prev[navIndex] === nextId) return prev;
        const sliced = prev.slice(0, navIndex + 1);
        return [...sliced, nextId];
      });
      setNavIndex((prev) => prev + 1);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [navIndex]);

  const availableIds = useMemo(
    () => new Set(Object.keys(dataset.entries)),
    [dataset],
  );

  const navigateTo = useCallback(
    (rawId: string) => {
      const nextId = normalizeEntryId(rawId);
      if (!nextId) return;

      if (nextId !== activeId) {
        setNavStack((prev) => [...prev.slice(0, navIndex + 1), nextId]);
        setNavIndex((prev) => prev + 1);
      }

      setHistoryTrail((prev) => {
        const deduped = prev.filter((item) => item !== nextId);
        return [nextId, ...deduped].slice(0, 50);
      });

      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeId, navIndex, setHistoryTrail],
  );

  const goBack = useCallback(() => {
    if (navIndex > 0) {
      setNavIndex((prev) => prev - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [navIndex]);

  const goForward = useCallback(() => {
    if (navIndex < navStack.length - 1) {
      setNavIndex((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [navIndex, navStack.length]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => nextThemeMode(normalizeThemeMode(prev)));
  }, [setTheme]);

  const toggleSkillAssist = useCallback(() => {
    setSkillAssistEnabled((prev) => !prev);
  }, [setSkillAssistEnabled]);

  const cycleFontScale = useCallback(() => {
    setFontScale((prev) => (prev === 'sm' ? 'md' : prev === 'md' ? 'lg' : 'sm'));
  }, [setFontScale]);

  const toggleBookmark = useCallback(() => {
    setBookmarks((prev) =>
      prev.includes(activeId)
        ? prev.filter((id) => id !== activeId)
        : [activeId, ...prev],
    );
  }, [activeId, setBookmarks]);

  const removeBookmark = useCallback(
    (id: string) => {
      setBookmarks((prev) => prev.filter((item) => item !== id));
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

  return (
    <div className="min-h-dvh pb-14">
      <HeaderBar
        dataset={dataset}
        codexOrigin={codexOrigin}
        theme={theme}
        resolvedTheme={resolvedTheme}
        onToggleTheme={toggleTheme}
        skillAssistEnabled={skillAssistEnabled}
        onToggleSkillAssist={toggleSkillAssist}
        fontScale={fontScale}
        onCycleFontScale={cycleFontScale}
        bookmarkCount={bookmarks.length}
        historyCount={historyTrail.length}
        onOpenBookmarks={() => setDrawerMode('bookmarks')}
        onOpenHistory={() => setDrawerMode('history')}
        onOpenCodexManager={() => setCodexModalOpen(true)}
      />

      <LookupBar
        dataset={dataset}
        activeId={activeId}
        canGoBack={navIndex > 0}
        canGoForward={navIndex < navStack.length - 1}
        onBack={goBack}
        onForward={goForward}
        onNavigate={navigateTo}
        onOpenNumpad={() => setNumpadOpen(true)}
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
          isBookmarked={bookmarks.includes(activeId)}
          canGoBack={navIndex > 0}
          onToggleBookmark={toggleBookmark}
          onNavigate={navigateTo}
          onBack={goBack}
          onOpenCodexManager={() => setCodexModalOpen(true)}
        />
      </main>

      <NumpadModal
        open={numpadOpen}
        dataset={dataset}
        availableIds={availableIds}
        onJump={navigateTo}
        onClose={() => setNumpadOpen(false)}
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
        items={drawerMode === 'bookmarks' ? bookmarks : historyTrail}
        dataset={dataset}
        activeId={activeId}
        onSelect={navigateTo}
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
