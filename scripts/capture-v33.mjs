import { mkdir, writeFile, rm, copyFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v33-frames';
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
    api.state.timeOfDay = 'evening';
    api.startMatch();
    api.setCaptureMode(true);
    api.match.render(1 / 15);
    document.getElementById('gamepad-toast')?.classList.add('hidden');
  });
  await sleep(80);
  await page.evaluate(() => document.getElementById('gamepad-toast')?.classList.add('hidden'));

  for (let i = 0; i < FRAMES; i++) {
    await page.evaluate((frame) => {
      const api = window.__pitchEleven;
      if (frame < 16) {
        api.step(1 / 15, true);
        return;
      }
      if (frame === 16) {
        api.match.skipIntro();
        api.match.skipToPlay();
        api.match.stageSecondMan();
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd', bubbles: true }));
      }
      if (frame >= 16 && frame <= 58) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd', bubbles: true }));
        if (frame === 28) {
          const tackler = api.match.players.find((p) => p.team === 0 && p.role === 'def' && p !== api.match.userPlayer());
          if (tackler) {
            tackler.x = (api.match.ball.owner?.x || 2) - 1.1;
            tackler.z = (api.match.ball.owner?.z || 0) + 0.4;
            tackler.facing = 0.2;
            api.match.tackle(tackler, true);
            for (let k = 0; k < 5; k++) {
              api.match.turf?.spawnDivot?.(tackler.x + k * 0.38, tackler.z + k * 0.08, -tackler.facing, 1.45);
            }
          }
        }
        api.step(1 / 60, true);
        api.step(1 / 60, true);
        const carrier = api.match.ball.owner;
        const presser = api.match.secondPresser;
        const focusX = ((carrier?.x || 2) + (presser?.x || 3)) * 0.5;
        const focusZ = ((carrier?.z || 0) + (presser?.z || 0)) * 0.5;
        api.match.camera.position.set(focusX - 0.6, 5.4, focusZ + 9.6);
        api.match.camera.lookAt(focusX + 0.4, 0.35, focusZ);
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      if (frame === 59) {
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd', bubbles: true }));
        api.match.skipToPlay();
        api.match.stageKnuckleball();
      }
      if (frame >= 59 && frame <= 104) {
        api.step(1 / 60, true);
        api.step(1 / 60, true);
        const goalX = api.match.oppGoalX(0);
        const ball = api.match.ball;
        api.match.camera.position.set(ball.x - Math.sign(goalX || 1) * 6.4, 3.8, 11.6);
        api.match.camera.lookAt(ball.x + Math.sign(goalX || 1) * 3.2, Math.max(1.1, ball.y), ball.z);
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      if (frame === 105) {
        api.match.skipToPlay();
        api.match.stageStoppage(2);
      }
      if (frame >= 105 && frame <= 128) {
        api.step(1 / 60, true);
        api.step(1 / 60, true);
        api.match.camera.position.set(0.2, 5.4, -18.6);
        api.match.camera.lookAt(0.4, 1.5, -PITCH_Z());
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      if (frame === 129) {
        api.match.stageFullTime();
      }
      api.step(1 / 60, true);
      api.match.renderer.render(api.match.scene, api.match.camera);

      function PITCH_Z() {
        return 36.4;
      }
    }, i);

    await page.evaluate(() => document.getElementById('gamepad-toast')?.classList.add('hidden'));
    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.png`);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(file, Buffer.from(shot.data, 'base64'));
    if (i === 40) stills.press = file;
    if (i === 70) stills.knuckle = file;
    if (i === 150) stills.full = file;
  }

  if (stills.press) await copyFile(stills.press, path.join(ARTIFACTS, 'v33_teampress_divots.png'));
  if (stills.knuckle) await copyFile(stills.knuckle, path.join(ARTIFACTS, 'v33_knuckleball_stoppage.png'));
  if (stills.full) await copyFile(stills.full, path.join(ARTIFACTS, 'v33_fulltime_highlights.png'));

  await encodeMp4(OUT_DIR, path.join(ARTIFACTS, 'v33_gameplay.mp4'));

  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    brand: document.querySelector('.game-title')?.textContent,
    htmlTitle: document.title,
    screen: window.__pitchEleven.state.screen,
    phase: window.__pitchEleven.match.phase,
    highlights: document.getElementById('full-goal-replays')?.textContent || '',
    rematch: document.querySelector('#screen-full [data-action="rematch"]')?.textContent || '',
    swap: document.getElementById('full-swap-sides')?.textContent || '',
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
