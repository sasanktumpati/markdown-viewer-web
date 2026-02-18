import type { RefObject } from "react";
import { useCallback, useEffect, useRef } from "react";

type ScrollSource = "editor" | "preview";

type UseSplitScrollSyncParams = {
  editorRef: RefObject<HTMLTextAreaElement | null>;
  previewRef: RefObject<HTMLDivElement | null>;
  previewHtml: string;
};

const getScrollProgress = (element: HTMLElement) => {
  const maxScrollTop = element.scrollHeight - element.clientHeight;
  if (maxScrollTop <= 0) {
    return 0;
  }

  return element.scrollTop / maxScrollTop;
};

const setScrollProgress = (element: HTMLElement, progress: number) => {
  const maxScrollTop = element.scrollHeight - element.clientHeight;
  if (maxScrollTop <= 0) {
    if (element.scrollTop !== 0) {
      element.scrollTop = 0;
    }
    return;
  }

  const nextScrollTop = Math.max(0, Math.min(1, progress)) * maxScrollTop;
  if (Math.abs(element.scrollTop - nextScrollTop) <= 1) {
    return;
  }

  element.scrollTop = nextScrollTop;
};

export function useSplitScrollSync({
  editorRef,
  previewRef,
  previewHtml,
}: UseSplitScrollSyncParams) {
  const lastScrolledPaneRef = useRef<ScrollSource>("editor");
  const syncSourceRef = useRef<ScrollSource | null>(null);
  const unlockFrameRef = useRef<number | null>(null);
  const syncFrameRef = useRef<number | null>(null);

  const clearScheduledFrames = useCallback(() => {
    if (unlockFrameRef.current !== null) {
      window.cancelAnimationFrame(unlockFrameRef.current);
      unlockFrameRef.current = null;
    }
    if (syncFrameRef.current !== null) {
      window.cancelAnimationFrame(syncFrameRef.current);
      syncFrameRef.current = null;
    }
  }, []);

  const scheduleSyncUnlock = useCallback(() => {
    if (unlockFrameRef.current !== null) {
      window.cancelAnimationFrame(unlockFrameRef.current);
    }

    unlockFrameRef.current = window.requestAnimationFrame(() => {
      syncSourceRef.current = null;
      unlockFrameRef.current = null;
    });
  }, []);

  const syncBySource = useCallback(
    (source: ScrollSource) => {
      const editor = editorRef.current;
      const preview = previewRef.current;
      if (!editor || !preview) {
        return;
      }

      const isBlockedByOppositeSource =
        (source === "editor" && syncSourceRef.current === "preview") ||
        (source === "preview" && syncSourceRef.current === "editor");

      if (isBlockedByOppositeSource) {
        return;
      }

      const sourceElement = source === "editor" ? editor : preview;
      const targetElement = source === "editor" ? preview : editor;

      lastScrolledPaneRef.current = source;
      syncSourceRef.current = source;
      setScrollProgress(targetElement, getScrollProgress(sourceElement));
      scheduleSyncUnlock();
    },
    [editorRef, previewRef, scheduleSyncUnlock],
  );

  const scheduleSyncFromLastActivePane = useCallback(() => {
    if (syncFrameRef.current !== null) {
      window.cancelAnimationFrame(syncFrameRef.current);
    }

    syncFrameRef.current = window.requestAnimationFrame(() => {
      syncFrameRef.current = null;
      syncBySource(lastScrolledPaneRef.current);
    });
  }, [syncBySource]);

  useEffect(() => {
    const editor = editorRef.current;
    const preview = previewRef.current;

    if (!editor || !preview) {
      return;
    }

    const syncFromEditor = () => syncBySource("editor");
    const syncFromPreview = () => syncBySource("preview");

    editor.addEventListener("scroll", syncFromEditor, { passive: true });
    preview.addEventListener("scroll", syncFromPreview, { passive: true });

    return () => {
      editor.removeEventListener("scroll", syncFromEditor);
      preview.removeEventListener("scroll", syncFromPreview);
      clearScheduledFrames();
      syncSourceRef.current = null;
    };
  }, [clearScheduledFrames, editorRef, previewRef, syncBySource]);

  useEffect(() => {
    const editor = editorRef.current;
    const preview = previewRef.current;

    if (!editor || !preview) {
      return;
    }

    if (previewHtml.trim().length === 0) {
      setScrollProgress(editor, 0);
      setScrollProgress(preview, 0);
      return;
    }

    scheduleSyncFromLastActivePane();
  }, [editorRef, previewHtml, previewRef, scheduleSyncFromLastActivePane]);

  useEffect(() => {
    const preview = previewRef.current;
    if (!preview) {
      return;
    }

    const observer = new MutationObserver(() => {
      scheduleSyncFromLastActivePane();
    });

    observer.observe(preview, { childList: true, subtree: true });

    const handleContentLoad = () => {
      scheduleSyncFromLastActivePane();
    };

    preview.addEventListener("load", handleContentLoad, true);
    window.addEventListener("resize", handleContentLoad);

    return () => {
      observer.disconnect();
      preview.removeEventListener("load", handleContentLoad, true);
      window.removeEventListener("resize", handleContentLoad);
    };
  }, [previewRef, scheduleSyncFromLastActivePane]);
}
