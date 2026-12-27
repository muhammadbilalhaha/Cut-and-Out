# Cut & Out — local validation report

## Verified

- Next.js optimized production build compiles and starts.
- 25 automated tests: self-hit, single other hit, multiple owners, repeated secret, inheritance, replacement choices, uncut-only refill, alphabet continuation, harmless cut, winner exactly once, Auto Pick, Auto Cut, manual-versus-timeout handling, host disconnect/transfer/reconnect, voluntary leave, authentication, room isolation, secret privacy, late join as spectator, compare-and-set race, repeat round/score, duplicate names, host-only start/close, stale action, room close and post-round-only secret reveal/reset and transient Round Story.
- Local browser smoke using Chromium, desktop (1365 × 900), mobile viewport (390 × 844), and a third spectator context: create, join, private picks, one safe cut, elimination/winner screen, scoreboard, next round with changed mode, spectator becomes player, refresh/reconnect, light/dark switch, About credit, no JavaScript page errors or horizontal overflow.
- Source files are kept focused by feature; shared UI components are separate from game engine and storage.
- No externally hosted assets, analytics, voice or persistent account services.

## Still to verify on the user's Vercel Hobby deployment

- Connect the **private** Blob store and optionally run `npm run verify:blob` with the actual configured secret; this checks private read, concurrent ETag updates, and cleanup.
- Verify synchronized clients from separate physical mobile/desktop devices, preferably on separate networks, including a Function restart, latency, actual host reconnection and transfer.
- Confirm free-tier consumption in dashboard with representative matches, then adjust polling or participant caps if needed.
- Run the complete acceptance checklist in requirements.pdf, including keyboard, real low-end mobile performance, abandonment/expiry, quota exhaustion, and additional race/disconnect tests. A local automated pass is not a claim that the live deployment is fully verified.

## Optional browser smoke

Start the game locally in a terminal (`npm run dev` or `npm run build && npm start`).
Install Python Playwright in your test environment and run:

```bash
python -m pip install playwright
python -m playwright install chromium
python tests/browser-smoke.py
```

Set CUTOUT_TEST_URL for a different local port. Set CHROMIUM_PATH only if using a custom Chromium binary. The script creates disposable local test rooms and produces screenshots in tests/artifacts. Use local development rather than production to avoid consuming free quota.

Dependency audit: `npm audit --omit=dev` returned zero reported vulnerabilities at the time of this build. Re-run after any dependency update.

### Bilingual guide revision
- All 25 automated game-engine and room-service tests passed again.
- Optimized production build passed; /how-to-play is statically rendered.
- Guide browser smoke test passed at 320px, 390px and 1365px widths, both languages, RTL/LTR direction, eight instructional steps, theme switching, and no overflow or page errors.
- Existing three-browser multiplayer smoke test passed again.

### Turn visibility and local synchronization revision
- Local state reads use the authoritative in-memory store; local active-room polling is now 450ms. Hosted polling retains its previous interval to respect free usage.
- Current turn name and highlighted player verified across desktop, mobile, and spectator sessions before and after a cut; each player's own name independently verified. Build and 25 tests passed.
- Device-to-device latency can still vary with connection conditions; real Vercel deployment remains untested.

### Player feedback revision
- All 31 automated tests passed, including 20 simultaneous local-service joins and picks, configurable capacity, independent timer ranges, solo survival after leave/disconnect, and latest-cut state.
- Optimized production build and three-context multiplayer browser test passed, including custom confirmation modal, server-authoritative highlight, local identity, secret masking, dark board contrast, rematch, and reconnect.
- Both guide languages tested at phone and desktop widths. Actual hosted Vercel multi-player load and Blob sync are not verified; 20-player rooms will consume free quota more rapidly.

### Dedicated gameplay arena
- 31 existing automated tests passed, optimized production build passed.
- Three-browser multiplayer smoke test passed including full layout transition, exact turn/next labels, spectator, reconnect, rematch and mobile dark theme.
- Additional 20-player browser/API smoke test passed at 320px, 390px and 1365px widths, including all 20 ordered positions, current and next seat, no page horizontal overflow, board visible in the upper viewport, and compact close confirmation.
- Local sessions and mock participants only; live Vercel deployment remains untested.

### Final visual corrections
31 automated tests and production build passed. Three-context browser test verified visible-by-default secrets, Hide/Show, separate action bar, centered cut and centered SVG victory star. 20-player arena and guide browser tests passed at 320px, 390px and desktop.
