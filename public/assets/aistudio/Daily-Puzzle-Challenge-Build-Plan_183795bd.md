# Daily Puzzle Challenge: Build Plan (Prompt-Only)

Built with Google AI Studio and Antigravity. Paste the prompts in order. Do not skip the "Verify" lines.

---

## 1. Research Summary: what the reference page actually does

Source (only source used): https://poki.com/en/g/war-the-knights

**What it does well (keep the idea):**
- Zero friction: "No downloads, no login. Play now!" is the promise in the meta description.
- Works on desktop, phone and tablet; controls are explained separately for each.
- Instant social proof: 54.4K likes vs 9.4K dislikes, rating 4.4 from 63,821 votes, "Trending #6".
- Clear stat block: rating, trending rank, last updated, developer, genre, release and update dates.
- Strong discovery: category tags with counts, a "Popular this week" strip, a large related-games grid, and a category nav at the top.
- A "Report a bug" link next to the game.

**Where it is weak (this is our opening):**
1. Pre-game "We'll be back after this short break / Preparing..." ad gate delays play. Three ad slots crowd the page.
2. Nothing brings the player back tomorrow: no daily content, no streak, no saved progress, no accounts.
3. No shareable result, no friend comparison, no leaderboard.
4. Description is generic. "Show more" hides the text; the how-to-play is a wall of prose.
5. Rating is a thumbs vote only; no in-game feedback loop.
6. The page sends the player away to other games (related grid) instead of deepening one game.
7. Controls are described in text only; no interactive tutorial.

**Our strategy:** the same zero-friction promise, but a single focused game with a daily hook: a new puzzle every day, the same for everyone, a streak, a shareable result, and no interruption before play.

---

## 2. Product Definition

- **Product:** Daily Puzzle Challenge, a free browser game.
- **Core loop:** open the page, play today's puzzle within 3 seconds, finish in 2 to 5 minutes, see a result card, share it, come back tomorrow.
- **Core mechanic (original):** *Daily Path*. A grid (5x5 to 8x8) has numbered checkpoints. The player drags one continuous line through every cell, visiting the checkpoints in ascending order. Puzzles are generated from a date seed so each one is guaranteed solvable.
- **Modes:** Daily (one per day, all players), Tiers (Easy / Medium / Hard, three per day), Archive (past 30 days), Practice (unlimited, no streak).
- **Targets:** first interaction under 3 seconds; Lighthouse performance 90+ on mobile; day-1 return as the key metric.
- **Constraints:** no login required; progress in localStorage; no backend in v1.

---

## 3. Conversion Blueprint (what makes it "high-converting")

| Goal | Tactic |
|---|---|
| Play within 3 seconds | Puzzle board is the hero of the home page; a big "Play Today's Puzzle" button; no splash, no ad gate |
| Understand without reading | 20-second interactive tutorial on a 3x3 board, skippable |
| Finish the first puzzle | First-ever puzzle is always easy; a hint button that shows one segment |
| Return tomorrow | Streak counter, "next puzzle in HH:MM:SS" countdown, optional reminder |
| Spread | Spoiler-free emoji result card, one-tap copy and native share |
| Social proof | Live-style counters ("solved today"), rating, trending badge, built from real stored data only |
| Monetize without hurting play | One non-intrusive banner below the board and an optional "watch to get a hint" reward; never before play |

---

## 4. Site Structure

1. **Home / Game page** (single page, mobile first)
   - Top bar: logo, streak flame, stats icon, how-to icon, settings icon
   - Hero: today's puzzle number and date, difficulty tabs, the board, timer, undo, reset, hint
   - Under the board: result state, countdown to next puzzle, share button
   - Stat block (modeled on the reference): rating, "Trending" badge, last updated, devices supported, developer
   - How to play: 3 short steps with a looping demo
   - Controls: separate desktop and mobile blocks
   - Archive strip: last 7 days as tappable cards with solved/unsolved state
   - FAQ (6 questions, with FAQ schema markup)
   - Footer: privacy, terms, contact, report a bug
2. **Archive page**
3. **Stats page** (streak, win rate, best times, distribution chart)
4. **Static pages:** About, Privacy, Terms, Contact

---

## 5. Tech Stack (put this in every prompt as context)

React + Vite + TypeScript, Tailwind CSS, Framer Motion for animation, Zustand for state, localStorage persistence, Howler for sound, no external backend. Static build deployable to any host. Accessible (keyboard + screen reader), responsive from 320px width up.

