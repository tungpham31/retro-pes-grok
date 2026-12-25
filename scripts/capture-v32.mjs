import { mkdir, writeFile, rm, copyFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v32-frames';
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
      if (frame < 18) {
        api.step(1 / 15, true);
        return;
      }
      if (frame === 18) {
        api.match.skipIntro();
        api.match.skipToPlay();
      }
      if (frame === 20) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', bubbles: true }));
        api.match.stageShielding();
      }
      if (frame >= 20 && frame <= 52) {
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
          carrier.facing = Math.PI;
        }
        if (presser && carrier) {
          presser.x = carrier.x + 0.42;
          presser.z = carrier.z + 1.48;
          presser.vx = 0;
          presser.vz = 0;
        }
        api.step(1 / 60, true);
        api.step(1 / 60, true);
        if (carrier) {
          carrier.close = true;
          api.match.camera.position.set(carrier.x + 2.85, 1.50, carrier.z - 1.35);
          api.match.camera.lookAt(carrier.x - 0.05, 1.14, carrier.z);
          api.match.renderer.render(api.match.scene, api.match.camera);
        }
        return;
      }
      if (frame === 53) {
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC', key: 'c', bubbles: true }));
        api.match.skipToPlay();
        const carrier = api.match.players.find((p) => p.team === 0 && p.slot === 8) || api.match.userPlayer();
        const runner = api.match.players.find((p) => p.team === 0 && p.slot === 9);
        carrier.x = -4.2;
        carrier.z = -0.4;
        carrier.facing = 0;
        api.match.giveBall(carrier);
        api.match.controlled = carrier.id;
        if (runner) {
          runner.x = 36.5;
          runner.z = 16.8;
        }
        api.match.charging = true;
        api.match.charge = 0.46;
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', bubbles: true }));
      }
      if (frame >= 53 && frame <= 84) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', bubbles: true }));
        api.step(1 / 60, true);
        api.step(1 / 60, true);
        const carrier = api.match.ball.owner;
        if (carrier) {
          api.match.camera.position.set(carrier.x - 7.4, 6.4, 16.8);
          api.match.camera.lookAt(carrier.x + 1.4, 1.05, carrier.z);
          api.match.renderer.render(api.match.scene, api.match.camera);
        }
        return;
      }
      if (frame === 85) {
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w', bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC', key: 'c', bubbles: true }));
        api.match.skipToPlay();
        const dir = api.match.attackDir(0);
        const shooter = api.match.players.find((p) => p.team === 0 && p.slot === 9);
        shooter.x = api.match.oppGoalX(0) - dir * 13.8;
        shooter.z = 0.7;
        shooter.facing = dir > 0 ? 0 : Math.PI;
        api.match.giveBall(shooter);
        api.match.controlled = shooter.id;
        const gk = api.match.players.find((p) => p.team === 1 && p.role === 'gk');
        if (gk) {
          gk.x = api.match.ownGoalX(1) + api.match.attackDir(1) * 6.4;
          gk.z = 0.15;
        }
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd', bubbles: true }));
      }
      if (frame >= 85 && frame <= 118) {
        if (frame === 87) {
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd', bubbles: true }));
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE', key: 'e', bubbles: true }));
        }
        api.step(1 / 60, true);
        api.step(1 / 60, true);
        const shooter = api.match.players.find((p) => p.team === 0 && p.slot === 9);
        const gk = api.match.players.find((p) => p.team === 1 && p.role === 'gk');
        const focusX = ((shooter?.x || 0) + (gk?.x || 0)) * 0.5;
        api.match.camera.position.set(focusX - 1.6, 3.4, 11.8);
        api.match.camera.lookAt(focusX + 2.2, 1.55, 0.2);
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      if (frame === 119) {
        api.match.skipToPlay();
        const dir = api.match.attackDir(0);
        const shooter = api.match.players.find((p) => p.team === 0 && p.slot === 9);
        shooter.x = api.match.oppGoalX(0) - dir * 15.6;
        shooter.z = 2.1;
        shooter.facing = dir > 0 ? 0 : Math.PI;
        api.match.giveBall(shooter);
        api.match.controlled = shooter.id;
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd', bubbles: true }));
      }
      if (frame >= 119) {
        if (frame === 123) {
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd', bubbles: true }));
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC', key: 'c', bubbles: true }));
        }
        api.step(1 / 60, true);
        api.step(1 / 60, true);
        const goalX = api.match.oppGoalX(0);
        api.match.camera.position.set(goalX - Math.sign(goalX || 1) * 9.4, 3.6, 10.4);
        api.match.camera.lookAt(goalX - Math.sign(goalX || 1) * 1.2, 1.2, -0.4);
        api.match.renderer.render(api.match.scene, api.match.camera);
      }
    }, i);

    await page.evaluate(() => document.getElementById('gamepad-toast')?.classList.add('hidden'));
    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.png`);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(file, Buffer.from(shot.data, 'base64'));
    if (i === 36) stills.shield = file;
    if (i === 68) stills.radar = file;
    if (i === 102) stills.chip = file;
    if (i === 140) stills.finesse = file;
  }

  if (stills.shield) await copyFile(stills.shield, path.join(ARTIFACTS, 'v32_shield_fixed.png'));
  if (stills.chip) await copyFile(stills.chip, path.join(ARTIFACTS, 'v32_chip_finesse.png'));
  if (stills.radar) await copyFile(stills.radar, path.join(ARTIFACTS, 'v32_supercancel_radar.png'));

  await encodeMp4(OUT_DIR, path.join(ARTIFACTS, 'v32_gameplay.mp4'));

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
