# Pine Notebook

Desktop app for quick notes: free-form **notes** pages or **blocks** (labeled cards for passwords, links, code, and snippets). Built with **Electron**, **React**, **Vite**, and **sql.js** (SQLite in the renderer via the main process). Data stays **on your computer**—no account or cloud service in the app.

## Features

- **Notes mode** — one long page per document; good for paste-heavy content.
- **Blocks mode** — multiple labeled blocks with types (text, password, link, code).
- **Global search** across titles, block content, and notes (`⌘K` / `Ctrl+K`, also `⌘P` / `Ctrl+P`).
- **Page search** (`⌘F` / `Ctrl+F`) with match highlighting on the current page.
- **Tags**, **pin**, **trash**, **export / import** pages as files.
- **Dark / light** theme.

## Requirements

- **Node.js** 18+ (recommended: current LTS)
- **npm** (or compatible client)

## Development

Install dependencies:

```bash
npm install
```

Run the app (compiles the main process, starts Vite on port **5173**, then opens Electron):

```bash
npm run dev
```

Use the **Electron window**, not a normal browser tab. The preload bridge must load or the UI will show “not connected.”

Other scripts:

| Script | Description |
|--------|-------------|
| `npm run build:main` | TypeScript compile for `src/main` → `dist/main` |
| `npm run build` | Main + Vite production build for the renderer |
| `npm run build:electron` | Production build + **electron-builder** (installers in `release/`) |
| `npm run typecheck` | Typecheck without emit |
| `npm run icons:transparent` | Regenerate icon transparency (see `scripts/make-icon-transparent.mjs`) |

## Packaging

```bash
npm run build:electron
```

Artifacts are written to **`release/`** (for example `.dmg` on macOS per `electron-builder.yml`). Build targets depend on the OS you run on; use CI matrices for Windows / Linux from a Mac if needed.

## Privacy

Pine Notebook stores your data in a **local database** on your device. It does not require sign-in and does not include a vendor cloud sync. Use **export** for backups. More detail is in the app: **Sidebar → About & privacy**.

## Project layout (short)

- `src/main/` — Electron main process, database, IPC, preload
- `src/renderer/` — React UI, Zustand store
- `src/shared/` — Shared helpers (e.g. search matching)
- `public/` — Static assets copied into the Vite build
- `resources/` — App icon and electron-builder resources

## License

No license is set in this repository by default. Add a `LICENSE` file and a `"license"` field in `package.json` when you distribute the project.
