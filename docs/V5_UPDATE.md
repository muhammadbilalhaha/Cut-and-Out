# Cut & Out — Human-like bot pacing and mobile timer

Two small fixes for the live V4 release:
- Bots now make individual, staggered secret picks and repicks. With 1–4 bots, each thinks for about 1.5–3 seconds; with 5–19 bots their choices are distributed over a compact 1.2–3.3 second window so players do not wait for every bot serially.
- Bot cuts also pause naturally: usually 1.5–3 seconds in small games, shorter in larger ones (about 0.8–2.1 seconds). Status shows who's thinking or how many bots have chosen. Real deadlines remain authoritative, decisions are fair and no Redis calls are added.
- On phone-width screens the timer has its own full-width row, clearer label and larger countdown digits. Desktop layout, room colors, and timer logic stay unchanged.

89 automated tests pass and the production build succeeds, including 17 bot tests. Mobile CSS and regression test syntax checked. A browser binary is unavailable here, so the actual phone visual check remains pending; the exact layout issue was not shown in a new screenshot.

## Installation on the current V4 release
Commit any current edits first. Extract outside your project and copy V5-update.patch to your existing Cut & Out root. From a terminal in the repo, run:
```
git apply --check V5-update.patch
git apply V5-update.patch
```
Stop if check fails; do not force it. Remove the patch file after applying. Test, commit, and push normally. No new Vercel or Upstash settings. Changed source files included for reference; the patch is preferred to protect your color changes.

Suggested commit: fix: improve bot pacing and mobile timer
