import { nanoid } from "nanoid";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { createDeferredStateStorage } from "@/store/createDeferredStateStorage";
import {
  createIndexedDBStateStorage,
  WORKSPACE_STORAGE_DB_NAME,
  WORKSPACE_STORAGE_STORE_NAME,
} from "@/store/createIndexedDBStateStorage";

export type ViewMode = "split" | "editor" | "preview";

export type Session = {
  id: string;
  name: string;
  content: string;
  createdAt: number;
  updatedAt: number;
};

type WorkspaceState = {
  sessions: Record<string, Session>;
  sessionOrder: string[];
  currentSessionId: string;
  isSidebarOpen: boolean;
  viewMode: ViewMode;
  splitRatio: number;
  previewWidthRatio: number;
  isMobile: boolean;
  isPreviewFullWidth: boolean;
  isDarkMode: boolean;

  // Actions
  addSession: () => string;
  updateSession: (
    id: string,
    updates: Partial<Session>,
    options?: { touchUpdatedAt?: boolean },
  ) => void;
  deleteSession: (id: string) => void;
  setCurrentSessionId: (id: string) => void;
  setMarkdown: (value: string) => void; // Convenience to update current session
  setSidebarOpen: (isOpen: boolean) => void;
  setViewMode: (value: ViewMode) => void;
  setSplitRatio: (value: number) => void;
  setPreviewWidthRatio: (value: number) => void;
  setIsMobile: (value: boolean) => void;
  setIsPreviewFullWidth: (value: boolean) => void;
  setIsDarkMode: (value: boolean) => void;
};

type RehydratedWorkspaceState = {
  sessions?: Record<string, Session>;
  sessionOrder?: string[];
  currentSessionId?: string;
  isSidebarOpen?: boolean;
  viewMode?: ViewMode;
  splitRatio?: number;
  previewWidthRatio?: number;
  isDarkMode?: boolean;
  markdown?: string;
};

export const STORAGE_KEY = "markdown-workspace";

const fallbackStorage = createDeferredStateStorage({ flushDelayMs: 200 });
const storage = createJSONStorage(() =>
  createIndexedDBStateStorage({
    dbName: WORKSPACE_STORAGE_DB_NAME,
    storeName: WORKSPACE_STORAGE_STORE_NAME,
    flushDelayMs: 200,
    fallbackStorage,
  }),
);

const UNTITLED_SESSION_NAME = "Untitled";
const UNTITLED_NAME_PATTERN = /^Untitled(?:\s+(\d+))?$/;

const createSession = (id: string, name = UNTITLED_SESSION_NAME): Session => {
  const timestamp = Date.now();
  return {
    id,
    name,
    content: "",
    createdAt: timestamp,
    updatedAt: timestamp,
  };
};

const buildSessionOrder = (sessions: Record<string, Session>): string[] =>
  Object.values(sessions)
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((session) => session.id);

const getNextUntitledName = (sessions: Record<string, Session>): string => {
  const usedNumbers = new Set<number>();

  for (const session of Object.values(sessions)) {
    const match = UNTITLED_NAME_PATTERN.exec(session.name.trim());
    if (!match) {
      continue;
    }

    const parsedNumber = match[1] ? Number(match[1]) : 1;
    if (Number.isInteger(parsedNumber) && parsedNumber > 0) {
      usedNumbers.add(parsedNumber);
    }
  }

  let candidate = 1;
  while (usedNumbers.has(candidate)) {
    candidate += 1;
  }

  return candidate === 1 ? UNTITLED_SESSION_NAME : `Untitled ${candidate}`;
};

