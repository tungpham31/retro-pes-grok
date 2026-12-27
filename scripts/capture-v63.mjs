import { mkdir, writeFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v63-frames';
const ARTIFACTS = process.env.ARTIFACT_DIR || '/opt/cursor/artifacts';
const WIDTH = 1280;
const HEIGHT = 720;
const FRAMES = 240;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(url, tries = 50) {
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

async function shot(page, file) {
  await page.screenshot({ path: file, type: 'png', timeout: 120000, animations: 'disabled' });
}

async function main() {
  const started = Date.now();
  await waitForServer(BASE);
  await rm(OUT_DIR, { recursive: true, force: true });
  await mkdir(OUT_DIR, { recursive: true });
  await mkdir(ARTIFACTS, { recursive: true });

  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    headless: true,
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
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  await page.addInitScript(() => {
    localStorage.setItem('retro-pes-username', 'Steven');
    localStorage.setItem('ubunbun-commentary', '1');
  });
  await page.goto(`${BASE}?mode=cpu_vs_cpu&weather=day`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__pitchEleven?.match, null, { timeout: 90000 });
  await page.evaluate(() => {
    document.getElementById('name-modal')?.classList.add('hidden');
    document.getElementById('gamepad-toast')?.classList.add('hidden');
    window.__pitchEleven.setCaptureMode(true);
  });
  await page.waitForFunction(() => window.__pitchEleven.state.screen === 'match' && window.__pitchEleven.match.cpuVsCpu, null, { timeout: 180000 });
  await page.evaluate(() => {
    window.__pitchEleven.match.finishLineup?.();
    window.__pitchEleven.match.skipToPlay?.();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.cameraMode = 'wide';
    document.getElementById('stadium-intro')?.classList.add('hidden');
    document.getElementById('lineup-sweep')?.classList.add('hidden');
    for (let n = 0; n < 24; n++) window.__pitchEleven.step(1 / 20, true);
    window.__pitchEleven.match.setTimeOfDay?.('day');
    window.__pitchEleven.match.setWeather?.('clear');
    for (let n = 0; n < 80; n++) {
      window.__pitchEleven.step(1 / 20, true);
      const match = window.__pitchEleven.match;
      if (match.phase === 'play' && n > 24 && Math.abs(match.ball.z) < 22) break;
    }
  });
  if (process.env.CAPTURE_STILLS === '1') {
    await shot(page, path.join(ARTIFACTS, 'v63_wide.png'));
  }

  let capturedAction = false;
  for (let i = 0; i < FRAMES; i++) {
    await page.evaluate(() => {
      window.__pitchEleven.step(1 / 20, true);
      document.getElementById('gamepad-toast')?.classList.add('hidden');
    });
    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.png`);
    await shot(page, file);
    if (process.env.CAPTURE_STILLS === '1' && i >= 72 && i <= 180) {
      const live = await page.evaluate(() => {
        const match = window.__pitchEleven.match;
        const skill = (match.rouletteT || 0) > 0 || (match.bodyFeintT || 0) > 0 || match.players.some((p) => p.slide && p.tackleT > 0);
        const celebrating = match.players.some((p) => (p.celebT || 0) > 0);
        const ball = match.projectToScreen(match.ball.x, match.ball.y || 0.2, match.ball.z);
        const ballOn = ball.x > 80 && ball.x < 1200 && ball.y > 80 && ball.y < 640;
        const visible = match.players.filter((p) => {
          if (!match.isOnPitch(p) || p.role === 'gk') return false;
          const s = match.projectToScreen(p.x, 1.0, p.z);
          return s.x > 40 && s.x < 1240 && s.y > 40 && s.y < 680;
        }).length;
        return match.phase === 'play' && !celebrating && ballOn && visible >= 5 && match.message !== 'THROW IN' && Math.abs(match.ball.z) < 28 && (skill || Math.abs(match.ball.x) > 8);
      });
      if (live && !capturedAction) {
        await page.evaluate(() => {
          window.__pitchEleven.match.calloutT = 0;
          window.__pitchEleven.match.bannerT = 0;
          window.__pitchEleven.match.commentaryT = 0;
          document.getElementById('callout')?.classList.add('hidden');
          document.getElementById('banner')?.classList.add('hidden');
          document.getElementById('commentary')?.classList.add('hidden');
        });
        await shot(page, path.join(ARTIFACTS, 'v63_action.png'));
        capturedAction = true;
      }
    }
  }

  await encodeMp4(OUT_DIR, path.join(ARTIFACTS, 'v63_gameplay.mp4'));

  if (process.env.CAPTURE_STILLS === '1' && !capturedAction) {
    await shot(page, path.join(ARTIFACTS, 'v63_action.png'));
    capturedAction = true;
  }

  if (process.env.CAPTURE_STILLS === '1') {
    await page.evaluate(() => {
      const match = window.__pitchEleven.match;
      match.skipToPlay?.();
      match.stageV63Closeup();
      match.setTimeOfDay?.('day');
      match.setWeather?.('clear');
      const italy = match.players.find((p) => p.team === 1 && p.slot === 9 && match.isOnPitch(p))
        || (match.closeupPin || []).find((pin) => pin.p?.team === 1)?.p;
      const brazil = match.players.find((p) => p.team === 0 && p.slot === 9 && match.isOnPitch(p))
        || (match.closeupPin || []).find((pin) => pin.p?.team === 0)?.p;
      if (italy) {
        italy.x = 0.58;
        italy.z = 5.20;
        italy.facing = -Math.PI / 2 + 0.30;
        italy.vx = 0;
        italy.vz = 0;
      }
      if (brazil) {
        brazil.x = -0.58;
        brazil.z = 5.20;
        brazil.facing = -Math.PI / 2 - 0.30;
        brazil.vx = 0;
        brazil.vz = 0;
      }
      match.closeupPin = [italy, brazil].filter(Boolean).map((p) => ({ p, x: p.x, z: p.z, facing: p.facing }));
      match.holdCamT = 8;
      match.calloutT = 0;
      match.bannerT = 0;
      match.holdCloseupPin?.(0);
      match.syncMeshes(1);
      for (const p of match.players) {
        if (p !== italy && p !== brazil && p.mesh) p.mesh.visible = false;
      }
      if (italy?.mesh) {
        italy.mesh.visible = true;
        italy.mesh.rotation.y = -italy.facing;
      }
      if (brazil?.mesh) {
        brazil.mesh.visible = true;
        brazil.mesh.rotation.y = -brazil.facing;
      }
      document.getElementById('stadium-intro')?.classList.add('hidden');
      document.getElementById('lineup-sweep')?.classList.add('hidden');
      if (match.ref?.mesh) match.ref.mesh.visible = false;
      match.camera.position.copy(match.camPos);
      match.camera.lookAt(match.look);
      match.renderer.render(match.scene, match.camera);
      document.getElementById('cpu-spectator-bar')?.classList.add('hidden');
      document.getElementById('banner')?.classList.add('hidden');
      document.getElementById('callout')?.classList.add('hidden');
      document.getElementById('stadium-intro')?.classList.add('hidden');
      document.getElementById('lineup-sweep')?.classList.add('hidden');
      document.getElementById('gamepad-toast')?.classList.add('hidden');
      document.getElementById('letterbox')?.classList.remove('on');
      document.getElementById('hud')?.classList.add('hidden');
      document.getElementById('cpu-vs-cpu-badge')?.classList.add('hidden');
      document.getElementById('lineup-sweep')?.classList.add('hidden');
      document.getElementById('stadium-intro')?.classList.add('hidden');
    });
    await shot(page, path.join(ARTIFACTS, 'v63_closeup.png'));

    await page.evaluate(() => {
      const match = window.__pitchEleven.match;
      match.skipToPlay?.();
      match.stageV63FrontCloseup();
      match.setTimeOfDay?.('day');
      match.setWeather?.('clear');
      match.holdCamT = 8;
      match.holdCloseupPin?.(0);
      match.syncMeshes(1);
      match.holdCloseupPin?.(0);
      const pins = match.closeupPin || [];
      for (const p of match.players) {
        if (!pins.some((pin) => pin.p === p) && p.mesh) p.mesh.visible = false;
      }
      if (match.ref?.mesh) match.ref.mesh.visible = false;
      match.camera.position.copy(match.camPos);
      match.camera.lookAt(match.look);
      match.renderer.render(match.scene, match.camera);
      document.getElementById('hud')?.classList.add('hidden');
      document.getElementById('cpu-vs-cpu-badge')?.classList.add('hidden');
      document.getElementById('cpu-spectator-bar')?.classList.add('hidden');
      document.getElementById('banner')?.classList.add('hidden');
      document.getElementById('callout')?.classList.add('hidden');
    });
    await shot(page, path.join(ARTIFACTS, 'v63_front_closeup.png'));

    await page.evaluate(() => {
      const match = window.__pitchEleven.match;
      match.stageV63Touchline();
      for (let n = 0; n < 10; n++) window.__pitchEleven.step(1 / 20, true);
    });
    await shot(page, path.join(ARTIFACTS, 'v63_bottom_touchline_check.png'));
  }

  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    htmlTitle: document.title,
    cpuBadge: document.getElementById('cpu-vs-cpu-badge')?.textContent,
    score: window.__pitchEleven.match.score.slice(),
    phase: window.__pitchEleven.match.phase,
    cpuVsCpu: !!window.__pitchEleven.match.cpuVsCpu,
  }));
  await browser.close();
  const elapsedMs = Date.now() - started;
  await writeFile(path.join(OUT_DIR, 'meta.json'), JSON.stringify({ badge, elapsedMs }, null, 2));
  console.log(JSON.stringify({ frames: FRAMES, badge, elapsedMs }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
