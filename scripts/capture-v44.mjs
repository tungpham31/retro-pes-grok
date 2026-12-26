import { mkdir, writeFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v44-frames';
const ARTIFACTS = process.env.ARTIFACT_DIR || '/opt/cursor/artifacts';
const WIDTH = 1280;
const HEIGHT = 720;
const FRAMES = 210;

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
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__pitchEleven?.match, null, { timeout: 90000 });
  await page.evaluate(() => {
    document.getElementById('name-modal')?.classList.add('hidden');
    document.getElementById('gamepad-toast')?.classList.add('hidden');
    window.__pitchEleven.setCaptureMode(true);
  });

  await page.evaluate(() => document.querySelector('#screen-title [data-action="quick-match"]')?.click());
  await page.waitForFunction(() => window.__pitchEleven.state.screen === 'match', null, { timeout: 180000 });
  await page.evaluate(() => {
    window.__pitchEleven.match.finishLineup?.();
    window.__pitchEleven.match.skipToPlay?.();
    window.__pitchEleven.setCaptureMode(true);
    for (let n = 0; n < 18; n++) window.__pitchEleven.step(1 / 20, true);
  });

  for (let i = 0; i < FRAMES; i++) {
    if (i === 8) {
      await page.evaluate(() => {
        window.__pitchEleven.match.stageV44Closeup();
        window.__pitchEleven.match.updateCamera(1 / 20);
        for (let n = 0; n < 16; n++) window.__pitchEleven.step(1 / 20, true);
      });
    }
    if (i === 42) {
      await page.evaluate(() => {
        window.__pitchEleven.match.stageV44SprintCutStrike('sprint');
        window.__pitchEleven.step(1 / 20, true);
      });
    }
    if (i === 68) {
      await page.evaluate(() => {
        window.__pitchEleven.match.stageV44SprintCutStrike('cut');
        window.__pitchEleven.step(1 / 20, true);
      });
    }
    if (i === 92) {
      await page.evaluate(() => {
        window.__pitchEleven.match.stageV44SprintCutStrike('pass');
        window.__pitchEleven.step(1 / 20, true);
      });
    }
    if (i === 118) {
      await page.evaluate(() => {
        window.__pitchEleven.match.stageV44SprintCutStrike('tackle');
        window.__pitchEleven.step(1 / 20, true);
      });
    }
    if (i === 142) {
      await page.evaluate(() => {
        window.__pitchEleven.match.stageV44SprintCutStrike('strike');
        window.__pitchEleven.step(1 / 20, true);
      });
    }
    if (i === 176) {
      await page.evaluate(() => {
        window.__pitchEleven.match.stageV44Touchline();
        for (let n = 0; n < 10; n++) window.__pitchEleven.step(1 / 20, true);
      });
    }
    await page.evaluate((frame) => {
      const match = window.__pitchEleven.match;
      if (frame > 10 && frame < 40) {
        const p = match.userPlayer();
        if (p) match.drivePlayer(p, 0.15, 0.04, false, 1 / 20, true);
      }
      if (frame >= 42 && frame < 66) {
        const p = match.userPlayer();
        if (p) match.drivePlayer(p, 1, 0.02, true, 1 / 20, true);
      }
      if (frame >= 68 && frame < 90) {
        const p = match.userPlayer();
        if (p) match.drivePlayer(p, -0.15, 1, true, 1 / 20, true);
      }
      if (frame >= 176 && frame < 208) {
        const p = match.userPlayer();
        if (p) {
          p.z = Math.min(p.z, 32.6);
          match.ball.z = Math.min(match.ball.z, 32.7);
          match.drivePlayer(p, 1, 0, false, 1 / 20, true);
        }
      }
      window.__pitchEleven.step(1 / 20, true);
      document.getElementById('gamepad-toast')?.classList.add('hidden');
    }, i);
    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.png`);
    await shot(page, file);
    if (process.env.CAPTURE_STILLS === '1') {
      if (i === 12) {
        await page.evaluate(() => {
          const match = window.__pitchEleven.match;
          match.stageV44Closeup();
          match.holdCamT = 8;
          for (let n = 0; n < 6; n++) window.__pitchEleven.step(1 / 20, true);
          match.camera.position.copy(match.camPos);
          match.camera.lookAt(match.look);
          match.renderer.render(match.scene, match.camera);
        });
        await shot(page, path.join(ARTIFACTS, 'v44_closeup_models_duel.png'));
      }
      if (i === 146) {
        await page.evaluate(() => {
          const match = window.__pitchEleven.match;
          match.stageV44SprintCutStrike('cut');
          match.holdCamT = 8;
          for (let n = 0; n < 4; n++) window.__pitchEleven.step(1 / 20, true);
          match.camera.position.copy(match.camPos);
          match.camera.lookAt(match.look);
          match.renderer.render(match.scene, match.camera);
        });
        await shot(page, path.join(ARTIFACTS, 'v44_sprint_cut_strike.png'));
      }
      if (i === 180) await shot(page, path.join(ARTIFACTS, 'v44_bottom_touchline_check.png'));
    }
  }

  await encodeMp4(OUT_DIR, path.join(ARTIFACTS, 'v44_gameplay.mp4'));
  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    htmlTitle: document.title,
    score: window.__pitchEleven.match.score.slice(),
    phase: window.__pitchEleven.match.phase,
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
