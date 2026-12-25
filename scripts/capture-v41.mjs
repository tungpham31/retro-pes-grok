import { mkdir, writeFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v41-frames';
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
  await page.waitForFunction(() => window.__pitchEleven.state.screen === 'match', null, { timeout: 60000 });
  await page.evaluate(() => {
    window.__pitchEleven.match.setTimeOfDay?.('night');
    window.__pitchEleven.setCaptureMode(true);
  });

  for (let i = 0; i < FRAMES; i++) {
    if (i === 28) {
      await page.evaluate(() => {
        window.__pitchEleven.match.finishLineup?.();
        window.__pitchEleven.match.skipToPlay?.();
        window.__pitchEleven.match.toggleStrategy('wing', 0);
        window.__pitchEleven.step(1 / 20, true);
      });
    }
    if (i === 52) {
      await page.evaluate(() => {
        window.__pitchEleven.match.stageChargedTarget('through');
        window.__pitchEleven.step(1 / 20, true);
      });
    }
    if (i === 78) {
      await page.evaluate(() => {
        window.__pitchEleven.match.stageChargedTarget('early');
        window.__pitchEleven.step(1 / 20, true);
      });
    }
    if (i === 104) {
      await page.evaluate(() => {
        window.__pitchEleven.match.stageKeeperUpCorner();
        window.__pitchEleven.step(1 / 20, true);
      });
    }
    if (i === 138) {
      await page.evaluate(() => {
        window.__pitchEleven.match.stageKeeperUpCorner({ finish: true });
        window.__pitchEleven.step(1 / 20, true);
      });
    }
    await page.evaluate(() => {
      window.__pitchEleven.step(1 / 20, true);
      document.getElementById('gamepad-toast')?.classList.add('hidden');
    });
    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.png`);
    await shot(page, file);
    if (i === 16) await shot(page, path.join(ARTIFACTS, 'v41_stadium_intro_sweep.png'));
    if (i === 54) await shot(page, path.join(ARTIFACTS, 'v41_clean_hud_target_ring.png'));
    if (i === 108) await shot(page, path.join(ARTIFACTS, 'v41_keeper_up_corner.png'));
  }

  await encodeMp4(OUT_DIR, path.join(ARTIFACTS, 'v41_gameplay.mp4'));
  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    htmlTitle: document.title,
    score: window.__pitchEleven.match.score.slice(),
    phase: window.__pitchEleven.match.phase,
    pills: [...document.querySelectorAll('.strategy-hud-pill')].filter((el) => !el.classList.contains('hidden')).map((el) => el.textContent),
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
