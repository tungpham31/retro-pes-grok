export const TEAMS = [
  {
    id: 'bra',
    name: 'Brazil',
    code: 'BRA',
    home: { shirt: '#f5d000', shorts: '#1d4ed8', socks: '#f5d000', trim: '#149447', pattern: 'solid' },
    away: { shirt: '#1d4ed8', shorts: '#f5d000', socks: '#1d4ed8', trim: '#ffffff', pattern: 'solid' },
    gk: { shirt: '#16a34a', shorts: '#14532d', socks: '#16a34a', trim: '#f8fafc', pattern: 'solid' },
    stats: { att: 9, mid: 8, def: 7, spd: 9 },
    names: ['SILVA', 'COSTA', 'ALVES', 'SANTOS', 'LIMA', 'ROCHA', 'NUNES', 'PEREIRA', 'BARBOSA', 'CARDOSO', 'TEIXEIRA'],
  },
  {
    id: 'fra',
    name: 'France',
    code: 'FRA',
    home: { shirt: '#1e3a8a', shorts: '#f8fafc', socks: '#c81e3a', trim: '#f8fafc', pattern: 'solid' },
    away: { shirt: '#f8fafc', shorts: '#1e3a8a', socks: '#f8fafc', trim: '#c81e3a', pattern: 'solid' },
    gk: { shirt: '#facc15', shorts: '#1e3a8a', socks: '#facc15', trim: '#111827', pattern: 'solid' },
    stats: { att: 8, mid: 9, def: 8, spd: 8 },
    names: ['MARTIN', 'BERNARD', 'DUBOIS', 'PETIT', 'MOREAU', 'LAURENT', 'GIRARD', 'ROUX', 'BLANC', 'FAURE', 'MERCIER'],
  },
  {
    id: 'ita',
    name: 'Italy',
    code: 'ITA',
    home: { shirt: '#1d4ed8', shorts: '#f8fafc', socks: '#1d4ed8', trim: '#d4af37', pattern: 'solid' },
    away: { shirt: '#f8fafc', shorts: '#1d4ed8', socks: '#f8fafc', trim: '#1d4ed8', pattern: 'solid' },
    gk: { shirt: '#22c55e', shorts: '#14532d', socks: '#22c55e', trim: '#f8fafc', pattern: 'solid' },
    stats: { att: 7, mid: 8, def: 9, spd: 7 },
    names: ['ROSSI', 'BIANCHI', 'ROMANO', 'GRECO', 'CONTI', 'RICCI', 'MARINO', 'GALLO', 'COSTA', 'FONTANA', 'BARBIERI'],
  },
  {
    id: 'arg',
    name: 'Argentina',
    code: 'ARG',
    home: { shirt: '#7dd3fc', shorts: '#111827', socks: '#f8fafc', trim: '#f8fafc', pattern: 'stripes', patternColor: '#f8fafc' },
    away: { shirt: '#1e293b', shorts: '#7dd3fc', socks: '#1e293b', trim: '#f8fafc', pattern: 'solid' },
    gk: { shirt: '#166534', shorts: '#052e16', socks: '#166534', trim: '#f8fafc', pattern: 'solid' },
    stats: { att: 9, mid: 8, def: 7, spd: 8 },
    names: ['FERNANDEZ', 'GOMEZ', 'DIAZ', 'SUAREZ', 'MOLINA', 'ACOSTA', 'ROMERO', 'RUIZ', 'CASTRO', 'NAVARRO', 'SILVA'],
  },
  {
    id: 'eng',
    name: 'England',
    code: 'ENG',
    home: { shirt: '#f8fafc', shorts: '#1e3a8a', socks: '#f8fafc', trim: '#c81e3a', pattern: 'solid' },
    away: { shirt: '#c81e3a', shorts: '#f8fafc', socks: '#c81e3a', trim: '#1e3a8a', pattern: 'solid' },
    gk: { shirt: '#f59e0b', shorts: '#111827', socks: '#f59e0b', trim: '#111827', pattern: 'solid' },
    stats: { att: 8, mid: 7, def: 8, spd: 7 },
    names: ['SMITH', 'TAYLOR', 'BROWN', 'WILSON', 'CLARK', 'WRIGHT', 'HALL', 'WALKER', 'GREEN', 'BAKER', 'HUGHES'],
  },
  {
    id: 'ger',
    name: 'Germany',
    code: 'GER',
    home: { shirt: '#f8fafc', shorts: '#111827', socks: '#f8fafc', trim: '#111827', pattern: 'solid' },
    away: { shirt: '#166534', shorts: '#f8fafc', socks: '#166534', trim: '#f8fafc', pattern: 'solid' },
    gk: { shirt: '#84cc16', shorts: '#365314', socks: '#84cc16', trim: '#111827', pattern: 'solid' },
    stats: { att: 8, mid: 8, def: 9, spd: 7 },
    names: ['MUELLER', 'SCHMIDT', 'WEBER', 'WAGNER', 'BECKER', 'HOFFMAN', 'SCHULZ', 'KOCH', 'RICHTER', 'KLEIN', 'WOLF'],
  },
  {
    id: 'ned',
    name: 'Netherlands',
    code: 'NED',
    home: { shirt: '#f97316', shorts: '#f8fafc', socks: '#f97316', trim: '#1e3a8a', pattern: 'solid' },
    away: { shirt: '#1e3a8a', shorts: '#f97316', socks: '#1e3a8a', trim: '#f8fafc', pattern: 'solid' },
    gk: { shirt: '#111827', shorts: '#f97316', socks: '#111827', trim: '#f8fafc', pattern: 'solid' },
    stats: { att: 9, mid: 8, def: 7, spd: 8 },
    names: ['DE VRIES', 'VAN DIJK', 'VISSER', 'SMIT', 'MEIJER', 'BOS', 'MULDER', 'DE JONG', 'VAN DEN BERG', 'KOK', 'JACOBS'],
  },
  {
    id: 'jpn',
    name: 'Japan',
    code: 'JPN',
    home: { shirt: '#1d4ed8', shorts: '#f8fafc', socks: '#1d4ed8', trim: '#f8fafc', pattern: 'solid' },
    away: { shirt: '#f8fafc', shorts: '#c81e3a', socks: '#f8fafc', trim: '#1d4ed8', pattern: 'solid' },
    gk: { shirt: '#eab308', shorts: '#1e3a8a', socks: '#eab308', trim: '#111827', pattern: 'solid' },
    stats: { att: 7, mid: 8, def: 7, spd: 9 },
    names: ['SATO', 'SUZUKI', 'TAKAHASHI', 'TANAKA', 'WATANABE', 'ITO', 'YAMAMOTO', 'NAKAMURA', 'KOBAYASHI', 'KATO', 'YOSHIDA'],
  },
  {
    id: 'esp',
    name: 'Spain',
    code: 'ESP',
    home: { shirt: '#c81e3a', shorts: '#1e3a8a', socks: '#c81e3a', trim: '#f5d000', pattern: 'solid' },
    away: { shirt: '#f8fafc', shorts: '#c81e3a', socks: '#1e3a8a', trim: '#c81e3a', pattern: 'solid' },
    gk: { shirt: '#65a30d', shorts: '#1a2e05', socks: '#65a30d', trim: '#f8fafc', pattern: 'solid' },
    stats: { att: 8, mid: 9, def: 8, spd: 8 },
    names: ['GARCIA', 'MARTINEZ', 'LOPEZ', 'SANCHEZ', 'PEREZ', 'RUIZ', 'TORRES', 'NAVARRO', 'DOMINGUEZ', 'GIL', 'SERRANO'],
  },
  {
    id: 'por',
    name: 'Portugal',
    code: 'POR',
    home: { shirt: '#9f1239', shorts: '#166534', socks: '#9f1239', trim: '#f5d000', pattern: 'solid' },
    away: { shirt: '#f8fafc', shorts: '#9f1239', socks: '#166534', trim: '#9f1239', pattern: 'solid' },
    gk: { shirt: '#facc15', shorts: '#9f1239', socks: '#facc15', trim: '#111827', pattern: 'solid' },
    stats: { att: 8, mid: 8, def: 7, spd: 8 },
    names: ['SILVA', 'SANTOS', 'FERREIRA', 'PEREIRA', 'COSTA', 'OLIVEIRA', 'RODRIGUES', 'MARTINS', 'SOUSA', 'GOMES', 'LOPES'],
  },
];

export function teamById(id) {
  return TEAMS.find((t) => t.id === id) || TEAMS[0];
}

function hexToRgb(hex) {
  const n = hex.replace('#', '');
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
}

export function kitsClash(a, b) {
  const [ar, ag, ab] = hexToRgb(a.shirt);
  const [br, bg, bb] = hexToRgb(b.shirt);
  const dist = Math.hypot(ar - br, ag - bg, ab - bb);
  return dist < 120;
}

export function resolveKits(homeTeam, awayTeam) {
  const homeKit = homeTeam.home;
  const awayKit = kitsClash(homeTeam.home, awayTeam.home) ? awayTeam.away : awayTeam.home;
  return {
    homeKit,
    awayKit,
    homeGk: homeTeam.gk,
    awayGk: awayTeam.gk,
  };
}
