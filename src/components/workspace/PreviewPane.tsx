"use client";

import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  ReactNode,
  PointerEvent as ReactPointerEvent,
  Ref,
} from "react";

import { useMergedRefs } from "@/hooks/useMergedRefs";

type PreviewPaneProps = {
  html: string;
  isRendering: boolean;
  style?: CSSProperties;
  className?: string;
  actions?: ReactNode;
  showResizeHandle?: boolean;
  onResizeHandleDown?: (event: ReactPointerEvent<HTMLElement>) => void;
  onResizeHandleKeyDown?: (event: ReactKeyboardEvent<HTMLElement>) => void;
  onResizeHandleDoubleClick?: () => void;
  contentRef?: Ref<HTMLDivElement>;
  resizeHandleLabel?: string;
  resizeHandleTitle?: string;
};

export function PreviewPane({
  html,
  isRendering,
  style,
  className,
  actions,
  showResizeHandle,
  onResizeHandleDown,
  onResizeHandleKeyDown,
  onResizeHandleDoubleClick,
  contentRef,
  resizeHandleLabel,
  resizeHandleTitle,
}: PreviewPaneProps) {
  const assignContentRef = useMergedRefs(contentRef);

  const containerClassName = [
    "flex min-h-0 flex-1 flex-col",
    showResizeHandle ? "relative" : undefined,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section style={style} className={containerClassName}>
      <div className="flex items-center justify-between border-b border-border px-3 py-2.5 sm:px-4 sm:py-3">
        <h2 className="text-xs font-semibold uppercase tracking-[var(--tracking-normal)] text-muted-foreground">
          Preview
        </h2>
        <div className="flex items-center gap-2 sm:gap-3">
          {isRendering && (
            <span className="text-xs text-muted-foreground">Rendering…</span>
          )}
          {actions}
        </div>
      </div>
      <div
        ref={assignContentRef}
        className="prose prose-neutral prose-sm max-w-none flex-1 overflow-auto px-3 py-3 leading-relaxed prose-code:rounded prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-pre:bg-muted sm:prose-base sm:px-4 sm:py-4"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: HTML is sanitized in useMarkdownRenderer
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {showResizeHandle && (
        <button
          type="button"
          onPointerDown={onResizeHandleDown}
          onKeyDown={onResizeHandleKeyDown}
          onDoubleClick={onResizeHandleDoubleClick}
          className="absolute inset-y-0 right-0 w-2 cursor-col-resize select-none touch-none border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={resizeHandleLabel}
          title={resizeHandleTitle}
        >
          <span className="absolute inset-y-0 left-1/2 -ml-px w-px bg-border" />
        </button>
      )}
    </section>
  );
}
