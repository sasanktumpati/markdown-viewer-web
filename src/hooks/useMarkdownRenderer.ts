"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type MarkdownRendererOptions = {
  isDarkMode?: boolean;
};

type RenderRequest = {
  markdown: string;
  isDarkMode: boolean;
  requestId: number;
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

    const codeBlocks = Array.from(
      tempDiv.querySelectorAll<HTMLElement>(MERMAID_CODE_BLOCK_SELECTOR),
    );

    if (codeBlocks.length > 0) {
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
  const requestIdRef = useRef(0);
  const queuedRequestRef = useRef<RenderRequest | null>(null);
  const isRenderLoopRunningRef = useRef(false);
  const isMountedRef = useRef(true);

  const [state, setState] = useState<RenderState>({
    html: "",
    isRendering: false,
  });

  const runRenderLoop = useCallback(async () => {
    if (isRenderLoopRunningRef.current) {
      return;
    }

    isRenderLoopRunningRef.current = true;

    try {
      try {
        const renderer = await getMarkdownRenderer();

        while (queuedRequestRef.current) {
          const request = queuedRequestRef.current;
          queuedRequestRef.current = null;

          try {
            const html = await renderer(request.markdown, {
              isDarkMode: request.isDarkMode,
            });

            if (!isMountedRef.current) {
              return;
            }

            if (request.requestId !== requestIdRef.current) {
              continue;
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

            if (!isMountedRef.current) {
              return;
            }

            if (request.requestId !== requestIdRef.current) {
              continue;
            }

            setState((previous) =>
              previous.html === FALLBACK_ERROR_HTML && !previous.isRendering
                ? previous
                : { html: FALLBACK_ERROR_HTML, isRendering: false },
            );
          }
        }
      } catch (error) {
        console.error("Markdown renderer initialization error:", error);
        queuedRequestRef.current = null;

        if (!isMountedRef.current) {
          return;
        }

        setState((previous) =>
          previous.html === FALLBACK_ERROR_HTML && !previous.isRendering
            ? previous
            : { html: FALLBACK_ERROR_HTML, isRendering: false },
        );
      }
    } finally {
      isRenderLoopRunningRef.current = false;

      if (queuedRequestRef.current) {
        void runRenderLoop();
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      queuedRequestRef.current = null;
    };
  }, []);

  useEffect(() => {
    const trimmed = deferredMarkdown.trim();

    requestIdRef.current += 1;
    const requestId = requestIdRef.current;

    if (!trimmed) {
      queuedRequestRef.current = null;
      setState((previous) =>
        previous.html === "" && !previous.isRendering
          ? previous
          : { html: "", isRendering: false },
      );
      return;
    }

    setState((previous) =>
      previous.isRendering ? previous : { ...previous, isRendering: true },
    );

    const timeoutId = window.setTimeout(() => {
      queuedRequestRef.current = {
        markdown: deferredMarkdown,
        isDarkMode,
        requestId,
      };
      void runRenderLoop();
    }, MARKDOWN_RENDER_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [deferredMarkdown, isDarkMode, runRenderLoop]);

  const fallbackHtml = useMemo(
    () => state.html || FALLBACK_EMPTY_HTML,
    [state.html],
  );

  return { ...state, fallbackHtml };
}
