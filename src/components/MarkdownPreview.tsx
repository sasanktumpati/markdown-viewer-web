"use client";

import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { CommandPalette } from "@/components/workspace/CommandPalette";
import { EditorPane } from "@/components/workspace/EditorPane";
import { PreviewPane } from "@/components/workspace/PreviewPane";
import { Sidebar } from "@/components/workspace/Sidebar";
import { SplitView } from "@/components/workspace/SplitView";
import { WorkspaceHeader } from "@/components/workspace/WorkspaceHeader";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useMarkdownRenderer } from "@/hooks/useMarkdownRenderer";
import {
  MAX_PREVIEW_WIDTH_RATIO,
  MIN_PREVIEW_WIDTH_RATIO,
  usePointerResize,
} from "@/hooks/usePointerResize";
import {
  hasPersistedStateKey,
  WORKSPACE_STORAGE_DB_NAME,
  WORKSPACE_STORAGE_STORE_NAME,
} from "@/store/createIndexedDBStateStorage";
import { STORAGE_KEY, useWorkspaceStore } from "@/store/useWorkspaceStore";
import {
  downloadRenderedHtml,
  exportRenderedPdf,
} from "@/utils/renderedExport";

const MOBILE_MIN_HEIGHT = "calc(100vh - 180px)";
const DESKTOP_MIN_HEIGHT = "65vh";
const PREVIEW_MIN_WIDTH = "280px";
const PREVIEW_MAX_WIDTH = "960px";
const PREVIEW_WIDTH_KEYBOARD_STEP = 0.05;
const PREVIEW_WIDTH_LARGE_KEYBOARD_STEP = 0.1;
const DEFAULT_SPLIT_RATIO = 0.5;
const DEFAULT_PREVIEW_WIDTH_RATIO = 0.7;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

