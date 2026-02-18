"use client";

import { Command } from "cmdk";
import { FilePlus, Moon, PanelLeft, Search, Sun, Trash2 } from "lucide-react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { useEffect, useId, useRef } from "react";

import { useIsMac } from "@/hooks/usePlatform";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

type CommandPaletteProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onExportHtml: () => void;
  onExportPdf: () => void;
};

const MODIFIER_DOUBLE_PRESS_MS = 350;

const FOCUSABLE_SELECTOR = [
  "button:not([disabled])",
  "[href]",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

const getFocusableElements = (container: HTMLElement) =>
  Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter((element) => {
    if (
      element.hasAttribute("disabled") ||
      element.getAttribute("aria-hidden") === "true"
    ) {
      return false;
    }

    if (element.tabIndex < 0) {
      return false;
    }

    return element.offsetParent !== null || element === document.activeElement;
  });

export function CommandPalette({
  open,
  onOpenChange,
  onExportHtml,
  onExportPdf,
}: CommandPaletteProps) {
  const modifierPressRef = useRef<
    { key: "Meta" | "Control"; at: number } | undefined
  >(undefined);
  const openRef = useRef(open);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    if (open) {
      previouslyFocusedRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      return;
    }

    const previous = previouslyFocusedRef.current;
    if (previous) {
      previous.focus();
      previouslyFocusedRef.current = null;
    }
  }, [open]);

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

    const down = (event: KeyboardEvent) => {
      const key = event.key;
      const target = event.target;

      if (target instanceof HTMLElement && target.closest("[cmdk-root]")) {
        if (key === "Escape") {
          onOpenChange(false);
        }
        return;
      }

      if (key === "Escape") {
        onOpenChange(false);
        return;
      }

      if (key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        onOpenChange(!openRef.current);
        return;
      }

      const isBareModifierPress =
        !event.repeat &&
        !event.altKey &&
        !event.shiftKey &&
        (key === "Meta" || key === "Control");

      if (!isBareModifierPress) {
        if (key !== "Meta" && key !== "Control") {
          modifierPressRef.current = undefined;
        }
        return;
      }

      if (isEditableElement(event.target)) {
        modifierPressRef.current = undefined;
        return;
      }

      const previous = modifierPressRef.current;
      const now = Date.now();
      if (
        previous &&
        previous.key === key &&
        now - previous.at <= MODIFIER_DOUBLE_PRESS_MS
      ) {
        event.preventDefault();
        modifierPressRef.current = undefined;
        onOpenChange(true);
        return;
      }

      modifierPressRef.current = { key, at: now };
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [onOpenChange]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <CommandPaletteDialog
      onOpenChange={onOpenChange}
      onExportHtml={onExportHtml}
      onExportPdf={onExportPdf}
    />
  );
}

type CommandPaletteDialogProps = {
  onOpenChange: (open: boolean) => void;
  onExportHtml: () => void;
  onExportPdf: () => void;
};

