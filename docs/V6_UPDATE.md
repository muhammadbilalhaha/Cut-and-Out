# Cut & Out — Lives and knockout feedback

- Select **1 or 2 lives** in regular online rooms, tournaments, Bot Mode and Survival. All participants start with the same lives each round. Tournament settings remain locked for the series; quick rematch preserves them.
- Cutting any secret costs the cutter one life, even if multiple players chose that secret. The cutter remains active with a life left. Affected surviving players privately repick from uncut symbols; already-cut symbols stay cut. The classic secret-transfer rule applies only on final elimination. No other player loses a life.
- Life counters, clear named life-loss and knockout messages, a persistent red YOU ARE OUT alert, and a brief optional shake/vibration (supported phones only; respects reduced motion). No repeated vibration on polling or moving to results.
- Gentle, original locally synthesized swish, life-loss, knockout and victory sound effects; existing mute option remains.
- The cumulative patch also includes V5 human-like bot pacing and clearer mobile timer. No new Upstash environment variables, API requests for effects, or dependencies.

104 automated tests pass, including multiplayer tournament life transitions, a complete simulated 20-player two-life bot game, sound behavior, and feedback helpers. Production build succeeds. Physical device sound, vibration and browser visual verification remain pending (the local browser binary was unavailable).

## Update your existing project
Commit any uncommitted changes first. Extract the ZIP outside the project and copy **only the appropriate patch** to the project root:
- If you already installed V5 (Bot Pacing and Mobile Timer Fix), use V6-update.patch.
- If you are still on V4 (Final Mobile and Features Update), use V4-to-V6-update.patch. It includes both updates.

In a terminal from the project root:
```
git apply --check V6-update.patch
git apply V6-update.patch
```
For V4, substitute V4-to-V6-update.patch in both commands. If the check fails, stop rather than force applying. The source files are included for reference; using a patch protects your own avatar color change. Remove the patch from the project after applying, test, commit and push as usual. Vercel will redeploy. No new Upstash configuration.

Suggested commit: feat: add lives and knockout feedback
