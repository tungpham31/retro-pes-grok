import { mkdir, writeFile, rm, copyFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v31-frames';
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
      if (frame < 42) {
        api.step(1 / 15, true);
        return;
      }
      if (frame === 42) {
        api.match.skipIntro();
        api.match.skipToPlay();
      }
      if (frame === 44) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', bubbles: true }));
        api.match.stageShielding();
        api.match.time = 11.35;
      }
      if (frame >= 44 && frame <= 78) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', bubbles: true }));
        const carrier = api.match.ball.owner;
        const presser = api.match.players.find((p) => p.team === 1 && p.role === 'def')
          || api.match.players.find((p) => p.team === 1 && p.role !== 'gk');
        if (carrier) {
          carrier.close = true;
          carrier.vx = 0;
          carrier.vz = 0;
          carrier.x = 2.4;
          carrier.z = 1.1;
        }
        if (presser && carrier) {
          presser.x = carrier.x + 1.28;
          presser.z = carrier.z + 0.08;
          presser.vx = 0;
          presser.vz = 0;
        }
        api.step(1 / 60, true);
        api.step(1 / 60, true);
        if (carrier) {
          carrier.close = true;
          api.match.camera.position.set(carrier.x + 0.35, 2.15, carrier.z - 4.8);
          api.match.camera.lookAt(carrier.x, 1.18, carrier.z);
          api.match.renderer.render(api.match.scene, api.match.camera);
        }
        return;
      }
      if (frame === 79) {
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC', key: 'c', bubbles: true }));
        api.match.skipToPlay();
        const p = api.match.players.find((pl) => pl.team === 0 && pl.slot === 9);
        const marker = api.match.players.find((pl) => pl.team === 1 && pl.role === 'def');
        p.x = 3.6;
        p.z = -0.4;
        p.facing = 0;
        api.match.giveBall(p);
        api.match.controlled = p.id;
        if (marker) {
          marker.x = p.x + 2.2;
          marker.z = p.z + 0.15;
        }
        api.match.charging = true;
        api.match.charge = 0.18;
        api.match.chargeAge = 0.08;
        api.match.shotFake(p, { x: 0.72, z: 0.68, mag: 1 });
      }
      if (frame >= 79 && frame <= 108) {
        api.step(1 / 60, true);
        const p = api.match.ball.owner;
        if (p) {
          api.match.camera.position.set(p.x - 5.4, 4.8, 12.2);
          api.match.camera.lookAt(p.x + 1.1, 1.15, p.z + 0.2);
          api.match.renderer.render(api.match.scene, api.match.camera);
        }
        return;
      }
      if (frame === 109) {
        api.match.stageGkRush();
        const gk = api.match.players.find((p) => p.team === 0 && p.role === 'gk');
        const carrier = api.match.players.find((p) => p.team === 1 && p.slot === 9);
        if (gk && carrier) {
          gk.x = carrier.x - 3.4;
          gk.z = carrier.z - 0.15;
        }
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ', key: 'q', bubbles: true }));
      }
      if (frame >= 109 && frame <= 136) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ', key: 'q', bubbles: true }));
        api.match.gkRushHold = true;
        api.match.gkRushT = Math.max(api.match.gkRushT || 0, 0.4);
        api.step(1 / 60, true);
        api.step(1 / 60, true);
        const gk = api.match.players.find((p) => p.team === 0 && p.role === 'gk');
        const carrier = api.match.ball.owner || api.match.players.find((p) => p.team === 1 && p.slot === 9);
        const focusX = carrier ? (carrier.x + (gk?.x || carrier.x)) * 0.5 : -30;
        const focusZ = carrier ? (carrier.z + (gk?.z || carrier.z)) * 0.5 : 0.4;
        api.match.camera.position.set(focusX - 1.6, 3.15, focusZ + 7.4);
        api.match.camera.lookAt(focusX, 1.05, focusZ);
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      if (frame === 137) {
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyQ', key: 'q', bubbles: true }));
        api.match.gkRushHold = false;
        api.match.gkRushT = 0;
        api.match.stageCelebration('fist');
        const dir = api.match.attackDir(0);
        api.match.ball.x = api.match.oppGoalX(0) + dir * 1.72;
        api.match.ball.y = 1.92;
        api.match.ball.z = 1.55;
        api.match.ball.vx = dir * 24;
        api.match.ball.vy = 0.2;
        api.match.ball.vz = 0.8;
        const goal = api.match.world.goals[dir > 0 ? 1 : 0];
        api.match.goalNetHit = false;
      }
      if (frame >= 137) {
        api.step(1 / 60, true);
        api.step(1 / 60, true);
        const goalX = api.match.oppGoalX(0);
        api.match.camera.position.set(goalX - Math.sign(goalX || 1) * 6.4, 2.55, 5.4);
        api.match.camera.lookAt(goalX + Math.sign(goalX || 1) * 1.7, 1.45, 1.1);
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      api.step(1 / 15, true);
    }, i);

    await page.evaluate(() => document.getElementById('gamepad-toast')?.classList.add('hidden'));
    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.png`);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(file, Buffer.from(shot.data, 'base64'));
    if (i === 18) stills.intro = file;
    if (i === 62) stills.shield = file;
    if (i === 118) stills.rush = file;
    if (i === 146) stills.net = file;
  }

  if (stills.intro) await copyFile(stills.intro, path.join(ARTIFACTS, 'v31_intro_pan.png'));
  if (stills.shield) await copyFile(stills.shield, path.join(ARTIFACTS, 'v31_shield_fakeshot.png'));
  if (stills.rush) await copyFile(stills.rush, path.join(ARTIFACTS, 'v31_gkrush_netripple.png'));
  if (stills.net) await copyFile(stills.net, path.join(ARTIFACTS, 'v31_gkrush_netripple.png'));

  await encodeMp4(OUT_DIR, path.join(ARTIFACTS, 'v31_gameplay.mp4'));

  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    brand: document.querySelector('.game-title')?.textContent,
    htmlTitle: document.title,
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
