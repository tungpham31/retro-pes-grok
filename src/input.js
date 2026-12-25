import { boundCodes, codeFor } from './keymap.js';

const BASE_PREVENT = new Set([
  'Space', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight',
]);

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
    window.addEventListener('keydown', this._onDown);
    window.addEventListener('keyup', this._onUp);
  }

  shouldPrevent(code) {
    return BASE_PREVENT.has(code)
      || boundCodes().includes(code)
      || code.startsWith('Arrow')
      || code === 'Digit1'
      || code === 'Digit2'
      || code === 'BracketLeft'
      || code === 'BracketRight';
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

  axis() {
    let x = 0;
    let z = 0;
    if (this.downAction('moveLeft')) x -= 1;
    if (this.downAction('moveRight')) x += 1;
    if (this.downAction('moveUp')) z -= 1;
    if (this.downAction('moveDown')) z += 1;

    const pad = this.primaryPad();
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

  sprint() {
    const pad = this.primaryPad();
    return this.downAction('sprint') || this.down('ShiftLeft') || this.down('ShiftRight') || !!(pad && pad.buttons[5]?.pressed);
  }

  closeControl() {
    const pad = this.primaryPad();
    return this.downAction('close') || this.down('ControlLeft') || !!(pad && (pad.buttons[7]?.pressed || (pad.buttons[7]?.value || 0) > 0.4));
  }

  skillHeld() {
    const pad = this.primaryPad();
    return this.downAction('skill') || !!(pad && pad.buttons[4]?.pressed);
  }

  passHeld() {
    const pad = this.primaryPad();
    return this.downAction('pass') || !!(pad && pad.buttons[0]?.pressed);
  }

  shootHeld() {
    const pad = this.primaryPad();
    return this.downAction('shoot') || !!(pad && pad.buttons[1]?.pressed);
  }

  lobHeld() {
    const pad = this.primaryPad();
    return this.downAction('lob') || !!(pad && pad.buttons[2]?.pressed);
  }

  throughHeld() {
    const pad = this.primaryPad();
    return this.downAction('through') || !!(pad && pad.buttons[3]?.pressed);
  }

  superCancel() {
    const pad = this.primaryPad();
    return this.downAction('cancel')
      || (this.sprint() && this.closeControl())
      || !!(pad && pad.buttons[5]?.pressed && (pad.buttons[7]?.pressed || (pad.buttons[7]?.value || 0) > 0.4));
  }

  pausePressed() {
    const pad = this.primaryPad();
    return this.just('KeyP') || this.just('Escape') || this.padPause;
  }

  mutePressed() {
    return this.just('KeyM');
  }

  mentalityDelta() {
    if (this.just('Digit1') || this.just('BracketLeft')) return -1;
    if (this.just('Digit2') || this.just('BracketRight')) return 1;
    return 0;
  }

  primaryPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (pad) return pad;
    }
    return null;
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
    this.padPause = !!(buttons[9] && !this.padPrevPause);
    this.padPrevPause = !!buttons[9];

    this.padPrev = buttons;
    this.padPrev[9] = buttons[9];
    this.padPrev.ayUp = ay < -0.6;
    this.padPrev.ayDown = ay > 0.6;
    this.padPrev.axLeft = ax < -0.6;
    this.padPrev.axRight = ax > 0.6;
  }

  consumeMatchButtons() {
    const pad = this.primaryPad();
    const buttons = pad ? pad.buttons.map((b) => !!b.pressed) : [];
    const pass = this.justAction('pass') || (buttons[0] && !this.matchPadPrev?.[0]);
    const passReleased = this.releasedAction('pass') || (!buttons[0] && this.matchPadPrev?.[0]);
    const shootPressed = this.justAction('shoot') || (buttons[1] && !this.matchPadPrev?.[1]);
    const shootReleased = this.releasedAction('shoot') || (!buttons[1] && this.matchPadPrev?.[1]);
    const lob = this.justAction('lob') || (buttons[2] && !this.matchPadPrev?.[2]);
    const through = this.justAction('through') || (buttons[3] && !this.matchPadPrev?.[3]);
    const lobReleased = this.releasedAction('lob') || (!buttons[2] && this.matchPadPrev?.[2]);
    const throughReleased = this.releasedAction('through') || (!buttons[3] && this.matchPadPrev?.[3]);
    const shootHeld = this.shootHeld();
    const passHeld = this.passHeld();
    const lobHeld = this.lobHeld();
    const throughHeld = this.throughHeld();
    const superCancel = this.superCancel();
    const skill = this.justAction('skill') || (buttons[4] && !this.matchPadPrev?.[4]);
    const skillHeld = this.skillHeld();
    this.matchPadPrev = buttons;
    return {
      pass, passReleased, passHeld, shootPressed, shootReleased, shootHeld,
      lob, lobReleased, lobHeld, through, throughReleased, throughHeld, superCancel,
      skill, skillHeld,
    };
  }
}
