const hues = [210,15,144,278,44,185,330,95,242,62,165,300,25,125,195,258,345,76,220,155,112,285,51,174,7,315,203,85];
export function playerColor(player) {
  return { '--player-hue': hues[(player?.colorSlot ?? 0)%hues.length] };
}
