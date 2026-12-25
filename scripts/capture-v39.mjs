import { mkdir, writeFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v39-frames';
const ARTIFACTS = process.env.ARTIFACT_DIR || '/opt/cursor/artifacts';
const WIDTH = 1280;
const HEIGHT = 720;
const FRAMES = 195;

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

async function makePage(browser, username) {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  await page.addInitScript((name) => {
    localStorage.setItem('retro-pes-username', name);
    localStorage.setItem('ubunbun-commentary', '1');
  }, username);
  return page;
}

async function boot(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__pitchEleven?.match, null, { timeout: 90000 });
  await page.evaluate(() => {
    document.getElementById('name-modal')?.classList.add('hidden');
    document.getElementById('gamepad-toast')?.classList.add('hidden');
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

  const launch = {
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
  };
  const hostBrowser = await chromium.launch(launch);
  const guestBrowser = await chromium.launch(launch);

  const host = await makePage(hostBrowser, 'Steven');
  const guest = await makePage(guestBrowser, 'Friend');
  await boot(host, BASE);
  await host.evaluate(() => {
    window.__pitchEleven.setCaptureMode(true);
    document.getElementById('gamepad-toast')?.classList.add('hidden');
  });

  await host.evaluate(() => document.querySelector('#screen-title [data-action="online"]')?.click());
  await host.evaluate(() => document.querySelector('[data-action="online-create"]')?.click());
  await host.waitForFunction(() => window.__pitchEleven.online.debug().code, null, { timeout: 15000 });
  const code = await host.evaluate(() => window.__pitchEleven.online.debug().code);
  await boot(guest, `${new URL(BASE).origin}/?room=${code}`);
  await guest.waitForFunction(() => window.__pitchEleven.online.debug().role === 'guest', null, { timeout: 30000 });
  await guest.evaluate(() => window.__pitchEleven.setCaptureMode(true));
  await host.waitForFunction(() => !!window.__pitchEleven.online.debug().room?.guest, null, { timeout: 30000 });
  await sleep(300);

  await host.evaluate(() => document.getElementById('lobby-kickoff')?.click());
  await host.waitForFunction(() => window.__pitchEleven.state.screen === 'match', null, { timeout: 60000 });
  await guest.waitForFunction(() => window.__pitchEleven.state.screen === 'match', null, { timeout: 60000 });
  await host.evaluate(() => {
    window.__pitchEleven.match.finishLineup?.();
    window.__pitchEleven.match.skipToPlay?.();
    window.__pitchEleven.setCaptureMode(true);
  });
  await guest.evaluate(() => {
    window.__pitchEleven.match.finishLineup?.();
    window.__pitchEleven.setCaptureMode(true);
  });

  for (let i = 0; i < FRAMES; i++) {
    if (i === 18) {
      await host.evaluate(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS', key: 's', bubbles: true }));
        window.__pitchEleven.step(1 / 20, false);
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyS', key: 's', bubbles: true }));
      });
    }
    if (i === 42) {
      await host.evaluate(() => {
        window.__pitchEleven.match.forceSweetSpotCharge();
        window.__pitchEleven.step(1 / 20, true);
      });
    }
    if (i === 58) {
      await host.evaluate(() => {
        window.__pitchEleven.match.fireSweetSpotShot();
      });
    }
    if (i === 78) {
      await host.evaluate(() => window.__pitchEleven.online.forceGoal());
    }
    if (i === 172) {
      await host.evaluate(() => {
        window.__pitchEleven.match.finishReplay?.();
        window.__pitchEleven.match.skipToPlay?.();
        window.__pitchEleven.match.replayLabel = false;
        window.__pitchEleven.match.forceStatsTicker();
      });
    }
    await guest.evaluate((frame) => {
      if (frame < 36) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowLeft', key: 'ArrowLeft', bubbles: true }));
      } else {
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowLeft', key: 'ArrowLeft', bubbles: true }));
      }
      window.__pitchEleven.step(1 / 20, false);
    }, i);
    await host.evaluate(() => {
      window.__pitchEleven.step(1 / 20, true);
      document.getElementById('gamepad-toast')?.classList.add('hidden');
    });
    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.png`);
    await shot(host, file);
    if (i === 12) await shot(host, path.join(ARTIFACTS, 'v39_online_hud_clean.png'));
    if (i === 50) await shot(host, path.join(ARTIFACTS, 'v39_stats_and_power.png'));
    if (i === 136) await shot(host, path.join(ARTIFACTS, 'v39_corner_celebration.png'));
    if (i === 182) await shot(host, path.join(OUT_DIR, 'ticker_check.png'));
  }

  await encodeMp4(OUT_DIR, path.join(ARTIFACTS, 'v39_gameplay.mp4'));
  const badge = await host.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    htmlTitle: document.title,
    score: window.__pitchEleven.match.score.slice(),
    phase: window.__pitchEleven.match.phase,
    online: window.__pitchEleven.online.debug(),
    badge: document.getElementById('hud-online-badge')?.textContent,
  }));
  await hostBrowser.close();
  await guestBrowser.close();
  const elapsedMs = Date.now() - started;
  await writeFile(path.join(OUT_DIR, 'meta.json'), JSON.stringify({ badge, elapsedMs }, null, 2));
  console.log(JSON.stringify({ frames: FRAMES, badge, elapsedMs }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
