import { mkdir, writeFile, rm, copyFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v24-frames';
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
      if (frame === 10) document.querySelector('#form-row [data-form="4-3-3"]')?.click();
      if (frame === 22) document.querySelector('#form-row [data-form="3-5-2"]')?.click();
      if (frame === 34) document.querySelector('#form-row [data-form="4-2-3-1"]')?.click();
      if (frame === 46) document.querySelector('#form-row [data-form="4-4-2"]')?.click();
      if (frame === 58) {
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
      if (frame === 64) api.match.finishLineup();
      if (frame === 68) api.match.skipToPlay();
      if (frame === 72) api.match.stageBicycleKick();
      if (frame === 104) {
        api.match.skipToPlay();
        api.match.stageAdvantage(false);
      }
      if (frame === 132) api.match.stageAdvantage(true);
      if (frame >= 72 && frame <= 100) {
        api.step(1 / 60, false);
        api.step(1 / 60, false);
        api.step(1 / 60, true);
        const p = api.match.players.find((pl) => pl.team === 0 && pl.slot === 9) || api.match.userPlayer();
        if (p) {
          api.match.syncMeshes(1 / 60);
          api.match.camera.position.set(p.x - 4.4, 3.35, p.z + 7.1);
          api.match.camera.lookAt(p.x + 0.4, 1.55, p.z);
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
    if (i === 16) stills.formation = file;
    if (i === 76) stills.bicycle = file;
    if (i === 108) stills.advantage = file;
  }

  if (stills.formation) await copyFile(stills.formation, path.join(ARTIFACTS, 'v24_formation_diagram.jpg'));
  if (stills.bicycle) await copyFile(stills.bicycle, path.join(ARTIFACTS, 'v24_bicycle_fixed.jpg'));
  if (stills.advantage) await copyFile(stills.advantage, path.join(ARTIFACTS, 'v24_advantage_playon.jpg'));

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
