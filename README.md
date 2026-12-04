<p align="center">
  <img src="build/icon.png" width="96" alt="Cuzman">
</p>

<h1 align="center">Cuzman</h1>

<p align="center">A self-hosted desktop API client for teams.</p>

<p align="center">
  <a href="https://github.com/<username>/cuzman-client/releases">Download</a> ·
  <a href="https://github.com/dikahastanto/cuzman-server">Server</a>
</p>

---

Cuzman lets a team share API requests in projects, while each person keeps their own variables and tokens on their own computer. It runs against your own [Cuzman Server](https://github.com/<username>/cuzman-server), so your requests never leave your infrastructure.

<!-- Replace with a real screenshot -->
![Cuzman screenshot](docs/screenshot.png)

## Features

- **Projects shared with your team.** Folders nest as deep as you like, and you can reorder them by drag and drop.
- **Requests in tabs**, with unsaved changes marked and kept while you switch tabs.
- **Personal variables per project.** Type `{{` to get suggestions; undefined variables are highlighted.
- **One authorization per project** (Bearer, Basic, API key) that every request inherits. Login requests can opt out.
- **Post-response scripts** that read the response and set variables, for example to save a login token.
- **Readable responses** with JSON formatting, syntax highlighting, folding and search.
- **No CORS limits.** Requests are sent from the app itself, so internal APIs work.
- **Light and dark mode.**

## Download

Get the latest installer from the [releases page](https://github.com/<username>/cuzman-client/releases).

| Platform | File |
|---|---|
| Windows 10/11 (64-bit) | `cuzman-client-<version>-setup.exe` |

The installer is not code-signed yet, so Windows shows *"Windows protected your PC"*. Click **More info → Run anyway**.

You need an account on a Cuzman Server. Ask your server's superadmin to create one; you will be asked to change your password the first time you log in.

## Development

### Requirements

- Node.js 20.19+ or 22+
- pnpm
- A running [Cuzman Server](https://github.com/<username>/cuzman-server)

### Setup

```bash
git clone https://github.com/<username>/cuzman-client.git
cd cuzman-client
pnpm install
pnpm approve-builds
```

When `pnpm approve-builds` asks, select `electron` and `esbuild` so their install scripts can run.

The repository includes an `.npmrc` with `shamefully-hoist=true`. electron-builder needs it to package dependencies correctly with pnpm.

Create `.env` with the URL of your server:

```bash
VITE_API_BASE_URL=http://localhost:3000
```

Then start the app:

```bash
pnpm dev
```

### Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Run the app with hot reload |
| `pnpm typecheck` | Type-check the main and renderer code |
| `pnpm lint` | Lint |
| `pnpm format` | Format with Prettier |
| `pnpm build:win` | Build the Windows installer into `dist/` |
| `pnpm build:mac` | Build for macOS |
| `pnpm build:linux` | Build for Linux |
| `pnpm build:unpack` | Build an unpacked app for quick testing |

The server URL is baked in at build time, so set `VITE_API_BASE_URL` to your production server before running a `build:*` command.

Windows builds target `x64` (set in `electron-builder.yml`). Building on an Apple Silicon Mac without that setting produces an `arm64` installer that most Windows laptops cannot run.

## How it works

```
src/
  main/       Electron main process: HTTP requests, session, variables, script sandbox
  preload/    exposes a typed window.api to the renderer
  shared/     types and helpers used by both sides
  renderer/   React UI
```

- **Requests run in the main process.** The UI sends the request over IPC and the main process sends it with Node's HTTP client. This avoids CORS and allows custom headers such as `Cookie` and `Host`.
- **The renderer is isolated**: `contextIsolation`, `sandbox` and no `nodeIntegration`.
- **Session.** The login token is encrypted with Electron's `safeStorage` and stored on disk. It is never kept in `localStorage`.
- **Variables are local.** Each user's variables are encrypted with `safeStorage`, grouped by user and project, and never sent to the server. Shared requests and project authorization refer to them by name, such as `{{token}}`, so personal secrets stay on each person's computer.
- **Scripts run in a sandbox.** Post-response scripts run in [QuickJS](https://github.com/justjake/quickjs-emscripten) (WebAssembly), with a 1-second time limit and a 32 MB memory limit. They have no access to the network, files or Node.

### Script API

```js
const body = cz.response.json()
cz.variables.set('token', body.data.token)
```

| API | Description |
|---|---|
| `cz.response.json()`, `cz.response.text()` | Response body |
| `cz.response.status`, `cz.response.time` | Status code and duration in ms |
| `cz.response.headers.get(name)` | Response header (case-insensitive) |
| `cz.request.url`, `cz.request.method` | The request that was sent |
| `cz.variables.get(key)`, `.set(key, value)`, `.unset(key)` | Your variables in the current project |
| `console.log`, `console.warn`, `console.error` | Shown in the Console tab |

### Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl/Cmd + T` | New request tab |
| `Ctrl/Cmd + W` | Close tab |
| `Ctrl/Cmd + S` | Save request |
| `Ctrl + Tab` / `Ctrl + Shift + Tab` | Next / previous tab |
| `Ctrl/Cmd + 1…9` | Go to tab 1…9 |
| `Ctrl/Cmd + B` | Toggle sidebar |
| `Ctrl/Cmd + D` | Duplicate request |
| `F2` | Rename folder or request |
| `Shift + Alt + F` | Format JSON body |
| `Ctrl/Cmd + F` | Search in response |

## Tech stack

Electron, electron-vite, React 19, TypeScript, Tailwind CSS v4, shadcn/ui, TanStack Query, Zustand, React Router, CodeMirror 6, dnd-kit, zod and QuickJS.

## Contributing

Issues and pull requests are welcome.

- Code style: no semicolons, no comments in code, single quotes, arrow functions with named exports, kebab-case file names. See `CLAUDE.md` for the full conventions.
- Use the color tokens from `src/renderer/src/assets/main.css`, never raw Tailwind colors.
- Any new main-process capability goes through the `Api` interface in `src/shared/api.ts`.
- Run `pnpm typecheck` before opening a pull request.

## License

[MIT](LICENSE)
