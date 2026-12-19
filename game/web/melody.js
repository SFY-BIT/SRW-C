import { registerUnitHooks } from "./unit-hooks.js";
// Fighter-local emitter positions in metres (+Z forward). The wing animation
// unfolds to these same points before collision sampling starts.
export const fingerPort = [-.22, 1.40, .51];
export const spectrumPorts = [
  [0, 1.31, .38],
  [-.74, .91, .38], [.74, .91, .38],
  [-1.24, 1.69, .19], [1.24, 1.69, .19],
];

export function wingCrossRoll(move,frame) {
  const t=Math.max(0,Math.min(1,(frame-move.startup_ticks)/move.active_ticks));
  return Math.PI*2*t*t*(3-2*t);
}

registerUnitHooks("melody",{fingerPort,moveVariants:{
  twinRail:{beamPorts:spectrumPorts.slice(1)},
  prismChord:{fingerPort},
  fullSpectrum:{beamOrigins:spectrumPorts},
}});
