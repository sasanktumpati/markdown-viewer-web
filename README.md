# md

A clean, minimal markdown viewer with Mermaid diagram support.

https://md.built.systems

## Features

- **Live Preview** - See your markdown rendered in real-time with 200ms debounce
- **Mermaid Support** - Render diagrams directly in markdown using mermaid syntax
- **Syntax Highlighting** - Highlight code blocks in the markdown preview
- **Flexible Views** - Switch between split, editor-only, or preview-only modes
- **Resizable Panels** - Drag to adjust editor/preview sizes
- **Persistent State** - Your content and preferences are saved in browser storage (IndexedDB with fallback)


## Getting Started

```bash
# Install dependencies
bun install

# Run development server
bun run dev

# Build for production
bun run build

# Start production server
bun run start
```

Open [http://localhost:3000](http://localhost:3000) and start writing markdown.

## View Modes

- **Split** - Editor and preview side-by-side with draggable divider
- **Editor** - Full-width editor only
- **Preview** - Centered preview with resizable width