---

## 6. Prompt Pack

Each prompt is self-contained. Paste into AI Studio or the Antigravity agent. After each one, run the "Verify" line before moving on.

### PROMPT 0: Project brief (paste first, keep as system context)

```
You are a senior game developer and UX designer. Build "Daily Puzzle Challenge", a free browser puzzle game.

Stack: React + Vite + TypeScript, Tailwind CSS, Framer Motion, Zustand, localStorage. No backend, no login.

Core mechanic, "Daily Path": a grid (5x5 to 8x8) contains numbered checkpoints. The player drags one continuous line through EVERY cell, visiting the numbers in ascending order. A new puzzle is generated each day from a date seed (same puzzle for every player in the same UTC day) and is always solvable.

Principles:
1. The player can start playing within 3 seconds of page load. No splash screen, no ad gate, no sign-up.
2. Mobile first, works from 320px width, touch and mouse and keyboard.
3. Every screen has one obvious primary action.
4. Finishing a puzzle produces a spoiler-free shareable result.
5. Everything must be accessible: focus states, aria labels, reduced-motion support, color-blind-safe palette.

Work in small steps. After each step, tell me exactly how to run and test it. Do not add features I have not asked for.
```
Verify: the agent replies with a short plan and the folder structure, no code dump.

### PROMPT 1: Project scaffold and design system

```
Create the project scaffold and a design system.

- Folders: src/components, src/game (pure logic, no React), src/store, src/hooks, src/pages, src/utils, src/styles.
- Design tokens in Tailwind config: a calm, premium look. Dark and light themes with a toggle. Define a 6-color palette that stays distinguishable for color-blind users, plus neutral grays. Rounded 16px cards, soft shadows, 8px spacing scale.
- Typography: one display font for headings, one readable sans for UI. Load via a font stack with a system fallback so text appears instantly.
- Base components: Button (primary, secondary, ghost), Card, Modal (focus trap, Esc to close), Toast, IconButton, Tabs, ProgressBar.
- Add a global layout with a top bar: logo (left), streak flame with number, stats icon, help icon, settings icon (right).
- Set up routing: / (game), /archive, /stats, /about, /privacy, /terms, /contact.

Do not build the game yet. Show the home page with placeholder content.
```
Verify: runs with `npm run dev`; theme toggle works; layout is clean at 320px.

### PROMPT 2: Puzzle engine (pure logic)

```
Build the puzzle engine in src/game as pure TypeScript with unit tests (Vitest).

1. A seeded random number generator (mulberry32). Seed = hash of the UTC date string "YYYY-MM-DD" plus the tier name.
2. Generator: create a Hamiltonian path on an NxN grid using a randomized algorithm (backbite or randomized DFS with backtracking and a time limit). Place checkpoint numbers along the path: Easy = N=5 with 5 checkpoints, Medium = N=6 with 7, Hard = N=7 with 9. The first and last cells are always checkpoints.
3. Validation: a function that checks a player's path (array of cells) is valid: adjacent steps only, no revisits, visits checkpoints in order, covers all cells.
4. Solver: confirm each generated puzzle is solvable; discard and regenerate if not.
5. Hint function: returns the next 3 cells of the stored solution after the player's current path.
6. Puzzle numbering: Puzzle #1 = 2026-12-12, then +1 per day.
7. Export types: Puzzle, Cell, Path, Tier.

Write tests: determinism (same date gives the same puzzle), uniqueness across dates, solvability across 365 generated days for all three tiers, validation edge cases.
```
Verify: `npm test` passes; generating 365 days for each tier completes in a few seconds.

### PROMPT 3: Board and interaction

```
Build the Board component and game state.

- Render the grid with CSS grid, square cells that scale to the available width (max 480px), checkpoints shown as numbered circles.
- Input: pointer drag (touch and mouse) draws the path cell by cell; dragging back over the previous cell undoes a step; keyboard support with arrow keys to extend the path, Backspace to undo, Escape to reset.
- Visuals: the path is a thick rounded line with a gradient that shifts along its length; the head has a soft pulse; invalid moves cause a gentle shake and a short haptic vibration on supported devices.
- Controls under the board: Undo, Reset, Hint (limit 3 per puzzle; using a hint adds 15 seconds to the final time).
- Timer starts on the first drag, pauses when the tab is hidden, and shows mm:ss.
- Win detection: when the path is valid and complete, lock the board and play a short celebration (reduced-motion users get a simple fade).
- Zustand store holds: current path, timer, hints used, status. Save in-progress state to localStorage so a refresh does not lose it.
```
Verify: playable end to end on a phone-width viewport; refresh keeps the in-progress path.

