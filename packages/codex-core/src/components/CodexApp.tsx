import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CodexConfigProvider } from '../context/CodexConfigContext';
import { useCodexSync } from '../hooks/useCodexSync';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { usePwaUpdater } from '../hooks/usePwaUpdater';
import { useResolvedTheme } from '../hooks/useResolvedTheme';
import { useSpeechReader } from '../hooks/useSpeechReader';
import { useWakeLock } from '../hooks/useWakeLock';
import {
  isAssistFeatureEnabled,
  resolveAssistFlags,
  type AssistOptionsState,
} from '../lib/assistOptions';
import {
  getBookmarkItem,
  hasBookmark,
  normalizeBookmarks,
  removeBookmarkItem,
  toggleBookmarkItem,
  updateBookmarkColor,
  updateBookmarkNote,
} from '../lib/bookmarks';
import {
  getTaleEntry,
  loadCodexWithOrigin,
  type CodexOrigin,
} from '../lib/talesLoader';
import { normalizeThemeMode } from '../lib/theme';
import type {
  DatasetToggleConfig,
  EntryNavigationContext,
  ExtraHeaderTool,
  GameConfig,
  ReaderToggleConfig,
} from '../types/config';
import type {
  BookmarkItem,
  FontScale,
  RibbonColor,
  TalesDataset,
  ThemeMode,
} from '../types/tale';
import { CodexManagerModal } from './CodexManagerModal';
import { CodexUpdateBanner } from './CodexUpdateBanner';
import { DrawerPanel } from './DrawerPanel';
import { HeaderBar } from './HeaderBar';
import { LookupBar } from './LookupBar';
import { SettingsModal } from './SettingsModal';
import { TaleView } from './TaleView';
import { UpdateBanner } from './UpdateBanner';

interface CodexAppProps {
  config: GameConfig;
}

const EMPTY_EXTRA_HEADER_TOOLS: ExtraHeaderTool[] = [];
const EMPTY_READER_TOGGLES: ReaderToggleConfig[] = [];
const EMPTY_DATASET_TOGGLES: DatasetToggleConfig[] = [];

