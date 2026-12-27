# Ubunbun V66

A retro 3D arcade soccer game inspired by late-90s broadcast football games. Pick a side, set the difficulty, and play a short 11-a-side match in the browser.

## Play

```bash
npm install
npm run dev
```

Then open the local URL shown in the terminal. New visitors enter a player name, and the shared playtime leaderboard ranks everyone by minutes spent in the app. The Leaderboard modal also shows a personal local match-record strip (W-D-L, goals for/against, cups and leagues won, and current streak) stored in the browser.

ONLINE MULTIPLAYER: from the Title Screen or Match Setup, choose ONLINE MULTIPLAYER, create a room, and share the invite link (`/?room=CODE`). A friend opens the link, joins as Away, and plays in real time with their own keybindings. Rooms stay in server memory with automatic cleanup; no extra database tables are used. When the host kicks off, both screens play a synced 1.8s `3 · 2 · 1 · KICK OFF!` countdown. Lobby and Full Time include Quick-Reaction Pills (`GG!`, `NICE GOAL!`, `CLOSE!`, `REMATCH?`) and keys `1–4` that broadcast a floating toast to both players. On the Online Full-Time screen, REMATCH marks HOST READY / GUEST READY; when both friends are ready the same room starts a fresh match, with optional SWAP SIDES, without creating a new room or re-sharing the link.

## Controls

