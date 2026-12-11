# Daily Puzzle Challenge (Daily Path)

Free browser-based daily logic puzzle game built with React, Vite, TypeScript, Tailwind CSS, and Zustand.

## Quick Start

```bash
npm install
npm run dev
```

Run unit tests for the puzzle engine, 100-level campaign, and streak/retention logic:

```bash
npx --yes tsx --test src/game/engine.test.ts src/game/retention.test.ts src/game/levels.test.ts
```

Build for production:

```bash
npm run build
```

## Scripts

- `npm run dev` — Start Vite dev server on port 3000
- `npm run build` — Build static production bundle into `dist/`
- `npm run preview` — Preview production build locally
- `npm run lint` — TypeScript typecheck (`tsc --noEmit`)

## Folder Structure

- `src/game/` — Pure TypeScript puzzle engine (`engine.ts`, `levels.ts`, `rng.ts`, `dates.ts`, `retention.ts`, `share.ts`, `types.ts`) and unit tests
- `src/store/` — Zustand state store with `localStorage` persistence and Firebase cloud sync (`useGameStore.ts`)
- `src/services/` — Cloud Firestore progress synchronization (`cloudSync.ts`)
- `src/components/` — Interactive board (`PuzzleBoard.tsx`), Google sign-in & cloud status (`AuthProvider.tsx`, `AuthModal.tsx`), tutorial, result & share cards, settings modal
- `src/pages/` — Code-split pages (`HomePage.tsx`, `ArchivePage.tsx`, `StatsPage.tsx`, `LevelsPage.tsx`, `StaticPages.tsx`)
- `src/utils/` — Web Audio synthesizer, haptics, privacy-friendly analytics/A-B flags, client router
- `src/config/features.ts` — Feature flags (`monetization`, `consentBanner`)
- `public/` — PWA manifest, service worker (`sw.js`), icons, `robots.txt`, `sitemap.xml`

## How Puzzle Generation Works

1. Daily puzzles hash `<UTC-YYYY-MM-DD>:<tier>` using FNV-1a and `mulberry32`, while the 100-level campaign hashes `campaign:level:<1..100>` across 5×5 to 8×8 grids.
2. `generateHamiltonianPath` starts from a randomized serpentine grid path and runs the **Backbite** algorithm (`N² × 20` moves) to produce a randomized Hamiltonian path covering every cell.
3. Checkpoints (`1..K`) are placed along the path with the first and last cells pinned as checkpoints `1` and `K`.
4. `validatePath` and `solvePuzzle` (pruned backtracking DFS) confirm validity and solvability.

## Adding a New Tier

1. Add the new tier key to `Tier` and `TIER_CONFIGS` in `src/game/types.ts` (specify `size` and `checkpointsCount`).
2. Add the new tier to the tier iteration arrays in `HomePage.tsx`, `ArchivePage.tsx`, and `StatsPage.tsx`.

## Enabling Monetization

Set `monetization: true` (and optionally `consentBanner: true`) in `src/config/features.ts`. Swap the stubbed `handleRewardedHint` in `src/pages/HomePage.tsx` and the 96px reserved banner in `src/components/BelowBoardContent.tsx` with your ad provider SDK.

## Deployment (Static Host)

1. Run `npm run build` to generate the static `dist/` folder.
2. Deploy `dist/` to Cloudflare Pages, Netlify, Vercel, or any static CDN with SPA fallback (`/* -> /index.html`).
3. Point your custom domain DNS (`CNAME` or `A`/`ALIAS`) to the host and enable automatic TLS/HTTPS.
