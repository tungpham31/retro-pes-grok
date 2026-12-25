import { mkdir, writeFile, rm, copyFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v23-frames';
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
    localStorage.removeItem('ubunbun-league');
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
      if (frame === 2) {
        api.state.homeId = 'cro';
        api.state.awayId = 'por';
        api.state.timeOfDay = 'day';
        api.state.stadium = 'sansiro';
        api.state.versus = false;
        api.state.leagueMatch = false;
        api.state.cup = null;
        api.startMatch();
        api.setCaptureMode(true);
      }
      if (frame === 10) api.match.finishLineup();
      if (frame === 14) api.match.skipToPlay();
      if (frame === 18) api.match.stageLowCross();
      if (frame === 46) api.match.stageBicycleKick();
      if (frame === 70) {
        const striker = api.match.players.find((p) => p.team === 0 && p.slot === 9);
        if (striker) {
          api.match.ball.lastPlayer = striker;
          api.match.ball.lastTeam = 0;
        }
        if (api.match.phase === 'play') api.match.awardGoal(0);
      }
      if (frame === 76) {
        api.match.replayLabel = false;
        api.match.replayFrames = [];
        api.match.goalReplayBuf = [];
        api.match.skipToPlay();
        api.show('match');
      }
      if (frame === 86) {
        api.match.skipToPlay();
        api.match.stageGkRush();
        api.input.keys.add('KeyG');
      }
      if (frame >= 86 && frame <= 104) api.input.keys.add('KeyG');
      if (frame === 105) api.input.keys.delete('KeyG');
      if (frame === 110) {
        const striker = api.match.players.find((p) => p.team === 0 && p.slot === 9);
        const helper = api.match.players.find((p) => p.team === 0 && p.slot === 8);
        const away = api.match.players.find((p) => p.team === 1 && p.slot === 9);
        const frames = api.match.goalLog?.[0]?.frames || [api.match.snapshotReplay()];
        api.match.stageFullTime();
        api.match.goalLog = [
          { team: 0, name: striker?.name || 'BLAZEVIC', number: striker?.number ?? 10, minute: "18'", penalty: false, frames },
          { team: 0, name: helper?.name || 'PERKOVIC', number: helper?.number ?? 9, minute: "64'", penalty: true, frames },
          { team: 1, name: away?.name || 'KATO', number: away?.number ?? 10, minute: "90+2'", penalty: false, frames },
        ];
        api.match.score = [2, 1];
        api.show('full');
      }
      if (frame === 128) {
        api.match.startGoalReel();
        api.show('match');
      }
      if (frame >= 18 && frame <= 40) {
        api.step(1 / 60, false);
        api.step(1 / 60, false);
        api.step(1 / 60, true);
      } else if (api.match.mode === 'match' && (api.state.screen === 'match' || api.state.screen === 'full')) {
        api.step(1 / 60, false);
        api.step(1 / 60, false);
        api.step(1 / 60, false);
        api.step(1 / 60, true);
      } else {
        api.match.render(1 / 15);
        api.step(1 / 60, true);
      }
      if (frame >= 46 && frame <= 68) {
        const p = api.match.players.find((pl) => pl.team === 0 && pl.slot === 9) || api.match.userPlayer();
        if (p) {
          api.match.syncMeshes(1 / 60);
          api.match.camera.position.set(p.x - 4.4, 3.35, p.z + 7.1);
          api.match.camera.lookAt(p.x + 0.4, 1.55, p.z);
          api.match.renderer.render(api.match.scene, api.match.camera);
        }
      }
    }, i);

    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.jpg`);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 76 });
    await writeFile(file, Buffer.from(shot.data, 'base64'));
    if (i === 22) stills.cross = file;
    if (i === 50) stills.bicycle = file;
    if (i === 118) stills.full = file;
  }

  if (stills.bicycle) await copyFile(stills.bicycle, path.join(ARTIFACTS, 'v23_bicycle_kick.jpg'));
  if (stills.cross) await copyFile(stills.cross, path.join(ARTIFACTS, 'v23_low_cross_hud.jpg'));
  if (stills.full) await copyFile(stills.full, path.join(ARTIFACTS, 'v23_fulltime_scorers.jpg'));

  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    brand: document.querySelector('.game-title')?.textContent,
    screen: window.__pitchEleven.state.screen,
    goals: window.__pitchEleven.match.goalLog?.length || 0,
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
