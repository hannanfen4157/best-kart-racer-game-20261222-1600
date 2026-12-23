# Dune Dash Grand Prix — design spec (written before implementation)

Theme: a sun-baked desert canyon circuit at golden hour. Red-rock mesas, saguaro
cacti, scattered boulders and dry scrub surround a dusty asphalt ribbon with
red/white kerbs. Distinct from any pier/prism theme.

Race: 8 karts (you + 7 AI rivals, each a different colour and name) on a starting
grid, 3-2-1-GO countdown, 3 laps. Position is tracked live from unwrapped track
progress; lap counter, current/best lap times, speedometer, item slot and a
minimap are always on the HUD. Crossing the finish after lap 3 shows a results
board with the full classification and your times; R or the button restarts.

Items (glowing crates on the racing line, respawn after a few seconds):
- Turbo Chili: a burst of boost with flame trails.
- Cactus Shield: a spiky bubble that absorbs one spin-out.
- Tumbleweed: dropped behind you; any kart that touches it spins (unless shielded).

Controls: WASD / arrow keys drive, Space or mouse click uses the held item,
P pauses, R restarts, M mutes the little WebAudio engine blips. Mouse also
clicks the on-screen item button and the results restart button.

Tech: static files only, Canvas 2D top-down with a following camera, no network.
The circuit is a closed Catmull-Rom spline sampled into a centerline; karts are
simple bicycle-ish physics (heading, speed, drift grip), off-track sand slows
you, AI karts steer toward a lookahead point on the centerline with per-rival
lane offsets and skill. All randomness comes from a seeded RNG so
?shot=start|play|end&seed=1 stages deterministic scenes by running fixed-step
simulation with an autopilot driver: start = grid under countdown, play =
mid-race with rivals, crates and HUD, end = finished results board.
