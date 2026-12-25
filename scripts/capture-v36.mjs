import { mkdir, writeFile, rm, copyFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v36-frames';
const ARTIFACTS = process.env.ARTIFACT_DIR || '/opt/cursor/artifacts';
const WIDTH = 1280;
const HEIGHT = 720;
const FRAMES = 168;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(url, tries = 40) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server is still coming up.
    }
    await sleep(250);
  }
  throw new Error(`Server not ready at ${url}`);
}

function encodeMp4(framesDir, outFile) {
  return new Promise((resolve, reject) => {
    const ff = spawn('ffmpeg', [
      '-y',
      '-framerate', '15',
      '-i', path.join(framesDir, 'frame_%04d.png'),
      '-vf', 'fps=30',
      '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p',
      '-crf', '20',
      outFile,
    ], { stdio: 'inherit' });
    ff.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exit ${code}`))));
  });
}

async function main() {
  const started = Date.now();
  await waitForServer(BASE);
  await rm(OUT_DIR, { recursive: true, force: true });
  await mkdir(OUT_DIR, { recursive: true });
  await mkdir(ARTIFACTS, { recursive: true });

  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      `--window-size=${WIDTH},${HEIGHT}`,
    ],
  });

  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('retro-pes-username', 'Capture');
    localStorage.removeItem('ubunbun-league');
    localStorage.setItem('ubunbun-commentary', '1');
    localStorage.setItem('ubunbun-difficulty', 'top');
  });
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__pitchEleven?.match, { timeout: 30000 });
  await page.evaluate(() => {
    document.getElementById('name-modal')?.classList.add('hidden');
    document.getElementById('gamepad-toast')?.classList.add('hidden');
  });
  const cdp = await page.target().createCDPSession();
  const stills = {};

  await page.evaluate(() => {
    const api = window.__pitchEleven;
    api.state.homeId = 'bra';
    api.state.awayId = 'ita';
    api.state.homeKitSide = 'home';
    api.state.awayKitSide = 'away';
    api.state.stadium = 'sansiro';
    api.state.weather = 'clear';
    api.state.timeOfDay = 'night';
    api.state.difficulty = 'top';
    api.show('setup');
    api.match.render(1 / 15);
    document.getElementById('gamepad-toast')?.classList.add('hidden');
  });
  await sleep(80);
  await page.evaluate(() => document.getElementById('gamepad-toast')?.classList.add('hidden'));

  for (let i = 0; i < FRAMES; i++) {
    await page.evaluate((frame) => {
      const api = window.__pitchEleven;
      if (frame < 18) {
        api.show('setup');
        api.state.difficulty = 'top';
        document.querySelectorAll('#diff-row .choice').forEach((btn) => {
          btn.classList.toggle('selected', btn.dataset.diff === 'top');
        });
        return;
      }
      if (frame === 18) {
        api.startMatch();
        api.setCaptureMode(true);
        api.match.skipIntro();
        api.match.skipToPlay();
        api.match.stageBackheel();
        api.match.backheelPillT = 1.6;
        api.match.callout = 'BACKHEEL!';
        api.match.calloutT = 1.4;
      }
      if (frame >= 18 && frame <= 48) {
        api.match.backheelPillT = 1.4;
        api.match.callout = 'BACKHEEL!';
        api.match.calloutT = 1.2;
        api.step(1 / 60, true);
        const ball = api.match.ball;
        api.match.camera.fov = 38;
        api.match.camera.updateProjectionMatrix();
        api.match.camera.position.set(ball.x + 7.4, 4.6, ball.z + 9.2);
        api.match.camera.lookAt(ball.x - 1.2, 0.7, ball.z);
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      if (frame === 49) {
        api.match.skipToPlay();
        api.match.stageRabona();
        api.match.rabonaPillT = 1.6;
        api.match.callout = 'RABONA!';
        api.match.calloutT = 1.3;
      }
      if (frame >= 49 && frame <= 72) {
        api.match.rabonaPillT = 1.3;
        api.match.callout = 'RABONA!';
        api.match.calloutT = 1.1;
        api.step(1 / 60, true);
        const ball = api.match.ball;
        api.match.camera.fov = 36;
        api.match.camera.updateProjectionMatrix();
        api.match.camera.position.set(ball.x - 8.4, 4.8, ball.z + 10.6);
        api.match.camera.lookAt(ball.x + 2.2, 0.8, ball.z - 1.1);
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      if (frame === 73) {
        api.show('match');
        api.match.stageSubstitution();
      }
      if (frame >= 73 && frame <= 104) {
        api.match.subGraphicT = Math.max(api.match.subGraphicT || 0, 1.4);
        api.step(1 / 60, true);
        const runner = api.match.players.find((p) => p.team === 0 && (p.subRunT || 0) > 0) || api.match.userPlayer();
        api.match.camera.fov = 34;
        api.match.camera.updateProjectionMatrix();
        api.match.camera.position.set((runner?.x || -12) + 8.6, 5.4, (runner?.z || -28) + 12.4);
        api.match.camera.lookAt(runner?.x || -12, 1.1, runner?.z || -28);
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      if (frame === 105) {
        api.show('match');
        api.match.stageLinesmanFoam();
        api.match.clearSceneHud();
        api.match.showCommentary('The wall holds as the free kick is lined up.', 3.2);
      }
      if (frame >= 105 && frame <= 128) {
        api.step(1 / 60, true);
        api.match.placeFkFoam();
        api.match.showCommentary('The wall holds as the free kick is lined up.', 2.4);
        const ball = api.match.ball;
        api.match.camera.fov = 36;
        api.match.camera.updateProjectionMatrix();
        api.match.camera.position.set(ball.x - 1.6, 7.8, ball.z + 9.4);
        api.match.camera.lookAt(ball.x + 5.4, 0.05, ball.z - 1.8);
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      if (frame === 129) {
        api.show('match');
        api.match.stageBehindGoalReplay();
      }
      if (frame >= 129) {
        api.match.phase = 'replay';
        api.match.replayCam = 2;
        api.match.replaySlow = true;
        api.match.replaySkipLock = 12;
        api.match.replayClock = 1.18 + (frame - 129) * 0.012;
        api.match.phaseT = 8;
        api.step(0, true);
        api.match.replayCam = 2;
        api.match.replaySlow = true;
        const dir = api.match.replayGoal || 1;
        api.match.ball.x = dir * (52.5 + 0.48);
        api.match.ball.y = 1.02;
        api.match.ball.z = 0.12;
        api.match.updateCamera(1 / 30);
        api.match.syncMeshes(1 / 30);
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      api.step(1 / 60, true);
    }, i);

    await page.evaluate(() => document.getElementById('gamepad-toast')?.classList.add('hidden'));
    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.png`);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(file, Buffer.from(shot.data, 'base64'));
    if (i === 8) stills.difficulty = file;
    if (i === 32) stills.backheel = file;
    if (i === 86) stills.sub = file;
    if (i === 148) stills.replay = file;
  }

  if (stills.difficulty) await copyFile(stills.difficulty, path.join(ARTIFACTS, 'v36_difficulty_setup.png'));
  if (stills.backheel) await copyFile(stills.backheel, path.join(ARTIFACTS, 'v36_backheel_sub.png'));
  if (stills.replay) await copyFile(stills.replay, path.join(ARTIFACTS, 'v36_replay_behindgoal.png'));

  await encodeMp4(OUT_DIR, path.join(ARTIFACTS, 'v36_gameplay.mp4'));

  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    brand: document.querySelector('.game-title')?.textContent,
    htmlTitle: document.title,
    screen: window.__pitchEleven.state.screen,
    phase: window.__pitchEleven.match.phase,
    cam: window.__pitchEleven.match.replayCam,
    slow: !!window.__pitchEleven.match.replaySlow,
  }));

  await browser.close();
  const elapsedMs = Date.now() - started;
  await writeFile(path.join(OUT_DIR, 'meta.json'), JSON.stringify({ errors, badge, elapsedMs, stills }, null, 2));
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else {
    console.log(JSON.stringify({ frames: FRAMES, badge, errors, elapsedMs }, null, 2));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
