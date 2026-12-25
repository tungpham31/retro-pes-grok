import { mkdir, writeFile, rm, copyFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v34-frames';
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
      if (frame < 12) {
        api.step(1 / 15, true);
        return;
      }
      if (frame === 12) {
        api.match.skipIntro();
        api.match.skipToPlay();
        api.match.stageMentalityJumbotron(4);
      }
      if (frame >= 12 && frame <= 52) {
        if (frame === 28) {
          api.match.score[0] = 2;
          api.match.score[1] = 1;
          api.match.jumboGoalT = 2.2;
        }
        api.match.mentality[0] = 4;
        api.match.mentalityPill = 'ALL-OUT ATTACK';
        api.match.mentalityPillT = 2.4;
        api.step(1 / 60, true);
        api.step(1 / 60, true);
        api.match.camera.fov = 42;
        api.match.camera.updateProjectionMatrix();
        api.match.camera.position.set(0.15, 4.95, 12.6);
        api.match.camera.lookAt(0.0, 3.15, -7.4);
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      if (frame === 53) {
        api.match.skipToPlay();
        api.match.stageTacticalCorner('near');
      }
      if (frame >= 53 && frame <= 96) {
        if (frame === 72) api.match.stageTacticalCorner('far');
        api.step(1 / 60, true);
        api.step(1 / 60, true);
        const side = api.match.cornerSide || { x: 1, z: 1 };
        api.match.camera.fov = 34;
        api.match.camera.updateProjectionMatrix();
        api.match.camera.position.set(side.x * 34.2, 14.8, side.z * 18.6);
        api.match.camera.lookAt(side.x * 46.4, 0.2, side.z * 0.6);
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      if (frame === 97) {
        api.match.skipToPlay();
        api.match.stageFingertipSave();
      }
      if (frame >= 97 && frame <= 132) {
        api.step(1 / 60, true);
        api.match.banner = 'FINGERTIP SAVE!';
        api.match.bannerT = 1.4;
        api.match.callout = 'FINGERTIP SAVE!';
        api.match.calloutT = 1.4;
        api.match.finessePillT = 0;
        api.match.chipPillT = 0;
        api.match.fingertipPillT = 1.6;
        const gk = api.match.players.find((p) => p.team === 1 && p.role === 'gk');
        if (gk) {
          gk.tipSave = true;
          gk.diveT = 0.34;
          gk.diveSide = gk.diveSide || 1;
          gk.headerT = 0;
        }
        for (const p of api.match.players) {
          p.headerT = 0;
          p.headerCd = Math.max(p.headerCd || 0, 1.2);
        }
        const gx = gk?.x || api.match.ownGoalX(1);
        api.match.syncMeshes(1 / 60);
        api.match.camera.fov = 30;
        api.match.camera.updateProjectionMatrix();
        api.match.camera.position.set(gx - Math.sign(gx || 1) * 5.4, 2.15, 4.8);
        api.match.camera.lookAt(gx - Math.sign(gx || 1) * 0.2, 1.55, 1.6);
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      if (frame === 133) {
        api.match.skipToPlay();
        api.match.stageWallJump();
      }
      api.step(1 / 60, true);
      api.step(1 / 60, true);
      const taker = api.match.ball.owner;
      api.match.camera.fov = 34;
      api.match.camera.updateProjectionMatrix();
      api.match.camera.position.set((taker?.x || 20) - 6.4, 3.8, 10.8);
      api.match.camera.lookAt((taker?.x || 20) + 4.2, 1.2, taker?.z || 1.4);
      api.match.renderer.render(api.match.scene, api.match.camera);
    }, i);

    await page.evaluate(() => document.getElementById('gamepad-toast')?.classList.add('hidden'));
    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.png`);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(file, Buffer.from(shot.data, 'base64'));
    if (i === 36) stills.mentality = file;
    if (i === 64) stills.corner = file;
    if (i === 97) stills.fingertip = file;
  }

  if (stills.mentality) await copyFile(stills.mentality, path.join(ARTIFACTS, 'v34_mentality_jumbotron.png'));
  if (stills.corner) await copyFile(stills.corner, path.join(ARTIFACTS, 'v34_corner_tactics.png'));
  if (stills.fingertip) await copyFile(stills.fingertip, path.join(ARTIFACTS, 'v34_fingertip_save.png'));

  await encodeMp4(OUT_DIR, path.join(ARTIFACTS, 'v34_gameplay.mp4'));

  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    brand: document.querySelector('.game-title')?.textContent,
    htmlTitle: document.title,
    screen: window.__pitchEleven.state.screen,
    phase: window.__pitchEleven.match.phase,
    mentality: window.__pitchEleven.match.mentality?.[0],
    jumbo: !!window.__pitchEleven.match.world.jumbotron,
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
