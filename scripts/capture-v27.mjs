import { mkdir, writeFile, rm, copyFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v27-frames';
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
      if (frame === 2) {
        api.state.homeId = 'bra';
        api.state.awayId = 'ita';
        api.show('setup');
      }
      if (frame === 28) {
        api.state.homeId = 'bra';
        api.state.awayId = 'cmr';
        api.state.timeOfDay = 'day';
        api.state.stadium = 'sansiro';
        api.state.weather = 'clear';
        api.state.versus = false;
        api.state.leagueMatch = false;
        api.state.cup = null;
        api.startMatch();
        api.setCaptureMode(true);
      }
      if (frame === 32) api.match.finishLineup();
      if (frame === 36) api.match.skipToPlay();
      if (frame === 40) api.match.toggleStrategy('counter');
      if (frame === 58) api.match.toggleStrategy('wing');
      if (frame === 70) api.match.stageStepOver();
      if (frame === 108) {
        api.state.weather = 'rain';
        api.match.stageRainBounce();
      }
      if (frame >= 40 && frame <= 66) {
        api.step(1 / 60, false);
        api.step(1 / 60, false);
        api.step(1 / 60, true);
        api.match.syncMeshes(1 / 60);
        api.match.renderer.render(api.match.scene, api.match.camera);
      } else if (frame >= 70 && frame <= 104) {
        api.step(1 / 60, false);
        api.step(1 / 60, true);
        const carrier = api.match.stepOverPlayer || api.match.userPlayer();
        api.match.callout = 'STEP-OVER';
        api.match.calloutT = Math.max(api.match.calloutT || 0, 0.4);
        api.match.commentary = api.match.commentary || 'A crisp step-over leaves the defender lunging!';
        api.match.commentaryT = Math.max(api.match.commentaryT || 0, 0.4);
        api.match.syncMeshes(1 / 60);
        api.match.camera.position.set(carrier.x - 5.6, 4.4, 13.8);
        api.match.camera.lookAt(carrier.x + 1.4, 1.05, carrier.z);
        api.match.renderer.render(api.match.scene, api.match.camera);
      } else if (frame >= 108 && frame <= 166) {
        api.step(1 / 60, false);
        api.step(1 / 60, true);
        const ball = api.match.ball;
        api.match.syncMeshes(1 / 60);
        api.match.camera.position.set(ball.x - 3.6, 2.8, 9.8);
        api.match.camera.lookAt(ball.x + 0.8, 0.35, ball.z);
        api.match.renderer.render(api.match.scene, api.match.camera);
      } else if (api.match.mode === 'match' && api.state.screen === 'match') {
        api.step(1 / 60, false);
        api.step(1 / 60, false);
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
    if (i === 18) stills.ratings = file;
    if (i === 72) stills.step = file;
    if (i === 114) stills.rain = file;
  }

  if (stills.ratings) await copyFile(stills.ratings, path.join(ARTIFACTS, 'v27_team_ratings.jpg'));
  if (stills.step) await copyFile(stills.step, path.join(ARTIFACTS, 'v27_stepover_tactics.jpg'));
  if (stills.rain) await copyFile(stills.rain, path.join(ARTIFACTS, 'v27_rain_splashes.jpg'));

  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    brand: document.querySelector('.game-title')?.textContent,
    screen: window.__pitchEleven.state.screen,
    phase: window.__pitchEleven.match.phase,
    weather: window.__pitchEleven.match.weather,
    strategy: window.__pitchEleven.match.strategy,
    callout: document.getElementById('callout')?.textContent || '',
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
