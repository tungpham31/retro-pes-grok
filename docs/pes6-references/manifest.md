# PES 6 (PS2) reference pack

Curated visual references from PS2 *Pro Evolution Soccer 6* / *Winning Eleven 10* gameplay, for comparing `retro-pes` builds against the real game.
All paths are relative to this folder. The source videos stay on the box in `/workspace/pes6-reference-pack/videos/` (about 2.9 GB) and are **not** copied into the store.

## Source videos

### YouTube (11)
| # | URL | Title / channel | Local file | Resolution |
|---|-----|-----------------|-----------|------------|
| 1 | https://www.youtube.com/watch?v=1ousX0BzxjI | Pro Evolution Soccer 6 ... (PS2) Gameplay / 10min Gameplay | videos/youtube/yt_1ousX0BzxjI.mp4 | 1080x720 |
| 2 | https://www.youtube.com/watch?v=AWFsHUt4zR0 | Pro Evolution Soccer 6 (PS2) - Full Match Gameplay / Sports Retro Games | videos/youtube/yt_AWFsHUt4zR0.mp4 | 1280x720 |
| 3 | https://www.youtube.com/watch?v=IrfZkFQvoIU | PES 6 \| PS2 Gameplay HD / Yoosh | videos/youtube/yt_IrfZkFQvoIU.mp4 | 1920x1080 |
| 4 | https://www.youtube.com/watch?v=MDILRkHWWGk | Winning Eleven 10 - Chelsea vs Liverpool - PS2 Gameplay HD / Yoosh | videos/youtube/yt_MDILRkHWWGk.mp4 | 1920x1080 |
| 5 | https://www.youtube.com/watch?v=U0yskw8egUQ | Winning Eleven 10 - Manchester United vs Chelsea \| PS2 / Yoosh | videos/youtube/yt_U0yskw8egUQ.mp4 | 1920x1080 |
| 6 | https://www.youtube.com/watch?v=ZnJoPUY9KCg | Winning Eleven 10 \| PS2 Gameplay HD / Yoosh | videos/youtube/yt_ZnJoPUY9KCg.mp4 | 1920x1080 |
| 7 | https://www.youtube.com/watch?v=bd0XAdR-x1s | Pro Evolution Soccer 6 \| PS2 Gameplay \| 1080p HD / ZephyrMantis | videos/youtube/yt_bd0XAdR-x1s.mp4 | 1920x1080 |
| 8 | https://www.youtube.com/watch?v=ttEiqAGaf_Y | Pro Evolution Soccer 6 PS2 Gameplay HD (PCSX2) / xTimelessGaming (novelty kangaroo kits appear in replays) | videos/youtube/yt_ttEiqAGaf_Y.mp4 | 1920x1080 |
| 9 | https://www.youtube.com/watch?v=wMkUfTVErqc | Pro Evolution Soccer 6 (PS2) · Retro Football / Chorizo Machine (4:3 picture pillarboxed in 1080p) | videos/youtube/yt_wMkUfTVErqc.mp4 | 1920x1080 |
| 10 | https://www.youtube.com/watch?v=wwWZR3lFbL0 | PES 6 - Real Madrid vs Barcelona \| PS2 / Yoosh | videos/youtube/yt_wwWZR3lFbL0.mp4 | 1920x1080 |
| 11 | https://www.youtube.com/watch?v=wyeHFxdOtjI | PES 6 - Inter Milan vs Barcelona \| PS2 / Yoosh | videos/youtube/yt_wyeHFxdOtjI.mp4 | 1920x1080 |

### Internet Archive (1)
| URL | Title | Local file | Resolution |
|-----|-------|-----------|------------|
| https://archive.org/details/pro-evolution-soccer-6-play-station-2-pal-gameplay-full-game-longplay-recorded-b | Pro Evolution Soccer 6 PlayStation 2 PAL Gameplay (Full Game Longplay, England vs Wales, recorded by Joe Roberts), real PS2 PAL hardware | videos/archive/pes6_ps2_pal_longplay_england_wales.mp4 | 480x360 (4:3), 21:28 |

The Archive URL was matched by exact file size (87,991,366 bytes), duration (1288.36 s) and resolution.

## Curated frames (`frames/`, 15)

Timestamps are seconds into the source video (taken from the candidate filenames, or the `-ss` seek point for the two newly grabbed frames).

