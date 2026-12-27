# Cut & Out: Redis storage migration

The deployed Blob store reached its 2,000 advanced operations limit. Vercel hosting stays on Hobby; only authoritative room storage changes to Upstash Redis Free. Existing temporary Blob rooms are not migrated.

1. In Upstash open the cut-and-out Redis database and copy REST URL and REST Token.
2. In the existing Vercel project, Settings → Environment Variables, set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN for Production. Never share tokens or add a payment method.
3. Copy the contents of this update’s cut-and-out folder into your existing repository, overwriting the matching files and adding new ones.
4. Run npm test and npm run build, commit, and push to the same GitHub branch. Vercel will redeploy the existing project and URL. No new dependency or paid plan is required. The old Blob variables can remain unused. Redis is the default. Set ROOM_STORAGE_PROVIDER=redis explicitly if desired. Later, after the Blob quota resets, you can change ROOM_STORAGE_PROVIDER to blob and redeploy with its configured credentials, without code changes. End active rooms before switching; start new rooms afterward, because state cannot automatically migrate. There is no automatic fallback.
5. Wait for Ready, create a NEW room, join from a second device, pick secrets and complete a round. Check Upstash Usage afterward.

Redis writes and deletes use atomic Lua compare-and-set with fresh unique revisions. Automatic TTL removes idle/expired rooms. Failed polling backs off up to 30 seconds. The adapter tests exercise the REST protocol against a mock; a live Upstash round is still required.
