# AGENTS.md

This file defines how coding agents should work in this repository.

## 1) Project Summary

- App: browser-based Markdown workspace with live preview and Mermaid support.
- Framework: Next.js App Router (`src/app`), client-heavy UI.
- Package manager: **Bun**.
- State: Zustand store with persistence.
- Rendering: `remark/rehype` pipeline + Mermaid rendering + sanitization.
- Persistence: IndexedDB-first storage with deferred localStorage fallback.

## 2) Non-Negotiables

1. Use **Bun** for install/run tasks.
2. Keep markdown rendering **sanitized** before DOM injection.
3. Preserve large-file UX: avoid blocking main-thread work in typing paths.
4. Maintain keyboard + accessibility behavior (sidebar, command palette, shortcuts).
5. Run full checks before finishing:
   - `bun run format`
   - `bun run lint`
   - `bun run build`

## 3) Core Commands

```bash
bun install
bun run dev
bun run format
bun run lint
bun run build
bun run start
```

## 4) Architecture Map

### App entry
- `src/app/page.tsx` -> renders `MarkdownPreview`.
- `src/components/MarkdownPreview.tsx` -> top-level workspace composition.

### Workspace UI
- `src/components/workspace/Sidebar.tsx`
- `src/components/workspace/CommandPalette.tsx`
- `src/components/workspace/WorkspaceHeader.tsx`
- `src/components/workspace/EditorPane.tsx`
- `src/components/workspace/PreviewPane.tsx`
- `src/components/workspace/SplitView.tsx`

### Hooks
- `src/hooks/useMarkdownRenderer.ts` -> async markdown + mermaid + sanitize.
- `src/hooks/useKeyboardShortcuts.ts` -> global shortcuts.
- `src/hooks/usePointerResize.ts` -> split/preview drag resize.

### Store / persistence
- `src/store/useWorkspaceStore.ts` -> Zustand state/actions/persist config.
- `src/store/createIndexedDBStateStorage.ts` -> IndexedDB primary storage.
- `src/store/createDeferredStateStorage.ts` -> deferred localStorage fallback.

## 5) Storage Rules (Important)

This app targets large files. Follow these rules:

1. Keep IndexedDB as the primary persistence backend.
2. Keep fallback behavior for browsers/environments where IndexedDB is unavailable.
3. Do not move back to localStorage-only persistence.
4. Avoid synchronous writes in hot paths (typing, pointer move).
5. If changing persistence shape, include migration logic in store rehydrate flow.
6. Avoid storing transient UI-only values unless required for UX continuity.

## 6) Markdown/Security Rules

1. Never render unsanitized HTML into `dangerouslySetInnerHTML`.
2. Keep Mermaid security strict (`securityLevel: "strict"` or stronger).
3. If adding markdown plugins, verify output is still sanitized.
4. Treat diagram/source markdown as untrusted input.

## 7) React + Performance Rules

1. Prefer narrow Zustand selectors to avoid broad rerenders.
2. Avoid subscribing heavy components when hidden (e.g., closed overlays).
3. Keep global event listeners stable; use refs for changing callback data.
4. Avoid deriving frequently-changing store values in too many parents.
5. Keep event handlers predictable and side-effect boundaries clear.

## 8) UX + Accessibility Rules

1. All interactive controls must be semantic elements (`button`, `input`, etc.).
2. Ensure keyboard support for main flows (open palette, toggle sidebar, rename, close overlays).
3. Preserve current shortcut behavior:
   - `Cmd/Ctrl+K`: command palette
   - double `Cmd`/`Ctrl`: open palette
   - `Alt+Shift+N`: new file (browser-safe)
   - `Cmd/Ctrl+B`: sidebar toggle
   - `Alt+1/2/3`: view mode switch
   - `F`: preview width toggle (preview mode)
4. Keep focus visible styles on actionable controls.
5. Mobile sidebar must support backdrop dismiss and escape dismiss.

## 9) Coding Standards

1. TypeScript strict mode is on; avoid `any`.
2. Keep files client/server-correct (`"use client"` only where needed).
3. Use existing utility/style patterns (Tailwind classes, current design tokens).
4. Keep comments minimal and only where logic is non-obvious.
5. Prefer small, reversible patches over broad rewrites.

## 10) Dependency Policy

1. Keep dependencies modern but stable.
2. Prefer libraries that support:
   - security hardening
   - async/non-blocking behavior
   - predictable bundle impact
3. Validate upgrades with format/lint/build, and check runtime-critical flows manually.

## 11) Manual QA Checklist (for UI changes)

1. Create, rename, switch, delete files in sidebar.
2. Verify command palette opens/closes with keyboard and mouse.
3. Verify all shortcut actions in editor, preview, and split modes.
4. Verify mobile sidebar behavior (open/close/backdrop).
5. Confirm theme toggling and persisted state after refresh.
6. Paste/render large markdown content and confirm typing remains responsive.
7. Confirm mermaid blocks render and unsafe HTML is not executed.

## 12) Agent Workflow

When making changes:

1. Read affected files first.
2. Make the smallest coherent change.
3. Run:
   - `bun run format`
   - `bun run lint`
   - `bun run build`
4. Report:
   - what changed
   - why
   - validation results
   - any residual risks

## 13) Known Warnings

- Next.js build may print `baseline-browser-mapping` staleness warnings.
- These are currently non-blocking if lint/build pass.
