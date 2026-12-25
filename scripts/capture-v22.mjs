import { mkdir, writeFile, rm, copyFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v22-frames';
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
      if (frame === 2) {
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
      if (frame === 12) api.match.finishLineup();
      if (frame === 16) api.match.skipToPlay();
      if (frame === 36) {
        api.state.homeId = 'cro';
        api.state.awayId = 'cmr';
        api.startMatch();
        api.setCaptureMode(true);
      }
      if (frame === 44) {
        api.match.finishLineup();
        api.match.skipToPlay();
      }
      if (frame >= 48 && frame <= 56) {
        const p = api.match.players.find((pl) => pl.team === 0 && pl.slot === 9) || api.match.userPlayer();
        if (p) {
          api.match.camera.position.set(p.x + 3.1, 2.05, p.z + 3.4);
          api.match.camera.lookAt(p.x, 1.12, p.z);
          api.match.renderer.render(api.match.scene, api.match.camera);
        }
      }
      if (frame === 64) {
        api.match.stageGkRush();
        api.input.keys.add('KeyG');
      }
      if (frame >= 64 && frame <= 86) api.input.keys.add('KeyG');
      if (frame === 87) api.input.keys.delete('KeyG');
      if (frame === 92) api.match.stageYellowCard(1, 2);
      if (frame === 118) {
        api.input.keys.delete('KeyG');
        api.startLeague('cro');
        api.showLeagueTable();
      }
      if (frame >= 48 && frame <= 56) {
        // Close kit framing already rendered above.
      } else if (api.match.mode === 'match' && api.state.screen === 'match') {
        api.step(1 / 60, false);
        api.step(1 / 60, false);
        api.step(1 / 60, false);
        api.step(1 / 60, true);
      } else if (api.state.screen === 'league' || api.state.screen === 'title') {
        api.match.render(1 / 15);
      } else {
        api.match.render(1 / 15);
        api.step(1 / 60, true);
      }
    }, i);

    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.jpg`);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 76 });
    await writeFile(file, Buffer.from(shot.data, 'base64'));
    if (i === 52) stills.kits = file;
    if (i === 70) stills.rush = file;
    if (i === 100) stills.card = file;
    if (i === 140) stills.table = file;
  }

  if (stills.table) await copyFile(stills.table, path.join(ARTIFACTS, 'v22_league_table.jpg'));
  if (stills.kits) await copyFile(stills.kits, path.join(ARTIFACTS, 'v22_croatia_kits.jpg'));
  if (stills.card) await copyFile(stills.card, path.join(ARTIFACTS, 'v22_ref_card_gk_rush.jpg'));
  else if (stills.rush) await copyFile(stills.rush, path.join(ARTIFACTS, 'v22_ref_card_gk_rush.jpg'));

  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    brand: document.querySelector('.game-title')?.textContent,
    screen: window.__pitchEleven.state.screen,
    league: !!window.__pitchEleven.state.league,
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