function CommandPaletteDialog({
  onOpenChange,
  onExportHtml,
  onExportPdf,
}: CommandPaletteDialogProps) {
  const isMac = useIsMac();
  const mod = isMac ? "⌘" : "Ctrl+";
  const alt = isMac ? "⌥" : "Alt+";
  const shift = isMac ? "⇧" : "Shift+";
  const newFileShortcut = `${alt}${shift}N`;
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const sessions = useWorkspaceStore((state) => state.sessions);
  const sessionOrder = useWorkspaceStore((state) => state.sessionOrder);
  const currentSessionId = useWorkspaceStore((state) => state.currentSessionId);
  const setCurrentSessionId = useWorkspaceStore(
    (state) => state.setCurrentSessionId,
  );
  const addSession = useWorkspaceStore((state) => state.addSession);
  const isSidebarOpen = useWorkspaceStore((state) => state.isSidebarOpen);
  const setSidebarOpen = useWorkspaceStore((state) => state.setSidebarOpen);
  const isDarkMode = useWorkspaceStore((state) => state.isDarkMode);
  const setIsDarkMode = useWorkspaceStore((state) => state.setIsDarkMode);
  const viewMode = useWorkspaceStore((state) => state.viewMode);
  const setViewMode = useWorkspaceStore((state) => state.setViewMode);
  const isPreviewFullWidth = useWorkspaceStore(
    (state) => state.isPreviewFullWidth,
  );
  const setIsPreviewFullWidth = useWorkspaceStore(
    (state) => state.setIsPreviewFullWidth,
  );
  const deleteSession = useWorkspaceStore((state) => state.deleteSession);

  const runCommand = (command: () => void) => {
    onOpenChange(false);
    command();
  };

  const canDeleteSessions = sessionOrder.length > 1;

  const handleDeleteCurrentSession = () => {
    if (!canDeleteSessions) {
      return;
    }

    const sessionName = sessions[currentSessionId]?.name ?? "current file";
    const confirmed = window.confirm(`Delete "${sessionName}"?`);
    if (!confirmed) {
      return;
    }

    runCommand(() => deleteSession(currentSessionId));
  };

  const handleDialogKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onOpenChange(false);
      return;
    }

    if (event.key !== "Tab") {
      return;
    }

    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    const focusable = getFocusableElements(dialog);
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
      return;
    }

    if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[20vh]">
      <button
        type="button"
        className="fixed inset-0 bg-background/80 backdrop-blur-sm"
        onClick={() => onOpenChange(false)}
        aria-label="Close command palette"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={handleDialogKeyDown}
        className="relative w-full max-w-lg overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl animate-in fade-in zoom-in-95 duration-100"
      >
        <h2 id={titleId} className="sr-only">
          Command Palette
        </h2>
        <Command className="flex h-full w-full flex-col overflow-hidden rounded-xl bg-popover text-popover-foreground">
          <div
            className="flex items-center border-b px-3"
            cmdk-input-wrapper=""
          >
            <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
            <Command.Input
              placeholder="Type a command or search files..."
              autoFocus
              aria-label="Command search"
              className="flex h-11 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
          <Command.List className="max-h-[300px] overflow-y-auto overflow-x-hidden p-1">
            <Command.Empty className="py-6 text-center text-sm">
              No results found.
            </Command.Empty>

            <Command.Group heading="Files">
              {sessionOrder.map((sessionId) => {
                const session = sessions[sessionId];
                if (!session) {
                  return null;
                }

                return (
                  <Command.Item
                    key={session.id}
                    onSelect={() => {
                      runCommand(() => setCurrentSessionId(session.id));
                    }}
                    className="relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
                  >
                    <span className="mr-2">
                      {session.id === currentSessionId ? "•" : " "}
                    </span>
                    {session.name}
                  </Command.Item>
                );
              })}
            </Command.Group>

            <Command.Group heading="Navigation & Layout">
              <Command.Item
                onSelect={() => runCommand(() => setViewMode("split"))}
                className="relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <span>Switch to Split View</span>
                <span className="ml-auto text-xs tracking-widest text-muted-foreground">
                  {alt}1
                </span>
              </Command.Item>
              <Command.Item
                onSelect={() => runCommand(() => setViewMode("editor"))}
                className="relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <span>Switch to Editor View</span>
                <span className="ml-auto text-xs tracking-widest text-muted-foreground">
                  {alt}2
                </span>
              </Command.Item>
              <Command.Item
                onSelect={() => runCommand(() => setViewMode("preview"))}
                className="relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <span>Switch to Preview View</span>
                <span className="ml-auto text-xs tracking-widest text-muted-foreground">
                  {alt}3
                </span>
              </Command.Item>
              <Command.Item
                disabled={viewMode !== "preview"}
                onSelect={() =>
                  runCommand(() => setIsPreviewFullWidth(!isPreviewFullWidth))
                }
                className="relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
              >
                <span>Toggle Preview Width</span>
                <span className="ml-auto text-xs tracking-widest text-muted-foreground">
                  F
                </span>
              </Command.Item>
            </Command.Group>

            <Command.Group heading="Actions">
              <Command.Item
                onSelect={() => runCommand(() => addSession())}
                className="relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <FilePlus className="mr-2 h-4 w-4" />
                <span>Create New File</span>
                <span className="ml-auto text-xs tracking-widest text-muted-foreground">
                  {newFileShortcut}
                </span>
              </Command.Item>
              <Command.Item
                onSelect={() => runCommand(onExportHtml)}
                className="relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <span>Export Rendered HTML</span>
              </Command.Item>
              <Command.Item
                onSelect={() => runCommand(onExportPdf)}
                className="relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <span>Export Rendered PDF</span>
              </Command.Item>
              <Command.Item
                onSelect={() =>
                  runCommand(() => setSidebarOpen(!isSidebarOpen))
                }
                className="relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <PanelLeft className="mr-2 h-4 w-4" />
                <span>{isSidebarOpen ? "Close Sidebar" : "Open Sidebar"}</span>
                <span className="ml-auto text-xs tracking-widest text-muted-foreground">
                  {mod}B
                </span>
              </Command.Item>
              <Command.Item
                onSelect={() => runCommand(() => setIsDarkMode(!isDarkMode))}
                className="relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                {isDarkMode ? (
                  <Sun className="mr-2 h-4 w-4" />
                ) : (
                  <Moon className="mr-2 h-4 w-4" />
                )}
                <span>Toggle Theme</span>
              </Command.Item>
              <Command.Item
                disabled={!canDeleteSessions}
                onSelect={handleDeleteCurrentSession}
                className="relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                <span>Delete Current File</span>
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
