import { mkdir, writeFile, rm, copyFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v25-frames';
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
      if (frame === 2) api.show('setup');
      if (frame === 10) {
        api.state.homeId = 'cro';
        api.state.awayId = 'por';
        api.state.timeOfDay = 'day';
        api.state.stadium = 'sansiro';
        api.state.versus = false;
        api.state.leagueMatch = false;
        api.state.cup = null;
        api.startMatch();
        api.setCaptureMode(true);
      }
      if (frame === 16) api.match.finishLineup();
      if (frame === 20) api.match.skipToPlay();
      if (frame === 24) api.match.stageOneTwoPass();
      if (frame === 62) api.match.stageBicycleKick();
      if (frame === 96) api.match.stageCelebration('airplane');
      if (frame >= 24 && frame <= 58) {
        api.step(1 / 60, false);
        api.step(1 / 60, false);
        api.step(1 / 60, true);
        const runner = api.match.oneTwoRunner || api.match.players.find((pl) => pl.team === 0 && pl.slot === 8);
        if (runner) {
          api.match.syncMeshes(1 / 60);
          api.match.camera.position.set(runner.x - 5.2, 4.4, runner.z + 8.4);
          api.match.camera.lookAt(runner.x + 1.6, 1.45, runner.z);
          api.match.renderer.render(api.match.scene, api.match.camera);
        }
      } else if (frame >= 62 && frame <= 92) {
        const p = api.match.players.find((pl) => pl.team === 0 && pl.slot === 9) || api.match.userPlayer();
        if (p) p.bicycleT = Math.max(p.bicycleT || 0, 0.34);
        api.step(1 / 60, false);
        api.step(1 / 60, true);
        if (p) {
          api.match.syncMeshes(1 / 60);
          api.match.camera.position.set(p.x - 1.7, 1.85, p.z + 3.15);
          api.match.camera.lookAt(p.x + 0.05, 1.05, p.z);
          api.match.renderer.render(api.match.scene, api.match.camera);
        }
      } else if (frame >= 96 && frame <= 140) {
        api.match.cameraFlashT = Math.max(api.match.cameraFlashT || 0, 1.1);
        api.step(1 / 60, false);
        api.step(1 / 60, true);
        const scorer = api.match.celebrationScorer?.() || api.match.userPlayer();
        if (scorer) {
          api.match.syncMeshes(1 / 60);
          api.match.camera.position.set(18, 9.6, 22);
          api.match.camera.lookAt(34, 1.4, -16);
          api.match.renderer.render(api.match.scene, api.match.camera);
        }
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
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 76 });
    await writeFile(file, Buffer.from(shot.data, 'base64'));
    if (i === 36) stills.oneTwo = file;
    if (i === 64) stills.bicycle = file;
    if (i === 102) stills.celebration = file;
  }

  if (stills.bicycle) await copyFile(stills.bicycle, path.join(ARTIFACTS, 'v25_bicycle_boots_fixed.jpg'));
  if (stills.oneTwo) await copyFile(stills.oneTwo, path.join(ARTIFACTS, 'v25_one_two_pass.jpg'));
  if (stills.celebration) await copyFile(stills.celebration, path.join(ARTIFACTS, 'v25_goal_celebration.jpg'));

  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    brand: document.querySelector('.game-title')?.textContent,
    screen: window.__pitchEleven.state.screen,
    phase: window.__pitchEleven.match.phase,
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