export function CodexApp({ config }: CodexAppProps) {
  const {
    gameId,
    allowMissingGameId,
    defaultEntryId,
    storagePrefix,
    dbName,
    defaultDatasetTitle,
    sampleDataset,
    themeMetaColors,
    normalizeEntryId,
    extraHeaderTools = EMPTY_EXTRA_HEADER_TOOLS,
    readerToggles = EMPTY_READER_TOGGLES,
    transformEntry,
    datasetToggles = EMPTY_DATASET_TOGGLES,
    transformDataset,
    tableAssist,
  } = config;

  const [rawDataset, setRawDataset] = useState<TalesDataset>(sampleDataset);
  const [codexOrigin, setCodexOrigin] = useState<CodexOrigin>('sample');
  const [readerTogglesState, setReaderTogglesState] = useLocalStorage<
    Record<string, boolean>
  >(`${storagePrefix}reader-toggles`, {});
  const resolvedReaderToggles = useMemo(() => {
    const resolved: Record<string, boolean> = {};
    for (const toggle of readerToggles) {
      const stored = readerTogglesState[toggle.id];
      resolved[toggle.id] =
        typeof stored === 'boolean' ? stored : Boolean(toggle.defaultEnabled);
    }
    return resolved;
  }, [readerToggles, readerTogglesState]);
  const handleToggleReaderToggle = useCallback(
    (toggleId: string) => {
      const def = readerToggles.find((t) => t.id === toggleId);
      setReaderTogglesState((prev) => {
        const current =
          typeof prev[toggleId] === 'boolean'
            ? prev[toggleId]
            : Boolean(def?.defaultEnabled);
        return { ...prev, [toggleId]: !current };
      });
    },
    [readerToggles, setReaderTogglesState],
  );
  const [datasetTogglesState, setDatasetTogglesState] = useLocalStorage<
    Record<string, boolean>
  >(`${storagePrefix}dataset-toggles`, {});

  const availableDatasetToggles = useMemo(
    () => datasetToggles.filter((toggle) => toggle.isAvailable(rawDataset)),
    [datasetToggles, rawDataset],
  );
  const resolvedDatasetToggles = useMemo(() => {
    const resolved: Record<string, boolean> = {};
    for (const toggle of datasetToggles) {
      if (toggle.isAvailable(rawDataset)) {
        const stored = datasetTogglesState[toggle.id];
        resolved[toggle.id] =
          typeof stored === 'boolean' ? stored : Boolean(toggle.defaultEnabled);
      } else {
        resolved[toggle.id] = false;
      }
    }
    return resolved;
  }, [datasetToggles, datasetTogglesState, rawDataset]);
  const dataset = useMemo(
    () =>
      transformDataset ? transformDataset(rawDataset, resolvedDatasetToggles) : rawDataset,
    [rawDataset, resolvedDatasetToggles, transformDataset],
  );
  const handleToggleDatasetToggle = useCallback(
    (toggleId: string) => {
      const def = datasetToggles.find((t) => t.id === toggleId);
      setDatasetTogglesState((prev) => {
        const current =
          typeof prev[toggleId] === 'boolean'
            ? prev[toggleId]
            : Boolean(def?.defaultEnabled);
        return { ...prev, [toggleId]: !current };
      });
    },
    [datasetToggles, setDatasetTogglesState],
  );
  const [rawTheme, setTheme] = useLocalStorage<ThemeMode>(
    `${storagePrefix}theme`,
    'system',
  );
  const theme = normalizeThemeMode(rawTheme);
  const resolvedTheme = useResolvedTheme(theme);

  const [fontScale, setFontScale] = useLocalStorage<FontScale>(
    `${storagePrefix}font-scale`,
    'md',
  );
  const [skillAssistEnabled, setSkillAssistEnabled] = useLocalStorage<boolean>(
    `${storagePrefix}skill-assist`,
    false,
  );
  const [assistOptions, setAssistOptions] = useLocalStorage<AssistOptionsState>(
    `${storagePrefix}assist-options`,
    {},
  );
  const assistFlags = useMemo(
    () => resolveAssistFlags(skillAssistEnabled, tableAssist, assistOptions),
    [skillAssistEnabled, tableAssist, assistOptions],
  );
  const handleToggleAssistOption = useCallback(
    (optionId: string) => {
      setAssistOptions((prev) => {
        const current = isAssistFeatureEnabled(true, optionId, tableAssist, prev);
        return { ...prev, [optionId]: !current };
      });
    },
    [setAssistOptions, tableAssist],
  );
  const [autoJumpOnExactMatch, setAutoJumpOnExactMatch] = useLocalStorage<boolean>(
    `${storagePrefix}lookup-autojump`,
    true,
  );
  const [wakeLockEnabled, setWakeLockEnabled] = useLocalStorage<boolean>(
    `${storagePrefix}wake-lock`,
    false,
  );
  const { supported: wakeLockSupported, active: wakeLockActive } =
    useWakeLock(wakeLockEnabled);
  const pwaUpdate = usePwaUpdater();

  const [rawBookmarks, setBookmarks] = useLocalStorage<BookmarkItem[]>(
    `${storagePrefix}bookmarks`,
    [],
  );
  const bookmarks = useMemo(() => normalizeBookmarks(rawBookmarks), [rawBookmarks]);

  const initialIdRef = useRef<string>(
    normalizeEntryId(window.location.hash) || defaultEntryId,
  );
  const [historyTrail, setHistoryTrail] = useLocalStorage<string[]>(
    `${storagePrefix}history`,
    initialIdRef.current ? [initialIdRef.current] : [],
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
  const [activeToolId, setActiveToolId] = useState<string | null>(null);
  const [activeToolPayload, setActiveToolPayload] = useState<unknown>(undefined);
  const [navigationContext, setNavigationContext] =
    useState<EntryNavigationContext | null>(null);

  const openToolWithPayload = useCallback((toolId: string, payload?: unknown) => {
    setActiveToolId(toolId);
    setActiveToolPayload(payload);
  }, []);

  const activeId = navStack[navIndex] ?? defaultEntryId;
  const previousId = navIndex > 0 ? navStack[navIndex - 1] ?? null : null;

  const codexLoadOptions = useMemo(
    () => ({
      sampleDataset,
      dbName,
      defaultTitle: defaultDatasetTitle,
      expectedGameId: gameId,
      allowMissingGameId,
    }),
    [allowMissingGameId, dbName, defaultDatasetTitle, gameId, sampleDataset],
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    const themeColor =
      resolvedTheme === 'candlelight'
        ? themeMetaColors.candlelight
        : themeMetaColors.parchment;
    document.querySelectorAll('meta[name="theme-color"]').forEach((metaTheme) => {
      metaTheme.setAttribute('content', themeColor);
    });
  }, [resolvedTheme, themeMetaColors.candlelight, themeMetaColors.parchment]);

  useEffect(() => {
    const id = initialIdRef.current;
    window.history.replaceState(
      { navIndex: 0, entryId: id },
      '',
      id ? `#${encodeURIComponent(id)}` : `${window.location.pathname}${window.location.search}`,
    );
  }, []);

  const replaceToHome = useCallback(() => {
    const currentStack = navStackRef.current;
    const currentIndex = navIndexRef.current;
    const nextStack = [...currentStack];
    nextStack[currentIndex] = '';
    navStackRef.current = nextStack;
    setNavStack(nextStack);
    window.history.replaceState(
      { navIndex: currentIndex, entryId: '' },
      '',
      `${window.location.pathname}${window.location.search}`,
    );
  }, []);

  useEffect(() => {
    let active = true;
    loadCodexWithOrigin(codexLoadOptions).then(({ dataset: loaded, origin }) => {
      if (active) {
        setRawDataset(loaded);
        setCodexOrigin(origin);
        const currentId = navStackRef.current[navIndexRef.current] ?? defaultEntryId;
        if (
          origin !== 'sample' &&
          config.renderHomeView &&
          currentId &&
          !getTaleEntry(loaded, currentId) &&
          getTaleEntry(sampleDataset, currentId)
        ) {
          replaceToHome();
        }
      }
    });
    return () => {
      active = false;
    };
  }, [codexLoadOptions, config.renderHomeView, defaultEntryId, replaceToHome, sampleDataset]);

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      setNavigationContext(null);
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

      const nextId = normalizeEntryId(window.location.hash) || defaultEntryId;
      const nextStack = [...currentStack.slice(0, navIndexRef.current + 1), nextId];
      const nextIdx = nextStack.length - 1;
      navStackRef.current = nextStack;
      navIndexRef.current = nextIdx;
      setNavStack(nextStack);
      setNavIndex(nextIdx);
      window.history.replaceState(
        { navIndex: nextIdx, entryId: nextId },
        '',
        nextId
          ? `#${encodeURIComponent(nextId)}`
          : `${window.location.pathname}${window.location.search}`,
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [defaultEntryId, normalizeEntryId]);

  const availableIds = useMemo(
    () => new Set(Object.keys(dataset.entries)),
    [dataset],
  );

  const recentIds = useMemo(
    () => historyTrail.filter((id) => Boolean(id) && id !== activeId).slice(0, 3),
    [historyTrail, activeId],
  );

  const historyDrawerItems = useMemo(
    () => historyTrail.filter((id) => Boolean(id)).map((id) => ({ id })),
    [historyTrail],
  );

  const goHome = useCallback(() => {
    setNavigationContext(null);
    const currentStack = navStackRef.current;
    const currentIndex = navIndexRef.current;
    const currentId = currentStack[currentIndex] ?? defaultEntryId;
    if (currentId !== '') {
      const nextStack = [...currentStack.slice(0, currentIndex + 1), ''];
      const nextIdx = currentIndex + 1;
      navStackRef.current = nextStack;
      navIndexRef.current = nextIdx;
      setNavStack(nextStack);
      setNavIndex(nextIdx);
      window.history.pushState(
        { navIndex: nextIdx, entryId: '' },
        '',
        `${window.location.pathname}${window.location.search}`,
      );
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [defaultEntryId]);

  const navigateTo = useCallback(
    (rawId: string, navContext?: EntryNavigationContext | 'preserve') => {
      const nextId = normalizeEntryId(rawId);
      if (!nextId) return;

      if (!getTaleEntry(dataset, nextId) && config.resolveLookupAction) {
        const action = config.resolveLookupAction(nextId, dataset);
        if (action) {
          openToolWithPayload(action.toolId, action.payload);
          return;
        }
      }

      if (navContext !== 'preserve') {
        setNavigationContext(navContext ?? null);
      }

      const currentStack = navStackRef.current;
      const currentIndex = navIndexRef.current;
      const currentId = currentStack[currentIndex] ?? defaultEntryId;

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
    [config, dataset, defaultEntryId, normalizeEntryId, openToolWithPayload, setHistoryTrail],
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
    if (!activeId) return;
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

  const handleCodexImported = useCallback(
    (imported: TalesDataset) => {
      setRawDataset(imported);
      setCodexOrigin('indexeddb');
      const currentId = navStackRef.current[navIndexRef.current] ?? defaultEntryId;
      if (config.renderHomeView && currentId && !getTaleEntry(imported, currentId)) {
        replaceToHome();
      }
    },
    [config.renderHomeView, defaultEntryId, replaceToHome],
  );

  const codexSync = useCodexSync({
    storagePrefix,
    dbName,
    defaultTitle: defaultDatasetTitle,
    expectedGameId: gameId,
    allowMissingGameId,
    onSynced: handleCodexImported,
  });

  const rawActiveEntry = getTaleEntry(dataset, activeId);
  const transformedActive = useMemo(() => {
    if (!rawActiveEntry) {
      return { entry: undefined, activeBadge: undefined as string | undefined };
    }
    if (!transformEntry) {
      return { entry: rawActiveEntry, activeBadge: undefined as string | undefined };
    }
    return transformEntry(rawActiveEntry, {
      enabledReaderToggles: resolvedReaderToggles,
      navigationContext,
    });
  }, [navigationContext, rawActiveEntry, resolvedReaderToggles, transformEntry]);
  const activeEntry = transformedActive.entry;

  const speech = useSpeechReader({
    storagePrefix,
    syncKey: codexSync.syncKey,
    resetKey: activeEntry ?? activeId,
  });

  const handleCodexCleared = useCallback(() => {
    loadCodexWithOrigin(codexLoadOptions).then(({ dataset: loaded, origin }) => {
      setRawDataset(loaded);
      setCodexOrigin(origin);
    });
  }, [codexLoadOptions]);

  const activeBookmark = getBookmarkItem(bookmarks, activeId);
  const activeToolCandidate =
    extraHeaderTools.find((tool) => tool.id === activeToolId) ?? null;
  const activeTool =
    activeToolCandidate &&
    (!activeToolCandidate.isAvailable ||
      activeToolCandidate.isAvailable({
        dataset,
        enabledDatasetToggles: resolvedDatasetToggles,
      }))
      ? activeToolCandidate
      : null;

  const content = (
    <div className="safe-shell-pt min-h-dvh pb-[calc(3.5rem+env(safe-area-inset-bottom))]">
      <div
        className="safe-top-cap pointer-events-none fixed inset-x-0 top-0 z-40"
        aria-hidden="true"
      />
      <HeaderBar
        dataset={dataset}
        codexOrigin={codexOrigin}
        skillAssistEnabled={assistFlags.anyEnabled}
        wakeLockActive={wakeLockActive}
        bookmarkCount={bookmarks.length}
        historyCount={historyTrail.length}
        activeToolId={activeToolId}
        enabledDatasetToggles={resolvedDatasetToggles}
        onToggleExtraTool={(toolId) => {
          setActiveToolPayload(undefined);
          setActiveToolId((prev) => (prev === toolId ? null : toolId));
        }}
        onOpenBookmarks={() => setDrawerMode('bookmarks')}
        onOpenHistory={() => setDrawerMode('history')}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenCodexManager={() => setCodexModalOpen(true)}
        onGoHome={config.renderHomeView ? goHome : undefined}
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
        onOpenToolAction={(action) => openToolWithPayload(action.toolId, action.payload)}
      />

      {assistFlags.contextBarEnabled &&
        tableAssist?.renderContextBar?.({
          dataset,
          activeId,
          availableIds,
          onNavigate: (id) => navigateTo(id, 'preserve'),
        })}

      <main className="mx-auto max-w-3xl px-3 pt-4 sm:px-5 sm:pt-6">
        {!activeId && config.renderHomeView ? (
          config.renderHomeView({
            dataset,
            codexOrigin,
            availableIds,
            recentIds: historyTrail.filter((id) => Boolean(id) && availableIds.has(id)).slice(0, 6),
            bookmarks: bookmarks.filter((b) => availableIds.has(b.id)),
            enabledDatasetToggles: resolvedDatasetToggles,
            onNavigate: navigateTo,
            onOpenCodexManager: () => setCodexModalOpen(true),
            onOpenTool: (toolId) => setActiveToolId(toolId),
          })
        ) : (
          <TaleView
            entry={activeEntry}
            requestedId={activeId}
            dataset={dataset}
            outcomeAssistEnabled={assistFlags.outcomeAssistEnabled}
            inlineRollEnabled={assistFlags.inlineRollEnabled}
            computedExtrasEnabled={assistFlags.computedExtrasEnabled}
            availableIds={availableIds}
            fontScale={fontScale}
            isBookmarked={hasBookmark(bookmarks, activeId)}
            bookmarkColor={activeBookmark?.color ?? 'crimson'}
            canGoBack={navIndex > 0}
            previousId={previousId}
            onToggleBookmark={toggleBookmark}
            onNavigate={(id) => navigateTo(id, 'preserve')}
            onBack={goBack}
            onOpenCodexManager={() => setCodexModalOpen(true)}
            onGoHome={config.renderHomeView ? goHome : undefined}
            speech={speech}
            contextBadge={transformedActive.activeBadge}
            onClearContextBadge={() => setNavigationContext(null)}
          />
        )}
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
        assistOptions={assistOptions}
        onToggleAssistOption={handleToggleAssistOption}
        wakeLockEnabled={wakeLockEnabled}
        wakeLockSupported={wakeLockSupported}
        wakeLockActive={wakeLockActive}
        onToggleWakeLock={() => setWakeLockEnabled((prev) => !prev)}
        dataset={dataset}
        codexOrigin={codexOrigin}
        onOpenCodexManager={() => setCodexModalOpen(true)}
        pwaUpdate={pwaUpdate}
        speech={speech}
        readerToggles={readerToggles}
        readerToggleValues={resolvedReaderToggles}
        onToggleReaderToggle={handleToggleReaderToggle}
        datasetToggles={availableDatasetToggles}
        datasetToggleValues={resolvedDatasetToggles}
        onToggleDatasetToggle={handleToggleDatasetToggle}
      />

      <CodexManagerModal
        open={codexModalOpen}
        dataset={rawDataset}
        origin={codexOrigin}
        codexSync={codexSync}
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

      {activeTool?.render({
        dataset,
        activeId,
        assistEnabled: skillAssistEnabled,
        isAssistOptionEnabled: assistFlags.isOptionEnabled,
        enabledDatasetToggles: resolvedDatasetToggles,
        toolPayload: activeToolPayload,
        onNavigate: navigateTo,
        onClose: () => {
          setActiveToolPayload(undefined);
          setActiveToolId(null);
        },
      })}

      {(codexSync.updateAvailable && !codexSync.dismissed) ||
      (pwaUpdate.updateAvailable && !pwaUpdate.dismissed) ? (
        <div className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md space-y-2">
          <CodexUpdateBanner
            inline
            visible={codexSync.updateAvailable && !codexSync.dismissed}
            entryCount={codexSync.remoteMeta?.entryCount}
            syncing={codexSync.status === 'syncing'}
            onSync={() => void codexSync.syncNow()}
            onDismiss={codexSync.dismissBanner}
          />
          <UpdateBanner
            inline
            visible={pwaUpdate.updateAvailable && !pwaUpdate.dismissed}
            onApplyUpdate={pwaUpdate.applyUpdate}
            onDismiss={pwaUpdate.dismissBanner}
          />
        </div>
      ) : null}
    </div>
  );

  const AssistProvider = tableAssist?.Provider;

  return (
    <CodexConfigProvider value={config}>
      {AssistProvider ? (
        <AssistProvider enabled={skillAssistEnabled}>{content}</AssistProvider>
      ) : (
        content
      )}
    </CodexConfigProvider>
  );
}

export default CodexApp;
