"use client";

import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { useEffect, useRef } from "react";

import { EditorPane } from "@/components/workspace/EditorPane";
import { PreviewPane } from "@/components/workspace/PreviewPane";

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

type SplitViewProps = {
  isMobile: boolean;
  splitRatio: number;
  markdown: string;
  onMarkdownChange: (value: string) => void;
  previewHtml: string;
  isRendering: boolean;
  onResizeHandleDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
};

export function SplitView({
  isMobile,
  splitRatio,
  markdown,
  onMarkdownChange,
  previewHtml,
  isRendering,
  onResizeHandleDown,
}: SplitViewProps) {
  const editorTextareaRef = useRef<HTMLTextAreaElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const lastScrolledPaneRef = useRef<"editor" | "preview">("editor");
  const syncSourceRef = useRef<"editor" | "preview" | null>(null);
  const resetFrameRef = useRef<number | null>(null);

  useEffect(() => {
    const editor = editorTextareaRef.current;
    const preview = previewScrollRef.current;

    if (!editor || !preview) {
      return;
    }

    const scheduleSyncUnlock = () => {
      if (resetFrameRef.current !== null) {
        window.cancelAnimationFrame(resetFrameRef.current);
      }

      resetFrameRef.current = window.requestAnimationFrame(() => {
        syncSourceRef.current = null;
        resetFrameRef.current = null;
      });
    };

    const syncFromEditor = () => {
      if (syncSourceRef.current === "preview") {
        return;
      }

      lastScrolledPaneRef.current = "editor";
      syncSourceRef.current = "editor";
      setScrollProgress(preview, getScrollProgress(editor));
      scheduleSyncUnlock();
    };

    const syncFromPreview = () => {
      if (syncSourceRef.current === "editor") {
        return;
      }

      lastScrolledPaneRef.current = "preview";
      syncSourceRef.current = "preview";
      setScrollProgress(editor, getScrollProgress(preview));
      scheduleSyncUnlock();
    };

    editor.addEventListener("scroll", syncFromEditor, { passive: true });
    preview.addEventListener("scroll", syncFromPreview, { passive: true });

    return () => {
      editor.removeEventListener("scroll", syncFromEditor);
      preview.removeEventListener("scroll", syncFromPreview);
      if (resetFrameRef.current !== null) {
        window.cancelAnimationFrame(resetFrameRef.current);
        resetFrameRef.current = null;
      }
      syncSourceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const editor = editorTextareaRef.current;
    const preview = previewScrollRef.current;

    if (!editor || !preview) {
      return;
    }

    if (previewHtml.trim().length === 0) {
      setScrollProgress(editor, 0);
      setScrollProgress(preview, 0);
      return;
    }

    if (lastScrolledPaneRef.current === "preview") {
      setScrollProgress(editor, getScrollProgress(preview));
      return;
    }

    setScrollProgress(preview, getScrollProgress(editor));
  }, [previewHtml]);

  const containerStyle: CSSProperties = {
    flexDirection: isMobile ? "column" : "row",
    minHeight: isMobile ? "calc(100vh - 180px)" : "65vh",
  } satisfies React.CSSProperties;

  const editorStyle: CSSProperties = isMobile
    ? {
        flexBasis: 0,
        flexGrow: splitRatio,
        flexShrink: 1,
        minHeight: 0,
        width: "100%",
      }
    : {
        flexBasis: 0,
        flexGrow: splitRatio,
        flexShrink: 1,
        minHeight: 0,
        minWidth: 0,
      };

  const previewStyle: CSSProperties = isMobile
    ? {
        flexBasis: 0,
        flexGrow: 1 - splitRatio,
        flexShrink: 1,
        minHeight: 0,
        width: "100%",
      }
    : {
        flexBasis: 0,
        flexGrow: 1 - splitRatio,
        flexShrink: 1,
        minHeight: 0,
        minWidth: 0,
      };

  return (
    <div
      className="flex min-h-0 flex-1 w-full items-stretch"
      style={containerStyle}
    >
      <EditorPane
        value={markdown}
        onChange={onMarkdownChange}
        style={editorStyle}
        className="min-w-0"
        textareaRef={editorTextareaRef}
      />

      <div
        onPointerDown={onResizeHandleDown}
        className="relative select-none touch-none"
        style={{
          flex: "0 0 auto",
          width: isMobile ? "100%" : "8px",
          height: isMobile ? "16px" : "auto",
          cursor: isMobile ? "row-resize" : "col-resize",
        }}
      >
        <div
          className="absolute bg-border"
          style={{
            width: isMobile ? "100%" : "1px",
            height: isMobile ? "1px" : "100%",
            top: isMobile ? "50%" : "0",
            left: isMobile ? "0" : "50%",
            transform: isMobile ? "translateY(-50%)" : "translateX(-50%)",
          }}
        />
      </div>

      <PreviewPane
        html={previewHtml}
        isRendering={isRendering}
        style={previewStyle}
        className="min-w-0"
        contentRef={previewScrollRef}
      />
    </div>
  );
}
