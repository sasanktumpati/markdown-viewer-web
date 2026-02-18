"use client";

import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  ReactNode,
  PointerEvent as ReactPointerEvent,
} from "react";
import { useCallback, useRef } from "react";

import { EditorPane } from "@/components/workspace/EditorPane";
import { PreviewPane } from "@/components/workspace/PreviewPane";
import { MAX_SPLIT_RATIO, MIN_SPLIT_RATIO } from "@/hooks/usePointerResize";
import { useSplitScrollSync } from "@/hooks/useSplitScrollSync";

const SPLIT_RATIO_KEYBOARD_STEP = 0.05;
const SPLIT_RATIO_LARGE_KEYBOARD_STEP = 0.1;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

type SplitViewProps = {
  isMobile: boolean;
  splitRatio: number;
  markdown: string;
  onMarkdownChange: (value: string) => void;
  previewHtml: string;
  isRendering: boolean;
  previewActions?: ReactNode;
  onResizeHandleDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onSplitRatioChange: (value: number) => void;
  onSplitRatioReset: () => void;
};

export function SplitView({
  isMobile,
  splitRatio,
  markdown,
  onMarkdownChange,
  previewHtml,
  isRendering,
  previewActions,
  onResizeHandleDown,
  onSplitRatioChange,
  onSplitRatioReset,
}: SplitViewProps) {
  const editorTextareaRef = useRef<HTMLTextAreaElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);

  useSplitScrollSync({
    editorRef: editorTextareaRef,
    previewRef: previewScrollRef,
    previewHtml,
  });

  const handleSplitResizeKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLElement>) => {
      const decreaseKeys = isMobile ? ["ArrowUp"] : ["ArrowLeft"];
      const increaseKeys = isMobile ? ["ArrowDown"] : ["ArrowRight"];

      let nextRatio = splitRatio;

      if (decreaseKeys.includes(event.key)) {
        nextRatio = splitRatio - SPLIT_RATIO_KEYBOARD_STEP;
      } else if (increaseKeys.includes(event.key)) {
        nextRatio = splitRatio + SPLIT_RATIO_KEYBOARD_STEP;
      } else if (event.key === "Home") {
        nextRatio = MIN_SPLIT_RATIO;
      } else if (event.key === "End") {
        nextRatio = MAX_SPLIT_RATIO;
      } else if (event.key === "PageUp") {
        nextRatio = splitRatio - SPLIT_RATIO_LARGE_KEYBOARD_STEP;
      } else if (event.key === "PageDown") {
        nextRatio = splitRatio + SPLIT_RATIO_LARGE_KEYBOARD_STEP;
      } else {
        return;
      }

      event.preventDefault();
      onSplitRatioChange(clamp(nextRatio, MIN_SPLIT_RATIO, MAX_SPLIT_RATIO));
    },
    [isMobile, onSplitRatioChange, splitRatio],
  );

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

      <button
        type="button"
        onPointerDown={onResizeHandleDown}
        onKeyDown={handleSplitResizeKeyDown}
        onDoubleClick={onSplitRatioReset}
        className="relative select-none touch-none border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Resize editor and preview panes"
        title="Resize panes (Arrow keys, Home/End, PageUp/PageDown, double-click to reset)"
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
      </button>

      <PreviewPane
        html={previewHtml}
        isRendering={isRendering}
        actions={previewActions}
        style={previewStyle}
        className="min-w-0"
        contentRef={previewScrollRef}
      />
    </div>
  );
}
