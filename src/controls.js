import {
  ACTIONS,
  actionLabel,
  bindAction,
  legendText,
  onKeymapChange,
  resetKeymap,
} from './keymap.js';

function actionName(id) {
  return ACTIONS.find((action) => action.id === id)?.label || id;
}

export function createControls() {
  const modal = document.getElementById('controls-modal');
  const listEl = document.getElementById('controls-list');
  const statusEl = document.getElementById('controls-status');
  let open = false;
  let listening = null;
  let fromScreen = 'setup';

  function paintLegends() {
    document.querySelectorAll('[data-controls-legend]').forEach((el) => {
      el.textContent = legendText({ mute: el.dataset.controlsLegend === 'pause' });
    });
    document.querySelectorAll('[data-howto]').forEach((el) => {
      const kind = el.dataset.howto;
      if (kind === 'move') {
        el.textContent = `${actionLabel('moveUp')} ${actionLabel('moveDown')} ${actionLabel('moveLeft')} ${actionLabel('moveRight')} MOVE ON SCREEN`;
      } else if (kind === 'pass') {
        el.textContent = `${actionLabel('pass')} · PAD A`;
      } else if (kind === 'shoot') {
        el.textContent = `${actionLabel('shoot')} · PAD X · HOLD TO CHARGE`;
      } else if (kind === 'lob') {
        el.textContent = `${actionLabel('lob')} · PAD B`;
      } else if (kind === 'lowcross') {
        el.textContent = `${actionLabel('lob')}×2 DRIVEN CROSS · ${actionLabel('lob')}×3 LOW CUTBACK · ${actionLabel('close')} + ${actionLabel('lob')} FROM THE FLANKS`;
      } else if (kind === 'trapreceive') {
        el.textContent = `HOLD A DIRECTION ON RECEIVE · ${actionLabel('sprint')} SPRINT KNOCK-ON`;
      } else if (kind === 'diveheader') {
        el.textContent = `${actionLabel('shoot')} ON A WAIST-TO-CHEST CROSS IN THE BOX`;
      } else if (kind === 'bicycle') {
        el.textContent = `${actionLabel('shoot')} ON A HIGH CROSS BEHIND THE SHOULDER`;
      } else if (kind === 'through') {
        el.textContent = `${actionLabel('through')} · PAD Y`;
      } else if (kind === 'lobthrough') {
        el.textContent = `${actionLabel('skill')}+${actionLabel('through')} LOB THROUGH · PAD LB + Y`;
      } else if (kind === 'earlycross') {
        el.textContent = `${actionLabel('skill')}+${actionLabel('lob')} EARLY CROSS FROM DEEPER FLANKS`;
      } else if (kind === 'close') {
        el.textContent = `HOLD ${actionLabel('close')} or CTRL · PAD RT`;
      } else if (kind === 'shield') {
        el.textContent = `HOLD ${actionLabel('close')} WHILE JOGGING OR STANDING · SHIELD THE BALL`;
      } else if (kind === 'finesse') {
        el.textContent = `HOLD ${actionLabel('close')} + ${actionLabel('shoot')} · PAD RT + X`;
      } else if (kind === 'chip') {
        el.textContent = `${actionLabel('skill')} + ${actionLabel('shoot')} · PAD LB + X`;
      } else if (kind === 'press') {
        el.textContent = `HOLD ${actionLabel('shoot')} WHILE DEFENDING · PAD X`;
      } else if (kind === 'roulette') {
        el.textContent = `DOUBLE-TAP ${actionLabel('skill')} · PAD LB`;
      } else if (kind === 'skill') {
        el.textContent = `${actionLabel('skill')} · ${actionLabel('skill')}+${actionLabel('pass')} ONE-TWO · PAD LB`;
      } else if (kind === 'fake') {
        el.textContent = `${actionLabel('shoot')} THEN ${actionLabel('pass')} WITHIN 240ms · ${actionLabel('lob')} THEN ${actionLabel('pass')}`;
      } else if (kind === 'cancel') {
        el.textContent = `${actionLabel('cancel')} · ${actionLabel('sprint')} + ${actionLabel('close')} · W + SHIFT · PAD RB + RT`;
      } else if (kind === 'sprint') {
        el.textContent = `${actionLabel('sprint')} or SHIFT · PAD RB`;
      } else if (kind === 'gkrush') {
        el.textContent = `HOLD ${actionLabel('through')} · PAD Y WHILE DEFENDING`;
      } else if (kind === 'trap') {
        el.textContent = '4 WHILE DEFENDING · 2.5s BACKLINE STEP-UP';
      } else if (kind === 'tactics') {
        el.textContent = '1 COUNTER · 2 WING PLAY · 3 ALL-OUT ATTACK · 4 OFFSIDE TRAP';
      } else if (kind === 'stepover') {
        el.textContent = `DOUBLE-TAP ${actionLabel('close')} WHILE DRIBBLING`;
      } else if (kind === 'keeper') {
        el.textContent = `${actionLabel('pass')} ROLL · ${actionLabel('through')} THROW · ${actionLabel('lob')}/${actionLabel('shoot')} PUNT`;
      } else if (kind === 'onetouch') {
        el.textContent = `PRESS ${actionLabel('pass')} / ${actionLabel('through')} / ${actionLabel('lob')} / ${actionLabel('shoot')} JUST BEFORE THE BALL ARRIVES`;
      } else if (kind === 'camera') {
        el.textContent = 'V CYCLES WIDE · NORMAL LONG · DYNAMIC';
      }
    });
    const hint = document.getElementById('howto-hint');
    if (hint) {
      hint.textContent = `On the ball: ${actionLabel('pass')} passes, ${actionLabel('through')} plays a through ball, ${actionLabel('lob')} lofts, ${actionLabel('lob')}×2 driven cross, ${actionLabel('lob')}×3 low cutback, or ${actionLabel('close')} + ${actionLabel('lob')} from the flanks for a driven cross. Receive without ${actionLabel('sprint')} to cushion the ball dead at your boots. Hold ${actionLabel('sprint')} and a direction to knock the ball into stride. Press ${actionLabel('shoot')} or ${actionLabel('lob')} then ${actionLabel('pass')} within 240ms for a fake-shot cut. Hold ${actionLabel('skill')} + ${actionLabel('shoot')} for a chip over a rushing keeper. Hold ${actionLabel('close')} + ${actionLabel('shoot')} for a finesse curl to the far post. Hold ${actionLabel('skill')} + ${actionLabel('close')} or double-tap ${actionLabel('skill')} for a Marseille Roulette. Double-tap ${actionLabel('sprint')} while dribbling for a body-feint burst, or while sprinting for a knock-on. Double-tap ${actionLabel('close')} for a Step-Over. ${actionLabel('shoot')} on a waist-to-chest cross is a diving header; ${actionLabel('shoot')} on a high ball behind the shoulder is a bicycle kick. A dropping ball at waist-to-knee height can be volleyed with ${actionLabel('shoot')}. Keeper in hand: ${actionLabel('pass')} rolls, ${actionLabel('through')} throws, ${actionLabel('lob')} or ${actionLabel('shoot')} punts. Press ${actionLabel('pass')}, ${actionLabel('through')}, ${actionLabel('lob')} or ${actionLabel('shoot')} just before a pass arrives for a first-time one-touch. Press V to cycle the camera. Off the ball: ${actionLabel('skill')} switches player, ${actionLabel('pass')} tackles, ${actionLabel('lob')} slides, hold ${actionLabel('shoot')} for second-man team press, hold ${actionLabel('through')} or PAD Y to rush the keeper, press 4 for an offside trap. Hold ${actionLabel('sprint')} + ${actionLabel('close')} or W + SHIFT or press ${actionLabel('cancel')} to Super Cancel. Tactics: 1 Counter Attack, 2 Wing Play, 3 All-Out Attack, 4 Offside Trap. Mentality: [ defend, ] attack.`;
    }
  }

  function paintList() {
    listEl.innerHTML = ACTIONS.map((action) => {
      const waiting = listening === action.id;
      return `<button class="controls-row${waiting ? ' listening' : ''}" type="button" data-bind="${action.id}">
        <span>${action.label}</span>
        <b>${waiting ? 'PRESS ANY KEY...' : actionLabel(action.id)}</b>
      </button>`;
    }).join('')
      + `<div class="controls-row combo"><span>DRIVEN / CUTBACK</span><b>${actionLabel('lob')}×2 DRIVEN · ${actionLabel('lob')}×3 CUTBACK</b></div>`
      + `<div class="controls-row combo"><span>LOB THROUGH</span><b>${actionLabel('skill')}+${actionLabel('through')}</b></div>`
      + `<div class="controls-row combo"><span>EARLY CROSS</span><b>${actionLabel('skill')}+${actionLabel('lob')}</b></div>`
      + `<div class="controls-row combo"><span>CHIP SHOT</span><b>${actionLabel('skill')}+${actionLabel('shoot')}</b></div>`
      + `<div class="controls-row combo"><span>FINESSE CURL</span><b>${actionLabel('close')}+${actionLabel('shoot')}</b></div>`
      + `<div class="controls-row combo"><span>SUPER CANCEL</span><b>${actionLabel('sprint')}+${actionLabel('close')} · W+SHIFT · ${actionLabel('cancel')}</b></div>`
      + `<div class="controls-row combo"><span>STEP-OVER</span><b>DOUBLE-TAP ${actionLabel('close')}</b></div>`
      + `<div class="controls-row combo"><span>1/2/3/4 TACTICS</span><b>1 COUNTER · 2 WING PLAY · 3 ALL-OUT · 4 TRAP</b></div>`
      + `<div class="controls-row combo"><span>V CAMERA</span><b>WIDE · NORMAL LONG · DYNAMIC</b></div>`
      + `<div class="controls-row combo"><span>KEEPER DISTRIBUTION</span><b>${actionLabel('pass')} ROLL · ${actionLabel('through')} THROW · ${actionLabel('lob')}/${actionLabel('shoot')} PUNT</b></div>`
      + `<div class="controls-row combo"><span>ONE-TOUCH</span><b>${actionLabel('pass')} / ${actionLabel('through')} / ${actionLabel('lob')} / ${actionLabel('shoot')} BEFORE RECEIVE</b></div>`
      + `<div class="controls-row combo"><span>SET-PIECE TAKER</span><b>TAB SWITCH TAKER ON FREE KICKS AND CORNERS</b></div>`
      + `<div class="controls-row combo"><span>QUICK FREE KICK</span><b>${actionLabel('pass')} FROM MIDFIELD BEYOND 35M</b></div>`
      + `<div class="controls-row combo"><span>PANENKA</span><b>${actionLabel('close')} + ${actionLabel('shoot')} ON PENALTIES</b></div>`
      + `<div class="controls-row combo"><span>BALL SHIELD</span><b>HOLD ${actionLabel('close')} · STATIONARY OR JOG VS PRESSER</b></div>`;
  }

  function setStatus(text) {
    statusEl.textContent = text;
  }

  function showModal(from) {
    fromScreen = from || 'setup';
    open = true;
    listening = null;
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    setStatus('CLICK AN ACTION, THEN PRESS A KEY');
    paintList();
  }

  function hideModal() {
    open = false;
    listening = null;
    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
  }

  function startListen(action) {
    listening = action;
    setStatus(`PRESS ANY KEY FOR ${actionName(action)}`);
    paintList();
  }

  listEl.addEventListener('click', (event) => {
    const row = event.target.closest('[data-bind]');
    if (!row) return;
    startListen(row.dataset.bind);
  });

  modal.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-controls]');
    if (!btn) return;
    if (btn.dataset.controls === 'reset') {
      resetKeymap();
      listening = null;
      setStatus('DEFAULT KEYS RESTORED');
      paintList();
      paintLegends();
    } else if (btn.dataset.controls === 'back') {
      hideModal();
    }
  });

  window.addEventListener('keydown', (event) => {
    if (!open) return;
    if (!listening) {
      if (event.code === 'Escape') {
        event.preventDefault();
        hideModal();
      }
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;
    if (event.code === 'Escape') {
      listening = null;
      setStatus('CLICK AN ACTION, THEN PRESS A KEY');
      paintList();
      return;
    }
    const result = bindAction(listening, event.code);
    if (!result.ok) {
      setStatus(result.warning);
      return;
    }
    if (result.swapped) {
      setStatus(`${actionName(listening)} AND ${actionName(result.swapped)} SWAPPED`);
    } else {
      setStatus(`${actionName(listening)} SET TO ${actionLabel(listening)}`);
    }
    listening = null;
    paintList();
    paintLegends();
  }, true);

  onKeymapChange(() => {
    paintLegends();
    if (open) paintList();
  });

  paintLegends();

  return {
    get locked() {
      return open;
    },
    get listening() {
      return !!listening;
    },
    get fromScreen() {
      return fromScreen;
    },
    open: showModal,
    close: hideModal,
    paintLegends,
  };
}