### PROMPT 4: Onboarding tutorial

```
Add a first-visit interactive tutorial.

- Triggered only if localStorage has no "tutorialDone" flag. Skippable at any time with a visible "Skip" button.
- Uses a fixed 3x3 demo board with 3 checkpoints. Three steps, each with one short line of text and an animated finger/cursor showing the gesture: 1) "Start at 1", 2) "Draw through every square", 3) "Reach the numbers in order".
- The learner completes the demo by drawing it themselves. On completion show "Nice! Here is today's puzzle" and move straight to the real board with no extra click.
- Also available later from the help icon, re-playable.
- Total time target: under 25 seconds.
```
Verify: a fresh browser profile sees the tutorial; a returning one does not.

### PROMPT 5: Daily loop, tiers, archive

```
Implement the daily structure.

- Home shows "Puzzle #N, <date>" and tabs: Easy, Medium, Hard. Each tab shows a check icon when solved today.
- After solving: replace the controls with a result panel: time, hints used, tier, a countdown "Next puzzle in HH:MM:SS" (to next UTC midnight; show the local time equivalent), and a prominent Share button.
- Archive page: a calendar-style grid of the last 30 days, each day showing solved status per tier. Tapping opens that day's puzzle. Archive puzzles do not count toward the streak but do count toward total solved.
- Practice mode: unlimited random puzzles with a seed shown on screen, no streak impact.
- If the user opens the site after the day changed, show a gentle "A new puzzle is ready" toast.
```
Verify: change the system date to test the day rollover and archive.

### PROMPT 6: Streaks, stats, and retention

```
Add the retention layer, all stored locally.

- Streak: increments when the player solves at least one tier of the daily puzzle; resets after a missed day. Show a flame with the number in the top bar. A one-time "streak freeze" is earned every 7 days and applied automatically when a day is missed.
- Stats page: games solved, current and best streak, average and best time per tier, a bar chart of solve times (last 14 days), hint usage rate.
- Milestone toasts at streaks of 3, 7, 14, 30, 100 with a small tasteful animation.
- Optional daily reminder: use the Notification API only after the player taps "Remind me tomorrow"; explain clearly what it does. Never prompt on first load.
- Add "Export / Import my progress" (JSON file) so players can move devices without an account.
```
Verify: simulate a 5-day streak and a missed day.

### PROMPT 7: Share card

```
Build the spoiler-free share feature.

- Text format example:
  "Daily Puzzle Challenge #1 (Medium)
   Time 02:41, 0 hints
   Streak 5
   <emoji grid summarizing path shape without revealing the solution>
   <site URL>"
- Emoji grid: a coarse representation (for example, one emoji per row showing the direction mix) that cannot be used to reconstruct the solution.
- Buttons: "Copy result" (clipboard with a "Copied!" toast) and "Share" (navigator.share where available, otherwise copy).
- Also generate a 1200x630 image with the Canvas API (board silhouette, time, streak, site name) and offer download, plus set dynamic Open Graph meta tags for the home page.
```
Verify: pasting the text into a chat app looks clean on mobile.

### PROMPT 8: Page content, social proof, SEO

```
Build the below-the-board content, modeled on a game portal's detail page but better.

1. Stat block: Rating (from in-game 1-5 star prompt shown after the 3rd solve, stored locally and shown as "Your rating"; do NOT invent a global rating), Genre "Puzzle Games", Devices "Desktop, phone, tablet", Developer "Daily Puzzle Challenge", Last updated (build date).
2. "How to play": three short steps, each with a looping CSS/Canvas mini-animation, not paragraphs.
3. "Controls": separate Desktop (mouse drag, arrow keys, Backspace, Esc) and Mobile (touch drag) cards.
4. "Recent puzzles": the last 7 days as cards with solved/unsolved status.
5. FAQ: 6 questions (Is it free? Do I need an account? When does the puzzle change? How is the streak counted? Can I play past puzzles? Is my progress saved?). Add FAQPage JSON-LD.
6. SEO: title "Daily Puzzle Challenge - Free Daily Logic Puzzle Game", meta description under 155 characters, canonical URL, VideoGame/WebApplication JSON-LD, sitemap.xml, robots.txt, semantic headings (one H1).
7. Footer links: About, Privacy, Terms, Contact, Report a bug (opens a prefilled mailto).

All claims shown to users must be real. Do not fabricate player counts, ratings, or rankings.
```
Verify: Lighthouse SEO 100; JSON-LD validates.