- Move: Arrow keys
- Short pass / press / standing tackle: S
- Shoot / clear: D (hold to charge the PES 6 green-gold-orange-red power gauge). Releasing inside the ~65%–82% sweet spot shows `TIMED!` / `SWEET SPOT!` and adds a small accuracy and top-corner curl bonus
- Lob / cross / slide tackle: A (hold to charge)
- Driven Cross: double-tap A within 260ms from the flanks for a waist-high bending delivery (`DRIVEN CROSS!`)
- Low Ground Cutback: triple-tap A within 340ms from the flanks for a fizzing ball along the turf toward the penalty spot (`LOW CUTBACK!`)
- Driven cross shortcut: C + A from the flanks
- First touch: a well-oriented reception cushions the ball about 0.5–0.9m into the next stride; awkward high-speed or off-angle traps sit heavier. Hold W Sprint and a direction to knock the ball about 1.4m into stride
- Diving header: D on a waist-to-chest cross inside the box
- Overhead bicycle kick: D on a high cross near or behind the shoulder inside the box
- Through ball: Q (hold to charge)
- Lobbed through ball: hold E and press Q (`E+Q LOB THROUGH`)
- Early cross: hold E and press A from the deeper flanks (`E+A EARLY CROSS`)
- Manual GK Rush: hold Y / Tab while defending (Gamepad Y / Triangle). Release to send the keeper back to the positional arc. Within about 2.2m the keeper dives at the carrier's feet to smother. CPU keepers also rush 1v1 breakaways inside the box.
- Offside Trap: 4 while defending (2.5s synchronized back-line step-up, `OFFSIDE TRAP!` toast)
- Live tactics: 1 Counter Attack, 2 Wing Play, 3 All-Out Attack (press again to toggle off). Replay cameras 1/2/3 still apply only during replay
- Close control: hold C or Ctrl
- Ball shielding: hold C or R2 while stationary, jogging, or receiving under pressure with a defender within about 2.2m. The carrier plants hips and back against the trailing defender, holds the ball up, and teammates make overlapping runs
- One-touch dummy: hold W Sprint with a neutral stick as a ground pass arrives to let the ball roll through the stride into space behind the marker
- Finesse shot: hold C + D for a placed curl toward the far post
- Chip shot: hold Q (or E) and press D (`Q+D CHIP` / `E+D CHIP`) to loft a high-arcing chip with backspin over a rushing keeper
- Second-man press: hold C or Q while defending
- Marseille Roulette: hold E and press C while dribbling (`E+C`), or double-tap E. A 360° pirouette with alternating sole-drag footwork, lateral ball separation, dust puff, and a `ROULETTE!` pill
- Body Feint / Shoulder Drop: double-tap Shift (or W) while dribbling without sprinting. Sharp torso tilt, plant-foot step, and an outside-foot burst that unbalances a nearby marker
- Sprint Knock-On: double-tap W while sprinting with the ball to knock it about 3.4m ahead and burst forward
- Backheel Pass: S to a nearby trailing teammate more than about 125° behind facing for a PES 6 backheel flick
- Rabona Cross / Shot: TEC 8+ attacker, A cross or C+D finesse from a weak-foot cutback near the box
- Step-Over / Scissors Feint: double-tap C while dribbling
- Switch player / feint: E
- One-two wall pass: hold E and press S (`E+S ONE-TWO`). The passer sprints into space for about 3 seconds under a gold chevron, with a `1-2 RUN` HUD pill, ready for a Q through ball or S return pass
- Sprint: W or Shift
- Fake shot: press D or A, then S within about 240ms. Nearby defenders bite the wrong way for about 0.45s.
- Super Cancel: hold W + C or W + Shift (or press X) to cancel a power bar or one-touch pre-input and take free positioning off the pass-reception rails
- Instant Replay: R, or Pause → INSTANT REPLAY (skip with Enter / Esc / R)
- Goal Replay cameras: 1 BROADCAST, 2 BEHIND GOAL, 3 PITCHSIDE. Space toggles 0.35× slow-motion
- Pause: P or Esc
- Mute SFX: M
- Music / SFX: Title and Pause MUSIC / SFX toggles
- Mentality: [ or - more defensive, ] or = more attacking. Five PES 6 levels from ULTRA DEFENSIVE to ALL-OUT ATTACK
- Volley: D on a dropping ball at waist-to-knee height
- Keeper with the ball: S rolls to a defender or fullback, Q throws overarm to a sprinting winger or midfielder, A or D drop-kicks a punt scaled by the power bar. The keeper can move inside the box. CPU keepers distribute within 1.5–2.2 seconds, and a 6-second safety timer auto-releases a human keeper
- First-time one-touch: press S, Q, A, or D up to about 0.35s before a pass or cross arrives to queue a first-time pass, volley, or strike
- Live camera: V cycles WIDE → NORMAL LONG → DYNAMIC during a match
- Penalty kick: Arrows aim, hold D to fill the green-yellow-red power gauge. Hold C and press D for a Panenka chip down the middle
- Corner kick: Arrows aim, A or D to whip the cross, hold and steer for in-swing / out-swing curl. Tab cycles the top 3 set-piece takers. E cycles SHORT CORNER / NEAR POST / PENALTY SPOT / FAR POST, with a translucent landing ring in the box. S plays the short corner when that routine is called
- Defensive wall jump: when defending a direct free kick, tap or hold A or S as the taker strikes to jump the wall. A jumping wall blocks curled shots over the top and leaves space underneath for a low driven free kick
- Throw-in: Arrows aim, S short throw, A long throw
- Direct free kick: Arrows aim, D shoot, Left/Right curl, Up dip / Down loft. Tab cycles the top 3 set-piece takers
- Quick free kick: on a midfield foul farther than about 35m from goal, S plays an instant ground pass from the broadcast camera
- Free Training: Title screen FREE TRAINING. T or Space resets the ball, F toggles a dummy wall for free-kick practice

Match Setup and Pause include a CONTROLS screen. Click an action, press a key to rebind it, and use Reset Defaults to restore this layout. Custom keys are saved in the browser.

A gamepad works too: left stick or D-pad to move, A to pass or press, X to shoot, B to lob/cross/slide, Y for a through ball or, while defending, hold Y to rush the keeper, RB to sprint, LB to switch/feint/one-two, RT for finesse or second-man press, Start to pause. A GAMEPAD CONNECTED toast appears when a controller is detected.

2P VERSUS: Player 1 uses the standard keyboard or Gamepad 0 on the Home side. Player 2 uses Gamepad 1 or I/J/K/L move, N pass, M shoot, comma lob, U through, O sprint, and H switch/feint.

