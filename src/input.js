import { boundCodes, codeFor } from './keymap.js';

const BASE_PREVENT = new Set([
  'Space', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight',
]);

const PAD_PASS = 0;
const PAD_LOB = 1;
const PAD_SHOOT = 2;
const PAD_THROUGH = 3;
const PAD_SKILL = 4;
const PAD_SPRINT = 5;
const PAD_FINESSE = 7;
const PAD_START = 9;

export class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set();
    this.released = new Set();
    this.padPrev = [];
    this.menu = { up: false, down: false, left: false, right: false, confirm: false, back: false };
    this.padPause = false;
    this.padPrevPause = false;
    this.captureBlocked = false;
    this.gamepadConnected = false;
    this.gamepadJustConnected = false;
    this.p2ClosePrev = false;
    this.p1SprintPrev = false;
    this.p2SprintPrev = false;
    this._onDown = (e) => {
      if (this.captureBlocked || this.typingTarget(e.target)) return;
      if (this.shouldPrevent(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    };
    this._onUp = (e) => {
      this.keys.delete(e.code);
      this.released.add(e.code);
    };
    this._onPadConnect = () => {
      this.gamepadJustConnected = true;
      this.gamepadConnected = true;
    };
    this._onPadDisconnect = () => {
      this.gamepadConnected = !!this.primaryPad();
    };
    window.addEventListener('keydown', this._onDown);
    window.addEventListener('keyup', this._onUp);
    window.addEventListener('gamepadconnected', this._onPadConnect);
    window.addEventListener('gamepaddisconnected', this._onPadDisconnect);
  }

  shouldPrevent(code) {
    return BASE_PREVENT.has(code)
      || boundCodes().includes(code)
      || code.startsWith('Arrow')
      || code === 'Digit1'
      || code === 'Digit2'
      || code === 'Digit3'
      || code === 'Digit4'
      || code === 'BracketLeft'
      || code === 'BracketRight'
      || code === 'Minus'
      || code === 'Equal'
      || code === 'KeyR'
      || code === 'KeyV'
      || code === 'KeyF'
      || code === 'KeyT'
      || code === 'KeyI'
      || code === 'KeyJ'
      || code === 'KeyK'
      || code === 'KeyL'
      || code === 'KeyN'
      || code === 'Comma'
      || code === 'KeyU'
      || code === 'KeyO'
      || code === 'KeyH'
      || code === 'Tab';
  }

  typingTarget(target) {
    const el = target || document.activeElement;
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
  }

  beginFrame() {
    this.menu.up = false;
    this.menu.down = false;
    this.menu.left = false;
    this.menu.right = false;
    this.menu.confirm = false;
    this.menu.back = false;
    this.padPause = false;
    const pendingPadToast = this.gamepadJustConnected;
    this.gamepadJustConnected = false;
    const pad = this.primaryPad();
    if (pad && !this.gamepadConnected) {
      this.gamepadConnected = true;
      this.gamepadJustConnected = true;
    } else if (pendingPadToast && pad) {
      this.gamepadJustConnected = true;
    } else if (!pad) {
      this.gamepadConnected = false;
    }
  }

  endFrame() {
    this.pressed.clear();
    this.released.clear();
  }

  down(code) {
    return this.keys.has(code);
  }

  just(code) {
    return this.pressed.has(code);
  }

  downAction(action) {
    return this.down(codeFor(action));
  }

  justAction(action) {
    return this.just(codeFor(action));
  }

  releasedAction(action) {
    return this.released.has(codeFor(action));
  }

  axis(slot = 0) {
    let x = 0;
    let z = 0;
    if (slot === 1) {
      if (this.down('KeyJ')) x -= 1;
      if (this.down('KeyL')) x += 1;
      if (this.down('KeyI')) z -= 1;
      if (this.down('KeyK')) z += 1;
    } else {
      if (this.downAction('moveLeft')) x -= 1;
      if (this.downAction('moveRight')) x += 1;
      if (this.downAction('moveUp')) z -= 1;
      if (this.downAction('moveDown')) z += 1;
    }

    const pad = this.padAt(slot);
    if (pad) {
      const ax = pad.axes[0] || 0;
      const ay = pad.axes[1] || 0;
      if (Math.abs(ax) > 0.22) x += ax;
      if (Math.abs(ay) > 0.22) z += ay;
      if (pad.buttons[14]?.pressed) x -= 1;
      if (pad.buttons[15]?.pressed) x += 1;
      if (pad.buttons[12]?.pressed) z -= 1;
      if (pad.buttons[13]?.pressed) z += 1;
    }

    const mag = Math.hypot(x, z);
    if (mag > 1) {
      x /= mag;
      z /= mag;
    }
    return { x, z, mag: Math.min(1, mag) };
  }

  padButton(index, slot = 0) {
    const pad = this.padAt(slot);
    return !!(pad && (pad.buttons[index]?.pressed || (pad.buttons[index]?.value || 0) > 0.4));
  }

  sprint(slot = 0) {
    if (slot === 1) return this.down('KeyO') || this.padButton(PAD_SPRINT, 1);
    return this.downAction('sprint') || this.down('ShiftLeft') || this.down('ShiftRight') || this.padButton(PAD_SPRINT);
  }

  sprintPressed(slot = 0) {
    if (slot === 1) {
      const pressed = this.padButton(PAD_SPRINT, 1);
      const just = (this.just('KeyO') || (pressed && !this.p2SprintPrev));
      this.p2SprintPrev = pressed;
      return just;
    }
    const pressed = this.padButton(PAD_SPRINT);
    const just = this.justAction('sprint') || this.just('ShiftLeft') || this.just('ShiftRight') || (pressed && !this.p1SprintPrev);
    this.p1SprintPrev = pressed;
    return just;
  }

  closeControl(slot = 0) {
    if (slot === 1) return this.padButton(PAD_FINESSE, 1);
    return this.downAction('close') || this.down('ControlLeft') || this.padButton(PAD_FINESSE);
  }

  skillHeld(slot = 0) {
    if (slot === 1) return this.down('KeyH') || this.padButton(PAD_SKILL, 1);
    return this.downAction('skill') || this.padButton(PAD_SKILL);
  }

  passHeld(slot = 0) {
    if (slot === 1) return this.down('KeyN') || this.padButton(PAD_PASS, 1);
    return this.downAction('pass') || this.padButton(PAD_PASS);
  }

  shootHeld(slot = 0) {
    if (slot === 1) return this.down('KeyM') || this.padButton(PAD_SHOOT, 1);
    return this.downAction('shoot') || this.padButton(PAD_SHOOT);
  }

  lobHeld(slot = 0) {
    if (slot === 1) return this.down('Comma') || this.padButton(PAD_LOB, 1);
    return this.downAction('lob') || this.padButton(PAD_LOB);
  }

  throughHeld(slot = 0) {
    if (slot === 1) return this.down('KeyU') || this.padButton(PAD_THROUGH, 1);
    return this.downAction('through') || this.padButton(PAD_THROUGH);
  }

  secondManHeld(slot = 0) {
    return this.shootHeld(slot);
  }

  superCancel(slot = 0) {
    if (slot === 1) {
      return (this.sprint(1) && this.closeControl(1))
        || (this.down('KeyO') && (this.down('ShiftLeft') || this.down('ShiftRight')))
        || (this.padButton(PAD_SPRINT, 1) && this.padButton(PAD_FINESSE, 1));
    }
    const shiftHeld = this.down('ShiftLeft') || this.down('ShiftRight');
    const sprintKey = this.downAction('sprint') || this.down('KeyW');
    return this.downAction('cancel')
      || (this.sprint() && this.closeControl())
      || (sprintKey && shiftHeld)
      || (this.padButton(PAD_SPRINT) && this.padButton(PAD_FINESSE));
  }

  pausePressed() {
    return this.just('KeyP') || this.just('Escape') || this.padPause;
  }

  replayPressed() {
    return this.just('KeyR');
  }

  cameraPressed() {
    return this.just('KeyV');
  }

  mutePressed() {
    return this.just('KeyM');
  }

  lineupSkipPressed() {
    return this.anySkipPressed();
  }

  mentalityDelta() {
    if (this.just('BracketLeft') || this.just('Minus')) return -1;
    if (this.just('BracketRight') || this.just('Equal')) return 1;
    return 0;
  }

  strategyPressed() {
    if (this.just('Digit1')) return 'counter';
    if (this.just('Digit2')) return 'wing';
    if (this.just('Digit3')) return 'allout';
    return null;
  }

  closePressed(slot = 0) {
    if (slot === 1) {
      const pressed = this.padButton(PAD_FINESSE, 1);
      const just = pressed && !this.p2ClosePrev;
      this.p2ClosePrev = pressed;
      return just;
    }
    return this.justAction('close') || this.just('ControlLeft') || this.just('ControlRight');
  }

  gkRushHeld(slot = 0) {
    if (slot === 1) return this.down('KeyB') || this.padButton(PAD_THROUGH, 1);
    return this.downAction('gkRush') || this.down('Tab') || this.padButton(PAD_THROUGH);
  }

  gkRushPressed(slot = 0) {
    const pad = this.padAt(slot);
    const pressed = !!(pad && pad.buttons[PAD_THROUGH] && pad.buttons[PAD_THROUGH].pressed);
    const prev = slot === 1 ? this.matchPadPrevP2 : this.matchPadPrev;
    const padJust = pressed && !prev?.[PAD_THROUGH];
    if (slot === 1) return this.just('KeyB') || padJust;
    return this.just('Tab') || this.justAction('gkRush') || padJust;
  }

  anySkipPressed() {
    if (this.pressed.size > 0) return true;
    if (this.padButton(PAD_PASS) || this.padButton(PAD_SHOOT) || this.padButton(PAD_LOB) || this.padButton(PAD_THROUGH) || this.padButton(PAD_START)) return true;
    return false;
  }

  offsideTrapPressed() {
    return this.just('Digit4');
  }

  primaryPad() {
    return this.padAt(0);
  }

  padAt(slot = 0) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const live = [];
    for (const pad of pads) {
      if (pad) live.push(pad);
    }
    return live[slot] || null;
  }

  pollGamepadMenu() {
    if (this.captureBlocked || this.typingTarget()) {
      this.menu.up = false;
      this.menu.down = false;
      this.menu.left = false;
      this.menu.right = false;
      this.menu.confirm = false;
      this.menu.back = false;
      return;
    }
    const pad = this.primaryPad();
    const buttons = pad ? pad.buttons.map((b) => !!b.pressed) : [];
    const ax = pad ? pad.axes[0] || 0 : 0;
    const ay = pad ? pad.axes[1] || 0 : 0;

    const up = this.justAction('moveUp') || (buttons[12] && !this.padPrev[12]) || (ay < -0.6 && !this.padPrev.ayUp);
    const down = this.justAction('moveDown') || (buttons[13] && !this.padPrev[13]) || (ay > 0.6 && !this.padPrev.ayDown);
    const left = this.justAction('moveLeft') || (buttons[14] && !this.padPrev[14]) || (ax < -0.6 && !this.padPrev.axLeft);
    const right = this.justAction('moveRight') || (buttons[15] && !this.padPrev[15]) || (ax > 0.6 && !this.padPrev.axRight);
    const confirm = this.just('Enter') || this.just('Space') || (buttons[0] && !this.padPrev[0]);
    const back = this.just('Escape') || this.just('Backspace') || (buttons[1] && !this.padPrev[1]);

    this.menu.up = !!up;
    this.menu.down = !!down;
    this.menu.left = !!left;
    this.menu.right = !!right;
    this.menu.confirm = !!confirm;
    this.menu.back = !!back;
    this.padPause = !!(buttons[PAD_START] && !this.padPrevPause);
    this.padPrevPause = !!buttons[PAD_START];

    this.padPrev = buttons;
    this.padPrev[PAD_START] = buttons[PAD_START];
    this.padPrev.ayUp = ay < -0.6;
    this.padPrev.ayDown = ay > 0.6;
    this.padPrev.axLeft = ax < -0.6;
    this.padPrev.axRight = ax > 0.6;
  }

  consumeMatchButtons(slot = 0) {
    const pad = this.padAt(slot);
    const buttons = pad ? pad.buttons.map((b) => !!b.pressed) : [];
    const prev = slot === 1 ? this.matchPadPrevP2 : this.matchPadPrev;
    const pass = (slot === 1 ? this.just('KeyN') : this.justAction('pass')) || (buttons[PAD_PASS] && !prev?.[PAD_PASS]);
    const passReleased = (slot === 1 ? this.released.has('KeyN') : this.releasedAction('pass')) || (!buttons[PAD_PASS] && prev?.[PAD_PASS]);
    const shootPressed = (slot === 1 ? this.just('KeyM') : this.justAction('shoot')) || (buttons[PAD_SHOOT] && !prev?.[PAD_SHOOT]);
    const shootReleased = (slot === 1 ? this.released.has('KeyM') : this.releasedAction('shoot')) || (!buttons[PAD_SHOOT] && prev?.[PAD_SHOOT]);
    const lob = (slot === 1 ? this.just('Comma') : this.justAction('lob')) || (buttons[PAD_LOB] && !prev?.[PAD_LOB]);
    const through = (slot === 1 ? this.just('KeyU') : this.justAction('through')) || (buttons[PAD_THROUGH] && !prev?.[PAD_THROUGH]);
    const lobReleased = (slot === 1 ? this.released.has('Comma') : this.releasedAction('lob')) || (!buttons[PAD_LOB] && prev?.[PAD_LOB]);
    const throughReleased = (slot === 1 ? this.released.has('KeyU') : this.releasedAction('through')) || (!buttons[PAD_THROUGH] && prev?.[PAD_THROUGH]);
    const shootHeld = this.shootHeld(slot);
    const passHeld = this.passHeld(slot);
    const lobHeld = this.lobHeld(slot);
    const throughHeld = this.throughHeld(slot);
    const superCancel = this.superCancel(slot);
    const skill = (slot === 1 ? this.just('KeyH') : this.justAction('skill')) || (buttons[PAD_SKILL] && !prev?.[PAD_SKILL]);
    const skillHeld = this.skillHeld(slot);
    const gkRushPressed = (slot === 1 ? this.just('KeyB') : (this.just('Tab') || this.justAction('gkRush')))
      || (buttons[PAD_THROUGH] && !prev?.[PAD_THROUGH]);
    if (slot === 1) this.matchPadPrevP2 = buttons;
    else this.matchPadPrev = buttons;
    return {
      pass, passReleased, passHeld, shootPressed, shootReleased, shootHeld,
      lob, lobReleased, lobHeld, through, throughReleased, throughHeld, superCancel,
      skill, skillHeld, gkRushPressed,
    };
  }

  p2() {
    const input = this;
    return {
      axis: () => input.axis(1),
      sprint: () => input.sprint(1),
      closeControl: () => input.closeControl(1),
      skillHeld: () => input.skillHeld(1),
      passHeld: () => input.passHeld(1),
      shootHeld: () => input.shootHeld(1),
      lobHeld: () => input.lobHeld(1),
      throughHeld: () => input.throughHeld(1),
      secondManHeld: () => input.secondManHeld(1),
      superCancel: () => input.superCancel(1),
      gkRushHeld: () => input.gkRushHeld(1),
      offsideTrapPressed: () => false,
      consumeMatchButtons: () => input.consumeMatchButtons(1),
      mentalityDelta: () => 0,
      strategyPressed: () => null,
      closePressed: () => input.closePressed(1),
      sprintPressed: () => input.sprintPressed(1),
    };
  }
}
