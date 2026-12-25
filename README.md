# Ubunbun

A retro 3D arcade soccer game inspired by late-90s broadcast football games. Pick a side, set the difficulty, and play a short 11-a-side match in the browser.

## Play

```bash
npm install
npm run dev
```

Then open the local URL shown in the terminal. New visitors enter a player name, and the shared playtime leaderboard ranks everyone by minutes spent in the app.

## Controls

- Move: Arrow keys
- Short pass / press / standing tackle: S
- Shoot / clear: D (hold to charge the power gauge)
- Lob / cross / slide tackle: A (hold to charge)
- Through ball / GK rush: Q (hold to charge)
- Close control: hold C or Ctrl
- Finesse shot: hold C + D
- Switch player / feint / one-two: E, or E + S
- Sprint: W or Shift
- Pause: P or Esc
- Mute: M

Match Setup and Pause include a CONTROLS screen. Click an action, press a key to rebind it, and use Reset Defaults to restore this layout. Custom keys are saved in the browser.

A gamepad works too: left stick to move, A to pass or switch, B to shoot or tackle, X to lob, RB to sprint, Start to pause.

## Match flow

Title screen, team select, match setup, 3D match, half time, then full-time stats with rematch or team select.

Sprint, burst dribbles, and slide tackles drain stamina. Jogging and standing recover it. Below 25% stamina, top sprint speed drops and full-sprint passes and shots scatter more.
