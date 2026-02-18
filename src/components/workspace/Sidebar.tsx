"use client";

import { clsx } from "clsx";
import { FilePenLine, FilePlus, Trash2 } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";

import { useIsMac } from "@/hooks/usePlatform";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

export function Sidebar() {
  const isMac = useIsMac();
  const newFileShortcut = isMac ? "⌥⇧N" : "Alt+Shift+N";

  const isSidebarOpen = useWorkspaceStore((state) => state.isSidebarOpen);
  const setSidebarOpen = useWorkspaceStore((state) => state.setSidebarOpen);
  const sessionOrder = useWorkspaceStore((state) => state.sessionOrder);
  const currentSessionId = useWorkspaceStore((state) => state.currentSessionId);
  const setCurrentSessionId = useWorkspaceStore(
    (state) => state.setCurrentSessionId,
  );
  const addSession = useWorkspaceStore((state) => state.addSession);
  const deleteSession = useWorkspaceStore((state) => state.deleteSession);
  const updateSession = useWorkspaceStore((state) => state.updateSession);
  const isMobile = useWorkspaceStore((state) => state.isMobile);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const editInputRef = useRef<HTMLInputElement>(null);
  const canDeleteSessions = sessionOrder.length > 1;

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  useEffect(() => {
    if (!isSidebarOpen || !isMobile) {
      return;
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isMobile, isSidebarOpen, setSidebarOpen]);

  const handleCreateSession = () => {
    const createdId = addSession();
    if (isMobile) {
      setSidebarOpen(false);
      return;
    }

    const createdName =
      useWorkspaceStore.getState().sessions[createdId]?.name ?? "Untitled";
    handleRenameStart(createdId, createdName);
  };

  const handleDeleteSession = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!canDeleteSessions) {
      return;
    }

    if (editingId === id) {
      setEditingId(null);
    }

    const sessionName =
      useWorkspaceStore.getState().sessions[id]?.name ?? "file";
    const confirmed = window.confirm(`Delete "${sessionName}"?`);
    if (!confirmed) {
      return;
    }

    deleteSession(id);
  };

  const handleRenameStart = (id: string, currentName: string) => {
    setEditingId(id);
    setEditName(currentName);
  };

  const handleRenameStartById = (id: string) => {
    const currentName = useWorkspaceStore.getState().sessions[id]?.name;
    handleRenameStart(id, currentName ?? "Untitled");
  };

  const handleRenameSave = () => {
    if (editingId && editName.trim()) {
      updateSession(editingId, { name: editName.trim() });
    }
    setEditingId(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleRenameSave();
    } else if (e.key === "Escape") {
      setEditingId(null);
    }
  };

  if (!isSidebarOpen) return null;

  return (
    <Fragment>
      {isMobile && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-background/70 backdrop-blur-[2px]"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        />
      )}
      <aside
        className={twMerge(
          "flex shrink-0 flex-col border-r border-border bg-sidebar text-sidebar-foreground",
          isMobile
            ? "fixed inset-y-0 left-0 z-50 w-3/4 max-w-[280px] shadow-2xl"
            : "relative h-full w-56",
        )}
      >
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-border px-3">
          <span className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
            Files
            <span className="ml-1.5 text-[10px] tabular-nums opacity-60">
              {sessionOrder.length}
            </span>
          </span>
          <button
            type="button"
            onClick={handleCreateSession}
            className="flex h-6 w-6 items-center justify-center text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring touch-manipulation"
            title={`New file (${newFileShortcut})`}
            aria-label="New file"
          >
            <FilePlus size={14} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-1">
          <ul>
            {sessionOrder.map((sessionId) => {
              const isEditing = editingId === sessionId;
              const isActive = currentSessionId === sessionId;
              return (
                <li key={sessionId}>
                  {isEditing ? (
                    <div className="px-2 py-0.5">
                      <input
                        ref={editInputRef}
                        type="text"
                        aria-label="Rename file"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onBlur={handleRenameSave}
                        onKeyDown={handleKeyDown}
                        className="w-full border border-primary bg-background px-2 py-1 text-[12px] outline-none"
                      />
                    </div>
                  ) : (
                    <div
                      className={clsx(
                        "group flex items-center transition-colors",
                        isActive
                          ? "border-l-2 border-l-foreground bg-sidebar-accent text-sidebar-foreground"
                          : "border-l-2 border-l-transparent text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentSessionId(sessionId);
                          if (isMobile) {
                            setSidebarOpen(false);
                          }
                        }}
                        className={clsx(
                          "min-w-0 flex-1 truncate px-2.5 py-1.5 text-left text-[12px]",
                          isActive && "font-medium",
                        )}
                        aria-current={isActive}
                      >
                        <SidebarSessionName sessionId={sessionId} />
                      </button>
                      <div
                        className={clsx(
                          "mr-1 flex items-center gap-px transition-opacity",
                          isMobile || isActive
                            ? "opacity-100"
                            : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => handleRenameStartById(sessionId)}
                          className="flex h-5 w-5 items-center justify-center text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring touch-manipulation"
                          title="Rename file"
                          aria-label="Rename file"
                        >
                          <FilePenLine size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={(event) =>
                            handleDeleteSession(event, sessionId)
                          }
                          className={clsx(
                            "flex h-5 w-5 items-center justify-center text-muted-foreground transition-colors hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring touch-manipulation",
                            !canDeleteSessions && "hidden",
                          )}
                          title="Delete file"
                          aria-label="Delete file"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </aside>
    </Fragment>
  );
}

function SidebarSessionName({ sessionId }: { sessionId: string }) {
  const sessionName = useWorkspaceStore(
    (state) => state.sessions[sessionId]?.name ?? "Untitled",
  );

  return <span className="block truncate">{sessionName}</span>;
}