const DEFAULT_SESSION_ID = nanoid();
const DEFAULT_SESSION = createSession(DEFAULT_SESSION_ID);

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      sessions: {
        [DEFAULT_SESSION_ID]: DEFAULT_SESSION,
      },
      sessionOrder: [DEFAULT_SESSION_ID],
      currentSessionId: DEFAULT_SESSION_ID,
      isSidebarOpen: true,
      viewMode: "split",
      splitRatio: 0.5,
      previewWidthRatio: 0.7,
      isMobile: false,
      isPreviewFullWidth: false,
      isDarkMode: false,

      addSession: () => {
        const id = nanoid();
        set((state: WorkspaceState) => ({
          sessions: {
            ...state.sessions,
            [id]: createSession(id, getNextUntitledName(state.sessions)),
          },
          sessionOrder: [...state.sessionOrder, id],
          currentSessionId: id,
        }));
        return id;
      },

      updateSession: (
        id: string,
        updates: Partial<Session>,
        options?: { touchUpdatedAt?: boolean },
      ) => {
        set((state: WorkspaceState) => {
          const session = state.sessions[id];
          if (!session) {
            return state;
          }

          const nextName =
            typeof updates.name === "string"
              ? updates.name.trim() || session.name
              : session.name;
          const touchUpdatedAt = options?.touchUpdatedAt ?? true;
          const nextSession: Session = {
            ...session,
            ...updates,
            name: nextName,
            updatedAt: touchUpdatedAt ? Date.now() : session.updatedAt,
          };

          if (
            nextSession.name === session.name &&
            nextSession.content === session.content &&
            nextSession.updatedAt === session.updatedAt
          ) {
            return state;
          }

          return {
            sessions: {
              ...state.sessions,
              [id]: nextSession,
            },
          };
        });
      },

      deleteSession: (id: string) => {
        set((state: WorkspaceState) => {
          const { [id]: _deleted, ...remainingSessions } = state.sessions;
          const remainingOrder = state.sessionOrder.filter(
            (sessionId) =>
              sessionId !== id && Boolean(remainingSessions[sessionId]),
          );

          // Prevent deleting the last session
          if (remainingOrder.length === 0) {
            const newId = nanoid();
            return {
              sessions: {
                [newId]: createSession(newId),
              },
              sessionOrder: [newId],
              currentSessionId: newId,
            };
          }

          let nextSessionId = state.currentSessionId;
          if (
            state.currentSessionId === id ||
            !remainingSessions[state.currentSessionId]
          ) {
            const deletedIndex = state.sessionOrder.indexOf(id);
            const fallbackIndex = deletedIndex > 0 ? deletedIndex - 1 : 0;
            nextSessionId =
              remainingOrder[fallbackIndex] ?? remainingOrder[0] ?? "";
          }

          return {
            sessions: remainingSessions,
            sessionOrder: remainingOrder,
            currentSessionId: nextSessionId,
          };
        });
      },

      setCurrentSessionId: (id: string) =>
        set((state: WorkspaceState) =>
          state.sessions[id] ? { currentSessionId: id } : state,
        ),

      setMarkdown: (value: string) => {
        const { currentSessionId } = get();
        set((state: WorkspaceState) => {
          const session = state.sessions[currentSessionId];
          if (!session || session.content === value) {
            return state;
          }

          return {
            sessions: {
              ...state.sessions,
              [currentSessionId]: {
                ...session,
                content: value,
                updatedAt: Date.now(),
              },
            },
          };
        });
      },

      setSidebarOpen: (isOpen: boolean) => set({ isSidebarOpen: isOpen }),
      setViewMode: (value: ViewMode) => set({ viewMode: value }),
      setSplitRatio: (value: number) => set({ splitRatio: value }),
      setPreviewWidthRatio: (value: number) =>
        set({ previewWidthRatio: value }),
      setIsMobile: (value: boolean) => set({ isMobile: value }),
      setIsPreviewFullWidth: (value: boolean) =>
        set({ isPreviewFullWidth: value }),
      setIsDarkMode: (value: boolean) => set({ isDarkMode: value }),
    }),
    {
      name: STORAGE_KEY,
      storage,
      partialize: (state) => ({
        sessions: state.sessions,
        sessionOrder: state.sessionOrder,
        currentSessionId: state.currentSessionId,
        isSidebarOpen: state.isSidebarOpen,
        viewMode: state.viewMode,
        splitRatio: state.splitRatio,
        previewWidthRatio: state.previewWidthRatio,
        isDarkMode: state.isDarkMode,
      }),
      onRehydrateStorage: () => (state) => {
        const rehydrated = state as RehydratedWorkspaceState | undefined;
        // Migration logic for old state
        if (rehydrated && typeof rehydrated.markdown === "string") {
          const newId = nanoid();
          rehydrated.sessions = {
            [newId]: {
              id: newId,
              name: "Recovered Session",
              content: rehydrated.markdown,
              createdAt: Date.now(),
              updatedAt: Date.now(),
            },
          };
          rehydrated.sessionOrder = [newId];
          rehydrated.currentSessionId = newId;
          delete rehydrated.markdown;
        }
        // Ensure we always have at least one session
        if (
          rehydrated &&
          (!rehydrated.sessions ||
            Object.keys(rehydrated.sessions).length === 0)
        ) {
          const newId = nanoid();
          rehydrated.sessions = {
            [newId]: createSession(newId),
          };
          rehydrated.sessionOrder = [newId];
          rehydrated.currentSessionId = newId;
        }

        if (rehydrated?.sessions) {
          const sessionIds = Object.keys(rehydrated.sessions);
          const existingOrder = Array.isArray(rehydrated.sessionOrder)
            ? rehydrated.sessionOrder.filter(
                (sessionId: string) => typeof sessionId === "string",
              )
            : [];
          const filteredOrder = existingOrder.filter((sessionId: string) =>
            sessionIds.includes(sessionId),
          );
          const missingIds = buildSessionOrder(rehydrated.sessions).filter(
            (sessionId) => !filteredOrder.includes(sessionId),
          );
          rehydrated.sessionOrder = [...filteredOrder, ...missingIds];

          if (rehydrated.sessionOrder.length === 0) {
            const newId = nanoid();
            rehydrated.sessions = {
              [newId]: createSession(newId),
            };
            rehydrated.sessionOrder = [newId];
            rehydrated.currentSessionId = newId;
            return;
          }

          if (
            !rehydrated.currentSessionId ||
            !rehydrated.sessions[rehydrated.currentSessionId]
          ) {
            rehydrated.currentSessionId = rehydrated.sessionOrder[0];
          }
        }
      },
    },
  ),
);
