import { mkdir, writeFile, rm, copyFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v35-frames';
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
    api.state.timeOfDay = 'night';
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
      if (frame < 10) {
        api.step(1 / 15, true);
        return;
      }
      if (frame === 10) {
        api.match.skipIntro();
        api.match.skipToPlay();
        api.match.setTimeOfDay('night');
        api.match.stageRoulette();
        api.match.setTimeOfDay('night');
      }
      if (frame >= 10 && frame <= 48) {
        api.match.setTimeOfDay('night');
        api.match.rouletteT = Math.max(api.match.rouletteT || 0, 0.28);
        api.match.roulettePillT = 1.4;
        api.match.callout = 'ROULETTE!';
        api.match.calloutT = 1.2;
        api.step(1 / 60, true);
        const p = api.match.roulettePlayer || api.match.userPlayer();
        api.match.camera.fov = 46;
        api.match.camera.updateProjectionMatrix();
        api.match.camera.position.set((p?.x || 0) - 6.8, 5.1, (p?.z || 0) + 8.8);
        api.match.camera.lookAt((p?.x || 0) - 1.2, 2.4, (p?.z || 0) - 3.6);
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      if (frame === 49) {
        api.match.skipToPlay();
        api.match.stageKnockOn();
        api.match.callout = 'KNOCK-ON!';
        api.match.calloutT = 1.2;
      }
      if (frame >= 49 && frame <= 78) {
        api.match.knockOnPillT = 1.2;
        api.match.callout = 'KNOCK-ON!';
        api.match.calloutT = 1.1;
        api.step(1 / 60, true);
        api.step(1 / 60, true);
        const ball = api.match.ball;
        api.match.camera.fov = 36;
        api.match.camera.updateProjectionMatrix();
        api.match.camera.position.set(ball.x - 8.2, 4.8, ball.z + 11.4);
        api.match.camera.lookAt(ball.x + 2.4, 0.6, ball.z - 1.2);
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      if (frame === 79) {
        api.show('match');
        api.match.callout = '';
        api.match.calloutT = 0;
        api.match.knockOnPillT = 0;
        api.match.stageLinesmanFoam();
      }
      if (frame >= 79 && frame <= 118) {
        api.step(1 / 60, true);
        api.match.placeFkFoam();
        api.match.callout = '';
        api.match.calloutT = 0;
        api.match.knockOnPillT = 0;
        const ar = (api.match.linesmen || []).find((item) => item.flagHold) || api.match.linesmen?.[1];
        if (ar) {
          ar.flagHold = true;
          ar.flagT = 1.2;
          ar.x = api.match.ball.x;
        }
        const ball = api.match.ball;
        api.match.camera.fov = 36;
        api.match.camera.updateProjectionMatrix();
        api.match.camera.position.set(ball.x - 1.6, 7.8, ball.z + 9.4);
        api.match.camera.lookAt(ball.x + 5.4, 0.05, ball.z - 1.8);
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      if (frame === 119) {
        api.show('match');
        api.match.stageHalfTime();
      }
      api.step(1 / 60, true);
      api.match.camera.fov = 28;
      api.match.camera.updateProjectionMatrix();
      api.match.camera.position.set(0, 11.4, 28.2);
      api.match.camera.lookAt(0, 1.1, 0);
      api.match.renderer.render(api.match.scene, api.match.camera);
    }, i);

    await page.evaluate(() => document.getElementById('gamepad-toast')?.classList.add('hidden'));
    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.png`);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(file, Buffer.from(shot.data, 'base64'));
    if (i === 28) stills.roulette = file;
    if (i === 96) stills.foam = file;
    if (i === 140) stills.half = file;
  }

  if (stills.roulette) await copyFile(stills.roulette, path.join(ARTIFACTS, 'v35_roulette_floodlights.png'));
  if (stills.foam) await copyFile(stills.foam, path.join(ARTIFACTS, 'v35_linesman_foam.png'));
  if (stills.half) await copyFile(stills.half, path.join(ARTIFACTS, 'v35_halftime_screen.png'));

  await encodeMp4(OUT_DIR, path.join(ARTIFACTS, 'v35_gameplay.mp4'));

  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    brand: document.querySelector('.game-title')?.textContent,
    htmlTitle: document.title,
    screen: window.__pitchEleven.state.screen,
    phase: window.__pitchEleven.match.phase,
    linesmen: (window.__pitchEleven.match.linesmen || []).length,
    foam: !!window.__pitchEleven.match.fkFoam,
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
