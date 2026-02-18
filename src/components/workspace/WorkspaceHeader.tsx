"use client";

import { PanelLeft, Search } from "lucide-react";

import { useIsMac } from "@/hooks/usePlatform";
import type { ViewMode } from "@/store/useWorkspaceStore";

type WorkspaceHeaderProps = {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  isDarkMode: boolean;
  onDarkModeToggle: () => void;
  isSidebarOpen: boolean;
  onSidebarToggle: () => void;
  onOpenCommandPalette: () => void;
};

export function WorkspaceHeader({
  viewMode,
  onViewModeChange,
  isDarkMode,
  onDarkModeToggle,
  isSidebarOpen,
  onSidebarToggle,
  onOpenCommandPalette,
}: WorkspaceHeaderProps) {
  const isMac = useIsMac();
  const mod = isMac ? "⌘" : "Ctrl+";
  const alt = isMac ? "⌥" : "Alt+";

  const viewOptions: Array<{
    value: ViewMode;
    label: string;
    shortcut: string;
  }> = [
    { value: "split", label: "Split", shortcut: `${alt}1` },
    { value: "editor", label: "Editor", shortcut: `${alt}2` },
    { value: "preview", label: "Preview", shortcut: `${alt}3` },
  ];

  return (
    <header className="flex h-11 shrink-0 items-center gap-2 border-b border-border bg-card px-2 sm:px-3">
      <button
        type="button"
        onClick={onSidebarToggle}
        className={`relative flex h-7 w-7 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring touch-manipulation ${isSidebarOpen ? "text-foreground" : ""}`}
        title={`${isSidebarOpen ? "Close" : "Open"} sidebar (${mod}B)`}
        aria-label={isSidebarOpen ? "Close sidebar" : "Open sidebar"}
      >
        <PanelLeft aria-hidden="true" className="h-4 w-4" />
      </button>

      <div className="flex items-center gap-2">
        <span className="hidden text-[11px] font-medium uppercase tracking-widest text-muted-foreground sm:inline">
          md workspace
        </span>
        <a
          href="https://github.com/sasanktumpati/markdown-viewer-web"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
          title="View source on GitHub"
          aria-label="View source on GitHub"
        >
          <GitHubIcon />
        </a>
      </div>

      <div className="flex-1" />

      <button
        type="button"
        onClick={onOpenCommandPalette}
        className="flex h-7 items-center gap-1.5 border border-border px-2 text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring touch-manipulation"
        title={`Command palette (${mod}K)`}
        aria-label="Open command palette"
      >
        <Search aria-hidden="true" className="h-3 w-3" />
        <span className="hidden text-[11px] sm:inline">Search</span>
        <kbd className="ml-0.5 hidden border border-border px-1 py-px text-[10px] leading-none text-muted-foreground sm:inline">
          {mod}K
        </kbd>
      </button>

      <button
        type="button"
        onClick={onDarkModeToggle}
        className="relative flex h-7 w-7 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring touch-manipulation"
        title={isDarkMode ? "Light mode" : "Dark mode"}
        aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
      >
        <span className="flex items-center justify-center transition-all duration-200">
          {isDarkMode ? <MoonIcon /> : <SunIcon />}
        </span>
      </button>

      <div className="hidden h-4 w-px bg-border sm:block" />

      <nav
        className="flex overflow-hidden border border-border"
        aria-label="View mode"
      >
        {viewOptions.map((mode) => {
          const isActive = mode.value === viewMode;
          return (
            <button
              key={mode.value}
              type="button"
              onClick={() => onViewModeChange(mode.value)}
              aria-pressed={isActive}
              className={`px-2 py-1 text-[11px] transition-colors ${
                isActive
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title={`${mode.label} view (${mode.shortcut})`}
            >
              {mode.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}

function GitHubIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}