ONLINE MULTIPLAYER: each player uses their own normal single-player keys on their own computer. The host runs the match simulation; the guest streams inputs and renders interpolated snapshots. The lobby shows the room code, invite link, COPY INVITE LINK, team/kit/formation pickers, live ping, and ONLINE · WS or ONLINE · SSE.

## Match flow

Title screen, team select, match setup, a skippable 2.5s PS2 broadcast stadium sweep over both XIs lined up on the pitch with a lower-third chyron for stadium, time of day, and weather, 3D match, a PS2 HALF TIME broadcast stats screen with 2ND HALF KICKOFF / SUBSTITUTIONS / FORMATION, then full-time stats with rematch or team select. Press any key or click to skip the intro. At 45:00 and 90:00 a white-on-green +1/+2/+3 stoppage-time pill appears under the clock, and play continues until added time expires and the ball leaves the attacking danger zone. A draw can go to a penalty shootout, and the title screen or Match Setup can launch a shootout directly.

Match Setup includes MODE: 1P vs CPU, 2P VS, or ONLINE, STADIUM: SAN SIRO, MARACANA, or OLD TRAFFORD, STADIUM TIME: DAY, DUSK, or NIGHT, MATCH ATMOSPHERE: DAY, DUSK, NIGHT, or RAIN, EXTRA TIME: ON or OFF, and a 5-star PES 6 DIFFICULTY selector from BEGINNER ★☆☆☆☆ through TOP PLAYER ★★★★★ (saved in the browser, default REGULAR ★★★☆☆). Higher tiers pass faster, play more one-touch balls, press and intercept sooner, dive quicker in goal, and shoot more accurately. Dusk matches use a warm golden-hour sunset sky, longer angled shadows, and gently lit floodlights. Night matches use a deep stadium sky, warm corner floodlight beams, and crisp player rim highlights. URL shortcuts `?weather=day`, `?weather=dusk`, `?weather=night`, and `?weather=rain` jump straight into that atmosphere. Pitch-side ad-boards stay flush to the touchline and crossfade to the next retro advert about every 12 seconds. Each Home and Away card has a compact HOME / AWAY kit toggle with a four-stripe swatch of the active shirt, trim, shorts, and socks. If the two primary kits sit too close in color, the Away side automatically switches to its alternate kit. All three stadiums keep the near touchline open. Extra Time plays ET 1st (90'–105') and ET 2nd (105'–120') when a match is level at 90:00, then a Penalty Shootout if it is still tied after 120'. International Cup knockout matches default Extra Time to ON.

INTERNATIONAL CUP is an 8-team knockout drawn from 12 nations: pick a side, play the quarter-final, semi-final, and final, with the other ties simulated between rounds.

LEAGUE is a 4-team round-robin mini-league. Pick a nation, play three matchdays, and watch the PES 6 blue-and-gold table update after each round. CPU vs CPU fixtures simulate automatically. In-progress leagues save in the browser. A drawn cup match goes to Extra Time when Extra Time is on, then penalties if still level. Winning the International Cup Final, or finishing 1st in League Mode, plays a 3D Trophy Lift Ceremony on the center circle: the captain hoists a gold cup, teammates jump and clap in a semicircle, gold and team-colored confetti falls, and a CHAMPIONS letterbox stays up until Enter, Space, or Esc continues to the summary. Cups won are saved in the browser.

Match Setup includes WEATHER: CLEAR or RAIN. Rain darkens the turf into a damp, saturated grass tint with a wet reflective sheen, crisp diagonal PS2 rain streaks, pitch splash rings, and water splash particles on ball bounces, low passes, and slide tackles. Ground passes and skimming shots skip faster off the wet surface, and slide tackles glide a little farther.

Match Setup shows compact PES 6 ATT / DEF / SPD / TEC bars under the selected Home and Away nations so you can compare all 12 sides at a glance.