### PROMPT 9: Audio, haptics, settings

```
Add polish.

- Sound: soft tick per cell, a rising tone per checkpoint, a short success jingle. Default muted until the first user interaction; mute toggle in settings; remember the choice.
- Haptics: short vibration on checkpoints and on win where supported.
- Settings modal: theme (system/light/dark), sound, haptics, reduced motion, color-blind palette, "Reset all progress" with a confirmation step.
- Animations: 150 to 250ms transitions; respect prefers-reduced-motion everywhere.
```
Verify: all toggles persist after reload.

### PROMPT 10: Monetization (non-intrusive)

```
Add monetization scaffolding behind a feature flag (default OFF).

- One responsive banner slot below the board and above the FAQ, with a reserved height to prevent layout shift.
- A "Get a hint (watch a short video)" rewarded option that only appears after the free hints are used; stub the ad provider with a mock so it can be swapped for a real SDK.
- Absolutely no ads before or during play, no interstitials, no pop-ups.
- A cookie/consent banner that is compact, offers Accept and Reject with equal prominence, and loads no tracking before consent.
```
Verify: with the flag off, the site shows no ad UI at all.

### PROMPT 11: Analytics and experiments

```
Add privacy-friendly analytics through a thin wrapper (analytics.ts) so the provider can be swapped. Events: page_view, tutorial_start, tutorial_complete, puzzle_start, puzzle_complete (tier, time, hints), share_click, share_complete, archive_open, streak_milestone, rating_submit.

Define these funnel metrics in a doc comment: visit to puzzle_start, puzzle_start to puzzle_complete, complete to share, day-1 return, day-7 return.

Add a simple A/B flag system (localStorage-assigned) and wire two experiments: (A) home hero button text "Play Today's Puzzle" vs "Start Puzzle #N"; (B) streak flame always visible vs only after first solve.
```
Verify: events appear in the console in dev mode with no personal data.

### PROMPT 12: Performance, accessibility, QA

```
Run a full quality pass.

Performance: code-split routes, lazy-load audio and stats chart, inline critical CSS, total JS under 200KB gzipped on the home page, Lighthouse mobile performance 90+, no layout shift, first interaction under 3 seconds on a throttled 4G profile.

Accessibility: full keyboard play, visible focus rings, aria-live announcements for checkpoint reached and win, contrast AA minimum, touch targets at least 44px, screen reader labels for every control.

QA checklist to execute and report on: 320px, 375px, 768px, 1280px widths; iOS Safari, Android Chrome, desktop Chrome/Firefox/Edge; offline reload (add a service worker so the last loaded puzzle works offline); date rollover; clearing storage; rapid drag stress test.

Fix every issue found and give me a pass/fail table.
```
Verify: the table shows all passes.

### PROMPT 13: Deployment

```
Prepare for production.

- Build config, environment variables, a PWA manifest with icons so the game can be installed to the home screen, favicon set, social preview image.
- Provide step-by-step deployment instructions for a static host, including how to set a custom domain and HTTPS.
- Add a README with: setup, scripts, folder map, how puzzle generation works, how to add a new tier, how to turn monetization on.
- Add a /health version string in the footer for debugging.
```
Verify: a production build runs locally and passes Lighthouse.

---

## 7. Launch Checklist

- [ ] First puzzle playable in under 3 seconds on mobile data
- [ ] Tutorial under 25 seconds, skippable
- [ ] Share text verified in WhatsApp, X, Messenger
- [ ] All page claims are real (no invented ratings or counts)
- [ ] Privacy policy and consent in place before enabling ads or analytics cookies
- [ ] Sitemap submitted; JSON-LD validated
- [ ] 7 days of puzzles pre-verified solvable
- [ ] Bug report link works

## 8. Success Metrics (first 30 days)

- First-session puzzle completion rate: 60%+
- Day-1 return: 25%+
- Share rate among completers: 10%+
- Median time to first interaction: under 3 seconds
- Average session: 3 to 6 minutes

These are planning targets, not measured benchmarks; adjust after real data arrives.

## 9. Roadmap After v1

1. Global leaderboard and optional accounts (needs a backend)
2. Weekly themed challenge and seasonal skins
3. Friends comparison via share links
4. Second puzzle type to rotate with Daily Path
5. Localized versions