| Frame | Category | Source video | Time (s) | Resolution | What it shows |
|-------|----------|--------------|----------|-----------|---------------|
| frames/kickoff.png | kickoff | YouTube wwWZR3lFbL0 (from candidates/k_ww102.png) | 102 | 1920x1080 | Kickoff at 1st 00:00, Real Madrid vs Barcelona: center circle with ringed grass mowing, referee, players spread out, full HUD (clock, score, crests, player name bars, radar) |
| frames/broadcast_run.jpg | broadcast_run | YouTube IrfZkFQvoIU (from analysis-frames/irf_374.jpg) | 374 | 1920x1080 | Standard broadcast camera, midfield/attacking third: Inter vs Milan, Adriano running with the ball, long roof-truss shadows across the checkered grass, HUD + radar |
| frames/broadcast_dribble.png | broadcast_dribble | YouTube U0yskw8egUQ (from candidates/k_u214.png) | 214 | 1920x1080 | Scholes dribbling on a wet/snowy pitch, Man Utd vs Chelsea, broadcast angle, name bars + radar |
| frames/broadcast_dribble_close.jpg | broadcast_dribble | YouTube ZnJoPUY9KCg (from analysis-frames/zkj_735_close.jpg) | 735 | 1920x1080 | Closer broadcast zoom: Ronaldinho on the ball challenged by a defender at the edge of the box, player proportions and kit detail readable |
| frames/pass.jpg | pass | Archive PAL longplay (from analysis-frames/arch_565_replay.jpg) | 565 | 480x360 | Ball travelling through the air in midfield between England (white) and Wales (red), PAL HUD + radar; low-res authentic PS2 capture |
| frames/shot_box.jpg | shot_box | YouTube ZnJoPUY9KCg (from analysis-frames/zkj_146.jpg) | 146 | 1920x1080 | Adriano (Brazil) attacking the box, ball ahead of him, defenders and goalkeeper coming out, goal and ad boards visible, HUD + radar |
| frames/tackle.png | tackle | Archive PAL longplay, grabbed with ffmpeg -ss 470 | 470 | 480x360 | Slide tackle: red (Wales) player sliding on the ground, white (England) player on the ball; roof shadows, PAL HUD + radar |
| frames/goal.png | goal | YouTube ZnJoPUY9KCg (from candidates/goalnet_zn294.png) | 294 | 1920x1080 | Just after a goal: ball inside the net, goalkeeper on the ground, Brazil striker turning away, goal frame and net mesh |
| frames/goal_replay_net.png | goal | YouTube IrfZkFQvoIU (from candidates/goalnet_ir207.png) | 207 | 1920x1080 | Behind-the-net replay: ball in the net seen through the mesh, Milan players reacting |
| frames/celebration_closeup.png | celebration_closeup | YouTube ZnJoPUY9KCg (from candidates/cel_zn747.png) | 747 | 1920x1080 | Celebration close-up: Brazil #10, arms raised, face, hair, gloves and kit texture, grass background |
| frames/celebration_closeup_2.png | celebration_closeup | YouTube IrfZkFQvoIU (from candidates/cel_ir195.png) | 195 | 1920x1080 | Close-up of an AC Milan player (profile, hands on hips), face/hair/kit detail, grass background |
| frames/stadium_day.jpg | stadium_day | YouTube MDILRkHWWGk (from analysis-frames/md_442.jpg) | 442 | 1920x1080 | Daytime free kick: full stands with crowd behind the goal, wall, ad boards, set-piece HUD (19M, L1+R1) + radar |
| frames/stadium_day_behind_goal.png | stadium_day | YouTube wyeHFxdOtjI (from candidates/k_wy228.png) | 228 | 1920x1080 | Behind-goal replay: roof structure, packed stands, keeper diving, Konami/adidas boards |
| frames/stadium_night.png | stadium_night | YouTube wMkUfTVErqc, grabbed with ffmpeg -ss 1000 | 1000 | 1920x1080 (4:3 picture with side bars) | Night/floodlit match, Arsenal vs Man Utd: darker stands and crowd above the ad boards, long dark player shadows, numbered teammate markers, HUD + radar |
| frames/hud_radar.png | hud_radar | YouTube IrfZkFQvoIU (from candidates/d_ir236.png) | 236 | 1920x1080 | Clear HUD: bottom-center radar with player dots and the view box, position + player name bars with stamina bars on both sides, clock, score and crests; Konami boards and stands along the top |

Category coverage: kickoff, broadcast_run, broadcast_dribble (2), pass, shot_box, tackle, goal (2), celebration_closeup (2), stadium_day (2), stadium_night, hud_radar.

Notes:
- The pass and tackle frames come from the low-resolution Archive PAL capture (480x360). They are the clearest examples of those actions among the extracted frames.
- stadium_night is the best night-match frame found. Its stands are visible but small at the top of the frame.

## Other folders
- `analysis-frames/`: 16 frames used for the deep analysis (plus `.jpg.png` copies of each).
- `thumbnails/`: 14 YouTube thumbnails. Three of them (59IzPEPrpMA, PNK8p8J-qjM, tHwZRaxwPQU) are from videos that were not downloaded.
- `candidates/` (box only): 19 candidate frames the curated set was picked from.
