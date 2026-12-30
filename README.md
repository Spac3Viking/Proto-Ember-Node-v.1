# Ember Node v.ᚠ

A local-first human continuity instrument descended from the Green Fire Archive.

Ember Node's purpose is to help a person become more capable through
participation in reality — not more dependent on AI. AI is a companion and
instrument inside the Node, never its authority.

## Install the portable notebook

Open [Ember Node on GitHub Pages](https://spac3viking.github.io/Proto-Ember-Node-v.1/)
in your phone's browser while online. Wait for **Ready offline**.

- **iPhone** — In Safari, choose Share → Add to Home Screen. Enable Open as Web App if offered.
- **Android** — In Chrome, open the menu and choose Add to Home screen → Install.

Launch from the new icon while online once and wait for **Ready offline** there.
Then close it, enable airplane mode and reopen it. Save a test note, relaunch and
verify the text. Download a copy before clearing browser data or changing devices.
Install before writing important notes because installed apps can have separate storage.

This version runs the portable notebook. Desktop conversations, AI and personal
files are never uploaded to Pages by the app. See [Pass 05](docs/PASS_05_PWA.md)
for packaging, updates and field checks.

## Exchange notes with ChatGPT

Open **AI handoff** and enter a question. Choose saved notes or expand
**Add a field pin**. Review and edit **Preview handoff**, then **Copy** the
text into ChatGPT. You can also use **Share** where supported or **Save .md**.

Copy the reply and choose **AI handoff → Bring back**. Paste or open a text
file, edit the reply and choose **Save as new note**. No account connection or
AI runtime is required in Ember Node. External conversations happen in the
app you choose. See the [phone test checklist](docs/PASS_08_AI_HANDOFF.md).

## Field Atlas

Open **Field Atlas → Add image** and select a scene, hand-drawn map, photograph
or fictional world. Tap any point to give it a name, category and field note.
Use **+**, **−** and **Fit** to zoom, then drag to pan. Tap a numbered marker
or choose it from the pin list to edit it. **Image details** lets you rename
an image, add a source credit or remove it.

The Atlas works offline. Images and annotations stay in the browser until you
download a backup. See [Field Atlas](docs/PASS_07_FIELD_ATLAS.md) for image
limits and how pinned notes work.

## Local Pass 02 preview

The [relationships and markers guide](docs/PORTABLE_CACHE_PASS_02.md)
covers linked notes and images, editable templates, marker choices and Back.
The preview writes version 2 cache ZIPs and reads Pass 01 ZIPs.

The live Pass 08 app still uses JSON backups and additive restore. This local
preview uses one active cache and one automatic local recovery copy. Test it
on a separate localhost origin with disposable material. The browser database
upgrades when opened and older code cannot open the upgraded database.

1. In Notebook, use **Cache Info** to name the collection. Save drafts first.
2. Choose **Save Cache** and **Download ZIP**. Verify the copy in Files.
   The ZIP includes all saved writing, image copies, pins and cache details.
   Anyone with the file can read it.
3. **New Cache**, **Load Cache** and **Recover previous** replace the active
   collection after review. The outgoing collection becomes the one recovery
   copy. Both live in the same browser storage and can be cleared together.

See [Pass 01 verification and limitations](docs/PORTABLE_CACHE_PASS_01.md).

## Local notebook preview

With the desktop server already running, open [the notebook](http://localhost:3477/portable/)
at the same address under `/portable/`. This separate preview also runs on a static
server. **Save in browser** keeps one editable note in this browser profile.
**Download .md** saves a plain-text copy. Use **Open file** to resume on another
device. Save explicitly before leaving. The desktop conversations remain separate.
See [Pass 04](docs/PASS_04_PORTABLE_CORE.md) for offline use, limits and test steps.

## Using the current app

The browser opens **Conversations**. Write or paste a passage with its source.
**Save note** adds a Sentinel message locally without requesting an AI response.
**Ask local AI** sends the active instructions and up to 18 recent messages
(including notes and the current message) to the configured runtime. Keep material
you do not want included in another chat. A draft stays in this browser;
a saved message goes to the Node data root. Use **Chat tools → Export Markdown**
to take a readable copy.

The current Green Fire practice is **Observe → Reflect → Act → Refine → Relate**.
Revisit any stage, or simply write. Refine identifies what to keep and its limits;
Relate connects that learning to others and invites feedback. Saving a message
does not promote it to Hearth memory.

New installations seed instructions adapted from [Green Fire Archive](https://greenfirearchive.app/greenfire)
Core 1.1.0 (CC BY-NC-SA 4.0). Existing local instructions are not silently replaced.
Compare them in **Chat tools → Active instructions**. To opt in, confirm and
choose **Adopt bundled defaults**. This replaces identity and spiral, keeping
one prior copy of each as `.previous`; user-context.md is left alone.

## Architecture and compatibility

[Phase 20](docs/PHASE_20_ARCHITECTURE.md) describes Session (work), Hearth
(continuity) and Threshold (exchange). These are design responsibilities, not
three tabs in the current chat. Older Session and Signal Thread APIs retain
their own stage vocabularies. The following terminology describes retained
services, not additional controls in the browser.

- **🜂 Hearth** — Ember Prime continuity and remembered signal.
- **🜁 Ember Council** — Sentinel Archetypes and active refinement.
- **🜃 Archive** — installed memory and Reader surface.
- **🜄 Threshold** — intake, inspection, and runtime stewardship.
- **🜔 Threads** — canonical saved continuity lines. “Signal Thread” is the
  historical storage and API name; `/api/threads` remains legacy conversation
  compatibility.
- **Caches** — portable memory bundles.
- **Rolling Bootstrap** — unfolding continuity summary.
- **Fractal Memory Compression** — cache/document/archetype summary geometry.

Ember Node is also a **markdown-first continuity terminal**: active continuity exchange is centered on `.md`, `.txt`, copy/paste dialogue, bootstrap files, cache manifests, and README-driven handoffs.

Canonical terminology and paths are enforced: `council`, `documents/`, and manifest `documents[]`.

## Terminology Alignment

- **Installed Caches** = available local caches discovered from archive/core and archive/caches.
- **Loaded Caches** = active continuity context currently loaded for retrieval and chat.
- **Cache Loadout** = the currently loaded cache set.
- **Markdown Handoffs** = portable AI/human continuity `.md` documents.
- **Cache Drafts** = editable local cache bundles in `threshold/cache-drafts/`.
- **Continuity Bootstrap** = portable `.md` orientation summary export/import.
- **Rolling Bootstrap** = internal evolving continuity memory summary.
- **Prompt Bridges** = external AI instructions for producing handoffs/caches.

## Cache Level Meanings

- **Spark** = raw fragment / discovery
- **Ember** = refined synthesis
- **Flame** = integrated cross-domain continuity
- **Hearth** = foundational continuity structure

These levels indicate continuity refinement posture, not rarity, power, or loot progression.

## Quick Start

```bash
npm ci
npm start
```

Open `http://localhost:3477`.

See the [field-test checklist](docs/field-test-checklist.md) to verify offline
writing, restart and export, or to prepare for a laptop change.

## Requirements

- Node.js 20.16+ (or 22.3+) — matches the `pdf-parse`/`pdfjs-dist` dependency's
  locked engine requirement; Node 18 is no longer sufficient. See `engines`
  in `package.json`.
- Ollama running locally (optional — the Ember Node starts and remains usable
  for local notes, chat history and Markdown export without it; AI features simply
  report as unavailable until Ollama is running)
- Recommended model: `ollama pull gemma3:4b`

## Core Runtime Surfaces

- Browser: `/api/conversations`, `POST /api/conversations/:id/messages` (local), `POST /api/conversations/:id/respond` (AI)
- Additional server APIs (not the browser chat flow): `POST /api/chat`
- Threshold intake: `POST /api/threshold/import`, `GET /api/threshold/files`
- Threshold markdown intake: `POST /api/threshold/inbox/markdown`
- Threshold cache drafts: `POST /api/threshold/cache-drafts`, `GET /api/threshold/cache-drafts`, `GET /api/threshold/cache-drafts/:id`, `POST /api/threshold/cache-drafts/:id/documents/add`, `DELETE /api/threshold/cache-drafts/:id/documents`, `GET /api/threshold/cache-drafts/:id/documents/content`, `POST /api/threshold/cache-drafts/:id/export`, `POST /api/threshold/cache-drafts/:id/install`, `DELETE /api/threshold/cache-drafts/:id`
- Reader: `GET /api/threshold/files/content`, `GET /api/archive/read`
- Runtime/model stewardship: `GET /api/ai/models`, `POST /api/ai/models/select`
- Model roles: `POST /api/ai/models/roles` (roles fall back at runtime if the role model is unavailable)
- Continuity + memory: `GET /api/bootstrap`, `POST /api/bootstrap/refresh`, `POST /api/system/memory-compression/refresh`
- Concept index + court: `GET /api/status`, `GET /api/court`
- Cache manager: `GET /caches`, `GET /api/user-caches`, `POST /api/user-caches`

## Data Root

Default path:

- Windows: `~/Documents/Ember-Node-Data`
- Linux/macOS: `~/.ember-node`

Set `EMBER_NODE_DATA_ROOT` to override.

## Runtime Configuration

Canonical runtime configuration lives in `app/runtimeConfig.js`. Supported
environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `EMBER_NODE_HOST` | `127.0.0.1` | Web server bind host. Loopback by default — v118 is explicitly local, not LAN-ready. |
| `EMBER_NODE_PORT` | `3477` | Web server bind port. |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Base URL for the local Ollama runtime. Shared by runtime stewardship, embeddings, chat, and status reporting. |
| `EMBER_OLLAMA_TIMEOUT_MS` | `2000` | Timeout applied to Ollama model-health/tags requests, so a stopped Ollama never blocks the Node. |
| `EMBER_ARCHIVE_BASE_URL` | `https://greenfire-archive.replit.app` | Base URL for the optional hosted Green Fire Archive used for cache-package updates. A separate concern from Ollama; never assumed interchangeable with any other Green Fire domain. |
| `EMBER_NODE_DATA_ROOT` / `EMBER_DATA_ROOT` | platform default (see Data Root) | User data root. |

The Ember Node starts and remains usable as a local archive and Session
instrument even when Ollama is stopped or unreachable. `GET /api/status` is
the canonical status endpoint and distinguishes Ember Node server
availability from AI runtime reachability and model availability:

```json
{
  "serverAvailable": true,
  "model": "gemma3:4b",
  "ollamaBaseUrl": "http://localhost:11434",
  "ai": { "runtimeReachable": false, "configuredModel": "gemma3:4b", "modelAvailable": false },
  "aiRuntimeReachable": false,
  "aiModelAvailable": false
}
```

## Cache Draft Manifest (Normalized)

Threshold cache drafts use this normalized manifest structure:

```json
{
  "id": "winter-water-cache",
  "title": "Winter Water Cache",
  "version": "0.1.0",
  "type": "local-cache-draft",
  "status": "draft",
  "trusted": false,
  "auto_load": false,
  "created_at": "2026-01-01T00:00:00.000Z",
  "updated_at": "2026-01-01T00:00:00.000Z",
  "description": "",
  "source": "threshold",
  "recommended_destination": "archive/caches/winter-water-cache",
  "documents": [
    {
      "path": "documents/water-purification.md",
      "title": "Water Purification",
      "type": "research-brief",
      "tags": ["water", "sanitation"],
      "archetypes": ["builder", "scholar"],
      "status": "unverified"
    }
  ],
  "tags": [],
  "archetypes": [],
  "license": "unknown"
}
```

## Canonical Offline Library

The repository-root installer assets are:

- `green-fire-core-cache.zip` — Green Fire Core, package version **1.0.0**.
- `green-fire-library.zip` — Green Fire Machine-Readable Library, package version **2.0.0**.

These earlier editions install into `archive/packages/` for the Reader API.
They are not the current Archive releases or automatically added to conversation
prompts. The Windows launcher may install dependencies on first run; this source
tree alone is not an offline installation kit.

## Workspace backup recovery (server API, not in Settings)

Workspace backups are full **replacement** snapshots: restoring one removes records not present in the backup. To restore a downloaded backup into a fresh installation, set `EMBER_NODE_DATA_ROOT` to the new empty data directory, create its `exports` directory, copy the downloaded ZIP there, then use the workspace restore operation with that local file. The previous data root is retained beside it as a `.pre-restore-<id>` directory until it is manually removed after verification.

Conversation consolidation remains outside the Session migration scope.