export default function MarkdownPreview() {
  const markdown = useWorkspaceStore(
    (state) => state.sessions[state.currentSessionId]?.content || "",
  );
  const currentSessionName = useWorkspaceStore(
    (state) => state.sessions[state.currentSessionId]?.name || "Untitled",
  );
  const setMarkdown = useWorkspaceStore((state) => state.setMarkdown);
  const viewMode = useWorkspaceStore((state) => state.viewMode);
  const setViewMode = useWorkspaceStore((state) => state.setViewMode);
  const splitRatio = useWorkspaceStore((state) => state.splitRatio);
  const setSplitRatio = useWorkspaceStore((state) => state.setSplitRatio);
  const previewWidthRatio = useWorkspaceStore(
    (state) => state.previewWidthRatio,
  );
  const setPreviewWidthRatio = useWorkspaceStore(
    (state) => state.setPreviewWidthRatio,
  );
  const isMobile = useWorkspaceStore((state) => state.isMobile);
  const setIsMobile = useWorkspaceStore((state) => state.setIsMobile);
  const isPreviewFullWidth = useWorkspaceStore(
    (state) => state.isPreviewFullWidth,
  );
  const setIsPreviewFullWidth = useWorkspaceStore(
    (state) => state.setIsPreviewFullWidth,
  );
  const isDarkMode = useWorkspaceStore((state) => state.isDarkMode);
  const setIsDarkMode = useWorkspaceStore((state) => state.setIsDarkMode);
  const isSidebarOpen = useWorkspaceStore((state) => state.isSidebarOpen);
  const setSidebarOpen = useWorkspaceStore((state) => state.setSidebarOpen);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  const { fallbackHtml, isRendering } = useMarkdownRenderer(
    markdown,
    isDarkMode,
  );

  const {
    containerRef,
    startSplitResize,
    startPreviewResize,
    cancelActiveResize,
  } = usePointerResize({
    isMobile,
    splitRatio,
    previewWidthRatio,
    onSplitRatioChange: setSplitRatio,
    onPreviewWidthRatioChange: setPreviewWidthRatio,
  });

  useKeyboardShortcuts({
    onViewModeChange: setViewMode,
    currentViewMode: viewMode,
    onToggleFullWidth: () => setIsPreviewFullWidth(!isPreviewFullWidth),
  });

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    let cancelled = false;

    const hydrateThemePreference = async () => {
      const hasPersistedWorkspace = await hasPersistedStateKey(STORAGE_KEY, {
        dbName: WORKSPACE_STORAGE_DB_NAME,
        storeName: WORKSPACE_STORAGE_STORE_NAME,
      });

      if (cancelled || hasPersistedWorkspace) {
        return;
      }

      const systemPrefersDark = window.matchMedia(
        "(prefers-color-scheme: dark)",
      ).matches;
      setIsDarkMode(systemPrefersDark);
    };

    void hydrateThemePreference();

    return () => {
      cancelled = true;
    };
  }, [setIsDarkMode]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const mediaQuery = window.matchMedia("(max-width: 768px)");
    const applyMatch = (matches: boolean) => {
      if (useWorkspaceStore.getState().isMobile !== matches) {
        setIsMobile(matches);
      }
    };

    applyMatch(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      applyMatch(event.matches);
    };

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }

    const legacyHandler = () => applyMatch(mediaQuery.matches);
    mediaQuery.addListener(legacyHandler);
    return () => mediaQuery.removeListener(legacyHandler);
  }, [setIsMobile]);

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.add("dark");
      root.style.colorScheme = "dark";
    } else {
      root.classList.remove("dark");
      root.style.colorScheme = "light";
    }
  }, [isDarkMode]);

  useEffect(() => {
    if (viewMode) {
      cancelActiveResize();
    }
  }, [cancelActiveResize, viewMode]);

  const minHeight = useMemo(
    () => (isMobile ? MOBILE_MIN_HEIGHT : DESKTOP_MIN_HEIGHT),
    [isMobile],
  );

  const previewStyle = useMemo<CSSProperties>(() => {
    if (isMobile) {
      return {
        width: "100%",
        minWidth: "100%",
        maxWidth: "100%",
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: "auto",
      } satisfies CSSProperties;
    }

    if (isPreviewFullWidth) {
      return {
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: "auto",
      } satisfies CSSProperties;
    }

    const widthPercent = `${Math.round(previewWidthRatio * 100)}%`;

    return {
      width: widthPercent,
      maxWidth: PREVIEW_MAX_WIDTH,
      minWidth: PREVIEW_MIN_WIDTH,
      flexGrow: 0,
      flexShrink: 0,
      flexBasis: widthPercent,
    } satisfies CSSProperties;
  }, [isMobile, isPreviewFullWidth, previewWidthRatio]);

  const previewActions = !isMobile ? (
    <PreviewWidthToggle
      isFullWidth={isPreviewFullWidth}
      onToggle={() => setIsPreviewFullWidth(!isPreviewFullWidth)}
    />
  ) : null;

  const handleDarkModeToggle = () => {
    setIsDarkMode(!isDarkMode);
  };

  const handleExportHtml = useCallback(() => {
    downloadRenderedHtml({
      html: fallbackHtml,
      documentTitle: currentSessionName,
      isDarkMode,
      fileNameBase: currentSessionName,
    });
  }, [currentSessionName, fallbackHtml, isDarkMode]);

  const handleExportPdf = useCallback(() => {
    const openedPrintView = exportRenderedPdf({
      html: fallbackHtml,
      documentTitle: currentSessionName,
    });

    if (!openedPrintView) {
      downloadRenderedHtml({
        html: fallbackHtml,
        documentTitle: currentSessionName,
        isDarkMode,
        fileNameBase: currentSessionName,
      });
    }
  }, [currentSessionName, fallbackHtml, isDarkMode]);

  const exportActions = useMemo(
    () => (
      <ExportActions
        onExportHtml={handleExportHtml}
        onExportPdf={handleExportPdf}
      />
    ),
    [handleExportHtml, handleExportPdf],
  );

  const handlePreviewResizeKeyDown = (
    event: ReactKeyboardEvent<HTMLElement>,
  ) => {
    let nextRatio = previewWidthRatio;

    if (event.key === "ArrowLeft") {
      nextRatio = previewWidthRatio - PREVIEW_WIDTH_KEYBOARD_STEP;
    } else if (event.key === "ArrowRight") {
      nextRatio = previewWidthRatio + PREVIEW_WIDTH_KEYBOARD_STEP;
    } else if (event.key === "Home") {
      nextRatio = MIN_PREVIEW_WIDTH_RATIO;
    } else if (event.key === "End") {
      nextRatio = MAX_PREVIEW_WIDTH_RATIO;
    } else if (event.key === "PageUp") {
      nextRatio = previewWidthRatio - PREVIEW_WIDTH_LARGE_KEYBOARD_STEP;
    } else if (event.key === "PageDown") {
      nextRatio = previewWidthRatio + PREVIEW_WIDTH_LARGE_KEYBOARD_STEP;
    } else {
      return;
    }

    event.preventDefault();
    setPreviewWidthRatio(
      clamp(nextRatio, MIN_PREVIEW_WIDTH_RATIO, MAX_PREVIEW_WIDTH_RATIO),
    );
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <Sidebar />
      <CommandPalette
        open={isCommandPaletteOpen}
        onOpenChange={setIsCommandPaletteOpen}
        onExportHtml={handleExportHtml}
        onExportPdf={handleExportPdf}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <WorkspaceHeader
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          isDarkMode={isDarkMode}
          onDarkModeToggle={handleDarkModeToggle}
          isSidebarOpen={isSidebarOpen}
          onSidebarToggle={() => setSidebarOpen(!isSidebarOpen)}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        />

        <main
          ref={containerRef}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          {viewMode === "split" && (
            <SplitView
              isMobile={isMobile}
              splitRatio={splitRatio}
              markdown={markdown}
              onMarkdownChange={setMarkdown}
              previewHtml={fallbackHtml}
              isRendering={isRendering}
              previewActions={exportActions}
              onResizeHandleDown={startSplitResize}
              onSplitRatioChange={setSplitRatio}
              onSplitRatioReset={() => setSplitRatio(DEFAULT_SPLIT_RATIO)}
            />
          )}

          {viewMode === "editor" && (
            <EditorPane
              value={markdown}
              onChange={setMarkdown}
              className="flex-1"
              style={{ minHeight }}
            />
          )}

          {viewMode === "preview" && (
            <div
              className={`flex min-h-0 flex-1 items-stretch ${isPreviewFullWidth ? "" : "justify-center px-3 py-4 sm:px-4 sm:py-6"}`}
              style={{ minHeight }}
            >
              <PreviewPane
                html={fallbackHtml}
                isRendering={isRendering}
                style={previewStyle}
                className={isPreviewFullWidth ? "" : "border border-border"}
                actions={
                  <>
                    {exportActions}
                    {previewActions}
                  </>
                }
                showResizeHandle={!isPreviewFullWidth && !isMobile}
                onResizeHandleDown={startPreviewResize}
                onResizeHandleKeyDown={handlePreviewResizeKeyDown}
                onResizeHandleDoubleClick={() =>
                  setPreviewWidthRatio(DEFAULT_PREVIEW_WIDTH_RATIO)
                }
                resizeHandleLabel="Resize preview width"
                resizeHandleTitle="Resize preview width (Arrow keys, Home/End, PageUp/PageDown, double-click to reset)"
              />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

type PreviewWidthToggleProps = {
  isFullWidth: boolean;
  onToggle: () => void;
};

function PreviewWidthToggle({
  isFullWidth,
  onToggle,
}: PreviewWidthToggleProps) {
  const label = isFullWidth ? "Resize preview" : "Make preview full width";

  return (
    <button
      type="button"
      onClick={onToggle}
      className="text-xs text-muted-foreground transition-colors hover:text-foreground"
      title={label}
      aria-label={label}
    >
      {isFullWidth ? (
        <ShrinkIcon title="Shrink preview width" />
      ) : (
        <ExpandIcon title="Expand preview width" />
      )}
    </button>
  );
}

type IconProps = {
  title: string;
};

type ExportActionsProps = {
  onExportHtml: () => void;
  onExportPdf: () => void;
};

function ExportActions({ onExportHtml, onExportPdf }: ExportActionsProps) {
  return (
    <div className="flex items-center gap-1 sm:gap-2">
      <button
        type="button"
        onClick={onExportHtml}
        className="text-xs text-muted-foreground transition-colors hover:text-foreground"
        title="Export rendered output as HTML"
        aria-label="Export rendered output as HTML"
      >
        HTML
      </button>
      <button
        type="button"
        onClick={onExportPdf}
        className="text-xs text-muted-foreground transition-colors hover:text-foreground"
        title="Export rendered output as PDF"
        aria-label="Export rendered output as PDF"
      >
        PDF
      </button>
    </div>
  );
}

function ExpandIcon({ title }: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <title>{title}</title>
      <polyline points="15 3 21 3 21 9" />
      <polyline points="9 21 3 21 3 15" />
      <line x1="21" y1="3" x2="14" y2="10" />
      <line x1="3" y1="21" x2="10" y2="14" />
    </svg>
  );
}

function ShrinkIcon({ title }: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <title>{title}</title>
      <polyline points="4 14 10 14 10 20" />
      <polyline points="20 10 14 10 14 4" />
      <line x1="14" y1="10" x2="21" y2="3" />
      <line x1="3" y1="21" x2="10" y2="14" />
    </svg>
  );
}
