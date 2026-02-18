"use client";

import type { ChangeEvent, CSSProperties, KeyboardEvent, Ref } from "react";
import { useCallback, useLayoutEffect, useRef } from "react";

const INDENT_TOKEN = "  ";

type EditorSelection = {
  start: number;
  end: number;
};

type EditorUpdate = {
  value: string;
  selection: EditorSelection;
};

const UNORDERED_LIST_PATTERN = /^(\s*)([-+*])(\s+\[(?: |x|X)\])?\s+(.*)$/;
const ORDERED_LIST_PATTERN = /^(\s*)(\d+)([.)])\s+(.*)$/;

const clampIndex = (value: number, max: number) =>
  Math.min(Math.max(value, 0), max);

const getLineStart = (value: string, index: number) => {
  const boundedIndex = clampIndex(index, value.length);
  const previousNewline = value.lastIndexOf("\n", boundedIndex - 1);
  return previousNewline === -1 ? 0 : previousNewline + 1;
};

const getLineEnd = (value: string, index: number) => {
  const boundedIndex = clampIndex(index, value.length);
  const nextNewline = value.indexOf("\n", boundedIndex);
  return nextNewline === -1 ? value.length : nextNewline;
};

const normalizeSelection = (
  value: string,
  selection: EditorSelection,
): EditorSelection => ({
  start: clampIndex(selection.start, value.length),
  end: clampIndex(selection.end, value.length),
});

const stripSingleLineIndent = (line: string) => {
  if (line.startsWith("\t")) {
    return { line: line.slice(1), removed: 1 };
  }
  if (line.startsWith(INDENT_TOKEN)) {
    return {
      line: line.slice(INDENT_TOKEN.length),
      removed: INDENT_TOKEN.length,
    };
  }
  if (line.startsWith(" ")) {
    return { line: line.slice(1), removed: 1 };
  }
  return { line, removed: 0 };
};

const getSelectionLineRange = (
  value: string,
  selectionStart: number,
  selectionEnd: number,
) => {
  const rangeStart = getLineStart(value, selectionStart);
  const adjustedSelectionEnd =
    selectionEnd > selectionStart && value[selectionEnd - 1] === "\n"
      ? selectionEnd - 1
      : selectionEnd;
  const rangeEnd = getLineEnd(value, adjustedSelectionEnd);
  return { rangeStart, rangeEnd };
};

const indentSelection = (
  value: string,
  selectionStart: number,
  selectionEnd: number,
): EditorUpdate => {
  if (selectionStart === selectionEnd) {
    const nextValue =
      value.slice(0, selectionStart) + INDENT_TOKEN + value.slice(selectionEnd);
    const caret = selectionStart + INDENT_TOKEN.length;
    return {
      value: nextValue,
      selection: { start: caret, end: caret },
    };
  }

  const { rangeStart, rangeEnd } = getSelectionLineRange(
    value,
    selectionStart,
    selectionEnd,
  );
  const selectedBlock = value.slice(rangeStart, rangeEnd);
  const lines = selectedBlock.split("\n");
  const indentedBlock = lines
    .map((line) => `${INDENT_TOKEN}${line}`)
    .join("\n");

  return {
    value: value.slice(0, rangeStart) + indentedBlock + value.slice(rangeEnd),
    selection: {
      start: selectionStart + INDENT_TOKEN.length,
      end: selectionEnd + lines.length * INDENT_TOKEN.length,
    },
  };
};

const outdentSelection = (
  value: string,
  selectionStart: number,
  selectionEnd: number,
): EditorUpdate | null => {
  if (selectionStart === selectionEnd) {
    const lineStart = getLineStart(value, selectionStart);
    const lineEnd = getLineEnd(value, selectionStart);
    const line = value.slice(lineStart, lineEnd);
    const { line: outdentedLine, removed } = stripSingleLineIndent(line);

    if (removed === 0) {
      return null;
    }

    const nextValue =
      value.slice(0, lineStart) + outdentedLine + value.slice(lineEnd);
    const nextCaret = Math.max(lineStart, selectionStart - removed);

    return {
      value: nextValue,
      selection: { start: nextCaret, end: nextCaret },
    };
  }

  const { rangeStart, rangeEnd } = getSelectionLineRange(
    value,
    selectionStart,
    selectionEnd,
  );
  const selectedBlock = value.slice(rangeStart, rangeEnd);
  const lines = selectedBlock.split("\n");

  let removedFromFirstLine = 0;
  let totalRemoved = 0;

  const outdentedBlock = lines
    .map((line, index) => {
      const { line: outdentedLine, removed } = stripSingleLineIndent(line);
      if (index === 0) {
        removedFromFirstLine = removed;
      }
      totalRemoved += removed;
      return outdentedLine;
    })
    .join("\n");

  if (totalRemoved === 0) {
    return null;
  }

  const nextStart = Math.max(rangeStart, selectionStart - removedFromFirstLine);
  const nextEnd = Math.max(nextStart, selectionEnd - totalRemoved);

  return {
    value: value.slice(0, rangeStart) + outdentedBlock + value.slice(rangeEnd),
    selection: { start: nextStart, end: nextEnd },
  };
};

