# Cut & Out — Final Feature & Mobile Update

## Changes
- Mobile-first room lobby, readable invite controls, full-width player rows on phones, larger touch targets, compact gameplay header and responsive board.
- Homepage mode cards: Online Multiplayer, Bot Mode, Survival Mode and Match History. Original colour palette, desktop design and branding retained.
- Round settings include Ordered or Random boards (default Random). Numbers ascend, letters follow alphabet order, mixed mode interleaves numbers and letters. Board refills preserve existing tiles.
- Bot Mode: choose 1–19 bots (20 total including you), fair independent decisions and local play. Quick rematch reuses the prior settings.
- Survival Mode: levels progressively add bots and shorten timers; best winning streak saved on this device. No Redis required.
- Quick Rematch: hosts start the next regular or tournament round with the previous settings in one click. Tournament scoring, roster lock and completion rules remain intact.
- Local Match History: up to 100 completed rounds, filtered by mode, clear history available. Stores no secret symbols, tokens or invite codes.
- Brief local cut, elimination and victory sound effects with persistent mute/unmute. Requires a browser interaction before audio may play.
- No extra Redis calls from bot/survival/history/audio, no new dependencies or Vercel/Upstash variables. Existing online request optimization remains.

## Safe installation (recommended)
This update is based on the prior Bot Tournament Redis Update. It contains a Git patch instead of replacing the entire project, preserving your independent avatar-colour changes.

1. Commit your latest project changes in GitHub Desktop so you can roll back if needed.
2. Extract the ZIP outside your repo. Copy **V4-update.patch** to the root of your existing Cut & Out project (same folder as package.json).
3. Open the terminal for that repo and run:
   ```
   git apply --check V4-update.patch
   git apply V4-update.patch
   ```
   If the first command reports a conflict, stop and share the error; do not force the patch. The check doesn't modify files. Remove the copied patch after applying it so it isn't committed.
4. Run `npm test`, then `npm run build`. Inspect changes, commit and push main; Vercel redeploys normally.
5. On the live mobile site check the lobby at your usual screen width: copy invite stays one row, rules/leave/close controls fit, and one player fills the row. Start a match and verify board, timer and turn-order controls are usable. Test the four mode cards.

The changed/new source files are included in `cut-and-out/` for inspection. Use the patch rather than blindly replacing those files, to preserve your own edits.

## Verification
84 automated tests passed; Next.js production build succeeded. The built home page served over local HTTP and contained all four mode entries. Tests include complete simulated multi-bot rounds, survival, ordered boards, quick rematch permissions, local history privacy and sound event handling. A dedicated mobile smoke script covers 320/360/390/430px widths, but browser runtime could not be executed here because Chromium and Firefox binaries are unavailable. Actual mobile visual verification and live sound playback after Vercel redeployment remain to be checked.

## Redis
Compare actual Upstash dashboard command deltas for similar online rounds. The existing optimization is unchanged; the new browser-only modes, local history and sound do not request Redis. The free plan remains; no payment method or new service needed.
