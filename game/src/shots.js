// Deterministic staged scenes for screenshots: ?shot=start|play|end&seed=1
// runs the real simulation in fixed steps with an autopilot driver, so each
// screenshot is a genuine render of a reproducible race moment.
import { stepRace } from './world.js';

const DT = 1 / 60;
const IDLE = { steer: 0, throttle: 0, brake: 0, useItem: false };

function run(race, seconds) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) stepRace(race, IDLE, DT, true);
}

export function stageShot(race, shot) {
  if (shot === 'start') {
    // Grid formed, countdown showing 3, nobody has moved yet.
    race.countdown = 2.6;
    return race;
  }
  if (shot === 'play') {
    // Through the countdown and ~19 seconds of racing: the pack is still
    // close, with rivals around, crates ahead and (usually) an item in hand.
    // If the autopilot spent its item, hand it a chili so the slot reads.
    run(race, 4 + 19);
    if (!race.player.item && race.phase === 'racing') race.player.item = 'chili';
    race.message = '';
    race.messageTimer = 0;
    return race;
  }
  if (shot === 'end') {
    // Simulate the whole race until the player crosses the finish, then a
    // couple of seconds of victory cruise behind the results board.
    let guard = 0;
    while (race.phase !== 'finished' && guard < 60 * 240) {
      stepRace(race, IDLE, DT, true);
      guard++;
    }
    run(race, 2.5);
    return race;
  }
  return race;
}
