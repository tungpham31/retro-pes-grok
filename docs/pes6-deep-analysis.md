# PS2 Pro Evolution Soccer 6 (PES 6 / Winning Eleven 10, 2006): Deep Analysis and Iteration Benchmark

**Purpose.** This is the permanent reference and pass/fail rubric for the `retro-pes` cloud agent (`bc-597c2663-18c3-5e5f-9fdc-8b12068eba3e`). After every iteration the agent compares its build against (a) this document and (b) the reference frames in `/workspace/pes6-reference-pack/`.

**Target.** PS2 **Pro Evolution Soccer 6**, the Western release of **World Soccer: Winning Eleven 10** (October 2006). The benchmark is the PS2 version, not the Xbox 360 version. It is not PES 4: PES 4 frames may be in the pack for historical context, but where they differ, PES 6 wins.

**Evidence labels used below**
- **[F]** Measured or observed directly in the collected PS2 footage.
- **[S]** Taken from a written source (official strategy guide sample pages, community control lists, reviews). The source is named.
- **[E]** Engineering estimate or design target derived from [F]/[S]. These are starting values for tuning, not Konami's internal numbers. Tune them by feel against the footage, but keep the listed direction and ordering.

---

## 0. Sources

### 0.1 Local reference material inspected
| Path | What it is | Notes |
|---|---|---|
| `videos/archive/pes6_ps2_pal_longplay_england_wales.mp4` | Internet Archive PS2 PAL longplay, 480x360, 4:3, ~21.5 min | Authentic PS2 capture. Shows the PAL HUD, stadium roof shadows and the celebration/replay flow. Low resolution. |
| `videos/youtube/yt_IrfZkFQvoIU.mp4` | 1920x1080 | Inter Milan (blue/black) v AC Milan; highlights with Konami ad boards. |
| `videos/youtube/yt_ZnJoPUY9KCg.mp4` | 1920x1080 | Brazil v England; includes a zoomed-in camera option. |
| `videos/youtube/yt_wwWZR3lFbL0.mp4`, `yt_wyeHFxdOtjI.mp4`, `yt_U0yskw8egUQ.mp4` | 1920x1080 | Club and international matches; stadium roof shadows, controller-switch HUD overlay. |
| `videos/youtube/yt_MDILRkHWWGk.mp4` | 1920x1080 | Free-kick set piece, low camera behind the taker, wall distance "19M". |
| `videos/youtube/yt_ttEiqAGaf_Y.mp4` | 1920x1080 | Novelty exhibition (unlockable mascot teams) in a night/indoor stadium. Useful only for lighting and stadium structure. |
| `videos/youtube/yt_wMkUfTVErqc.mp4`, `yt_bd0XAdR-x1s.mp4`, `yt_AWFsHUt4zR0.mp4`, `yt_1ousX0BzxjI.mp4` | various | Supporting footage. |
| `candidates/*.png` | 19 full-resolution frames pulled by the frame-extraction worker | Kick-offs, goal-mouth, net, replays, close-up celebrations. |
| `frames/` | empty when checked (Dec 24, 12:26–12:40 PT) | The other worker had not written the curated set yet, and `manifest.md` did not exist yet. |

Frames extracted for this analysis are in `/workspace/pes6-analysis-work/frames/`. The key ones are listed in Appendix A. Copies are also placed in `/workspace/pes6-reference-pack/analysis-frames/` so the agent can find them.

**Caveat on resolution.** Most YouTube files are 1080p upscales of PS2 output. PS2 rendered internally at roughly 640x448 (NTSC) or 640x512 (PAL). The softness, texture blur and mild interlacing shimmer are part of the look. Judge proportions and layout from these frames, not pixel sharpness.

