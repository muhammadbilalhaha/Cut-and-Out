# Cut & Out

**From Bilal’s Register to the Web.** A lightweight, turn-based multiplayer game, created by **Muhammad Bilal (محمد بلال)** and inspired by the register game played with university friends in the winter sunshine.

## Run locally

Requirements: Node.js 20.9+ (Node 22 or 24 LTS recommended), npm.

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`. Create a room in one browser/tab, then open the invite link in a second browser or incognito window. Local development uses an in-memory adapter with no account, database, or token. If the local dev server restarts, local rooms disappear.

```bash
npm test
npm run build
npm start
```

## Deploy free on Vercel

1. Push the extracted project into your own repository (do **not** commit `.env.local` or any tokens), or use the Vercel CLI.
2. Import it into a **Hobby** Vercel project and select the **Next.js** preset. Use the free Vercel URL.
3. In that project's Storage tab, create or connect a **private Vercel Blob store** on the Hobby plan. Vercel provisions the server-side `BLOB_READ_WRITE_TOKEN`. Do not create a public store or put its token into a browser-exposed `NEXT_PUBLIC_` variable.
4. Redeploy and play a real round with two separate devices. Test reconnect, host transfer, and the countdown. Production refuses to fall back to isolated server memory if Blob is not configured.
5. Check actual usage on the Vercel dashboard. Stay on Hobby; do not enable a paid plan or external database.

No paid hosting, no accounts, no permanent match history, no voice/video. The storage is a single small private JSON record per active room, not a database service. The record is erased when a room closes, and expired rooms are rejected/deleted on access. An automatic one-day Blob TTL (the minimum supported by Vercel, deletion may take extra time) is a fallback for abandoned rooms; no old match history is retained for use. Temporary 4-second state snapshots and short presence heartbeats reduce Blob reads. Room data is never exposed as a public blob URL.

**Free plan limits:** Blob Hobby currently includes 1 GB, 10,000 simple operations, 2,000 advanced operations, and 10 GB transfer per month; Runtime Cache has separate free quotas. These limits may change. If exceeded, Hobby services can be paused, not automatically billed. Small, occasional private games are the intended use. See [Blob pricing](https://vercel.com/docs/vercel-blob/usage-and-pricing) and [Hobby plan](https://vercel.com/docs/plans/hobby). No paid resource is needed or approved.

### Optional production-storage check

After connecting a private store, use Vercel's dashboard/CLI to safely pull the project's environment variables into a gitignored `.env.local`, then run:

```bash
npm run verify:blob
```

This performs a small write/read/concurrent-write/delete check against the configured store and removes the temporary verification file. It uses a few free-tier operations. Never share the token. A passing check confirms compare-and-set behavior on that store, not a full deployed multiplayer test.

## Feature-based folder structure

```
src/
  app/                    Next.js routes and root styles
    api/room/              Thin room API routes
    about/                About route
    room/[code]/          Room route
  features/
    about/                Story and creator credit
    guide/                Bilingual How to Play page, English/Urdu rules and examples
    game/
      engine/             Pure game rules: board, cuts, turn, timers, refill
      components/         Board, timer and victory UI
      styles/             Game-specific styles
    room/
      components/         Home, lobby, invite, players, round settings
      hooks/              API client and room synchronization
      styles/             Home and room-specific styles
  shared/
    components/           Reusable buttons, cards, fields, header, theme
    styles/               Theme tokens, global layout, components
  server/
    room/                 Authority, authentication, transactions, view filtering
    storage/              In-memory development and private Blob production adapters
tests/                     Unit/integration tests and optional browser smoke test
scripts/                   Optional production Blob consistency check
docs/                      Requirements and test report
```

The UI does not decide gameplay. The pure engine validates and resolves each move on the server, and only a player's own secret is included in that player's response during play. Once a round ends, all participants see the approved round reveal of everyone’s last held secret; the next round resets it. The current-round Story summarizes public cuts and refills with a Safe Cut Champion and quick Play Again link. Each phase/round is versioned, and the production adapter uses conditional ETag writes to prevent overlapping requests from making two cuts. The client ignores old revisions. Hosting is an administrative capability, not permission to read other players' secrets.

## Player instructions

The full How to Play guide is available from the navigation, the home page, and the in-room Rules link (opens a new tab). It covers the game flow, the reverse elimination rule, duplicate secrets, replacements and refills, timers, winning, reconnecting and room privacy. The guide supports English and right-to-left Urdu.

## Settings and current defaults

The host selects numbers, alphabets or mixed symbols, initial board size, turn duration and secret-pick duration before every round. Defaults and limits are centralized in `src/features/game/engine/config.js` (2–20 active players (host selects capacity), 8 waiting spectators, 10–90 second pick timer and 10–200 second turn timer, 20 initial symbols). These are editable recommended defaults, not hard-coded product commitments. The board adds fresh symbols when a replacement-pick phase has too few choices. No crossed-out symbol returns in the same round.

On network interruption the game reconnects using a temporary browser-session credential. Turn timeout performs an Auto Cut. A host interruption pauses then transfers control if another connected participant is present. Closing a tab is treated as disconnect; the explicit Leave button forfeits the active round. Light/dark mode and preferred name are browser-local. Poppins typography is bundled locally (no external font requests); other scripts use standard browser fallbacks.

## Test status

See [docs/TEST_REPORT.md](docs/TEST_REPORT.md). The production build, 25 automated engine/service tests and a three-browser local multiplayer smoke test were exercised. The live Vercel Blob connection has not been provisioned or tested on a real deployment; the final real-device check and free-usage monitoring remain required before sharing widely.

## License and credit

Game concept and original creator: Muhammad Bilal. Source is delivered for his project; no external game assets or copied game source are used.