Match Setup and Pause include CAMERA: WIDE (near-touchline broadcast), NORMAL LONG (closer classic framing), or DYNAMIC (slight pan toward the attacking goal). During a match, V cycles those three cameras on the fly and shows a small CAM toast. All three keep the near touchline clear.

Pause and Half Time open SUBSTITUTIONS. Each nation has a 5-man bench (GK, DF, MF, WF, CF). You can make up to 3 substitutions per match; incoming players arrive with 100% stamina and jog on from the far-touchline dugout. After play resumes, a PS2 SUBSTITUTION lower-third shows red ▼ OUT and green ▲ IN for about 3.5 seconds.

Press Shoot or Lob, then Pass within about 240ms, to cancel into a fake-shot cut that wrong-foots nearby defenders. Super Cancel (X) breaks a locked pass-chase or auto-run so you can move freely.

Half Time and Full Time list each team's goal scorers under the scoreline, with penalty `(P)` and stoppage-time minutes such as `90+2'`. Full Time adds WATCH GOAL REPLAYS when at least one goal was scored; Enter, Space, or Esc skips the reel.

Full Time shows MAN OF THE MATCH with a 5.0–9.5 rating from goals, assists, shots on target, completed passes, saves, and tackles, plus a gold ★ MOM badge on the ratings row, a MAN OF THE MATCH: #10 NAME (8.5) callout, a 2D shot map, and top player match ratings.

On-demand Instant Replay keeps the last four seconds of play. Press R, or choose INSTANT REPLAY from Pause, to watch the last action in letterboxed slow motion. Goal Replays and the Full-Time WATCH HIGHLIGHTS reel let you switch 1 BROADCAST, 2 BEHIND GOAL, and 3 PITCHSIDE cameras, toggle 0.35× slow-motion with Space, and show a PS2 VCR corner badge plus a PES 6-style telemetry badge under REPLAY with the shot speed in km/h and distance from goal, plus HEADER, VOLLEY, BICYCLE, or PENALTY when those finishes apply. CAM 2 BEHIND GOAL sits on a high crane about 5.4m up and farther behind the goal so the crossbar and stanchion bars stay out of the middle of the replay frame, with a slightly more transparent net so the strike, keeper, and ripple stay clear.

A retro 3D Stadium Jumbotron sits above the far-side main stand roof and shows team abbreviations, the live score, and the match clock. When a goal is scored it flashes a gold GOAL! banner during play, corners, and replays. Night and evening matches light the four corner floodlights with subtle volumetric beams toward the pitch. The far stand keeps a single centered Jumbotron. Two assistant referees patrol the far touchline and raise a yellow-orange flag for offside, corners, and throw-ins. Direct free kicks paint a vanishing white foam arc and a 9.15m wall line that fade over about 8 seconds after the kick. Goals bulge the white net with a damped spring-wave ripple from the impact point that settles in about 0.75s. End-line ad-boards sit farther behind each goal so the billowing net stays cleanly in front. Slide tackles and knee slides leave narrow, translucent olive-brown boot-stud scuffs on the turf.

A forward pass can catch a runner offside. When that player touches the ball, the referee flags OFFSIDE, play freeze-frames for about 2 seconds (skippable with any key or click), a cyan-and-gold 3D broadcast line sits on the turf at the second-last defender with a shaded offside zone, and a PS2 OFFSIDE chyron shows the player and margin. The defending team then restarts with an indirect free kick. Throw-ins, corners, and goal kicks stay exempt.

When the ball crosses the end-line off a defender, play stops for a CORNER KICK. The camera drops behind the flag, a gold aiming arrow sits on the turf, a dotted curl-aim arc shows bend and loft as you apply spin, and A or D fills the power gauge to whip a curling cross into a packed box. The same dotted trajectory appears on a human direct free kick and disappears on the strike. When the ball crosses a touchline, the nearest player takes a THROW-IN with the ball overhead, a teammate shows nearby, S plays a short throw, and A launches a long throw.

Each player starts the match with a PES 6 condition arrow: red ↑ Peak, orange ↗ Good, green → Normal, blue ↘ Poor, or purple ↓ Slump. The arrows appear on the pre-match lineup, substitutions screen, and HUD name plate, and they nudge pace, shot power, and stamina recovery by ±6% / ±3%.

Pause, Half Time, and Full Time show comparison bars for Possession %, Shots (On Target), Pass Completion %, Tackles, Corners, and Offsides. A 0 vs 0 row stays a muted empty split instead of filling as a 100% Away bar. The referee uses a sharp single whistle for kickoff and fouls, a double whistle at half time, and a triple whistle at full time. A direct free kick in shooting range uses the PES 6 behind-the-taker camera, a 3–4 man wall, and Magnus curl/dip. The defending side can jump the wall with A or S as the taker strikes. The set-piece HUD shows the current taker's name, number, and PWR / CURL, and Tab cycles the team's top 3 specialists. A second yellow card, or a reckless slide from behind on a clear breakaway, is a RED CARD: the player leaves the pitch and the remaining ten rebalance. FREE TRAINING puts your attackers against a live diving keeper.

Broadcast banners mark CORNER KICK, THROW-IN, GOAL KICK, CLOSE!, and HAT-TRICK!.

Match Setup and Pause let you pick a formation: 4-4-2, 4-3-3, 3-5-2, or 4-2-3-1. A PES 6-style FORMATION VIEW pitch shows all 11 dots, position labels, and condition arrows, and the dots slide when you switch shape. Substitutions keep a compact preview of the same diagram. Attack/Defense mentality has five levels, shown as pips beside the team badge: deep blue Ultra-Defensive, cyan Defensive, neutral Balanced, amber Attacking, and red All-Out Attack. Higher mentality pushes the defensive line forward and sends fullbacks on overlapping runs; Level 5 can send a tall center-back into the box on late corners. Lower mentality drops into a compact deep block.

A minor foul against an attacking player who still has the ball, or whose teammate can collect it in the attacking zone, triggers a 2.5-second ADVANTAGE · PLAY ON window. If the fouled team keeps the ball or shoots, play continues. If they lose possession, the referee pulls play back for the free kick and any delayed yellow card.

Title, Match Setup, League Table, and Cup Bracket play a warm PS2-style menu groove after the first click or key. The groove fades out at kickoff. MUSIC and SFX toggle separately and stay saved in the browser.

Crosses and corners trigger aerial headers in the box. Keepers dive for corner shots, parry hard efforts, and catch comfortable ones. High corner drives, finesse curlers, and knuckleballs can draw an outstretched one-handed fingertip save that tips the ball over the bar or around the post, with a FINGERTIP SAVE! banner, a distinct TIPPED OVER! or CORNER KICK sub-caption, a pill, and commentary.

Sprint, burst dribbles, and slide tackles drain stamina. Jogging and standing recover it. Below 25% stamina, top sprint speed drops, stride and recovery feel heavier, full-sprint passes and shots scatter more, and after 65' the bottom player plate shows a pulsing amber SUB badge.

When a side is trailing by one goal at 88' or in stoppage time and wins an attacking corner, their goalkeeper sprints into the opponent box to contest the header, with a KEEPER COMES UP! chyron, then sprints back if the ball is cleared.

While charging a lobbed through ball (E+Q) or an early cross (E+A from the deep flanks), a translucent ground target ring marks the intended runner's projected landing spot and disappears on release.

Live tactics show a single compact strategy pill beside the user's mentality pips. ONLINE · WS shows a 3-bar connection-quality indicator next to the live ping, and copying the lobby invite link shows a LINK COPIED! toast.

Fouls inside the box award a penalty kick with the classic behind-the-taker camera. Hold C and press D for a slow Panenka chip down the middle over a diving keeper. Bicycle kicks and diving headers use one broadcast banner. National kits use distinct patterns, including Argentina stripes, Brazil green trim, and Germany's chest band. Crowd noise swells in the final third and on 1v1 breakaways, woodwork hits clang off the posts and crossbar, and broadcast commentary subtitles mark saves, woodwork, one-twos, lobbed through balls, goals, and red cards. Pause can toggle COMMENTARY ON/OFF.

Goals trigger a celebration before the replay: the scorer sprints toward the nearest corner flag, drops into a knee-slide or airplane celebration, and 2–3 teammates sprint in to huddle under a low-angle PES 6 broadcast camera. Camera flashbulbs pop across the stands behind the goal and the crowd bounces in a vertical wave, especially crisp in Evening/Night and San Siro matches. Corner flags flutter in the wind, and PES-style dugouts with seated substitutes and a standing coach sit on the far touchline. The near touchline stays open.

Every 30 match minutes (`30'`, `60'`), or after a goal kick or stoppage when no other banner is active, a PS2 blue-and-gold mid-match stats lower-third slides in for about 3.5 seconds with possession and shots on target.

Bicycle kicks and diving headers keep a rigid local-space leg hierarchy (`hipGroup → thighMesh + kneeGroup → shinMesh + sockMesh + bootMesh`) so both boots stay locked to the ankles through inverted kicks.

V45 adds a first-class AI vs AI (CPU vs CPU) spectator mode from the title menu or `?mode=cpu_vs_cpu`, with both sides playing at Top Player intensity. Close-up footballers now use an athletic V-taper torso, blended deltoid shoulders, oval PS2 heads with two-eye faces, and varied hair. Off-balance 120° passes carry a 12°–16° body-orientation penalty, keepers catch routine central shots and parry hard corner drives, and telemetry writes `v45_physics_telemetry.json`.

V46 replaces stacked cylinder and sphere body parts with a welded, smooth-shaded, skeleton-rigged PS2 footballer (`THREE.SkinnedMesh` + `THREE.Skeleton`) in the PES 6 polygon budget. Shorts flow into the thighs, joints bend without floating caps, and the sculpted head carries a verified forward-facing face map with seated hair. CPU vs CPU callouts sit cleanly below the spectator bar, and Top Player AI attacks with sharper final-third through balls, wing cutbacks, and box finishes. Telemetry writes `v46_physics_telemetry.json`.

V47 polishes the welded 31-bone footballer for close-up play: compact 0.26m boots with locked toe weights, a draped shorts-to-thigh hem, a welded neck and smooth shoulder caps, PS2 almond-eye faces, and thicker crown hair. Driven power shots dip with topspin Magnus while finesse strikes whip laterally, and stride phase stays locked to ground speed so boots plant without skating. Telemetry writes `v47_physics_telemetry.json`.

V48 seals the welded neck-to-jaw join, seats a flush mid-2000s short-crop hair cap, and adds PS2 collar contrast, chest fold shading, and close-up facial features. Pitch turf gains mowed grain, six-yard wear, crisp lines, and floodlight sheen, while goal nets ripple on impact and the stands read denser with layered banners. Receptions cushion 0.5–0.9m into stride when the receiver is set, heavier off-angle traps stay contestable, shoulder barges carry a brief hip-bump recovery, slides spray turf, and fingertip saves push wide shots around the post. Telemetry writes `v48_physics_telemetry.json`.

V49 shortens the welded neck, widens the athletic jaw, brings the short-crop hairline forward, shades PS2 eye sockets, slopes the deltoids into the sleeves, and caps both wrists with sculpted fists. Cuts drop the hips, driven shots plant and twist through, duel stumbles take recovery steps, close-control micro-touches stay inside 0.36m, and lofted through-balls check on the bounce with backspin. Telemetry writes `v49_physics_telemetry.json`.

V50 smooths the athletic oval face and cheekbones, rounds the deltoid-to-sleeve curve, and seals both fists to the forearms. Kits pick up directional fold shading, collar contrast, and multi-layer boot contact shadows. One-touch volleys, jumping headers, sprint-to-stop braking lean, and fingertip keeper dives read more like PES 6. Super Cancel is W+Shift or W+C, sweet-spot volleys leave at 30–36 m/s, and stamina below 30% trims sprint pace to about 0.88–0.92×. Telemetry writes `v50_physics_telemetry.json`.

V51 clamps the last shoulder-seam nubs, drapes the shorts hem into the thigh, and sculpts an athletic calf and shin-pad sock contour. Kits pick up a warm PS2 floodlight rim and jersey sheen, corner flags flutter gently, goal stanchions read cleaner, and floodlight towers glow on the broadcast camera. Animation states crossfade with damped joint blending and arm counter-swing on sharp cuts, while Wide camera lead-pans ahead of counters and driven through-balls without losing the bottom touchline. Telemetry writes `v51_physics_telemetry.json`.

V52 keeps the V51 close-up mesh polish and adds squad variety: deterministic PS2 hairstyles, ear and nose-bridge shading, V-neck or crew collar trim, front-shorts numbers, and a captain's armband. Stadiums gain a far-side upper-tier roof overhang with a sideline shadow edge and four tall corner floodlight towers with warm glowing panels. Keepers rush 1v1 breakaways and parry edge shots into live rebounds, Q+D chips clear a rushing keeper with backspin, and E+S 1-2 wall passes burst the passer into space. Telemetry writes `v52_physics_telemetry.json`.

V53 keeps every V52 close-up model and stadium win and upgrades action animation: dedicated Marseille Roulette and Body Feint poses, a full-extension slide tackle with green/brown turf spray and chalk-dust puffs, a horizontal keeper fingertip dive with roll recovery, and knee-slide or fist-pump celebrations. Playable skill bursts unbalance nearby markers, corners and free kicks swing with stronger Magnus curve, knuckleballs dip late, and the referee plays a 3-second yellow ADVANTAGE when the fouled side keeps a promising attack. Telemetry writes `v53_physics_telemetry.json`.

V54 keeps every V53 close-up model, animation, and stadium win and adds broadcast atmosphere: Day / Dusk / Night / Rain selection, night floodlight beams with player rim highlights, wet-pitch rain streaks and reflective turf, a compact CPU vs CPU control strip that leaves the Jumbotron scoreboard clear, a PES 6 goal-scorer lower-third, and a REPLAY bug. Wet turf makes low driven passes skip faster, Sprint with a neutral stick dummies a ground pass through the stride, and C / R2 hold-up play shields the ball with the back to goal. Telemetry writes `v54_physics_telemetry.json`.

V55 pulls the Wide broadcast camera closer so the pitch fills the frame and players read at PES 6 scale, damps pan/zoom so possession switches no longer snap, recolors daytime turf to olive-green with soft mowing stripes, and re-proportions the welded footballer with broader shoulders, a distinct neck, and a sculpted jaw/ears silhouette. Stride phase locks to ground displacement, defenders drop into a low jockey stance, turn rates stay in a PES 6 band, the ball rolls ahead of the dribbler between touches, and CPU sides carry, shield, and vary pass weight instead of ping-ponging every 26 frames. Telemetry writes `v55_physics_telemetry.json`.

V56 locks the live Wide camera on a PES 6 broadcast pitch angle so far-side play no longer fills the top of the frame with stands, lifts daytime turf to cooler olive-green with finer blade grain, rounds the welded footballer head, sleeves, and shorts-to-thigh drape, and sends CPU attacks forward with driven passes, aerial switches, wing crosses, and shots inside 26m. Telemetry writes `v56_physics_telemetry.json`.

V57 rebuilds the welded footballer on a relaxed A-pose bind so idle and running arms no longer pinch into shoulder spikes, sculpts a PS2 jaw, nose, ears, and seated hair cap, tightens the Wide camera so players read at PES 6 scale without a throw-in cutaway, and lets genuine top-ability CPU sides carry into the final third and shoot inside 25m when the lane to goal is clear. Goal celebrations and replays stay in CPU vs CPU. Telemetry writes `v57_physics_telemetry.json`.

V58 pulls the Wide camera back to PES 6 player scale while keeping the ball and a full midfield in frame, restores mowing-stripe contrast, rebuilds the deltoid-to-sleeve join so shoulders stay round in idle and run, seats boots on the foot bones so turf streaks disappear, and returns CPU vs CPU to short passing combinations with genuine shots. Telemetry writes `v58_physics_telemetry.json`.

V59 slopes the traps into rounded deltoids and loose PES 6 sleeves, sculpts a PS2 oval head with brow, nose, jaw, ears, and a seated hair volume, restores 1–2s CPU possession with tighter dribbling, adds wing crosses, lofted switches, chipped through-balls, and rising shots, and tightens Wide framing so players read near 10.5% of frame height with subtler mowing stripes and a fuller midfield. Telemetry writes `v59_physics_telemetry.json`.

V60 fixes the goalkeeper claim stall by starting a hold on every catch or loose-ball pickup and forcing a punt, throw, or roll within 1.5–2.2 seconds, while attackers mark outlets instead of farming tackles in the box. CPU sides keep genuine 1–2s passing, open-play shots, and aerial punts or crosses. Turf returns to PES 6 olive hue with subtler mowing stripes, and the welded footballer keeps V59’s sloped shoulders with a shorter neck, fuller head, and clearer PS2 facial features. Telemetry writes `v60_physics_telemetry.json`.

V61 sculpts a PS2 oval head with brow, nose, jaw, ears, and a high-contrast painted face, shortens and thickens the neck into broader traps, rounds the deltoids into loose short sleeves, and seats a hair cap with a real hairline and sideburns so close-ups show the face. Wide camera pitch and Z lock the top edge on the pitch, midfield shape stays compact enough for 7–10 players in frame, and CPU sides combine 10–14 passes per 22s before aiming open-play shots at the corners. Goalkeeper hold remains capped at 2.2s. Telemetry writes `v61_physics_telemetry.json`.

V62 stands the welded head upright with a natural oval cranium, remaps the painted face so eyes sit near mid-head and the mouth stays in the lower third, seats the hair cap on the scalp with no floating slit, slopes the deltoids into athletic sleeves, and clears boot smears from the turf. Wide framing keeps the ball on screen through clearances and shots while the open-play top edge stays on the pitch. Midfield lines stay compact enough for 9–11 players in the Wide frame, and CPU sides trade short combination passes into genuine box chances. Telemetry writes `v62_physics_telemetry.json`.

V63 builds a dedicated upright PS2 head, cylindrical neck, and collared jersey instead of pinching the cranium out of the torso lathe, seats short hair flush on the scalp, fills the arms into an athletic run swing, and lifts boot soles so white turf smears disappear. CPU sides hold 8–16 m passing lanes, keep backheels rare, and push progressive passes, through-balls, wing switches, and box runs into genuine shots. Wide framing keeps the V62 pitch lock. Telemetry writes `v63_physics_telemetry.json`.

V64 locks every welded vertex to the correct side of the rig so shoulders stay round and running strides no longer stretch a ski-bar between the boots, paints a soft PS2 face without cartoon outlines, and lets CPU carriers shield and burst through midfield so wingers and strikers can run behind the back line for through-balls, switches, and genuine shots. Wide framing keeps the V63 pitch lock. Telemetry writes `v64_physics_telemetry.json`.

V65 restores a rock-solid Wide camera that keeps the ball on screen through far-flank and byline runs without whipping, sends wingers into a lofted cross or low cutback within about a second of reaching the attacking corner, and paints a readable PS2 close-up with clear eyes, brows, nose, and lips, smoother sleeve joins, rounded mitten hands, and dark planted boots. Telemetry writes `v65_physics_telemetry.json`.

V66 rebuilds the close-up footballer with a taller PS2 oval head, tapered jaw, seated hairline, sloped athletic shoulders, and rectangular block hands, stands both sides upright in idle, clamps the Wide camera so far-flank play keeps the top edge on the pitch, softens mowing-stripe contrast toward PES 6, and stops CPU sides from clearing in midfield so attacks progress into genuine shots. Telemetry writes `v66_physics_telemetry.json`.
