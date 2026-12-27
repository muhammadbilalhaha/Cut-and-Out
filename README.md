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
3. Create an **Upstash Redis Free** database with eviction disabled. In the Upstash REST API section copy the URL and token into the Vercel project’s Production environment variables: `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. Never use a browser-exposed `NEXT_PUBLIC_` variable or commit secrets.
4. Redeploy and create a new room. Existing Blob room data is not migrated; old game rooms were temporary. Production will not silently fall back to isolated server memory or the paused Blob store.
5. Play a full round on two devices, check reconnect, and monitor Vercel and Upstash usage. Do not enable paid plans or add a payment method.

A private Redis record stores each active room. Atomic conditional writes protect concurrent moves. Closing rooms deletes their keys; Redis automatically expires abandoned records after at most 30 minutes idle or six hours total. Existing four-second snapshots reduce authoritative Redis reads. Repeated network failures back off automatically.

Upstash Free currently includes 250 MB storage, 500,000 commands per month and 10 GB bandwidth. Lua scripts can count as multiple commands. Vercel Hobby has independent limits. All free plans have caps; see [Upstash pricing](https://upstash.com/pricing/redis) and [Vercel Hobby](https://vercel.com/docs/plans/hobby). Keep eviction disabled and do not add a payment method.

## Switch storage without changing source code

In Vercel Production Environment Variables, set `ROOM_STORAGE_PROVIDER` to `redis` (default), or `blob` once your Blob account is available again and its private credentials are configured. Then redeploy. Existing active rooms do not migrate between providers, so end active rooms first and start new rooms after switching. Changing Redis credentials for a replacement Redis database also requires only environment-variable changes and redeployment. Other, unsupported providers require an adapter once; there is no unsafe automatic fallback or public in-memory production mode.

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
    storage/              In-memory development and private Redis and Blob production adapters
tests/                     Unit/integration tests and optional browser smoke test
scripts/                   Legacy Blob diagnostic (not used by Redis)
docs/                      Requirements and test report
```

The UI does not decide gameplay. The pure engine validates and resolves each move on the server, and only a player's own secret is included in that player's response during play. Once a round ends, all participants see the approved round reveal of everyone’s last held secret; the next round resets it. The current-round Story summarizes public cuts and refills with a Safe Cut Champion and quick Play Again link. Each phase/round is versioned, and the production adapter uses atomic Redis compare-and-set writes to prevent overlapping requests from making two cuts. The client ignores old revisions. Hosting is an administrative capability, not permission to read other players' secrets.

## Player instructions

The full How to Play guide is available from the navigation, the home page, and the in-room Rules link (opens a new tab). It covers the game flow, the reverse elimination rule, duplicate secrets, replacements and refills, timers, winning, reconnecting and room privacy. The guide supports English and right-to-left Urdu.

## Settings and current defaults

The host selects numbers, alphabets or mixed symbols, initial board size, turn duration and secret-pick duration before every round. Defaults and limits are centralized in `src/features/game/engine/config.js` (2–20 active players (host selects capacity), 8 waiting spectators, 10–90 second pick timer and 10–200 second turn timer, 20 initial symbols). These are editable recommended defaults, not hard-coded product commitments. The board adds fresh symbols when a replacement-pick phase has too few choices. No crossed-out symbol returns in the same round.

On network interruption the game reconnects using a temporary browser-session credential. Turn timeout performs an Auto Cut. A host interruption pauses then transfers control if another connected participant is present. Closing a tab is treated as disconnect; the explicit Leave button forfeits the active round. Light/dark mode and preferred name are browser-local. Poppins typography is bundled locally (no external font requests); other scripts use standard browser fallbacks.

## Test status

See [docs/TEST_REPORT.md](docs/TEST_REPORT.md). The Redis migration is validated with automated adapter tests using a mocked REST transport, the existing game/service tests, and a production build. The actual Upstash-connected Vercel deployment requires a fresh two-device live round before it is considered verified.

## License and credit

Game concept and original creator: Muhammad Bilal. Source is delivered for his project; no external game assets or copied game source are used.
