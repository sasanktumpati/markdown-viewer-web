type ExportRenderedDocumentOptions = {
  html: string;
  documentTitle: string;
  isDarkMode: boolean;
};

const DEFAULT_EXPORT_NAME = "markdown-preview";

const escapeHtml = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const toExportFileName = (value: string): string => {
  const normalized = value
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9-_]/g, "")
    .replace(/-+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");

  return normalized || DEFAULT_EXPORT_NAME;
};

const buildExportDocument = ({
  html,
  documentTitle,
  isDarkMode,
}: ExportRenderedDocumentOptions): string => {
  const theme = isDarkMode
    ? {
        background: "#0b0f14",
        foreground: "#e6edf3",
        muted: "#9aa4b2",
        border: "#263040",
        codeBackground: "#111821",
        blockquoteBorder: "#3b4556",
      }
    : {
        background: "#ffffff",
        foreground: "#111827",
        muted: "#4b5563",
        border: "#d1d5db",
        codeBackground: "#f3f4f6",
        blockquoteBorder: "#9ca3af",
      };

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(documentTitle)}</title>
  <style>
    :root {
      color-scheme: ${isDarkMode ? "dark" : "light"};
    }

    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      padding: 2rem;
      max-width: 960px;
      margin-inline: auto;
      background: ${theme.background};
      color: ${theme.foreground};
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
      line-height: 1.6;
    }

    h1, h2, h3, h4, h5, h6 {
      margin-top: 1.4em;
      margin-bottom: 0.5em;
      line-height: 1.25;
    }

    p, ul, ol, blockquote, table, pre {
      margin-top: 0.85rem;
      margin-bottom: 0.85rem;
    }

    a {
      color: inherit;
      text-underline-offset: 2px;
    }

    hr {
      border: 0;
      border-top: 1px solid ${theme.border};
      margin: 1.5rem 0;
    }

    code {
      font-family: inherit;
      background: ${theme.codeBackground};
      border-radius: 4px;
      padding: 0.1rem 0.35rem;
    }

    pre {
      overflow-x: auto;
      border: 1px solid ${theme.border};
      border-radius: 8px;
      padding: 0.875rem;
      background: ${theme.codeBackground};
    }

    pre code {
      background: transparent;
      padding: 0;
    }

    table {
      width: 100%;
      border-collapse: collapse;
    }

    th,
    td {
      border: 1px solid ${theme.border};
      padding: 0.45rem 0.6rem;
      text-align: left;
      vertical-align: top;
    }

    blockquote {
      margin-left: 0;
      padding-left: 0.85rem;
      border-left: 3px solid ${theme.blockquoteBorder};
      color: ${theme.muted};
    }

    img,
    svg {
      max-width: 100%;
      height: auto;
    }

    .mermaid-diagram {
      display: flex;
      justify-content: center;
      overflow-x: auto;
      padding: 0.75rem 0;
    }

    @media print {
      :root {
        color-scheme: light;
      }

      body {
        margin: 0;
        max-width: 100%;
        background: white;
        color: black;
        print-color-adjust: exact;
        -webkit-print-color-adjust: exact;
      }
    }
  </style>
</head>
<body>
${html}
</body>
</html>`;
};

type DownloadRenderedHtmlOptions = ExportRenderedDocumentOptions & {
  fileNameBase: string;
};

export function downloadRenderedHtml({
  html,
  documentTitle,
  isDarkMode,
  fileNameBase,
}: DownloadRenderedHtmlOptions): void {
  const completeHtml = buildExportDocument({ html, documentTitle, isDarkMode });
  const blob = new Blob([completeHtml], {
    type: "text/html;charset=utf-8",
  });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = objectUrl;
  link.download = `${toExportFileName(fileNameBase)}.html`;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 0);
}

export function exportRenderedPdf({
  html,
  documentTitle,
}: Pick<ExportRenderedDocumentOptions, "html" | "documentTitle">): boolean {
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    return false;
  }

  const completeHtml = buildExportDocument({
    html,
    documentTitle,
    isDarkMode: false,
  });

  printWindow.document.open();
  printWindow.document.write(completeHtml);
  printWindow.document.close();

  const triggerPrint = () => {
    printWindow.focus();
    printWindow.print();
  };

  if (printWindow.document.readyState === "complete") {
    window.setTimeout(triggerPrint, 50);
  } else {
    printWindow.addEventListener(
      "load",
      () => {
        window.setTimeout(triggerPrint, 50);
      },
      { once: true },
    );
  }

  return true;
}