### 0.2 Online sources
1. **Piggyback, *Pro Evolution Soccer 6* official strategy guide, sample pages**: https://www.piggyback.com/en/pes6_e_samplepages/ . Contains the Coaching Manual moves index (PS2/360/PC button tables for defence, goalkeeper, ball control and dribbling), the list of new PES 6 moves, and producer Shingo "Seabass" Takatsuka's notes on gameplay balance.
2. **52pk, "实况足球PES6 完美操作详解" (PES 6 complete controls guide)**: https://games.52pk.com/shtml/20080815/352721.shtml . A full Chinese-language control list covering dribbling, receiving, passing, shooting, Super Cancel, defence, goalkeeper and set pieces, plus an explanation of Super Cancel and "defence radius".
3. **JeuxVideo.com forum, "[Gestes techniques (xbox 360 ou PS2)]"**: https://www.jeuxvideo.com/forums/1-11853-1005777-1-0-1-0-0.htm . Community list of skill moves and secret techniques with PS2 inputs.
4. **Eurogamer, PES 6 review (Kristan Reed)**: https://www.eurogamer.net/r-pes6-x360ps2 . Pace, physicality, shielding, refereeing, slide tackles keeping the ball, animations, "PS2 version looks a bit gritty and even cartoony… animations are still second to none".
5. **Libero Magazine, "The People's Football Game: a PES 6 review"**: https://liberomagazine.wordpress.com/2020/10/25/the-peoples-football-game-a-pro-evolution-soccer-6-review/ . Ball heaviness, fewer fouls, attacking AI, stamina/stats.
6. **Evo-Web, "Why are PES 5 & 6 so highly regarded?"**: https://evoweb.uk/threads/why-are-pes-5-6-so-highly-regarded.98169/ . Community analysis of 8-way control, stats, stamina, AI and refereeing.
7. **GamesRadar, PES 6 hands-on**: https://www.gamesradar.com/pro-evolution-soccer-6-2/ . PS2 D-pad close control; stadia and crowds.
8. YouTube tutorial titles found (not transcribed): "PES6 Tricks & Skills – Dribbling Moves" (https://www.youtube.com/watch?v=XRaNpqOCrs0), "PES 6 Ultimate Skills & Tricks Tutorial Part 1 (with keyboard settings)" (https://www.youtube.com/watch?v=W7C5WPu-YmQ).
9. OzoGames "Classic Pes6" browser page (https://ozogames.com/game/classic-pes6/): an example keyboard mapping for a browser PES 6.

---

## 1. Player Visual Model and Presentation

### 1.1 Silhouette and anatomical proportions

**On-screen size [F]** (measured on a 1920x1080 frame; scale linearly for other resolutions, and use % of frame height as the resolution-independent figure):

| Camera | Player height, head to feet | % of frame height | Example frame |
|---|---|---|---|
| Default wide broadcast, midfield | ~65–80 px | **6–7.5 %** | `candidates/kick_zn806.png`, `irf_374.jpg` |
| Zoomed-in broadcast option (near centre circle) | ~110–135 px | **10–12.5 %** | `zkj_735_close.jpg`, `zkj_252.jpg` |
| Free-kick camera behind the taker | taker ~230–280 px | **~22–26 %** | `md_442.jpg` |
| Celebration / replay close-up | torso or head fills much of the frame | 40–100 % | `candidates/cel_ir195.png`, `cel_zn747.png` |

Scale check [F]: in `kick_zn806.png` the centre circle (18.3 m across) spans roughly 800 px, about 44 px/m, so a 1.8 m player is about 79 px. That matches the measured heights.

**Proportions [F]**, expressed as fractions of total standing height H:
- **Head**: about **1/7 to 1/7.5 of H** in close-up. PES 6 players are realistic adults, not chibi and not bobbleheads. In the broadcast view the head reads as a small rounded shape in the hair or skin colour, about 10–12 px tall at default zoom.
- **Shoulders**: clearly wider than the hips. Shoulder width is about **0.26–0.30 H**, roughly 1.8–2.1 head widths. The silhouette is athletic: broad shoulders, narrower waist.
- **Torso**: from shoulders to shorts hem is about **0.30–0.33 H**. The shirt hangs loosely over the shorts and is not painted onto the body.
- **Shorts**: hem at about mid-thigh, roughly **0.50–0.55 H** from the top of the head. Loose, slightly flared legs.
- **Legs**: thigh, knee and calf are distinct. Legs are not sticks. In broadcast view each leg is about 5–8 px wide at default zoom, with visible separation between the legs when running.
- **Socks**: run from just below the knee to the ankle, about **0.15 H**. The sock colour is a major part of team readability at distance (for example Brazil's white socks, England's dark socks).
- **Boots**: small, darker or contrasting blocks at the feet, about **0.04–0.05 H**. Often the brightest or darkest point at the bottom of the silhouette.
- **Arms**: bent at the elbow while running, swinging opposite the legs. Bare forearms in the skin tone, short sleeves ending around mid upper arm. Sleeves are never full length on outfield kits unless the kit design is long-sleeved.
- **Neck**: short and visible between head and collar in close-up.

**Build variation [F][S].** PES 6 has different body types (tall and lanky, stocky, average). Eurogamer notes that "body shapes are convincing" and that "stature is incredibly important" in PES 6's more physical play. Show at least 3 builds (slim, normal, stocky/tall) with about ±8 % height and ±10 % girth.

**Surface and texture style [F]**
- **PS2 look**: low-to-mid polygon models with painted textures, soft diffuse lighting and no modern PBR. Close-ups show faces with modelled nose, brow and jaw, textured eyes and mouths, and hair as a sculpted cap with painted strands (`cel_ir195.png`: Milan player, short dark hair with a side part, visible ear, defined jaw).
- **Faces are recognisable caricatures in close-up**, but at broadcast distance a face is just a skin-coloured patch under the hair.
- **Do not use licensed likenesses** in our game. Make original faces in the same PS2 style: painted, slightly soft, with readable features.
- **Avoid**: stick limbs, sphere-on-cylinder "snowman" bodies, flat unshaded blocks, huge heads, primitive cone hair, and faces with big cartoon eyes.

**Silhouette pass/fail [F]**
- PASS: at default broadcast zoom a player reads as a small, solid, athletic human with a readable kit (shirt colour / shorts colour / sock colour), bent running arms and separated legs.
- FAIL: limbs thinner than about 3 px at 1080p default zoom, head larger than about 1/6 H, torso narrower than the head, or a player that reads as a stick figure or a blob.

### 1.2 Kits and readability at broadcast distance

- **Shading [F]**: kits are **mostly matte**, with soft baked shading. The chest is lighter, the sides and under the arms darker, and folds are painted into the texture. There is no glossy plastic specular. Keep specular very low (roughness high).
- **Structure [F]**: visible collar (crew, V or polo) in a contrasting or tonal colour; short sleeves with a cuff band in many kits; shirt hem over shorts; shorts with a side stripe on some kits; socks with a turnover band.
- **Patterns [F]**: vertical stripes (Milan red/black), two-tone halves, chest bands (Brazil yellow with green side panels), plain shirts. Stripes stay readable at default zoom as alternating bands about 2–3 px wide.
- **Numbers [F]**: back numbers are large and readable in the zoomed and replay cameras (for example "8" on Lampard's back in `md_442.jpg`). Front numbers or crests appear as small marks. **Numbers must not appear on sleeves or arms.**
- **Crests and sponsors [F]**: small chest marks. In close-ups, sponsor lettering is visible. Use original, unlicensed marks in our game.
- **Goalkeepers [F]**: a kit colour that contrasts with both teams (for example light green/white keeper in `zkj_252.jpg`, dark keeper in `zkj_146.jpg`), **gloves** (dark or light, visibly bulkier hands) and often long sleeves. The keeper is identifiable at default zoom by kit colour plus position in the goal.
- **Referee [F]**: dark kit (black or dark grey) or another distinct colour, a plain shirt, black shorts and socks. Visible in `u0y_462.jpg` and `cel_ir562.png`.
- **Team readability rule**: at default zoom the two teams must be separable by shirt colour alone in a glance. Shorts and socks add confirmation.

### 1.3 Lighting, shadows, pitch and stadium

**Lighting [F]**
- **Day matches**: even, soft light. Player shading is gentle, and the kit texture provides most of the form.
- **Stadium roof shadows [F]**: many daytime stadiums cast **large, soft-edged dark shadow bands across the pitch**, often from the roof structure. These show as dark diagonal or lattice shapes over the grass (`irf_374.jpg`, `wye_405.jpg`, `u0y_462.jpg`, `irf_855.jpg`). They are a strong PES 6 signature. The grass inside the shadow is darker but still green, and players inside it are slightly darker.
- **Night / floodlit [F]**: `tt_615_night.jpg` shows a darker stadium bowl with lit stands and a lit pitch. Players stay readable.

**Player shadows [F]**
- Every player has a **directional cast shadow** on the grass, a soft dark blob or stretched shape attached to the feet and pointing away from the light. See `irk.png` (two runners casting long shadows to the left) and `cel_ir562.png` (long shadows toward the bottom of the frame).
- Shadow length varies with the stadium's light direction. It ranges from short (about 0.3–0.6 player heights) to long (about 1–1.5 player heights).
- Shadows are **semi-transparent dark green/grey**, soft-edged, and never pure black.
- **Night multi-shadow [S]**: the 52pk guide says that in night matches each player shows **four shadows** from the floodlights, and that the circle formed by those shadows roughly marks the player's "defence radius". Treat this as a nice-to-have detail for night stadiums.
- **Ball shadow [F]**: the ball casts a small shadow that separates from it when airborne. This is the main cue for ball height.

**Pitch [F]**
- Grass with **mowing stripes**, either alternating light and dark bands across the pitch (most common) or a checkerboard of squares (`wye_405.jpg`, `irf_855.jpg`, `u0y_462.jpg`).
- Worn patches: brown or lighter areas in front of goals and around the centre spot (`cel_ir562.png` shows a worn brown goal-mouth).
- Lines are thin, slightly soft white: touchlines, goal lines, penalty area, six-yard box, penalty spot, centre circle, halfway line, corner arcs.
- Some stadiums have a running track or a wide apron. Winter matches can have snow around the pitch and on the pitch edges (`u0y_462.jpg`).

**Stadium [F]**
- **Tiered stands** surround the pitch on all sides, with one or two tiers and visible stairways and aisles.
- **Crowd**: textured crowd with colour variation (team colours, flags). It reads as a noisy speckled mass at broadcast distance, with some animated movement. It is not a flat colour.
- **Roofs**: visible roof structures, sometimes truss roofs, plus the roof shadow on the pitch.
- **Ad boards**: a continuous ring of boards around the pitch, with readable sponsor panels (Konami, Adidas and others in the original; use original text in our game). Boards sit just outside the touchlines and behind the goals.
- **Goals [F]**: white posts and crossbar, a **white net with a visible square mesh**. The net is deep and box-shaped or slanted. In `k_wy228.png` (behind-goal replay) the net mesh fills the foreground. In `cel_ir562.png` the goalkeeper lies inside the goal with the ball in the net. Net reaction: the net bulges and ripples where the ball hits, then settles [E: bulge about 0.3–0.6 m, settling over about 0.6–1.0 s].
- **Corner flags**: small flags on thin poles at each corner.
- **Camera-side details**: photographers and staff along the touchline in some replays.

### 1.4 Broadcast camera

**Default wide broadcast [F]**
- **Position**: side-on, on the main stand side, looking across the pitch. The far touchline and far stands are at the top of the frame, and the near touchline is toward the bottom or off-screen.
- **Pitch angle [E]**: looking down at about **30–40°** below horizontal. You see the tops of heads and shoulders as well as the fronts of bodies. It is not top-down and not eye level.
- **Field of view / coverage [F]**: the default camera shows roughly **35–45 % of the pitch length** horizontally, and the full pitch width or slightly less vertically. Around 12–18 players are usually visible.
- **Follow behaviour [E]**: the camera tracks the ball, not the player. It uses smoothing (critically damped, about 0.25–0.45 s lag) and **leads ahead of the ball in the direction of play** by about 8–15 % of the screen width, so there is space in front of the attack.
- **Zoom [F]**: the camera zooms out slightly when play spreads (long balls, switches) and in slightly near the goal. PES 6 also offers closer camera options; `zkj_252.jpg` and `zkj_735_close.jpg` show the zoomed option.
- **Perspective [F]**: mild perspective. Players farther from the camera (top of screen) are slightly smaller than players near the bottom.

**Set-piece and event cameras [F]**
- **Free kick**: a lower camera **behind the taker**, looking toward the wall and goal (`md_442.jpg`). Shows the taker from behind (large, ~25 % of frame height), the wall, the keeper and the goal. A **distance label** (for example "19M") appears at top centre.
- **Corner**: a camera behind or beside the corner taker, looking into the box [E, typical of the era].
- **Goal / celebration**: cuts to a closer view of the scorer, then celebration close-ups (chest-up or waist-up), and teammates joining (`cel_ir195.png`, `cel_zn747.png`).
- **Replay**: labelled "**Replay**" top left in a translucent dark box. Sponsor overlays such as "EOS 350D / Canon" appear top right (`cel_ir562.png`, `k_wy228.png`). Replays use varied angles: behind the goal, high wide, low side.
- **Highlights**: "Highlights" label with scorers listed (`irf_855.jpg`).

### 1.5 HUD and radar

Measured on 1920x1080 footage [F]. Positions are given as fractions of screen width (x) and height (y).

**Top bar**
- **Clock**, top left: "1st 34:14" / "2nd 18:02" format. White italic bold text with a soft shadow. Starts around x ≈ 5–6 %, y ≈ 4–7 %.
- **Score**, top right: team crest or flag, score "1 - 0", team crest or flag. Around x ≈ 78–94 %, y ≈ 4–7 %.

**Bottom player bars**
- Two **horizontal translucent dark bars** (dark grey/black at about 50–65 % opacity) along the bottom.
- **Left bar** (the team you control / player on the ball): roughly **x 9 % to 36 %**, **y 90.5 % to 96.5 %**. Contains, from the left: a small **condition/stamina indicator** at the far left (a small segmented box plus a coloured condition bar), the **position abbreviation** in a small coloured tag (for example "CF", "LB", "CMF", "LWG", "RSB"), and the **player name** in white.
- **Right bar**: roughly **x 64 % to 91 %**, same vertical band. Contains the **name**, the **position tag**, and the stamina/condition indicator at the far right (mirrored).
- **Stamina [F]**: shown as a small **horizontal bar under or beside the condition box**, coloured **green → yellow → orange → red** as stamina drops. It is visible in the bottom bars.
- The bars update to show the currently selected player for each side (for example "Adriano" left, "Nesta" right).

**Radar [F]**
- **Bottom centre**, **translucent**: the pitch shows through it.
- Bounding box about **x 38.4 % to 61.0 %**, **y 76.5 % to 95.0 %**, so about **22.7 % of screen width** and **18.5 % of screen height**. It is wider than tall, with an aspect ratio of about 2.2:1.
- White thin outline, halfway line, centre circle, penalty boxes and six-yard boxes drawn as thin white lines.
- Players are **small filled dots** in team colours (for example red and blue, or yellow and white), about 12–16 px in diameter at 1080p. **Goalkeepers** can appear in a different colour.
- The **ball** is a small white dot.
- The **selected player** is highlighted with a **ring or highlight marker** (for example a blue ring around the dot in `irf_radar.png`).
- The radar's long axis is horizontal and matches the broadcast camera orientation (left goal on the left).

**Active player marker [F]**
- A **downward-pointing triangle cursor** floats **above the controlled player's head**, in the team or player colour (blue is common). The **player's name** appears above the triangle in white italic text with a shadow (for example "Adriano", "Ronaldinho", "Vidic", "Javier Zanetti").
- The marker follows the player smoothly and bobs slightly.

**Other HUD elements [F]**
- **Power gauge**: when charging a shot, pass or cross, a small **horizontal gauge** appears near the active player or under the player bar. It fills from left to right while the button is held [E: colour gradient from green/yellow to red at full power].
- **Free-kick distance**: "19M" at top centre (`md_442.jpg`).
- **Controller indicator**: when switching controllers, an overlay shows "L1 + R1" with controller icons for players 1 and 2 (`ww_640` HUD crop).
- **Replay / Highlights** labels, as above.

HUD pass/fail: the clock is top left, the score top right, the translucent radar bottom centre at about 23 % width, two translucent name bars bottom left and right with position tags and stamina, and a triangle cursor plus name over the active player. Missing any of these is a FAIL for presentation.

---

## 2. Movement, Motion and Ball Physics

### 2.1 Locomotion feel

**Control basis [S]**: PES 6 uses **8-way directional control** on the D-pad (or analog quantised to 8 directions). Evo-Web notes that "it was only an 8-way control system and the 360 degrees control wasn't brought in until 2010", and argues that the limited directions helped the AI stay readable. **Analog input must be quantised or snapped softly to 8 directions**, with quick turns between them. Movement should still look smooth, because the animation turns the body, but the input space is 8 directions.

**Speed tiers [S]** (Piggyback and Seabass interview):
1. **Slow dribble / close control (hold R2 + direction)**: the slowest on-ball speed. New in PES 6: "The 'intermediate' running speed has been replaced by a slow dribble."
2. **Normal run (direction only)**: the default jog or run with the ball.
3. **Sprint (R1 + direction)**: Seabass: players "are not quite as fast as they were in previous PES games; this is effectively the Medium Sprint now", except for noted speed dribblers such as Ronaldinho and Giuly.
4. **Knock-on / top speed (while sprinting, double-tap direction or rapidly tap R1)**: knocks the ball further ahead and reaches maximum speed. Seabass: "You have to tap the sprint button or direction of movement rapidly to reach a player's maximum possible speed with the ball at his feet." The ball gets pushed further ahead, so this is riskier.
5. **Off-ball sprint** is faster than on-ball sprint: "most players with the ball at their feet are authentically slower than opponents running without the ball."

**Target speeds [E]** (real-world-like units, for a player with average stats):
| State | Speed |
|---|---|
| Walk / slow dribble | 2.0–3.0 m/s |
| Normal run with ball | 4.5–5.5 m/s |
| Sprint with ball (R1) | 6.0–7.0 m/s |
| Knock-on top speed with ball | 7.0–7.8 m/s (only for high Dribble Speed) |
| Off-ball sprint | 7.5–8.5 m/s |

**Acceleration and inertia [S][E]**
- Eurogamer: "acceleration in short supply… top sprint speed now reduced… a more physical game." PES 6 feels **weighty**. Players take time to get up to speed and cannot stop instantly.
- [E] Time from standstill to normal run speed: about **0.35–0.6 s**. To sprint speed: about **0.8–1.2 s**. Deceleration to stop: about **0.25–0.45 s**, with a visible braking step.
- [E] Direction changes keep momentum. A 90° turn at sprint costs about 20–35 % speed and takes about 0.2–0.35 s. A 180° turn requires a stop-and-turn animation of about 0.4–0.6 s unless a skill move is used.
- **Turn radius** grows with speed: tight at slow dribble, moderate at normal run, wide at sprint.

**First touch [S]**
- Receiving at speed or sprinting into a pass gives a **heavier first touch**: the ball runs further away from the foot.
- **R1 while receiving a high pass**: controls an airborne ball (Piggyback C-2). **R1 + direction while receiving**: controls and taps the ball ahead (C-3).
- **R2 + direction while receiving**: kills the ball's movement and turns (C-4). **Hold R2**: stops the ball and faces goal (C-5).
- **Tap a direction + R1**: stops the ball. **Tap a direction + R2**: stops the ball and ends side-on (52pk).
- A poor first touch (low Technique / Ball Control, awkward ball height, pressure) lets the ball bounce away. This creates the "unpredictable moments" that Evo-Web praises.

**Stats matter [S]**: Acceleration, Top Speed, Dribble Speed, Dribble Accuracy, Technique, Agility and Balance change how a player moves and controls the ball. Seabass describes the "God Region" of 95+ stats, where elite players are clearly different. Evo-Web: stats restricting what is possible "was a good thing".

### 2.2 Ball-to-foot physics: the "detached" ball

This is the core of PES dribbling and the biggest difference from arcade football games.

- **The ball is a separate physics object.** It is **not glued** to the player's feet. The dribbler touches the ball periodically, and between touches the ball rolls freely and slows under friction.
- **Dribble cycle [E]**: at normal run, a touch about every **0.30–0.45 s** (roughly every 2–3 strides). Each touch pushes the ball ahead by about **0.4–0.9 m** at normal run, **0.3–0.5 m** at slow dribble (R2), and **1.2–2.5 m** at sprint or knock-on.
- **Speed dependence**: the faster the player, the further ahead the ball goes, and the longer the gaps when a defender can poke it away. This is why sprinting is risky and R2 close control is safe.
- **Stat dependence**: higher Dribble Accuracy and Technique give closer, more frequent touches and smaller pushes. Lower stats give bigger, looser pushes.
- **Direction changes**: when the player changes direction, the ball keeps rolling on its old line for a moment until the next touch redirects it. Sharp turns therefore need a touch timed to redirect the ball. This produces the characteristic PES feel of "nudging" the ball around.
- **Loose balls**: tackles, deflections and bad touches create loose balls that either player can win. Super Cancel (§3.1) exists to let players chase them manually.
- **Ball weight [S]**: Libero Magazine says PES 6's ball is "much heavier… at times feeling more like a futsal ball", with lower, less varied airborne arcs than PES 5. So in PES 6, long balls and shots travel on **relatively flat, fast arcs**, and the ball does not bounce much. Community physics mods exist to restore PES 5 bounce. Our target is **stock PES 6**: a heavier ball with flatter flight and modest bounce (restitution about 0.45–0.55 [E]).
- **Ball roll friction [E]**: a ground pass loses about 35–50 % of its speed over 20 m on dry grass.

**Pass/fail**: record 5 s of dribbling at each speed. PASS if the gap between ball and foot visibly oscillates (pushes ahead, player catches up), and the gap is small with R2, medium at normal run and large at sprint. FAIL if the ball stays at a fixed offset from the foot (magnetic dribbling).

### 2.3 Ball flight, passing and shooting physics [E unless noted]

- **Short pass (X)**: ground pass along the direction held, with power set by hold time. Speed about 12–18 m/s.
- **Through ball (Triangle)**: ground pass into space ahead of a runner, leading the receiver. Speed about 14–20 m/s.
- **Lofted pass / cross (Circle)**: airborne. **Tap Circle once** for a high, hanging ball; **twice** for a medium-height ball; **three times** for a low, driven ball (52pk: "1下○为高球，2下为中高球，3下为地滚球"). **L1 + Circle** from anywhere gives a lofted ball or cross (JeuxVideo).
- **Lofted through ball**: **L1 + Triangle** (JeuxVideo, 52pk).
- **Shots (Square)**: power and height grow with hold time. Full power gives a high, hard shot. About 50–70 % power gives a placed shot.
- **Curled shot**: **Square (charge) + R2** when the gauge appears gives an inside-foot curler. **Square (charge) + Triangle** gives an outside-foot curler (52pk). Curl depends on the Curling stat.
- **Chip**: **L1 + Square** is the high chip (type 1). **Square (charge), then R1 when the gauge appears** is the low chip (type 2), which stays lower and can fool the keeper (Piggyback G-4).
- **Accuracy [S]**: Eurogamer says many shots "balloon away" unless the player is set, or has high attacking stats. Shot accuracy depends on body balance, facing, weak foot, pressure and stats. Off-balance or weak-foot shots scatter more.
- **First-time shots and headers [S]** (Piggyback G-5): context-sensitive and mostly without a power gauge. Timing (a quick tap just before the ball arrives) and direction matter. Above head height gives headers; chest to waist gives scissor kicks or stooping headers; below the waist gives volleys, diving headers and toe-pokes.

### 2.4 Animation transitions and body language

- **Stride cadence [E]**: about 2.6–3.2 steps per second at sprint, 2.0–2.4 at normal run. Arms bent about 90° and swinging. The torso leans forward about 5–15° when sprinting.
- **Turning**: players lean into turns, with the inside shoulder dropping. A sharp turn plants the outside foot.
- **Passing and shooting**: a **plant foot** lands beside the ball, the kicking leg swings through, and there is a short follow-through. The animation has a wind-up of about 0.15–0.30 s before contact [E], which gives the fake-shot window.
- **Weak foot / off-balance**: visibly awkward swing, with the body leaning back or sideways. The ball may go high or wide.
- **Physical contact [S]**: shoulder-to-shoulder jostling, shielding (leaving the direction neutral shields the ball, Piggyback C-7), pushes and stumbling. Eurogamer praises shielding and pivoting away from defenders. PES 6 has **fewer fouls** than PES 5 (Seabass, Libero), so contact often ends in a stumble or a lost ball rather than a whistle.
- **Stumbles and recovery**: after contact a player can stagger for about 0.4–0.8 s [E], with arms out, before recovering. Eurogamer: "Players now tumble over challenges that they can't hurdle."
- **Slide tackle**: a lunge with one leg extended toward the ball, the body low and sliding along the turf, then a skid and getting up (about 1.0–1.6 s total [E]). Eurogamer: a player can **keep the ball when sliding in**, which lowers turnover.
- **Goalkeeper**: set stance with knees bent and hands forward, side-stepping along the line. Dives are full-body, horizontal or diagonal, with hands reaching. Parries push the ball away. Catches hold it. The keeper gets up and distributes. Eurogamer: "goalkeepers tip the ball around posts single-handed". Seabass: new keeper AI, more realistic, with ability mattering more (a 75-rated keeper fumbles more than a 95-rated one). Keepers are "acting naturally and not over exagerated" (Evo-Web).
- **Celebrations [F]**: after a goal, the scorer runs toward the corner flag or crowd with arms raised or out. Teammates join. The camera cuts to close-ups: arms raised (`cel_zn747.png`), pointing, sliding on knees, hugging. Then a replay.
- **Animation blending [E]**: transitions between locomotion states take about 0.1–0.2 s. No snapping between poses.

---

## 3. User Controls and "Trickery"

### 3.1 Super Cancel (R1 + R2)

- **Input**: hold **R1 + R2** together.
- **With the ball [S]** (52pk): cancels the current action. Shots and long passes can also be cancelled with X, so Super Cancel is mainly used to **cancel a short pass** during the wind-up, turning it into a fake.
- **Without the ball: "forced movement" [S]** (52pk): after a pass, the receiver is switched to automatically and is bound to an invisible running track toward the ball. A quick tap of **R1 + R2** releases the receiver from that track, and the D-pad can then adjust his path so he reaches the ball earlier, or so a defender intercepts it.
- **Holding R1 + R2** makes the selected player move toward the incoming ball automatically. Uses: getting to a loose ball first; **blocking and positioning** for aerial balls (keeper kicks, long passes, corners). Move in front of the opponent, release R1 + R2, then fine-tune with the D-pad and R2 to occupy the opponent's receiving space.
- **Receiving trick "La Ginola" [S]** (JeuxVideo): R1 + R2 just as the player is about to receive a pass gives a controlled chest trap.
- **Oriented trap [S]**: R1 + R2 + direction when a stationary player receives a pass (JeuxVideo).
- **Manual nutmeg [S]**: fill the shot gauge, then press R1 + R2 (JeuxVideo).
- **Stop and go [S]**: stop the ball, then R1 + R2 + diagonal forward for a sudden diagonal burst (JeuxVideo).
- **Body check [S]**: Super Cancel + direction toward an opponent without the ball (JeuxVideo "Charge").
- 52pk: using Super Cancel well "is the key to controlling the match… the difference between experts and beginners".

**Implementation target [E]**: when the ball is travelling to a receiver, the receiver has an automatic intercept path. R1 + R2 switches that player to manual control for as long as it is held, or for about 0.6 s after a tap. With the ball, R1 + R2 during a pass or shot wind-up (before foot contact) cancels the action and returns the player to dribbling.

### 3.2 Close control, side-step and finesse (R2)

| Move | PS2 input | Source |
|---|---|---|
| Slow dribble | Hold **R2 + direction** | Piggyback D-3, 52pk |
| Slow dribble (release) | Release direction while moving, or release all and press R2 to slow down | Piggyback D-4, JeuxVideo |
| Side-step / lateral pull | **R2 + direction at 90°** to movement: pulls the ball sideways | Piggyback D-2, 52pk |
| Change direction while sprinting | **R2 + direction** during a sprint: up to about 45° change | 52pk |
| Evade a tackle | Press **R2** just as a tackle comes | 52pk |
| Trap and turn | **R2 + direction** as the player receives a pass | Piggyback C-4 |
| Stop and face goal | Hold **R2** | Piggyback C-5 |
| Shield | Direction neutral while holding the ball | Piggyback C-7 |
| Drag-back | Stationary: **hold R2 + direction opposite facing** | 52pk, JeuxVideo |
| Finesse / curled shot | **Square (charge) + R2** when the gauge appears | 52pk, JeuxVideo |
| One-two (ground) | Direction + **X + R2** | 52pk |
| Jockey (defence) | Move with direction only when close to the ball carrier (some players use R2) | Piggyback A-9 |

R2 is the **"Special Controls" / trap button** in PES 6 (Seabass: R2 was made the trap button and the medium sprint was removed from it).

### 3.3 Passing and through balls

| Move | PS2 input | Source |
|---|---|---|
| Short pass | **X** (+ direction, hold for power) | 52pk |
| Quick pass right after receiving | Direction + X | 52pk |
| Through ball | **Triangle** | 52pk |
| Lofted pass / cross | **Circle** (1 tap high, 2 taps medium, 3 taps low driven) | 52pk |
| Lofted through ball | **L1 + Triangle** | 52pk, JeuxVideo |
| Cross from anywhere | **L1 + Circle** | JeuxVideo |
| One-two (give and go) | **L1 + X**, then **Triangle** (ground return) or **Circle** (lofted return) after beating a man | 52pk |
| One-two (alternate) | Direction + X + R2 | 52pk |
| Manual pass | **R3** (right stick click) for a manual precision pass; manual passing setups also exist | 52pk; Evo-Web thread on manual passing |
| Dummy / let the ball run | Release direction and **hold R1** as the player is about to receive a through ball, so it runs through to a teammate behind | 52pk, JeuxVideo |
| Run onto a pass | **L1 + direction** toward the ball's landing point before it arrives | 52pk |
| Turn and run onto an incoming pass | **R1 + direction** in the direction of ball movement | Piggyback C-6 |

**One-two behaviour [S]** (52pk): L1 + X passes to a teammate, who returns it. The passer makes a forward run. Variations: pass to a better-placed third player, who then plays in the runner ("three-man one-two"); triggering L1 + X again on receiving continues the combination ("two-three"). Triggering a one-two also makes the wall player push forward, even if you do not return the ball.

### 3.4 Shooting and shot feints

| Move | PS2 input | Source |
|---|---|---|
| Shot | **Square** + direction; hold longer for more power and height | 52pk |
| Header / first-time shot | Direction + Square just before the ball arrives | 52pk, Piggyback G-5 |
| Inside-foot curler | Square (charge) + **R2** when the gauge appears | 52pk, JeuxVideo |
| Outside-foot curler | Square (charge) + **Triangle** | 52pk |
| Chip (high) | **L1 + Square** | 52pk |
| Chip (low) | Square (charge), then **R1** when the gauge appears | 52pk, Piggyback G-4 |
| **Shot fake** | **Square (charge), then X** (+ direction) before contact: the player pulls out of the shot and knocks or drags the ball away | 52pk; JeuxVideo ("Carré, puis rapidement Croix") |
| Advanced shot fake | Charge Square fully, and press X just as the player is about to strike | JeuxVideo |
| Cancel shot | **R1 + R2** while the player winds up | JeuxVideo |
| Cancel into curler | Press Square, then R2 just before the shot triggers | JeuxVideo |
| Backheel shot | Context-sensitive: parallel to goal, weak foot toward goal, then pass then Square | Piggyback (new in PES 6), JeuxVideo |

**Shot fake detail**: the fake works because of the wind-up before foot contact (§2.4). Square starts the wind-up, and X during the wind-up cancels it into a touch. Defenders and keepers react to the shooting motion, which opens space. This is one of the most iconic PES tricks and must be in the game.

**Power gauge sweet spot [E]**: for a placed shot, release at about 40–70 % of the gauge. Full power gives a hard, high shot that often goes over. Overcharging is not possible; the gauge caps at full.

### 3.5 Dribble trickery and skill moves

| Move | PS2 input | Source |
|---|---|---|
| Step-over (pedalada) | **Double-tap L1** or **double-tap R2** | 52pk, JeuxVideo |
| Multiple step-overs | Release direction, then tap L1 repeatedly | JeuxVideo |
| Step-over then accelerate | Press **R1** during a step-over | JeuxVideo |
| Quick feint (foot stamp) | Stationary: double-tap R2 or L1 | JeuxVideo; Piggyback (new in PES 6) |
| **Flip-flap / elastico** | **Quickly tap R2 or L1 three times**; only certain players (for example Ronaldinho, C. Ronaldo, Ronaldo, Ibrahimovic, D. Cissé) | 52pk, JeuxVideo |
| **Marseille turn / roulette** | **Rotate the right stick through a full circle**; success depends on Dribble Accuracy | 52pk, JeuxVideo |
| Drag-back | Stationary: hold **R2 + opposite direction** | 52pk, JeuxVideo |
| **V-feint** | Drag-back (R2 + opposite), then quickly a diagonal-forward direction while still holding R2; the diagonal depends on the strong foot | 52pk, JeuxVideo; Piggyback (new in PES 6) |
| **Matthews feint** | Stationary: quickly press the two directions perpendicular to facing, once each; needs Dribble Accuracy ≥ 75 | 52pk; Piggyback (new in PES 6) |
| Both-feet feint | Forward, then 45° forward on the weak-foot side, then forward | 52pk |
| Body feint (upper body) | While dribbling, quickly tap a diagonal-forward direction twice; or on the analog stick, a slight move one way then quickly the other | 52pk, JeuxVideo |
| Start feints 1–3 | Stationary: direction to the diagonal opposite the strong foot, then immediately forward / 90° / 135° | JeuxVideo |
| Knock ball aside | Stationary: **L1 + R1** | JeuxVideo, 52pk |
| Flick up / scoop | Right stick **down then up** | 52pk, JeuxVideo |
| Speed burst / knock-on | While sprinting, **double-tap direction** or **rapidly tap R1** | Piggyback D-6 |
| Diagonal dash | Hold R1, double-tap L1 + diagonal direction between touches | JeuxVideo |
| Hip swerve | Normal pace: hold R1, then immediately R2 + direction 45° from movement | JeuxVideo |
| 90° turn | Players with Dribble Accuracy 90+ | Piggyback (new in PES 6) |
| Dummy | Release direction and hold R1 on an incoming through ball | 52pk, JeuxVideo |

**Skill-move design rules [E]**
- Each skill move is a short animation (about 0.4–0.9 s) that moves the ball relative to the player in a scripted way, then returns control.
- Skill moves briefly reduce the chance of being tackled while the ball is out of the defender's reach, but they can fail under pressure or with low stats.
- Player-specific moves (elastico, both-feet feint, 90° turn) depend on a skill flag or stat threshold.

### 3.6 Defensive controls

| Move | PS2 input | Source |
|---|---|---|
| Switch player | **L1** | Piggyback A-1 |
| Sprint | **R1** + direction | Piggyback A-2 |
| Press / tackle (automatic) | **Hold X**: the player homes in on the opponent and tries to tackle or press | Piggyback A-3 |
| Tackle (manual) | **X**: challenge or physical pressure | Piggyback A-4, 52pk |
| Second-man press | **Hold Square**: calls a teammate to press | Piggyback A-5, 52pk |
| Slide tackle | **Circle** | Piggyback A-6, 52pk |
| Clearance (kick) | **Square** while in possession or just before the ball arrives, own half only | Piggyback A-7 |
| Clearance (header) | **Square** when the ball is in the air, own half only | Piggyback A-8 |
| Jockey | Direction only when close to the opponent in possession | Piggyback A-9 |
| Goalkeeper rush | **Hold Triangle** | Piggyback B-1, 52pk |
| Direct keeper control | Hold L1 + Triangle (+ direction), if enabled in settings | Piggyback B-2, 52pk |
| Super Cancel | R1 + R2 (see §3.1) | 52pk |

**Goalkeeper with the ball [S]**: Circle or Square for a long kick or punt; X to throw; R1 to put the ball down and dribble; L1 + R1 to take control of the keeper dribbling (52pk).

**Set pieces [S]**
- Corner: direction + Circle to cross; direction + X for a short corner (52pk).
- Free kick: direction + Circle for a lofted ball; direction + X for a short pass; R2 for a curled free kick; up + Square (charge) + Triangle for a long-range driven free kick through the wall; down + Square (charge) + X for a close-range high, curling free kick (52pk).
- **Quick free kick**: press the two near shoulder buttons together when available (Eurogamer).

### 3.7 Mapping to keyboard and gamepad in the web game

**Gamepad (standard mapping, mirroring PS2 positions)**
| PS2 | Standard gamepad |
|---|---|
| D-pad / left stick | D-pad / left stick (quantise to 8 directions) |
| X (short pass / press) | A (south) |
| Circle (lofted / slide) | B (east) |
| Square (shoot / second-man press) | X (west) |
| Triangle (through ball / keeper rush) | Y (north) |
| L1 | LB |
| R1 | RB |
| L2 | LT |
| R2 | RT |
| R3 | Right stick click |
| Right stick | Right stick |

**Keyboard (proposed, based on common PES PC layouts)**
| Action | Key |
|---|---|
| Move (8 directions) | Arrow keys (or WASD) |
| X short pass / press | S |
| Square shoot / second-man press | A |
| Circle lofted pass / slide | D |
| Triangle through ball / keeper rush | W |
| L1 | Q |
| R1 | E |
| L2 | Z (optional) |
| R2 | C (or Left Shift) |
| Right stick directions | I / J / K / L |
| R3 manual pass | Space or B |

Requirements: **combos must work** (R1 + R2, L1 + X, L1 + Square, Square then X), **double-taps must be detected** (window about 250 ms [E]), **holds must be distinguished from taps**, and the **right stick rotation** must be detectable for the roulette (keyboard: a circular sequence of right-stick keys within about 600 ms [E]).

---

## 4. Core Gameplay Ingredients That Make PES 6 Feel Like PES 6

1. **Weight and deliberation [S]**: slower acceleration, lower top speed, weighty players. Eurogamer: "Individual players' pace is much less of a defining factor now, with acceleration in short supply." You beat defenders with positioning, timing and skill moves, not raw pace.
2. **Possession football [S]**: patient build-up, shielding, drag-backs, switching play. Eurogamer: PES 6 "relies so heavily on patient build-up play". Evo-Web: keep possession and look for opportunities.
3. **Stats-driven individuality [S]**: each player feels different because of stats (Libero; Evo-Web). Speed dribblers, target men, playmakers and stoppers behave differently.
4. **Attacking AI [S]**: Libero calls PES 6's attacking AI "the most evolved attacking AI of any Pro Evo game until then". The CPU builds up competently, mixes short and long balls, probes for gaps, and launches incisive counterattacks. Teammates make forward runs, overlap on the wings and offer passing angles.
5. **Defensive shape [S]**: defenders hold a compact shape, track runners and cover space. Eurogamer notes heavy defenders closing down nippy forwards effectively.
6. **Fewer fouls, better advantage [S]**: Seabass: fewer interruptions than PES 5. Eurogamer: less twitchy referees who tolerate some pressing contact, and a better-handled advantage rule that can punish a foul even after play continues for a while.
7. **Slide tackles that can win the ball cleanly [S]**: Eurogamer.
8. **Stamina [S]**: stamina drops over the match, faster when sprinting. Evo-Web: "stamina depletion that can destroy your pacing if you're pressing always the sprint button". Shown in the HUD stamina bar; tired players slow down and lose accuracy late in the match [E: noticeable after about 60–70 minutes of game time for players who sprint a lot].
9. **Goalkeepers [S]**: realistic, ability-dependent, with occasional errors.
10. **Set pieces**: free kicks with wall distance shown, curled free kicks, corners with varied delivery heights, quick free kicks.
11. **Presentation rhythm [F]**: kick-off, play, goal, celebration close-ups, replay from several angles, kick-off. Half-time and full-time screens. Highlights reels.
12. **Audio cues [E, from the era's PES audio design]**: referee whistle (kick-off, fouls, half-time, full-time), a distinct ball thump on kicks (harder for shots), net ripple or swish on goals, crowd murmur that swells with attacks and roars on goals, groans on near misses, player shouts. **Use original audio**, not Konami's.
13. **Camera and pacing**: the broadcast camera keeps the play readable, and the radar helps find teammates.

---

## 5. Iteration Comparison Rubric for the Cloud Agent

**Procedure after every iteration**
1. Capture from the current build: (a) a 20–30 s gameplay clip covering kick-off, midfield build-up, a sprint dribble, an R2 slow dribble, a pass, a through ball, a shot, a tackle and a goal with celebration; (b) still frames for kick-off wide, midfield wide, zoomed view, free kick, celebration close-up, replay behind goal, and night if available.
2. Put each still side by side with the matching reference frame from `/workspace/pes6-reference-pack/` (`candidates/`, `analysis-frames/`, and `frames/` once the extraction worker fills it).
3. Run every check below. Record PASS/FAIL with a one-line reason and the frame names compared.
4. Fix FAILs in priority order: **Models → Stadium/Camera → HUD → Ball physics → Controls/Trickery → AI/pacing**. Do not polish details while a higher-priority FAIL remains.
5. Report the checklist results with the iteration summary.

### 5.1 Player models and appearance
- [ ] **M1 Rigged model**: players are rigged 3D humanoid meshes with skeletal animation. FAIL if players are built from visible primitive cylinders, spheres or capsules.
- [ ] **M2 Proportions**: head about 1/7–1/7.5 H; shoulders wider than hips; distinct thighs, calves, socks and boots. FAIL if heads are oversized, limbs are sticks, or the torso is narrower than the head.
- [ ] **M3 Size on screen**: default wide broadcast player height about **6–7.5 % of frame height**; zoomed view about 10–12.5 %. FAIL if outside ±25 % of these ranges.
- [ ] **M4 Kits**: textured kits with collar, sleeves, shorts and socks in team colours; stripes and patterns readable at default zoom; back numbers only on the back. FAIL if kits are flat untextured colours or numbers appear on arms.
- [ ] **M5 Kit shading**: mostly matte with soft painted shading. FAIL if kits look glossy or plastic.
- [ ] **M6 Keeper and referee**: keeper in a contrasting kit with gloves; referee in a distinct dark kit.
- [ ] **M7 Faces and hair (close-up)**: PS2-style painted faces with modelled features and sculpted hair. FAIL if faces are blank, primitive, or cartoonish with huge eyes.
- [ ] **M8 Shadows**: each player has a soft directional shadow attached to the feet. FAIL if players float or have no shadow.

### 5.2 Animation and motion
- [ ] **A1 Locomotion set**: idle, walk, jog, run, sprint, with arm swing and forward lean. FAIL if legs do not cycle or arms stay rigid.
- [ ] **A2 Actions**: pass, shot (with plant foot and follow-through), header, tackle, slide tackle with skid, keeper dive/catch/parry, stumble, celebration.
- [ ] **A3 Blending**: no visible pose snapping between states.
- [ ] **A4 Body language**: lean into turns; off-balance or weak-foot shots look awkward.
- [ ] **A5 Weight**: players accelerate and stop with inertia; sprint turns are wider than walk turns.

### 5.3 Movement and ball physics
- [ ] **P1 Detached ball**: the ball-to-foot gap oscillates with dribble touches. FAIL if the ball is fixed to the foot.
- [ ] **P2 Speed dependence**: gap small with R2 slow dribble, medium at normal run, large at sprint or knock-on.
- [ ] **P3 8-way input**: directional input behaves as 8 directions.
- [ ] **P4 First touch**: heavy touch at speed; R2 cushions and turns; R1 controls or knocks ahead.
- [ ] **P5 Ball weight**: stock PES 6 heavier ball, flatter flight, modest bounce.
- [ ] **P6 Loose balls**: tackles and bad touches produce loose balls that can be contested.
- [ ] **P7 Shot and pass variation**: power by hold time; curl with R2/Triangle; chips; cross heights by 1/2/3 taps of Circle.

### 5.4 Controls and trickery
- [ ] **C1 Core buttons**: X pass, Triangle through ball, Circle lofted/cross, Square shot, R1 sprint, R2 close control, L1 switch/modifier.
- [ ] **C2 Super Cancel (R1 + R2)**: cancels actions with the ball; off the ball, releases the receiver from the automatic track for manual movement toward the ball.
- [ ] **C3 Shot fake (Square then X)** and **pass fake**: cancel the wind-up into a touch or dribble.
- [ ] **C4 One-two (L1 + X, then Triangle/Circle)**.
- [ ] **C5 Skill moves**: step-overs (double-tap L1 or R2), roulette (right stick rotation), drag-back and V-feint, elastico (triple tap, skilled players), Matthews feint, body feint, knock-on, dummy (hold R1).
- [ ] **C6 Defence**: X press/tackle, Square second-man press, Circle slide, L1 switch, Triangle keeper rush, jockey.
- [ ] **C7 Input handling**: combos, double-taps and holds detected reliably on both keyboard and gamepad.

### 5.5 Stadium, camera and presentation
- [ ] **S1 Stadium**: tiered stands with textured crowd on all sides, ad boards, roofs. FAIL if the pitch sits in a blank void or flat backdrop.
- [ ] **S2 Pitch**: mowing stripes or checkerboard, thin white lines, worn goal-mouths.
- [ ] **S3 Goals**: white posts and crossbar, visible mesh net, net reaction on impact, corner flags.
- [ ] **S4 Lighting**: soft daylight; roof shadow bands on the pitch where appropriate; readable night lighting if night stadiums exist.
- [ ] **S5 Camera**: side-on broadcast, about 30–40° downward, default view showing about 35–45 % of pitch length, smooth follow with lead ahead of play; free-kick camera behind the taker; celebration close-ups; replays.
- [ ] **H1 HUD**: clock top left; score with crests top right.
- [ ] **H2 Name bars**: two translucent bars bottom left and right with position tags, names and stamina bars.
- [ ] **H3 Radar**: translucent bottom-centre radar about 23 % of screen width, with team-coloured dots, ball dot and selected-player highlight.
- [ ] **H4 Cursor**: downward triangle plus player name above the active player.
- [ ] **H5 Power gauge** visible while charging shots, passes and crosses.

### 5.6 Gameplay ingredients
- [ ] **G1 Pacing**: weighty, possession-oriented; no arcade pinball feel.
- [ ] **G2 AI**: teammates offer support runs; defenders keep shape; CPU varies short and long play.
- [ ] **G3 Fouls**: contact mostly causes stumbles or loose balls; fouls are less frequent; advantage is used.
- [ ] **G4 Stamina**: drains over the match and affects late-game speed.
- [ ] **G5 Flow**: goal, celebration, replay, kick-off sequence.
- [ ] **G6 Audio**: whistle, kick thump, net, crowd reactions (original audio).

### 5.7 Scoring
- Count PASS / total per section. **Models (5.1)** and **Stadium/Camera/HUD (5.5)** must reach 100 % before the build is described as "looking like PES 6".
- Any FAIL in M1, M2, S1 or P1 is a **blocking failure**: the build is not PES-like regardless of other scores.
- Include side-by-side comparison images (build vs reference) in the iteration report.

---

## Appendix A. Analysis frames (copied to `/workspace/pes6-reference-pack/analysis-frames/`)

| File | Source | Shows |
|---|---|---|
| `irf_544_kickoff.jpg` | yt_IrfZkFQvoIU @ 9:04 | Kick-off, wide broadcast |
| `irf_374.jpg` | yt_IrfZkFQvoIU @ 6:14 | Midfield, roof shadows, HUD, radar |
| `irf_855.jpg` | yt_IrfZkFQvoIU @ 14:15 | Highlights screen, checkerboard grass |
| `zkj_252.jpg` | yt_ZnJoPUY9KCg @ 4:12 | Zoomed camera, keeper in light kit |
| `zkj_735_close.jpg` | yt_ZnJoPUY9KCg @ 12:15 | Zoomed camera, Ronaldinho dribbling, cursor and name |
| `zkj_146.jpg` | yt_ZnJoPUY9KCg @ 2:26 | Attacking third, keeper, corner flag |
| `ww_640.jpg` | yt_wwWZR3lFbL0 @ 10:40 | Controller-switch overlay, HUD |
| `wye_405.jpg` | yt_wyeHFxdOtjI @ 6:45 | Checkerboard grass, roof shadows |
| `u0y_462.jpg` | yt_U0yskw8egUQ @ 7:42 | Snow around pitch, referee, roof shadow |
| `md_442.jpg` | yt_MDILRkHWWGk @ 7:22 | Free kick, low camera behind taker, "19M", wall |
| `tt_615_night.jpg` | yt_ttEiqAGaf_Y @ 10:15 | Night/indoor stadium, novelty teams |
| `arch_517_kickoff.jpg`, `arch_537.jpg`, `arch_565_replay.jpg`, `arch_763_celebration.jpg`, `arch_1062.jpg` | Archive PAL longplay | Authentic 4:3 PS2 capture, PAL HUD, roof shadows |

Also use `/workspace/pes6-reference-pack/candidates/`: `cel_ir195.png` (Milan close-up, face and hair), `cel_zn747.png` (Brazil celebration, arms raised), `cel_ir562.png` (high replay, keeper in net, long shadows), `k_wy228.png` (behind-goal replay, net mesh, stadium), `kick_zn806.png` (wide kick-off), `k_ww100.png` (HUD).

## Appendix A2. Curated pack now in the repo

The curated pack is unpacked at `docs/pes6-references/`. Use `manifest.md` and these frames for every side-by-side check:

| Frame | Use |
|---|---|
| `frames/kickoff.png` | Kick-off, ringed mowing, referee, full HUD |
| `frames/broadcast_run.jpg` | Broadcast camera, roof-truss shadows, checker/band grass |
| `frames/broadcast_dribble.png` | Dribble, wet pitch, name bars and radar |
| `frames/broadcast_dribble_close.jpg` | Closer zoom, proportions and kit detail |
| `frames/pass.jpg` | Ball in flight, PAL HUD |
| `frames/shot_box.jpg` | Box attack, keeper coming out, goal and boards |
| `frames/tackle.png` | Slide tackle, roof shadows |
| `frames/goal.png` | Ball in net, keeper down |
| `frames/goal_replay_net.png` | Behind-net mesh replay |
| `frames/celebration_closeup.png` | Arms-raised celebration, face, hair, kit |
| `frames/celebration_closeup_2.png` | Profile close-up, face, hair, kit |
| `frames/stadium_day.jpg` | Free kick, packed stands, wall, 19M |
| `frames/stadium_day_behind_goal.png` | Roof structure and packed stands |
| `frames/stadium_night.png` | Night lighting and long shadows |
| `frames/hud_radar.png` | Radar, name bars, stamina, clock, score |

## Appendix B. Known gaps
- The curated `frames/` set is now present under `docs/pes6-references/`.
- Exact internal values (speeds, timings, friction) are not published by Konami. Values marked [E] are targets to tune against footage.
- YouTube tutorial videos were identified but not transcribed. The control lists come from written guides.
