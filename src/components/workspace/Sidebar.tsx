"use client";

import { clsx } from "clsx";
import { FilePenLine, FilePlus, PanelLeftClose, Trash2 } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";

import { useWorkspaceStore } from "@/store/useWorkspaceStore";

export function Sidebar() {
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
          className="fixed inset-0 z-40 bg-background/70 backdrop-blur-[1px]"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        />
      )}
      <aside
        className={twMerge(
          "flex flex-col border-r border-border bg-card transition-all duration-300 ease-in-out",
          isMobile
            ? "fixed inset-y-0 left-0 z-50 w-3/4 shadow-2xl"
            : "relative h-full w-64",
        )}
      >
        <div className="flex items-center justify-between border-b border-border p-3">
          <span className="text-sm font-semibold text-muted-foreground">
            FILES
          </span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={handleCreateSession}
              className="touch-manipulation rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              title="New file (⌘/Ctrl+N)"
              aria-label="New file (⌘/Ctrl+N)"
            >
              <FilePlus size={18} />
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="touch-manipulation rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              title="Close sidebar (⌘/Ctrl+B)"
              aria-label="Close sidebar (⌘/Ctrl+B)"
            >
              <PanelLeftClose size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          <ul className="space-y-1">
            {sessionOrder.map((sessionId) => {
              const isEditing = editingId === sessionId;
              return (
                <li key={sessionId}>
                  {isEditing ? (
                    <div className="px-2 py-1">
                      <input
                        ref={editInputRef}
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onBlur={handleRenameSave}
                        onKeyDown={handleKeyDown}
                        className="w-full rounded-md border border-primary bg-background px-2 py-1 text-sm outline-none"
                      />
                    </div>
                  ) : (
                    <div
                      className={clsx(
                        "group flex items-center gap-1 rounded-md transition-colors",
                        currentSessionId === sessionId
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground",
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
                          "min-w-0 flex-1 truncate px-2 py-2 text-left text-sm",
                          currentSessionId === sessionId && "font-medium",
                        )}
                        aria-current={currentSessionId === sessionId}
                      >
                        <SidebarSessionName sessionId={sessionId} />
                      </button>
                      <div
                        className={clsx(
                          "mr-1 flex items-center gap-0.5 transition-opacity",
                          isMobile || currentSessionId === sessionId
                            ? "opacity-100"
                            : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => handleRenameStartById(sessionId)}
                          className="touch-manipulation rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                          title="Rename file"
                          aria-label="Rename file"
                        >
                          <FilePenLine size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={(event) =>
                            handleDeleteSession(event, sessionId)
                          }
                          className={clsx(
                            "touch-manipulation rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                            !canDeleteSessions && "hidden",
                          )}
                          title="Delete file"
                          aria-label="Delete file"
                        >
                          <Trash2 size={13} />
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
