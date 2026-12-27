# Cut & Out: Bot Mode, Tournament and Redis Update

## What changed
- Bot Mode is solo play in the browser after the game page loads. It uses the same game rules and timers, without room API or Redis calls. The computer picks its own secret independently and never uses your secret in its decisions.
- Create Room → Game format → Tournament. Choose 2–20 rounds, invite friends, start and replay rounds. One point per round won, fixed roster and settings after the first start, cumulative leaderboard and joint champions for ties. Late arrivals watch as spectators. A series that ends early names no champion.
- Online room sync reduces redundant reads. Active player polling is typically 6s rather than 2.8s, stable host lobby polling up to 9s rather than 4.48s, background polling at least 12s when timer deadlines permit. Waiting opponents still receive updates promptly, deadlines are checked, and returning tabs refresh. Same-worker simultaneous reads share one Redis GET; timer writes reuse an authoritative read when available.
- No existing CSS file, storage credentials, package dependencies or Vercel configuration is replaced.

## Install safely on your current GitHub checkout
1. In GitHub Desktop, commit your latest work (including your MB colour fix). Keep this commit as backup.
2. Extract this ZIP **outside** your project. Copy `V3-update.patch` into your existing Cut & Out project root (where package.json exists).
3. Open a terminal in that project root (GitHub Desktop → Repository → Open in Terminal). Run:
   ```
   git apply --check V3-update.patch
   git apply V3-update.patch
   ```
   The first step checks for a conflict without changing anything. If it fails, stop and share the error; do not force the patch. The patch preserves changes to unrelated lines/files. Delete the copied patch after success (so it does not get committed).
4. Run `npm test` and `npm run build`, then inspect GitHub Desktop changes, commit and push. Vercel redeploys normally. No new variables or Upstash setup required.

For reference, the changed/new source files are included in `cut-and-out/`. The patch is preferred to blindly replacing files because your local color fix is newer than my baseline.

## Verification
61 automated tests passed and Next.js production build compiled, including /bot. Tests exercise API handlers, tournament scoring, private secret views, and mocked Redis counts. Browser-level interaction remains to be tested on the deployed site because Chromium is unavailable in the build environment. No live Upstash usage measurement has been made.

## Verify actual Redis savings
Before deploying if possible, note the Upstash command counter, close any other active game tabs, and play a reproducible 2-player test (same board size and timers; record count and duration). Wait for the dashboard counter to refresh and record the difference. Repeat the same test after deploying, again with no unrelated rooms; use command delta and commands per minute to compare rather than the lifetime total. Include the same number of manual cuts, picks and idle time. If old deployment is already replaced, establish updated baseline and compare against your earlier usage measurements only if they are comparable. Play a solo Bot Mode round separately: expected room API / Redis command count is zero. Dashboard data may lag; no precise production reduction is promised until measured. Leave Redis and Vercel on their current free plans.
