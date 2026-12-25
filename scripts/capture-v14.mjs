import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v14-frames';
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

  for (let i = 0; i < 18; i++) {
    await page.screenshot({ path: path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 80 });
    await sleep(16);
  }

  await page.evaluate(() => {
    const api = window.__pitchEleven;
    api.state.homeId = 'arg';
    api.state.awayId = 'bra';
    api.startMatch();
    api.setCaptureMode(true);
    api.match.skipToPlay();
    api.match.phase = 'play';
    const arg = api.match.players.find((p) => p.team === 0 && p.slot === 9);
    const bra = api.match.players.find((p) => p.team === 1 && p.slot === 9);
    if (arg) {
      arg.x = -4;
      arg.z = -3;
    }
    if (bra) {
      bra.x = 4;
      bra.z = 3;
    }
    api.match.ball.x = 0;
    api.match.ball.z = 0;
    api.step(1 / 60, true);
  });

  for (let i = 18; i < FRAMES; i++) {
    await page.evaluate((frame) => {
      const api = window.__pitchEleven;
      const match = api.match;
      if (frame === 42) match.stagePenalty();
      if (frame === 58) {
        match.penaltyAim = 0.72;
        match.lobCharge = 0.78;
      }
      if (frame === 70 && match.ball.owner) match.takePenalty(match.ball.owner, 0.8);
      if (frame === 108) {
        match.replayLabel = false;
        match.phase = 'play';
        match.startShootout();
        match.shootout.kicks = [[true, false, true], [true, true]];
        match.prepareShootoutKick();
      }
      if (frame === 128) {
        match.penaltyAim = -0.64;
      }
      if (frame === 138 && match.ball.owner) match.takePenalty(match.ball.owner, 0.74);
      api.step(1 / 60, false);
      api.step(1 / 60, false);
      api.step(1 / 60, false);
      api.step(1 / 60, true);
    }, i);

    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 80 });
  }

  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    brand: document.querySelector('.game-title')?.textContent,
    shootout: !!window.__pitchEleven.match.shootout,
    kits: [window.__pitchEleven.state.homeId, window.__pitchEleven.state.awayId],
  }));

  await browser.close();
  const elapsedMs = Date.now() - started;
  await writeFile(path.join(OUT_DIR, 'meta.json'), JSON.stringify({ errors, badge, elapsedMs }, null, 2));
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
