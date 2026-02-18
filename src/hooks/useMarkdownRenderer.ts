"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";

type MarkdownRendererOptions = {
  isDarkMode?: boolean;
};

type MarkdownRenderer = (
  markdown: string,
  options?: MarkdownRendererOptions,
) => Promise<string>;
type SanitizeSchema = import("hast-util-sanitize").Schema;

let rendererPromise: Promise<MarkdownRenderer> | null = null;

const FALLBACK_ERROR_HTML =
  '<p class="text-destructive">Error parsing markdown.</p>';

const FALLBACK_EMPTY_HTML =
  '<p class="text-muted-foreground">Start typing to see a formatted preview.</p>';
const MARKDOWN_RENDER_DEBOUNCE_MS = 90;

const MERMAID_CODE_BLOCK_SELECTOR = "pre > code.language-mermaid";
const HIGHLIGHT_CLASS_PATTERN = /^(language-[0-9a-z+-]+|hljs(?:-[\w-]+)?)$/i;

const uniqueId = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return Math.random().toString(36).slice(2);
};

const createSanitizeSchema = (schema: SanitizeSchema): SanitizeSchema => {
  const attributes = schema.attributes ?? {};

  return {
    ...schema,
    attributes: {
      ...attributes,
      code: [
        ...(attributes.code ?? []),
        ["className", HIGHLIGHT_CLASS_PATTERN],
      ],
      pre: [...(attributes.pre ?? []), ["className", HIGHLIGHT_CLASS_PATTERN]],
      span: [...(attributes.span ?? []), ["className", /^hljs-[\w-]+$/i]],
      div: [...(attributes.div ?? []), ["className", "mermaid-diagram"]],
    },
  };
};

const isDocumentInDarkMode = () =>
  typeof document !== "undefined" &&
  document.documentElement.classList.contains("dark");

async function createMarkdownRenderer(): Promise<MarkdownRenderer> {
  const [
    { unified },
    { default: remarkParse },
    { default: remarkGfm },
    { default: remarkRehype },
    { default: rehypeRaw },
    { default: rehypeSanitize, defaultSchema },
    { default: rehypeHighlight },
    { default: rehypeStringify },
    { default: mermaid },
    domPurifyModule,
  ] = await Promise.all([
    import("unified"),
    import("remark-parse"),
    import("remark-gfm"),
    import("remark-rehype"),
    import("rehype-raw"),
    import("rehype-sanitize"),
    import("rehype-highlight"),
    import("rehype-stringify"),
    import("mermaid"),
    import("dompurify"),
  ]);

  const DOMPurify = domPurifyModule.default ?? domPurifyModule;
  const markdownSanitizeSchema = createSanitizeSchema(defaultSchema);
  let currentMermaidTheme: "default" | "dark" | null = null;

  const applyMermaidTheme = (theme: "default" | "dark") => {
    if (currentMermaidTheme === theme) {
      return;
    }

    mermaid.initialize({
      startOnLoad: false,
      theme,
      securityLevel: "strict",
    });

    currentMermaidTheme = theme;
  };

  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeHighlight, { plainText: ["mermaid"] })
    .use(rehypeSanitize, markdownSanitizeSchema)
    .use(rehypeStringify);

  return async (markdown: string, options?: MarkdownRendererOptions) => {
    const darkModeEnabled = options?.isDarkMode ?? isDocumentInDarkMode();
    applyMermaidTheme(darkModeEnabled ? "dark" : "default");

    const renderedFile = await processor.process(markdown);
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = String(renderedFile);

    if (markdown.includes("```mermaid")) {
      const codeBlocks = Array.from(
        tempDiv.querySelectorAll<HTMLElement>(MERMAID_CODE_BLOCK_SELECTOR),
      );

      await Promise.all(
        codeBlocks.map(async (codeBlock, index) => {
          const mermaidCode = codeBlock.textContent?.trim();
          if (!mermaidCode) {
            return;
          }

          try {
            const { svg } = await mermaid.render(
              `mermaid-${index}-${uniqueId()}`,
              mermaidCode,
            );
            const sanitizedSvg = DOMPurify.sanitize(svg, {
              USE_PROFILES: { svg: true, svgFilters: true },
              ADD_TAGS: ["style", "foreignObject"],
            });

            const pre = codeBlock.parentElement;
            if (!pre) {
              return;
            }

            const wrapper = document.createElement("div");
            wrapper.className = "mermaid-diagram";
            wrapper.innerHTML = sanitizedSvg;
            pre.replaceWith(wrapper);
          } catch (error) {
            console.error("Mermaid rendering error:", error);
          }
        }),
      );
    }

    return DOMPurify.sanitize(tempDiv.innerHTML, {
      USE_PROFILES: { html: true, svg: true, svgFilters: true },
      ADD_TAGS: ["style", "foreignObject"],
      FORCE_BODY: true,
    });
  };
}

async function getMarkdownRenderer(): Promise<MarkdownRenderer> {
  if (!rendererPromise) {
    rendererPromise = createMarkdownRenderer();
  }
  return rendererPromise;
}

type RenderState = {
  html: string;
  isRendering: boolean;
};

export function useMarkdownRenderer(
  markdown: string,
  isDarkMode = false,
): RenderState & {
  fallbackHtml: string;
} {
  const deferredMarkdown = useDeferredValue(markdown);
  const [state, setState] = useState<RenderState>({
    html: "",
    isRendering: false,
  });

  useEffect(() => {
    const trimmed = deferredMarkdown.trim();

    if (!trimmed) {
      setState((previous) =>
        previous.html === "" && !previous.isRendering
          ? previous
          : { html: "", isRendering: false },
      );
      return;
    }

    let cancelled = false;
    setState((previous) =>
      previous.isRendering ? previous : { ...previous, isRendering: true },
    );

    const render = async () => {
      try {
        const renderer = await getMarkdownRenderer();
        const html = await renderer(deferredMarkdown, { isDarkMode });
        if (cancelled) {
          return;
        }

        setState((previous) => {
          if (previous.html === html) {
            return previous.isRendering
              ? { ...previous, isRendering: false }
              : previous;
          }
          return { html, isRendering: false };
        });
      } catch (error) {
        console.error("Markdown parsing error:", error);
        if (!cancelled) {
          setState((previous) =>
            previous.html === FALLBACK_ERROR_HTML && !previous.isRendering
              ? previous
              : { html: FALLBACK_ERROR_HTML, isRendering: false },
          );
        }
      }
    };

    const timeoutId = window.setTimeout(() => {
      void render();
    }, MARKDOWN_RENDER_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [deferredMarkdown, isDarkMode]);

  const fallbackHtml = useMemo(
    () => state.html || FALLBACK_EMPTY_HTML,
    [state.html],
  );

  return { ...state, fallbackHtml };
}
