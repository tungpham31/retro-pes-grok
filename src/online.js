import { TEAMS, teamById } from './teams.js';
import {
  connectTransport,
  createRoom,
  inviteUrl,
  roomAction,
  roomFromLocation,
} from './mp-net.js';
import {
  applySnapshot,
  captureButtons,
  edgeBits,
  packSnapshot,
  RemotePad,
  wrapHostInput,
} from './mp-sync.js';

function $(id) {
  return document.getElementById(id);
}

function teamLabel(id) {
  return (teamById(id)?.name || id || 'TEAM').toUpperCase();
}

export function createOnline(ctx) {
  const pendingRoom = roomFromLocation();
  const session = {
    active: false,
    role: '',
    code: '',
    token: '',
    room: null,
    transport: '',
    rtt: 0,
    error: '',
    copied: false,
    kickoffSeq: 0,
    countingDown: false,
    pendingKickConfig: null,
    rematchSeq: 0,
    snapSeq: 0,
    lastSnap: null,
    lastButtons: 0,
    inputSeq: 0,
    sendAcc: 0,
    stateAcc: 0,
    remote: new RemotePad(),
    conn: null,
    continueCpu: false,
    joining: pendingRoom,
  };

  function signalMeta() {
    const rtt = Number(session.rtt) || 0;
    if (!rtt) return { bars: 1, tone: 'poor' };
    if (rtt < 80) return { bars: 3, tone: 'good' };
    if (rtt < 160) return { bars: 2, tone: 'fair' };
    return { bars: 1, tone: 'poor' };
  }

  function badgeText() {
    if (!session.active) return '';
    const ping = session.rtt ? `${Math.round(session.rtt)}ms` : '--';
    const mode = session.transport === 'ws' ? 'WS' : session.transport === 'sse' ? 'SSE' : '…';
    return `ONLINE · ${mode} · ${ping}`;
  }

  function paintSignal(el, text) {
    if (!el) return;
    const { bars, tone } = signalMeta();
    const pips = [1, 2, 3].map((n) => `<i class="${n <= bars ? 'on' : ''}"></i>`).join('');
    el.innerHTML = `${text || 'ONLINE'}<span class="sig-bars ${tone}" aria-hidden="true">${pips}</span>`;
  }

  function paintBadges() {
    const text = badgeText();
    ['online-badge', 'lobby-badge', 'hud-online-badge'].forEach((id) => {
      const el = $(id);
      if (!el) return;
      paintSignal(el, text || 'ONLINE');
      el.classList.toggle('hidden', !session.active && id === 'hud-online-badge');
    });
    const hud = $('hud-online-badge');
    if (hud) hud.classList.toggle('hidden', !(session.active && ctx.state.screen === 'match'));
  }

  function showToast(text) {
    const el = $('copy-toast');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    window.setTimeout(() => el.classList.add('hidden'), 1400);
  }

  function setError(message) {
    session.error = message || '';
    const el = $('online-error');
    if (el) {
      el.textContent = session.error;
      el.classList.toggle('hidden', !session.error);
    }
    const lobbyErr = $('lobby-error');
    if (lobbyErr) {
      lobbyErr.textContent = session.error;
      lobbyErr.classList.toggle('hidden', !session.error);
    }
  }

  function localSlot() {
    if (!session.room) return null;
    return session.role === 'host' ? session.room.host : session.room.guest;
  }

  function paintLobby() {
    const room = session.room;
    if (!room) return;
    const codeEl = $('lobby-code');
    if (codeEl) codeEl.textContent = room.code;
    const url = inviteUrl(room.code);
    const urlEl = $('lobby-url');
    if (urlEl) urlEl.textContent = url;
    const host = room.host;
    const guest = room.guest;
    const hostName = $('lobby-host-name');
    if (hostName) hostName.textContent = host?.username || 'HOST';
    const guestName = $('lobby-guest-name');
    const waiting = $('lobby-waiting');
    if (guest) {
      if (guestName) guestName.textContent = guest.username;
      waiting?.classList.add('hidden');
      $('lobby-guest-controls')?.classList.remove('hidden');
    } else {
      if (guestName) guestName.textContent = 'WAITING';
      waiting?.classList.remove('hidden');
      $('lobby-guest-controls')?.classList.add('hidden');
    }
    const paintSide = (prefix, slot, canEdit) => {
      if (!slot) return;
      const team = $(`${prefix}-team`);
      if (team) team.textContent = teamLabel(slot.teamId);
      const kit = $(`${prefix}-kit`);
      if (kit) kit.textContent = slot.kit === 'away' ? 'AWAY KIT' : 'HOME KIT';
      const form = $(`${prefix}-form`);
      if (form) form.textContent = slot.formation || '4-4-2';
      const ready = $(`${prefix}-ready`);
      if (ready) {
        ready.textContent = slot.ready ? 'READY' : 'NOT READY';
        ready.classList.toggle('on', !!slot.ready);
      }
      document.querySelectorAll(`[data-lobby-edit="${prefix}"]`).forEach((btn) => {
        btn.disabled = !canEdit;
      });
    };
    paintSide('lobby-host', host, session.role === 'host');
    paintSide('lobby-guest', guest, session.role === 'guest');
    const settings = room.settings || {};
    const setText = (id, value) => {
      const el = $(id);
      if (el) el.textContent = value;
    };
    setText('lobby-stadium', (settings.stadium || 'sansiro').toUpperCase());
    setText('lobby-time', (settings.timeOfDay || 'night').toUpperCase());
    setText('lobby-weather', (settings.weather || 'clear').toUpperCase());
    setText('lobby-length', `${settings.minutes || 3} MIN`);
    setText('lobby-et', settings.extraTime ? 'ET ON' : 'ET OFF');
    document.querySelectorAll('[data-lobby-setting]').forEach((btn) => {
      btn.disabled = session.role !== 'host';
    });
    const kick = $('lobby-kickoff');
    if (kick) {
      const canKick = session.role === 'host' && !!guest;
      kick.disabled = !canKick;
      kick.classList.toggle('selected', canKick);
    }
    const pingHost = $('lobby-host-ping');
    const pingGuest = $('lobby-guest-ping');
    if (pingHost) pingHost.textContent = host?.ping != null ? `${host.ping} ms` : (session.role === 'host' && session.rtt ? `${Math.round(session.rtt)} ms` : '--');
    if (pingGuest) pingGuest.textContent = guest?.ping != null ? `${guest.ping} ms` : (session.role === 'guest' && session.rtt ? `${Math.round(session.rtt)} ms` : '--');
    paintBadges();
    paintReacts();
  }

  function applyRoom(room) {
    if (!room) return;
    session.room = room;
    if (room.host) {
      ctx.state.homeId = room.swapped ? (room.guest?.teamId || ctx.state.homeId) : room.host.teamId;
      ctx.state.homeKitSide = room.swapped ? (room.guest?.kit || 'away') : room.host.kit;
      ctx.state.formation = room.swapped ? (room.guest?.formation || '4-4-2') : room.host.formation;
    }
    if (room.guest) {
      ctx.state.awayId = room.swapped ? room.host.teamId : room.guest.teamId;
      ctx.state.awayKitSide = room.swapped ? room.host.kit : room.guest.kit;
    }
    if (room.settings) {
      ctx.state.stadium = room.settings.stadium || ctx.state.stadium;
      ctx.state.timeOfDay = room.settings.timeOfDay || ctx.state.timeOfDay;
      ctx.state.weather = room.settings.weather || ctx.state.weather;
      ctx.state.minutes = room.settings.minutes || ctx.state.minutes;
      ctx.state.extraTime = !!room.settings.extraTime;
    }
    paintLobby();
    paintDisconnect();
    if (room.kickoff && room.kickoffSeq !== session.kickoffSeq && room.phase === 'match') {
      session.kickoffSeq = room.kickoffSeq;
      scheduleKickoffCountdown();
    }
    if (room.rematchSeq && room.rematchSeq !== session.rematchSeq) {
      session.rematchSeq = room.rematchSeq;
      if (room.phase === 'lobby') {
        ctx.match.setMenuMode();
        ctx.show('lobby');
      }
    }
    paintRematchReady();
  }

  function paintDisconnect() {
    const overlay = $('online-disconnect');
    if (!overlay) return;
    const gone = session.room?.disconnect;
    const show = !!(session.active && gone && ctx.state.screen === 'match' && !session.continueCpu);
    overlay.classList.toggle('hidden', !show);
  }

  function paintCountdown(label) {
    const el = $('kickoff-countdown');
    if (!el) return;
    if (!label) {
      el.classList.add('hidden');
      el.setAttribute('aria-hidden', 'true');
      return;
    }
    el.textContent = label;
    el.classList.remove('hidden');
    el.setAttribute('aria-hidden', 'false');
  }

  function scheduleKickoffCountdown(config) {
    if (session.countingDown || ctx.state.screen === 'match') return;
    session.countingDown = true;
    session.pendingKickConfig = config || session.pendingKickConfig || null;
    const steps = [[0, '3'], [450, '2'], [900, '1'], [1350, 'KICK OFF!']];
    steps.forEach(([ms, label]) => {
      window.setTimeout(() => {
        if (session.countingDown) paintCountdown(label);
      }, ms);
    });
    window.setTimeout(() => {
      paintCountdown('');
      const cfg = session.pendingKickConfig;
      session.countingDown = false;
      session.pendingKickConfig = null;
      beginOnlineMatch(cfg);
    }, 1800);
  }

  function showReactToast(payload) {
    const el = $('react-toast');
    if (!el || !payload) return;
    el.textContent = `${payload.username || 'PLAYER'}: ${payload.text || ''}`.trim();
    el.classList.remove('hidden');
    window.clearTimeout(session.reactTimer);
    session.reactTimer = window.setTimeout(() => el.classList.add('hidden'), 1600);
  }

  function paintReacts() {
    const live = session.active;
    $('lobby-reacts')?.classList.toggle('hidden', !(live && ctx.state.screen === 'lobby'));
    $('full-reacts')?.classList.toggle('hidden', !(live && ctx.state.screen === 'full'));
    paintRematchReady();
  }

  function paintRematchReady() {
    const wrap = $('full-rematch-ready');
    const hostEl = $('full-host-ready');
    const guestEl = $('full-guest-ready');
    const show = !!(session.active && ctx.state.screen === 'full');
    wrap?.classList.toggle('hidden', !show);
    if (!show) return;
    const hostReady = !!(session.room?.rematchReady?.host || session.room?.host?.rematchReady);
    const guestReady = !!(session.room?.rematchReady?.guest || session.room?.guest?.rematchReady);
    hostEl?.classList.toggle('on', hostReady);
    guestEl?.classList.toggle('on', guestReady);
    if (hostEl) hostEl.textContent = hostReady ? 'HOST READY' : 'HOST WAITING';
    if (guestEl) guestEl.textContent = guestReady ? 'GUEST READY' : 'GUEST WAITING';
  }

  async function sendReact(text) {
    if (!session.active || !text) return;
    try {
      if (session.conn) await session.conn.send({ type: 'react', text });
      else {
        const result = await roomAction(session.code, { op: 'react', token: session.token, text });
        if (result.react) showReactToast(result.react);
      }
    } catch (err) {
      setError(err.message || 'Could not send reaction.');
    }
  }

  function beginOnlineMatch(config) {
    const room = session.room;
    const cfg = config || {};
    ctx.state.versus = true;
    ctx.state.online = true;
    ctx.state.homeId = cfg.homeId || ctx.state.homeId;
    ctx.state.awayId = cfg.awayId || ctx.state.awayId;
    ctx.state.homeKitSide = cfg.homeKitSide || ctx.state.homeKitSide;
    ctx.state.awayKitSide = cfg.awayKitSide || ctx.state.awayKitSide;
    ctx.state.formation = cfg.formation || ctx.state.formation;
    ctx.state.stadium = cfg.stadium || ctx.state.stadium;
    ctx.state.timeOfDay = cfg.timeOfDay || ctx.state.timeOfDay;
    ctx.state.weather = cfg.weather || ctx.state.weather;
    ctx.state.minutes = cfg.minutes || ctx.state.minutes;
    ctx.state.extraTime = !!cfg.extraTime;
    ctx.startMatch({
      versus: true,
      extraTime: ctx.state.extraTime,
      onlineRole: session.role,
      awayFormation: cfg.awayFormation,
    });
    ctx.match.onlineRole = session.role;
    ctx.match.versus = true;
    paintBadges();
  }

  function onEvent(type, payload) {
    if (type === 'hello') {
      if (payload.room) applyRoom(payload.room);
      if (payload.snapshot) session.lastSnap = payload.snapshot;
      return;
    }
    if (type === 'lobby' || type === 'rematch' || type === 'rematch-ready' || type === 'continue-cpu') {
      applyRoom(payload.room || payload);
      if (type === 'continue-cpu') session.continueCpu = true;
      return;
    }
    if (type === 'kickoff') {
      session.kickoffSeq = payload.room?.kickoffSeq || session.kickoffSeq + 1;
      if (payload.room) session.room = payload.room;
      scheduleKickoffCountdown(payload.config);
      return;
    }
    if (type === 'react') {
      showReactToast(payload);
      return;
    }
    if (type === 'state') {
      session.lastSnap = payload.snapshot || payload;
      session.snapSeq = session.lastSnap?.seq || session.snapSeq;
      return;
    }
    if (type === 'input' && session.role === 'host') {
      session.remote.apply(payload);
      return;
    }
    if (type === 'disconnect') {
      if (session.room) session.room.disconnect = payload.role;
      paintDisconnect();
      return;
    }
    if (type === 'rejoin') {
      if (session.room) session.room.disconnect = null;
      paintDisconnect();
      return;
    }
    if (type === 'closed') {
      setError('Room expired.');
    }
  }

  function onStatus(status) {
    session.transport = status.transport || session.transport;
    if (status.rtt) session.rtt = status.rtt;
    paintBadges();
    paintLobby();
  }

  async function attach(result) {
    session.active = true;
    session.role = result.role;
    session.code = result.code;
    session.token = result.token;
    session.room = result.room;
    session.kickoffSeq = result.room?.kickoffSeq || 0;
    session.continueCpu = false;
    session.conn?.close();
    session.conn = connectTransport({
      code: session.code,
      token: session.token,
      onEvent,
      onStatus,
    });
    applyRoom(result.room);
    ctx.show('lobby');
    paintLobby();
  }

  async function create() {
    setError('');
    try {
      const result = await createRoom({
        username: ctx.social.username || 'Host',
        teamId: ctx.state.homeId,
        kit: ctx.state.homeKitSide,
        formation: ctx.state.formation,
        settings: {
          stadium: ctx.state.stadium,
          timeOfDay: ctx.state.timeOfDay,
          weather: ctx.state.weather,
          minutes: ctx.state.minutes,
          extraTime: ctx.state.extraTime,
        },
      });
      await attach(result);
    } catch (err) {
      setError(err.message || 'Could not create room.');
      ctx.show('online');
    }
  }

  async function join(code) {
    setError('');
    const clean = String(code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(clean)) {
      setError('Enter a 6-character room code.');
      ctx.show('online');
      return;
    }
    try {
      const result = await roomAction(clean, {
        op: 'join',
        username: ctx.social.username || 'Friend',
        teamId: ctx.state.awayId || 'ita',
        kit: 'away',
        formation: ctx.state.formation,
        token: session.token,
      });
      await attach(result);
    } catch (err) {
      setError(err.message || 'Could not join room.');
      ctx.show('online');
    }
  }

  async function pushLobby(patch) {
    if (!session.active) return;
    try {
      const result = await roomAction(session.code, { op: 'lobby', token: session.token, ...patch });
      applyRoom(result.room);
      session.conn?.send({ type: 'lobby', ...patch });
    } catch (err) {
      setError(err.message || 'Could not update lobby.');
    }
  }

  function cycleSlot(dir) {
    const slot = localSlot();
    if (!slot) return;
    const idx = TEAMS.findIndex((t) => t.id === slot.teamId);
    const next = TEAMS[(idx + dir + TEAMS.length) % TEAMS.length];
    pushLobby({ teamId: next.id });
  }

  function cycleKit() {
    const slot = localSlot();
    if (!slot) return;
    pushLobby({ kit: slot.kit === 'away' ? 'home' : 'away' });
  }

  function cycleFormation() {
    const slot = localSlot();
    if (!slot) return;
    const forms = ['4-4-2', '4-3-3', '3-5-2', '4-2-3-1'];
    const idx = Math.max(0, forms.indexOf(slot.formation));
    pushLobby({ formation: forms[(idx + 1) % forms.length] });
  }

  function toggleReady() {
    const slot = localSlot();
    if (!slot) return;
    pushLobby({ ready: !slot.ready });
  }

  function cycleSetting(key) {
    if (session.role !== 'host' || !session.room) return;
    const settings = { ...session.room.settings };
    if (key === 'stadium') {
      const ids = ['sansiro', 'maracana', 'oldtrafford'];
      settings.stadium = ids[(ids.indexOf(settings.stadium) + 1) % ids.length];
    } else if (key === 'timeOfDay') {
      const ids = ['day', 'evening', 'night'];
      settings.timeOfDay = ids[(ids.indexOf(settings.timeOfDay) + 1) % ids.length];
    } else if (key === 'weather') {
      settings.weather = settings.weather === 'rain' ? 'clear' : 'rain';
    } else if (key === 'minutes') {
      const ids = [2, 3, 5];
      settings.minutes = ids[(ids.indexOf(settings.minutes) + 1) % ids.length];
    } else if (key === 'extraTime') {
      settings.extraTime = !settings.extraTime;
    }
    pushLobby({ settings });
  }

  async function kickoff() {
    if (session.role !== 'host') return;
    try {
      const result = await roomAction(session.code, { op: 'kickoff', token: session.token });
      session.kickoffSeq = result.room?.kickoffSeq || session.kickoffSeq + 1;
      applyRoom(result.room);
      scheduleKickoffCountdown(result.config);
    } catch (err) {
      setError(err.message || 'Could not kick off.');
    }
  }

  async function copyInvite() {
    const url = inviteUrl(session.code);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const area = document.createElement('textarea');
      area.value = url;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    session.copied = true;
    showToast('LINK COPIED!');
    const btn = $('lobby-copy');
    if (btn) btn.textContent = 'COPIED!';
    window.setTimeout(() => {
      if (btn) btn.textContent = 'COPY INVITE LINK';
    }, 1400);
  }

  async function leave() {
    if (session.active) {
      try {
        await roomAction(session.code, { op: 'leave', token: session.token });
      } catch {
        // Leave locally even if the room already expired.
      }
    }
    session.conn?.close();
    session.active = false;
    session.role = '';
    session.code = '';
    session.token = '';
    session.room = null;
    session.lastSnap = null;
    session.continueCpu = false;
    ctx.state.online = false;
    ctx.state.versus = false;
    ctx.match.onlineRole = '';
    ctx.match.setMenuMode();
    ctx.show('title');
    paintBadges();
  }

  function guestInputPacket() {
    const cap = captureButtons(ctx.input, 0);
    const edges = edgeBits(session.lastButtons, cap.buttons);
    session.lastButtons = cap.buttons;
    session.inputSeq += 1;
    return {
      type: 'input',
      seq: session.inputSeq,
      dx: cap.dx,
      dy: cap.dy,
      buttons: cap.buttons,
      pressed: edges.pressed,
      released: edges.released,
      mentality: ctx.input.mentalityDelta?.() || 0,
      strategy: ctx.input.strategyPressed?.() || null,
      trap: !!ctx.input.offsideTrapPressed?.(),
    };
  }

  function tick(dt) {
    if (!session.active) return;
    paintBadges();
    paintDisconnect();
    paintReacts();
    if (ctx.state.screen !== 'match' || ctx.match.mode !== 'match') return;
    if (session.role === 'guest' && !session.continueCpu) {
      session.sendAcc += dt;
      if (session.sendAcc >= 1 / 40) {
        session.sendAcc = 0;
        session.conn?.send(guestInputPacket());
      }
      if (session.lastSnap) applySnapshot(ctx.match, session.lastSnap, 1 - Math.exp(-dt / 0.05));
    }
    if (session.role === 'host' && !session.continueCpu) {
      session.stateAcc += dt;
      if (session.stateAcc >= 1 / 28) {
        session.stateAcc = 0;
        session.snapSeq += 1;
        const snapshot = packSnapshot(ctx.match, { seq: session.snapSeq });
        session.conn?.send({ type: 'state', snapshot });
      }
    }
  }

  function hostInput() {
    if (session.role !== 'host' || session.continueCpu) return ctx.input;
    return wrapHostInput(ctx.input, session.remote);
  }

  function guestStep(dt) {
    if (session.lastSnap) applySnapshot(ctx.match, session.lastSnap, 1);
    ctx.match.syncMeshes(dt);
    ctx.match.updateCamera(dt);
  }

  async function rematch() {
    try {
      let result;
      if (session.conn) {
        await session.conn.send({ type: 'rematch-ready' });
        result = { room: session.room };
      } else {
        result = await roomAction(session.code, { op: 'rematch-ready', token: session.token });
      }
      if (result?.room) applyRoom(result.room);
      paintRematchReady();
      if (result?.config && result.room?.phase === 'match') {
        session.kickoffSeq = result.room.kickoffSeq || session.kickoffSeq;
        scheduleKickoffCountdown(result.config);
      }
    } catch (err) {
      setError(err.message || 'Could not ready rematch.');
    }
  }

  async function swapSides() {
    try {
      const result = await roomAction(session.code, { op: 'swap', token: session.token });
      applyRoom(result.room);
      if (result.room?.phase === 'fulltime' || ctx.state.screen === 'full') {
        paintRematchReady();
        return;
      }
      ctx.match.setMenuMode();
      ctx.show('lobby');
    } catch (err) {
      setError(err.message || 'Could not swap sides.');
    }
  }

  async function waitReconnect() {
    paintDisconnect();
  }

  async function continueVsCpu() {
    session.continueCpu = true;
    ctx.match.versus = session.role === 'host' ? false : ctx.match.versus;
    if (session.role === 'host') ctx.match.versus = false;
    try {
      await roomAction(session.code, { op: 'continue-cpu', token: session.token });
    } catch {
      // Local continue still works.
    }
    $('online-disconnect')?.classList.add('hidden');
  }

  function bindUi() {
    $('lobby-copy')?.addEventListener('click', (e) => {
      e.preventDefault();
      copyInvite();
    });
    $('online-join-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      join($('online-code-input')?.value || '');
    });
    document.querySelectorAll('[data-lobby]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const act = btn.dataset.lobby;
        if (act === 'host-prev') cycleSlot(-1);
        if (act === 'host-next') cycleSlot(1);
        if (act === 'guest-prev') cycleSlot(-1);
        if (act === 'guest-next') cycleSlot(1);
        if (act === 'host-kit' || act === 'guest-kit') cycleKit();
        if (act === 'host-form' || act === 'guest-form') cycleFormation();
        if (act === 'host-ready' || act === 'guest-ready') toggleReady();
      });
    });
    document.querySelectorAll('[data-lobby-setting]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        cycleSetting(btn.dataset.lobbySetting);
      });
    });
    document.querySelectorAll('[data-react]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        sendReact(btn.dataset.react);
      });
    });
    window.addEventListener('keydown', (e) => {
      if (!session.active) return;
      if (ctx.state.screen !== 'lobby' && ctx.state.screen !== 'full') return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const map = { Digit1: 'GG!', Digit2: 'NICE GOAL!', Digit3: 'CLOSE!', Digit4: 'REMATCH?', Numpad1: 'GG!', Numpad2: 'NICE GOAL!', Numpad3: 'CLOSE!', Numpad4: 'REMATCH?' };
      const text = map[e.code];
      if (!text) return;
      e.preventDefault();
      sendReact(text);
    });
  }

  bindUi();

  const joinBanner = $('name-join-banner');
  if (pendingRoom && joinBanner) {
    joinBanner.textContent = `Joining Room ${pendingRoom}...`;
    joinBanner.classList.remove('hidden');
  }

  let autoJoinStarted = false;
  async function maybeAutoJoin() {
    if (!pendingRoom || autoJoinStarted) return;
    if (ctx.social.locked) return;
    autoJoinStarted = true;
    session.joining = '';
    await join(pendingRoom);
  }

  return {
    session,
    pendingRoom,
    maybeAutoJoin,
    create,
    join,
    leave,
    kickoff,
    copyInvite,
    tick,
    hostInput,
    guestStep,
    rematch,
    swapSides,
    waitReconnect,
    continueVsCpu,
    paintBadges,
    paintLobby,
    paintReacts,
    paintRematchReady,
    sendReact,
    scheduleKickoffCountdown,
    isGuest() {
      return session.active && session.role === 'guest' && !session.continueCpu && ctx.state.screen === 'match';
    },
    isHost() {
      return session.active && session.role === 'host' && ctx.state.screen === 'match';
    },
    isOnline() {
      return session.active;
    },
    forceGoal() {
      if (session.role !== 'host') return false;
      ctx.match.skipToPlay?.();
      const dir = ctx.match.attackDir(0);
      const scorer = ctx.match.players.find((p) => p.team === 0 && p.slot === 9) || ctx.match.players.find((p) => p.team === 0 && p.role !== 'gk') || ctx.match.userPlayer();
      scorer.x = dir * 44.6;
      scorer.z = -6.4;
      scorer.facing = dir > 0 ? 0 : Math.PI;
      ctx.match.giveBall(scorer);
      ctx.match.ball.lastPlayer = scorer;
      ctx.match.ball.x = dir * 52.2;
      ctx.match.ball.y = 0.4;
      ctx.match.ball.z = 0.2;
      ctx.match.ball.vx = dir * 18;
      ctx.match.awardGoal(0);
      return true;
    },
    debug() {
      return {
        active: session.active,
        role: session.role,
        code: session.code,
        transport: session.transport,
        rtt: session.rtt,
        room: session.room,
        snap: session.lastSnap,
        screen: ctx.state.screen,
        score: ctx.match.score?.slice?.() || [0, 0],
        ball: { x: ctx.match.ball?.x, y: ctx.match.ball?.y, z: ctx.match.ball?.z },
        phase: ctx.match.phase,
        countdown: !!session.countingDown,
        statsTicker: ctx.match.statsTicker || '',
        sweetHit: (ctx.match.sweetSpotGlowT || 0) > 0,
      };
    },
  };
}
