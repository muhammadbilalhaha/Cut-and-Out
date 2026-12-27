import { CONFIG, validateSettings } from './config.js';
import { tournamentComplete, tournamentPlayers, lockTournamentRoster } from '../../tournament/engine/tournament.js';
import { addSymbols, refillFor } from './board.js';
import { shuffle, random } from './random.js';
import { assertHost, canStart, eligible, activePlayers } from './players.js';
import { nextPhase, advanceTurn, finishIfNeeded, notify } from './turn.js';

export function startRound(state, host, settings, now, rng = random) {
  assertHost(state, host);
  if (!canStart(state)) throw new Error('A round is already active.');
  if (tournamentComplete(state.tournament)) throw new Error('This room’s tournament has ended. Create another tournament to play again.');
  const available = tournamentPlayers(state, eligible(state)).filter(p => now - p.lastSeen <= CONFIG.disconnectMs)
    .sort((a,b) => Number(b.id === host) - Number(a.id === host) || a.joinedAt - b.joinedAt)
    .slice(0, state.playerLimit ?? CONFIG.defaultPlayerLimit);
  if (available.length < CONFIG.minPlayers) throw new Error('At least two connected players are needed.');
  state.settings = validateSettings(state.tournament?.roster ? state.settings : settings, available.length);
  lockTournamentRoster(state.tournament, available);
  state.players = state.players.filter(p => p.status !== 'left');
  const included = new Set(available.map(p => p.id));
  for (const p of state.players) {
    p.status = included.has(p.id) ? 'active' : 'spectator';
    p.lives = p.status === 'active' ? state.settings.lives : 0;
    p.secret = null;
    p.lastSecret = null;
  }
  state.round++;
  state.board = [];
  state.story = [];
  state.lastCut = null;
  state.lastHit = null;
  state.nextSymbol = 0;
  addSymbols(state, state.settings.count, rng);
  state.order = shuffle(available.map(p => p.id), rng);
  state.pending = [...state.order];
  state.turnId = null;
  state.resumeAfterId = null;
  state.winnerId = null;
  state.pause = null;
  nextPhase(state, 'picking', now + state.settings.pickSeconds * 1000);
  notify(state, 'Choose one secret symbol. Do not share it!');
}

export function beginRepick(state, affected, cutterId, now, rng = random) {
  if (finishIfNeeded(state)) return;
  const surviving = activePlayers(state).filter(p => affected.includes(p.id));
  refillFor(state, surviving.length, rng);
  state.pending = surviving.map(p => p.id);
  state.resumeAfterId = cutterId;
  state.turnId = null;
  nextPhase(state, 'repicking', now + state.settings.pickSeconds * 1000);
}

export function completePicking(state, now) {
  if (state.pending.length) return;
  if (finishIfNeeded(state)) return;
  const replacement = state.phase === 'repicking';
  const after = replacement ? state.resumeAfterId : null;
  notify(state, replacement ? 'Replacement secrets chosen. Continue cutting.' : 'All secrets picked. Let the cutting begin!');
  state.resumeAfterId = null;
  advanceTurn(state, after, now);
}
