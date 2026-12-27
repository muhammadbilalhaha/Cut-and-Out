# Approved additions after the requirements baseline

- Reusable, feature-based JavaScript project; short focused files.
- About page credits Muhammad Bilal (محمد بلال), “From Bilal’s Register to the Web”, and the winter-sunshine origin.
- Light and dark themes, saved only in a browser; Poppins typography bundled locally using Latin WOFF2 subsets.
- Post-round reveal: when a round ends, show all round participants' last held secret. The reveal is not included in any public game state while a round is active. After a new round starts, the previous reveal clears. No permanent result history.
- Round Story: show public safe cuts, hits, and board refills after the current round. Safe Cut Champion is a fun statistic only; the actual winner remains the last survivor. Clear the story with each new round. Present Play Again to the host, leading to next-round settings in the same room.
- The original requirements PDF remains a baseline; these later user-approved changes supersede any earlier conflicting requirement.

## Bilingual player instructions
Added a full How to Play guide in English and Urdu, with eight steps, a worked example, reconnect/late-join notes, a home and navigation link, and a new-tab Rules link within the room. No engine rules or hosting dependencies changed.

## Player feedback polish
- Host chooses 2–20 active player capacity at room creation (default 8).
- Secret pick remains 10–90 seconds; turn time is 10–200 seconds.
- Room code and invitation URL copy controls, custom reusable modal, refreshed icon and landing/About styles. English creator credit remains.
- Visible player identity, distinct player colors, ordered upper roster, fixed-width timer, smooth authoritative cut animation and latest cut highlight.
- Own secret starts hidden with Show/Hide. Round-end reveal remains unchanged.
- Leave immediately forfeits; prolonged disconnect (after reconnect grace) forfeits. Single remaining active player wins.
- Clear same-room rematch, simple three-step bilingual guide with advanced details collapsed.

## Dedicated gameplay arena
The live round now switches from the lobby into its own board-first view. Invite URL, room setup and standard site navigation are absent while playing. Compact theme/Rules/Leave/Close controls and the player's identity remain. A scrollable numbered 01–20 turn strip shows current and next players, their stable colors and status; all game rules and privacy remain unchanged.

## Final visual corrections
Removed Now/Next labels and next-player decoration, retaining numbered turn order and current-player highlight. Actions are below the navigation bar and above turn order. Own secret is shown by default with Hide/Show. The animated cut line crosses the exact tile center. Victory star uses a centered SVG. How to Play has a simple sequential list instead of step cards in both languages. No gameplay rules changed.
