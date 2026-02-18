import { useEffect, useRef } from "react";

import type { ViewMode } from "@/store/useWorkspaceStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

type UseKeyboardShortcutsProps = {
  onViewModeChange: (mode: ViewMode) => void;
  currentViewMode: ViewMode;
  onToggleFullWidth?: () => void;
};

export function useKeyboardShortcuts({
  onViewModeChange,
  currentViewMode,
  onToggleFullWidth,
}: UseKeyboardShortcutsProps) {
  const currentViewModeRef = useRef(currentViewMode);
  const onViewModeChangeRef = useRef(onViewModeChange);
  const onToggleFullWidthRef = useRef(onToggleFullWidth);

  useEffect(() => {
    currentViewModeRef.current = currentViewMode;
    onViewModeChangeRef.current = onViewModeChange;
    onToggleFullWidthRef.current = onToggleFullWidth;
  }, [currentViewMode, onToggleFullWidth, onViewModeChange]);

  useEffect(() => {
    const isEditableElement = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) {
        return false;
      }

      if (target.isContentEditable) {
        return true;
      }

      const tagName = target.tagName;
      if (
        tagName === "INPUT" ||
        tagName === "TEXTAREA" ||
        tagName === "SELECT"
      ) {
        return true;
      }

      return Boolean(target.closest("[contenteditable='true']"));
    };

    const isInsideCommandPalette = (target: EventTarget | null) =>
      target instanceof HTMLElement && Boolean(target.closest("[cmdk-root]"));

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) {
        return;
      }

      if (isInsideCommandPalette(event.target)) {
        return;
      }

      const hasModifier = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();

      // Keep Cmd/Ctrl+K owned by command palette.
      if (hasModifier && key === "k") {
        return;
      }

      // Toggle Sidebar: Cmd/Ctrl+B
      if (
        hasModifier &&
        !event.altKey &&
        !event.shiftKey &&
        !event.repeat &&
        !isEditableElement(event.target) &&
        key === "b"
      ) {
        event.preventDefault();
        const state = useWorkspaceStore.getState();
        state.setSidebarOpen(!state.isSidebarOpen);
        return;
      }

      // New file: Alt+Shift+N
      if (
        key === "n" &&
        event.altKey &&
        event.shiftKey &&
        !event.repeat &&
        !hasModifier &&
        !isEditableElement(event.target)
      ) {
        event.preventDefault();
        useWorkspaceStore.getState().addSession();
        return;
      }

      // View mode quick switch: Option/Alt+1,2,3
      // Use event.code because Option+number on Mac produces special characters
      if (
        event.altKey &&
        !hasModifier &&
        !event.shiftKey &&
        !isEditableElement(event.target)
      ) {
        const code = event.code;
        if (code === "Digit1") {
          event.preventDefault();
          onViewModeChangeRef.current("split");
          return;
        }
        if (code === "Digit2") {
          event.preventDefault();
          onViewModeChangeRef.current("editor");
          return;
        }
        if (code === "Digit3") {
          event.preventDefault();
          onViewModeChangeRef.current("preview");
          return;
        }
      }

      // Toggle full width preview: F (preview mode only)
      if (
        key === "f" &&
        !hasModifier &&
        !event.altKey &&
        !event.repeat &&
        !isEditableElement(event.target)
      ) {
        if (
          currentViewModeRef.current === "preview" &&
          onToggleFullWidthRef.current
        ) {
          event.preventDefault();
          onToggleFullWidthRef.current();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);
}
