import type { Metadata } from "next";

import MarkdownPreview from "@/components/MarkdownPreview";

export const metadata: Metadata = {
  title: "Free Online Markdown Editor with Live Preview",
  description:
    "Create, edit, and preview Markdown in real time with Mermaid diagrams, syntax highlighting, and flexible editor layouts.",
  alternates: {
    canonical: "/",
  },
};

export default function Home() {
  return (
    <>
      <section className="sr-only" aria-label="Markdown editor summary">
        <h1>Free Online Markdown Editor with Live Preview</h1>
        <p>
          Markdown Viewer is a browser-based editor for writing and previewing
          Markdown instantly.
        </p>
        <ul>
          <li>Live preview while typing</li>
          <li>Mermaid diagram rendering</li>
          <li>Syntax-highlighted code blocks</li>
          <li>Split, editor-only, and preview-only layouts</li>
        </ul>
      </section>
      <MarkdownPreview />
    </>
  );
}
