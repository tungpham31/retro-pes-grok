import { mkdir, writeFile, rm, copyFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v21-frames';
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
      if (frame === 4) {
        api.state.timeOfDay = 'day';
        api.state.stadium = 'oldtrafford';
        api.state.versus = false;
        api.startMatch();
        api.setCaptureMode(true);
      }
      if (frame === 16) api.match.finishLineup();
      if (frame === 20) api.match.skipToPlay();
      if (frame === 48) {
        api.state.stadium = 'maracana';
        api.startVersus();
        api.setCaptureMode(true);
      }
      if (frame === 58) {
        api.match.finishLineup();
        api.match.stageVersusPlay();
      }
      if (frame >= 60 && frame <= 86) {
        api.input.keys.add('ArrowRight');
        api.input.keys.add('KeyL');
      }
      if (frame === 87) {
        api.input.keys.delete('ArrowRight');
        api.input.keys.delete('KeyL');
        api.input.pressed.add('KeyS');
      }
      if (frame === 96) {
        api.state.cup = { playerTeamId: 'bra' };
        api.state.stadium = 'sansiro';
        api.startMatch({ extraTime: true, versus: false });
        api.setCaptureMode(true);
      }
      if (frame === 104) {
        api.match.finishLineup();
        api.match.stageExtraTime();
      }
      if (frame === 128) {
        api.state.cup = null;
        api.startTraining();
        api.setCaptureMode(true);
      }
      if (api.match.mode === 'match' && api.state.screen === 'match') {
        api.step(1 / 60, false);
        api.step(1 / 60, false);
        api.step(1 / 60, false);
        api.step(1 / 60, true);
      } else if (api.match.mode === 'match') {
        api.match.render(1 / 15);
        api.step(1 / 60, true);
      } else {
        api.match.render(1 / 15);
      }
    }, i);

    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.jpg`);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 76 });
    await writeFile(file, Buffer.from(shot.data, 'base64'));
    if (i === 36) stills.oldTrafford = file;
    if (i === 78) stills.maracana = file;
    if (i === 116) stills.extra = file;
    if (i === 148) stills.training = file;
  }

  if (stills.oldTrafford) await copyFile(stills.oldTrafford, path.join(ARTIFACTS, 'v21_old_trafford.jpg'));
  if (stills.maracana) await copyFile(stills.maracana, path.join(ARTIFACTS, 'v21_maracana_2p.jpg'));
  if (stills.extra) await copyFile(stills.extra, path.join(ARTIFACTS, 'v21_extra_time.jpg'));

  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    brand: document.querySelector('.game-title')?.textContent,
    phase: window.__pitchEleven.match.phase,
    screen: window.__pitchEleven.state.screen,
    training: !!window.__pitchEleven.match.training,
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
