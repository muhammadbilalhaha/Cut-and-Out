// Current-round public events only. No uncut symbols, tokens or persistent match history.
export function recordStory(state, kind, text, playerId = null) {
  state.story ??= [];
  state.story.push({ id: state.story.length + 1, kind, text, playerId });
}
