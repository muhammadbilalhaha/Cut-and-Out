// Tournament scoring is independent of the ordinary lifetime room win counter.
export const MIN_TOURNAMENT_ROUNDS = 2;
export const MAX_TOURNAMENT_ROUNDS = 20;

export function newTournament(rounds) {
  if (rounds == null) return null;
  if (!['number', 'string'].includes(typeof rounds) || !Number.isInteger(Number(rounds)) || Number(rounds) < MIN_TOURNAMENT_ROUNDS || Number(rounds) > MAX_TOURNAMENT_ROUNDS) {
    throw new Error(`Choose between ${MIN_TOURNAMENT_ROUNDS} and ${MAX_TOURNAMENT_ROUNDS} tournament rounds.`);
  }
  return { totalRounds: Number(rounds), roster: null, results: [] };
}

export function tournamentComplete(tournament) {
  return Boolean(tournament && tournament.results.length >= tournament.totalRounds);
}

export function tournamentPlayers(state, players) {
  const roster = state.tournament?.roster;
  if (!roster) return players;
  const members = new Set(roster.map(p => p.id));
  return players.filter(p => members.has(p.id));
}

export function lockTournamentRoster(tournament, players) {
  if (tournament && !tournament.roster) tournament.roster = players.map(({ id, name }) => ({ id, name }));
}

export function recordTournamentResult(tournament, round, winnerId) {
  if (!tournament || tournamentComplete(tournament) || tournament.results.some(result => result.round === round)) return;
  tournament.results.push({ round, winnerId: winnerId && tournament.roster?.some(p => p.id === winnerId) ? winnerId : null });
}

export function tournamentView(state) {
  const tournament = state.tournament;
  if (!tournament) return null;
  const { totalRounds, roster, results } = tournament;
  const members = roster ?? [];
  const scores = members.map(({ id, name }) => ({ id, name,
    wins: results.filter(result => result.winnerId === id).length,
    withdrawn: !state.players.some(p => p.id === id && p.status !== 'left'),
  })).sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name));
  const complete = tournamentComplete(tournament);
  const endedEarly = !complete && roster !== null && scores.filter(p => !p.withdrawn).length < 2;
  const championIds = complete && scores[0]?.wins > 0
    ? scores.filter(p => p.wins === scores[0].wins).map(p => p.id) : [];
  return { totalRounds, completedRounds: results.length, currentRound: Math.min(totalRounds, results.length + (['turn','picking','repicking'].includes(state.phase) ? 1 : 0)), complete, endedEarly, rosterLocked: roster !== null, scores, championIds };
}
