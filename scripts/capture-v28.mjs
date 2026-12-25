import { mkdir, writeFile, rm, copyFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v28-frames';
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
  });
  const cdp = await page.target().createCDPSession();
  const stills = {};

  for (let i = 0; i < FRAMES; i++) {
    await page.evaluate((frame) => {
      const api = window.__pitchEleven;
      const tap = (code) => {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: code, key: code, bubbles: true }));
        api.step(1 / 60, true);
        window.dispatchEvent(new KeyboardEvent('keyup', { code: code, key: code, bubbles: true }));
      };
      if (frame === 2) {
        api.state.homeId = 'bra';
        api.state.awayId = 'cmr';
        api.state.timeOfDay = 'night';
        api.state.stadium = 'sansiro';
        api.state.weather = 'rain';
        api.state.versus = false;
        api.state.leagueMatch = false;
        api.state.cup = null;
        api.startMatch();
        api.setCaptureMode(true);
      }
      if (frame === 6) api.match.finishLineup();
      if (frame === 8) {
        api.match.skipToPlay();
        api.match.stageRainBounce();
      }
      if (frame === 36) {
        api.match.stageKeeperHold();
      }
      if (frame === 48) tap('KeyQ');
      if (frame === 62) {
        api.match.skipToPlay();
        api.match.setCameraMode('wide');
      }
      if (frame === 66) tap('KeyV');
      if (frame === 74) tap('KeyV');
      if (frame === 84) {
        api.match.stageOneTouchShot();
      }
      if (frame === 98) {
        const receiver = api.match.players.find((p) => p.team === 0 && p.slot === 9);
        if (receiver) api.match.controlled = receiver.id;
        tap('KeyD');
      }
      if (frame === 122 && api.match.phase === 'goal') {
        api.match.phaseT = 0.02;
      }
      if (frame === 128) {
        if (api.match.phase !== 'replay' && api.match.phase !== 'goal') api.match.stageGoalReplayTelemetry();
      }
      if (frame === 132 && api.match.phase === 'goal') {
        api.match.phaseT = 0.02;
      }
      if (frame >= 8 && frame <= 34) {
        api.step(1 / 60, false);
        api.step(1 / 60, true);
        const ball = api.match.ball;
        api.match.syncMeshes(1 / 60);
        api.match.camera.position.set(ball.x - 3.6, 2.8, 9.8);
        api.match.camera.lookAt(ball.x + 0.8, 0.35, ball.z);
        api.match.renderer.render(api.match.scene, api.match.camera);
        api.step(0, true);
      } else if (frame >= 36 && frame <= 60) {
        api.step(1 / 60, true);
        const gk = api.match.players.find((p) => p.team === 0 && p.role === 'gk');
        if (gk) {
          api.match.camera.position.set(gk.x + 7.2, 5.4, 15.2);
          api.match.camera.lookAt(gk.x + 3.4, 1.05, gk.z);
          api.match.renderer.render(api.match.scene, api.match.camera);
        }
      } else if (api.match.mode === 'match' && api.state.screen === 'match') {
        api.step(1 / 60, false);
        api.step(1 / 60, true);
      } else {
        api.match.render(1 / 15);
        api.step(1 / 60, true);
      }
    }, i);

    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.jpg`);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 78 });
    await writeFile(file, Buffer.from(shot.data, 'base64'));
    if (i === 22) stills.rain = file;
    if (i === 42) stills.gk = file;
    if (i === 140) stills.replay = file;
  }

  if (stills.rain) await copyFile(stills.rain, path.join(ARTIFACTS, 'v28_rain_glare_fixed.jpg'));
  if (stills.gk) await copyFile(stills.gk, path.join(ARTIFACTS, 'v28_gk_distribution.jpg'));
  if (stills.replay) await copyFile(stills.replay, path.join(ARTIFACTS, 'v28_replay_telemetry.jpg'));

  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    brand: document.querySelector('.game-title')?.textContent,
    screen: window.__pitchEleven.state.screen,
    phase: window.__pitchEleven.match.phase,
    weather: window.__pitchEleven.match.weather,
    camera: window.__pitchEleven.match.cameraMode,
    telemetry: document.getElementById('replay-telemetry')?.textContent || '',
    gkHint: document.getElementById('gk-dist-hint')?.textContent || '',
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