const insertSmartNewline = (
  value: string,
  selectionStart: number,
  selectionEnd: number,
): EditorUpdate => {
  const lineStart = getLineStart(value, selectionStart);
  const lineEnd = getLineEnd(value, selectionStart);
  const currentLine = value.slice(lineStart, lineEnd);
  const leadingWhitespace = /^\s*/.exec(currentLine)?.[0] ?? "";

  let insertion = `\n${leadingWhitespace}`;
  let replacementStart = selectionStart;
  const replacementEnd = selectionEnd;

  const selectionIsCollapsed = selectionStart === selectionEnd;
  const atLineEnd = selectionStart === lineEnd;

  if (selectionIsCollapsed && atLineEnd) {
    const unorderedMatch = UNORDERED_LIST_PATTERN.exec(currentLine);
    if (unorderedMatch) {
      const [, indent, marker, taskMarker, content] = unorderedMatch;
      if (content.trim().length === 0) {
        replacementStart = lineStart;
        insertion = `${indent}\n`;
      } else {
        const markerSuffix = taskMarker ? " [ ] " : " ";
        insertion = `\n${indent}${marker}${markerSuffix}`;
      }
    } else {
      const orderedMatch = ORDERED_LIST_PATTERN.exec(currentLine);
      if (orderedMatch) {
        const [, indent, startAt, delimiter, content] = orderedMatch;
        if (content.trim().length === 0) {
          replacementStart = lineStart;
          insertion = `${indent}\n`;
        } else {
          const nextNumber = Number(startAt) + 1;
          insertion = `\n${indent}${nextNumber}${delimiter} `;
        }
      }
    }
  }

  const nextValue =
    value.slice(0, replacementStart) + insertion + value.slice(replacementEnd);
  const nextCaret = replacementStart + insertion.length;

  return {
    value: nextValue,
    selection: { start: nextCaret, end: nextCaret },
  };
};

type EditorPaneProps = {
  value: string;
  onChange: (value: string) => void;
  style?: CSSProperties;
  className?: string;
  textareaId?: string;
  textareaRef?: Ref<HTMLTextAreaElement>;
};

export function EditorPane({
  value,
  onChange,
  style,
  className,
  textareaId,
  textareaRef,
}: EditorPaneProps) {
  const internalTextareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingSelectionRef = useRef<EditorSelection | null>(null);

  const assignTextareaRef = useCallback(
    (node: HTMLTextAreaElement | null) => {
      internalTextareaRef.current = node;

      if (!textareaRef) {
        return;
      }

      if (typeof textareaRef === "function") {
        textareaRef(node);
        return;
      }

      textareaRef.current = node;
    },
    [textareaRef],
  );

  const containerClassName = ["flex min-h-0 flex-1 flex-col", className]
    .filter(Boolean)
    .join(" ");

  useLayoutEffect(() => {
    const pendingSelection = pendingSelectionRef.current;
    const textarea = internalTextareaRef.current;

    if (!pendingSelection || !textarea) {
      return;
    }

    const normalized = normalizeSelection(value, pendingSelection);
    textarea.setSelectionRange(normalized.start, normalized.end);
    pendingSelectionRef.current = null;
  }, [value]);

  const applyUpdate = useCallback(
    (update: EditorUpdate) => {
      pendingSelectionRef.current = update.selection;
      onChange(update.value);
    },
    [onChange],
  );

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    onChange(event.target.value);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }

    const textarea = event.currentTarget;
    const selectionStart = textarea.selectionStart;
    const selectionEnd = textarea.selectionEnd;

    if (
      event.key === "Tab" &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      event.preventDefault();

      if (event.shiftKey) {
        const update = outdentSelection(value, selectionStart, selectionEnd);
        if (update) {
          applyUpdate(update);
        }
        return;
      }

      applyUpdate(indentSelection(value, selectionStart, selectionEnd));
      return;
    }

    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      event.preventDefault();
      applyUpdate(insertSmartNewline(value, selectionStart, selectionEnd));
    }
  };

  return (
    <section style={style} className={containerClassName}>
      <div className="border-b border-border px-3 py-2.5 sm:px-4 sm:py-3">
        <h2 className="text-xs font-semibold uppercase tracking-[var(--tracking-normal)] text-muted-foreground">
          Editor
        </h2>
      </div>
      <textarea
        ref={assignTextareaRef}
        id={textareaId}
        aria-label="Markdown editor"
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder="Type Markdown here..."
        spellCheck={false}
        className="flex-1 resize-none bg-transparent px-3 py-3 font-mono text-sm leading-relaxed text-foreground focus:outline-none sm:px-4 sm:py-4 sm:text-base"
      />
    </section>
  );
}
