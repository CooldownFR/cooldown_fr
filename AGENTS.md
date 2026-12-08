# AGENTS.md

Guide for AI coding agents working in this repository (Cooldown.fr video hub). Human-facing setup and deployment docs are in [README.md](README.md).

## Project at a glance

- Astro 5 site, `output: 'server'`, deployed to Vercel with `@astrojs/vercel` (see `astro.config.mjs`).
- Pages are server-rendered. `src/pages/index.astro`, `src/pages/api/*.ts` and any dynamic page must export `prerender = false`. Only `cgu.astro` and `confidentialite.astro` are prerendered.
- Styling: Tailwind CSS 3 (`tailwind.config.mjs`) plus `src/styles/global.css`.
- UI copy is in French. Keep new user-facing text in French and match the existing tone.
- No test suite and no linter are configured. Validation is `astro check` (TypeScript and Astro diagnostics) via the build.
- Node.js 22 is the target runtime (`engines` in `package.json`). Local Node 24 prints a Vercel adapter warning during build; this is expected.

## Commands

| Command | Purpose |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Dev server at http://localhost:4321 |
| `npm run build` | `astro check && astro build`. This is the validation gate; it must report 0 errors and 0 warnings |
| `npm run build:quick` | Build without type checks (use only for quick iteration) |
| `npm run preview` | Preview the production build |

Run `npm run build` before finishing any change. Do not add new warnings or hints.

## Layout

- `src/pages/index.astro`: SSR homepage. Calls the loaders `loadTwitchResponse` and `loadYouTubeResponse` in-process (exported from `api/twitch.ts` and `api/youtube.ts`), then Discord events via `getDiscordEvents`.
- `src/pages/api/twitch.ts`, `src/pages/api/youtube.ts`: serverless endpoints. They return JSON and HTTP 500 when credentials are missing.
- `src/utils/twitch.ts`, `src/utils/youtube.ts`, `src/utils/discord.ts`: upstream API clients and mapping logic.
- `src/utils/env.ts`: `readEnv(name)`. It reads `import.meta.env` first, then `process.env`. Use it for every server-side env read instead of accessing `process.env` directly.
- `src/utils/formatters.ts`: date, duration and view-count formatting (`fr-FR`).
- `src/types/media.ts`: shared types for API responses and unified media items.
- `src/middleware.ts`: baseline security headers for every response.
- `src/components/`: Astro components. Client-side logic lives in `<script>` blocks in `MediaFilterTabs.astro` and `MediaPlayerModal.astro`.
- `src/layouts/Layout.astro`: global HTML shell. It loads the Twitch embed SDK.

## Environment variables

Names only. Never read, print, copy or commit the values in `.env`. The template is `.env.example`.

- Required: `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, `TWITCH_BROADCASTER_ID`, `YOUTUBE_API_KEY`, `YOUTUBE_CHANNEL_ID`.
- Optional: `DISCORD_GUILD_ID`, `DISCORD_BOT_TOKEN` (Events section is hidden when unset), `CONTENT_MAX_AGE_MONTHS` (default 1).

When adding a variable, update `.env.example`, the README (Quick start and Vercel sections), and this file.

## Conventions and rules

- Secrets stay server-side. Never send Twitch, YouTube or Discord credentials to the browser. YouTube keys go in the `X-goog-api-key` header, never in the URL.
- Only comment code that needs clarification. Keep doc comments accurate. For example, `fetchTwitchClips` requests up to 50 clips (`first=50`).
- Keep changes surgical. Do not reformat unrelated files.
- Prefer existing helpers (`readEnv`, formatters, types in `media.ts`) over new ad hoc code.
- Astro `Astro.props` interfaces should not declare props that the component never reads. `astro check` reports them as warnings.
- Avoid deprecated HTML attributes (for example `frameborder`). Use Tailwind classes such as `border-0`.

## Pitfalls

- Caches are in memory and per serverless instance. Twitch responses are cached for 60 s, YouTube for 5 min, and Discord keeps the last good response for 1 h on upstream errors. Results can differ between instances and cold starts. Do not rely on them for correctness.
- `index.astro` calls the loaders `loadTwitchResponse` and `loadYouTubeResponse` (exported from `api/twitch.ts` and `api/youtube.ts`) in-process. The `GET` routes delegate to the same loaders, so keep both in sync.
- Twitch content is filtered by `CONTENT_MAX_AGE_MONTHS` in `index.astro`. Keep that filter when changing Twitch data handling.
- Without credentials, `/api/*` returns 500 with a generic JSON error. This is intended. Do not add demo or fake content.
- Legal pages (`src/pages/cgu.astro`, `src/pages/confidentialite.astro`) contain legal text. Do not change their wording or dates without explicit instruction from the maintainers.

## Before finishing a task

1. `npm run build` completes with 0 errors and 0 warnings.
2. README.md and this file match any behaviour, env, or structure change.
3. `.env` was not read, printed or modified, and no secrets were added to tracked files.
