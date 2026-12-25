export const TEAMS = [
  {
    id: 'bra',
    name: 'Brazil',
    code: 'BRA',
    home: {
      shirt: '#f5d000', shorts: '#1d4ed8', socks: '#f8fafc', trim: '#149447',
      pattern: 'solid', collar: '#149447', sleeve: '#149447', cuff: '#149447',
    },
    away: {
      shirt: '#1d4ed8', shorts: '#f8fafc', socks: '#1d4ed8', trim: '#f8fafc',
      pattern: 'solid', collar: '#f8fafc', sleeve: '#f8fafc',
    },
    gk: { shirt: '#16a34a', shorts: '#14532d', socks: '#16a34a', trim: '#f8fafc', pattern: 'solid', collar: '#f8fafc', sleeve: '#14532d' },
    stats: { att: 9, mid: 8, def: 7, spd: 9, tec: 9 },
    names: ['MOREIRA', 'CAETANO', 'BARBOSA', 'TEIXEIRA', 'LIMA', 'ROCHA', 'NUNES', 'CARDOSO', 'SOUZA', 'ALVES', 'PEREIRA'],
    bench: [
      { name: 'DIAS', number: 12, pos: 'GK', role: 'gk' },
      { name: 'FERREIRA', number: 13, pos: 'DF', role: 'def' },
      { name: 'MENDES', number: 14, pos: 'MF', role: 'mid' },
      { name: 'RIBEIRO', number: 15, pos: 'WF', role: 'fwd' },
      { name: 'SANTOS', number: 18, pos: 'CF', role: 'fwd' },
    ],
    look: {
      skins: [0x8d5524, 0x6b4226, 0xc68642, 0xa86b3c, 0x5c3317, 0xd4a574, 0x7a4a28, 0xe0ac69],
      hairs: [0x1a1410, 0x111111, 0x2c1c14, 0x3b2718, 0x0d0d0d, 0x241c18, 0x4a2e1c, 0x1f140e],
      styles: [0, 1, 2, 1, 3, 4, 2, 1, 3, 0, 2],
    },
  },
  {
    id: 'fra',
    name: 'France',
    code: 'FRA',
    home: {
      shirt: '#1e3a8a', shorts: '#f8fafc', socks: '#c81e3a', trim: '#f8fafc',
      pattern: 'solid', collar: '#f8fafc', sleeve: '#c81e3a', cuff: '#f8fafc',
    },
    away: {
      shirt: '#f8fafc', shorts: '#1e3a8a', socks: '#f8fafc', trim: '#c81e3a',
      pattern: 'solid', collar: '#1e3a8a', sleeve: '#c81e3a',
    },
    gk: { shirt: '#facc15', shorts: '#1e3a8a', socks: '#facc15', trim: '#111827', pattern: 'solid', collar: '#111827', sleeve: '#1e3a8a' },
    stats: { att: 8, mid: 9, def: 8, spd: 8, tec: 8 },
    names: ['MARCHAND', 'GIRARD', 'BLANC', 'MOREAU', 'LAURENT', 'PETIT', 'DUBOIS', 'FAURE', 'MERCIER', 'BERNARD', 'ROUX'],
    bench: [
      { name: 'PERRIN', number: 12, pos: 'GK', role: 'gk' },
      { name: 'LEROY', number: 13, pos: 'DF', role: 'def' },
      { name: 'GARNIER', number: 16, pos: 'MF', role: 'mid' },
      { name: 'CHEVALIER', number: 17, pos: 'WF', role: 'fwd' },
      { name: 'COLIN', number: 19, pos: 'CF', role: 'fwd' },
    ],
    look: {
      skins: [0xf1c7a1, 0x8d5524, 0xe0ac69, 0x6b4226, 0xc68642, 0xffdbac, 0xa86b3c, 0xd4a574],
      hairs: [0x1a1410, 0x111111, 0x3b2718, 0x2c1c14, 0x4a2e1c, 0x1f2933, 0x241c18, 0x6a4a28],
      styles: [1, 0, 2, 3, 1, 4, 2, 1, 0, 3, 2],
    },
  },
  {
    id: 'ita',
    name: 'Italy',
    code: 'ITA',
    home: {
      shirt: '#1d4ed8', shorts: '#f8fafc', socks: '#1d4ed8', trim: '#d4af37',
      pattern: 'solid', collar: '#d4af37', sleeve: '#d4af37', cuff: '#f8fafc', accent: '#d4af37',
    },
    away: {
      shirt: '#f8fafc', shorts: '#1d4ed8', socks: '#f8fafc', trim: '#1d4ed8',
      pattern: 'solid', collar: '#1d4ed8', sleeve: '#d4af37',
    },
    gk: { shirt: '#6b7280', shorts: '#111827', socks: '#6b7280', trim: '#d4af37', pattern: 'solid', collar: '#d4af37', sleeve: '#111827' },
    stats: { att: 7, mid: 8, def: 9, spd: 7, tec: 8 },
    names: ['BIANCHI', 'MARINO', 'RICCI', 'CONTI', 'GRECO', 'ROMANO', 'GALLO', 'FONTANA', 'BARBIERI', 'ROSSI', 'COSTA'],
    bench: [
      { name: 'ESPOSITO', number: 12, pos: 'GK', role: 'gk' },
      { name: 'RUSSO', number: 13, pos: 'DF', role: 'def' },
      { name: 'FERRARI', number: 16, pos: 'MF', role: 'mid' },
      { name: 'RIZZO', number: 17, pos: 'WF', role: 'fwd' },
      { name: 'MORETTI', number: 19, pos: 'CF', role: 'fwd' },
    ],
    look: {
      skins: [0xe0ac69, 0xd4a574, 0xc68642, 0xf1c7a1, 0xa86b3c, 0xffdbac, 0x8d5524, 0xe0ac69],
      hairs: [0x1a1410, 0x2c1c14, 0x111111, 0x3b2718, 0x241c18, 0x4a2e1c, 0x1f140e, 0x2c1c14],
      styles: [0, 2, 1, 4, 3, 1, 2, 0, 1, 3, 2],
    },
  },
  {
    id: 'arg',
    name: 'Argentina',
    code: 'ARG',
    home: {
      shirt: '#7dd3fc', shorts: '#111827', socks: '#f8fafc', trim: '#111827',
      pattern: 'stripes', patternColor: '#f8fafc', collar: '#111827', sleeve: '#7dd3fc', cuff: '#f8fafc',
    },
    away: {
      shirt: '#1e293b', shorts: '#7dd3fc', socks: '#1e293b', trim: '#f8fafc',
      pattern: 'solid', collar: '#7dd3fc', sleeve: '#f8fafc',
    },
    gk: { shirt: '#111827', shorts: '#111827', socks: '#111827', trim: '#7dd3fc', pattern: 'solid', collar: '#7dd3fc', sleeve: '#1e293b' },
    stats: { att: 9, mid: 8, def: 7, spd: 8, tec: 8 },
    names: ['MOLINA', 'ACOSTA', 'ROMERO', 'NAVARRO', 'CASTRO', 'SUAREZ', 'RUIZ', 'GOMEZ', 'DIAZ', 'FERNANDEZ', 'SILVA'],
    bench: [
      { name: 'HERRERA', number: 12, pos: 'GK', role: 'gk' },
      { name: 'AGUIRRE', number: 13, pos: 'DF', role: 'def' },
      { name: 'PERALTA', number: 16, pos: 'MF', role: 'mid' },
      { name: 'IBARRA', number: 17, pos: 'WF', role: 'fwd' },
      { name: 'CORREA', number: 19, pos: 'CF', role: 'fwd' },
    ],
    look: {
      skins: [0xe0ac69, 0xc68642, 0xd4a574, 0xf1c7a1, 0xa86b3c, 0x8d5524, 0xffdbac, 0xd4a574],
      hairs: [0x1a1410, 0x2c1c14, 0x111111, 0x3b2718, 0x4a2e1c, 0x241c18, 0x1f140e, 0x2c1c14],
      styles: [2, 0, 1, 3, 4, 2, 1, 0, 3, 1, 2],
    },
  },
  {
    id: 'eng',
    name: 'England',
    code: 'ENG',
    home: {
      shirt: '#f8fafc', shorts: '#1e3a8a', socks: '#1e3a8a', trim: '#c81e3a',
      pattern: 'solid', collar: '#1e3a8a', sleeve: '#f8fafc', shoulder: '#c81e3a', cuff: '#c81e3a',
    },
    away: {
      shirt: '#c81e3a', shorts: '#f8fafc', socks: '#c81e3a', trim: '#1e3a8a',
      pattern: 'solid', collar: '#1e3a8a', sleeve: '#1e3a8a',
    },
    gk: { shirt: '#f59e0b', shorts: '#111827', socks: '#f59e0b', trim: '#111827', pattern: 'solid', collar: '#111827', sleeve: '#b45309' },
    stats: { att: 8, mid: 7, def: 8, spd: 7, tec: 7 },
    names: ['HUGHES', 'WALKER', 'BAKER', 'GREEN', 'CLARK', 'WRIGHT', 'HALL', 'WILSON', 'TAYLOR', 'SMITH', 'BROWN'],
    bench: [
      { name: 'COOPER', number: 12, pos: 'GK', role: 'gk' },
      { name: 'WARD', number: 13, pos: 'DF', role: 'def' },
      { name: 'PALMER', number: 16, pos: 'MF', role: 'mid' },
      { name: 'BENNETT', number: 17, pos: 'WF', role: 'fwd' },
      { name: 'FOSTER', number: 19, pos: 'CF', role: 'fwd' },
    ],
    look: {
      skins: [0xffdbac, 0xf1c7a1, 0xe0ac69, 0x8d5524, 0xd4a574, 0xc68642, 0xffdbac, 0x6b4226],
      hairs: [0x6a4a28, 0x3b2718, 0x1a1410, 0x111111, 0x4a2e1c, 0x2c1c14, 0x8a6232, 0x1f2933],
      styles: [0, 1, 2, 4, 3, 1, 0, 2, 1, 3, 0],
    },
  },
  {
    id: 'ger',
    name: 'Germany',
    code: 'GER',
    home: {
      shirt: '#f4f4f2', shorts: '#111827', socks: '#f8fafc', trim: '#111827',
      pattern: 'band', band: ['#111111', '#c81e3a', '#d4af37'], collar: '#111111', sleeve: '#111111', cuff: '#c81e3a',
    },
    away: {
      shirt: '#166534', shorts: '#111827', socks: '#166534', trim: '#111827',
      pattern: 'solid', collar: '#111827', sleeve: '#111827',
    },
    gk: { shirt: '#84cc16', shorts: '#365314', socks: '#84cc16', trim: '#111827', pattern: 'solid', collar: '#111827', sleeve: '#365314' },
    stats: { att: 8, mid: 8, def: 9, spd: 7, tec: 8 },
    names: ['KLEIN', 'WOLF', 'RICHTER', 'KOCH', 'SCHULZ', 'HOFFMAN', 'BECKER', 'WAGNER', 'WEBER', 'SCHMIDT', 'MUELLER'],
    bench: [
      { name: 'VOGEL', number: 12, pos: 'GK', role: 'gk' },
      { name: 'KELLER', number: 13, pos: 'DF', role: 'def' },
      { name: 'HARTMANN', number: 16, pos: 'MF', role: 'mid' },
      { name: 'KRAUSE', number: 17, pos: 'WF', role: 'fwd' },
      { name: 'LEHMANN', number: 19, pos: 'CF', role: 'fwd' },
    ],
    look: {
      skins: [0xffdbac, 0xf1c7a1, 0xe0ac69, 0xd4a574, 0xffdbac, 0xc68642, 0xf1c7a1, 0xe0ac69],
      hairs: [0x6a4a28, 0x3b2718, 0x1a1410, 0x8a6232, 0x2c1c14, 0x4a2e1c, 0x1f2933, 0x111111],
      styles: [1, 0, 2, 1, 4, 3, 1, 2, 0, 1, 3],
    },
  },
  {
    id: 'ned',
    name: 'Netherlands',
    code: 'NED',
    home: {
      shirt: '#f97316', shorts: '#f8fafc', socks: '#f97316', trim: '#1e3a8a',
      pattern: 'solid', collar: '#f8fafc', sleeve: '#1e3a8a', cuff: '#f8fafc',
    },
    away: {
      shirt: '#f8fafc', shorts: '#1e3a8a', socks: '#f8fafc', trim: '#1e3a8a',
      pattern: 'solid', collar: '#1e3a8a', sleeve: '#1e3a8a',
    },
    gk: { shirt: '#111827', shorts: '#f97316', socks: '#111827', trim: '#f8fafc', pattern: 'solid', collar: '#f97316', sleeve: '#1e3a8a' },
    stats: { att: 9, mid: 8, def: 7, spd: 8, tec: 8 },
    names: ['VISSER', 'KOK', 'JACOBS', 'BOS', 'MULDER', 'SMIT', 'MEIJER', 'DE JONG', 'VAN DIJK', 'DE VRIES', 'VAN DEN BERG'],
    bench: [
      { name: 'DE BOER', number: 12, pos: 'GK', role: 'gk' },
      { name: 'VAN LEEUWEN', number: 13, pos: 'DF', role: 'def' },
      { name: 'VAN DEN HEUVEL', number: 16, pos: 'MF', role: 'mid' },
      { name: 'BOSMAN', number: 17, pos: 'WF', role: 'fwd' },
      { name: 'KUIPER', number: 19, pos: 'CF', role: 'fwd' },
    ],
    look: {
      skins: [0xffdbac, 0xf1c7a1, 0xe0ac69, 0x8d5524, 0xd4a574, 0xc68642, 0x6b4226, 0xf1c7a1],
      hairs: [0x6a4a28, 0x3b2718, 0x1a1410, 0x111111, 0x8a6232, 0x4a2e1c, 0x2c1c14, 0x1f2933],
      styles: [0, 2, 1, 4, 3, 1, 2, 0, 1, 3, 2],
    },
  },
  {
    id: 'esp',
    name: 'Spain',
    code: 'ESP',
    home: {
      shirt: '#c81e3a', shorts: '#1e3a8a', socks: '#1e3a8a', trim: '#f5d000',
      pattern: 'solid', collar: '#f5d000', sleeve: '#f5d000', cuff: '#1e3a8a',
    },
    away: {
      shirt: '#f8fafc', shorts: '#f5d000', socks: '#f8fafc', trim: '#f5d000',
      pattern: 'solid', collar: '#f5d000', sleeve: '#f5d000',
    },
    gk: { shirt: '#111827', shorts: '#1e3a8a', socks: '#111827', trim: '#f5d000', pattern: 'solid', collar: '#f5d000', sleeve: '#1e3a8a' },
    stats: { att: 8, mid: 9, def: 8, spd: 8, tec: 9 },
    names: ['SERRANO', 'GIL', 'DOMINGUEZ', 'NAVARRO', 'RUIZ', 'SANCHEZ', 'PEREZ', 'LOPEZ', 'MARTINEZ', 'GARCIA', 'TORRES'],
    bench: [
      { name: 'IGLESIAS', number: 12, pos: 'GK', role: 'gk' },
      { name: 'MORALES', number: 13, pos: 'DF', role: 'def' },
      { name: 'CASTILLO', number: 16, pos: 'MF', role: 'mid' },
      { name: 'ORTEGA', number: 17, pos: 'WF', role: 'fwd' },
      { name: 'DELGADO', number: 19, pos: 'CF', role: 'fwd' },
    ],
    look: {
      skins: [0xe0ac69, 0xd4a574, 0xc68642, 0xf1c7a1, 0xa86b3c, 0xffdbac, 0x8d5524, 0xd4a574],
      hairs: [0x1a1410, 0x2c1c14, 0x111111, 0x3b2718, 0x4a2e1c, 0x241c18, 0x1f140e, 0x2c1c14],
      styles: [1, 0, 2, 3, 1, 4, 2, 1, 3, 0, 2],
    },
  },
  {
    id: 'por',
    name: 'Portugal',
    code: 'POR',
    home: {
      shirt: '#9b1b30', shorts: '#046a38', socks: '#9b1b30', trim: '#046a38',
      pattern: 'solid', collar: '#d4af37', sleeve: '#046a38', cuff: '#d4af37', accent: '#d4af37',
    },
    away: {
      shirt: '#f8fafc', shorts: '#046a38', socks: '#f8fafc', trim: '#046a38',
      pattern: 'solid', collar: '#046a38', sleeve: '#046a38',
    },
    gk: { shirt: '#111827', shorts: '#046a38', socks: '#111827', trim: '#d4af37', pattern: 'solid', collar: '#d4af37', sleeve: '#046a38' },
    stats: { att: 9, mid: 8, def: 8, spd: 8, tec: 8 },
    names: ['ALMEIDA', 'CORREIA', 'FIGUEIREDO', 'BAPTISTA', 'LOPES', 'PINHEIRO', 'AZEVEDO', 'MACHADO', 'FONSECA', 'CUNHA', 'PIRES'],
    bench: [
      { name: 'HENRIQUES', number: 12, pos: 'GK', role: 'gk' },
      { name: 'ANTUNES', number: 13, pos: 'DF', role: 'def' },
      { name: 'PEIXOTO', number: 16, pos: 'MF', role: 'mid' },
      { name: 'VALENTE', number: 17, pos: 'WF', role: 'fwd' },
      { name: 'QUEIROS', number: 19, pos: 'CF', role: 'fwd' },
    ],
    look: {
      skins: [0xe0ac69, 0xc68642, 0xd4a574, 0xf1c7a1, 0xa86b3c, 0x8d5524, 0xffdbac, 0xd4a574],
      hairs: [0x1a1410, 0x2c1c14, 0x111111, 0x3b2718, 0x4a2e1c, 0x241c18, 0x1f140e, 0x2c1c14],
      styles: [0, 2, 1, 3, 4, 1, 2, 0, 3, 1, 2],
    },
  },
  {
    id: 'jpn',
    name: 'Japan',
    code: 'JPN',
    home: {
      shirt: '#1d4ed8', shorts: '#f8fafc', socks: '#1d4ed8', trim: '#f8fafc',
      pattern: 'panels', patternColor: '#f8fafc', collar: '#f8fafc', sleeve: '#f8fafc', cuff: '#1d4ed8',
    },
    away: {
      shirt: '#f8fafc', shorts: '#1d4ed8', socks: '#f8fafc', trim: '#1d4ed8',
      pattern: 'solid', collar: '#1d4ed8', sleeve: '#c81e3a',
    },
    gk: { shirt: '#111827', shorts: '#1d4ed8', socks: '#111827', trim: '#f8fafc', pattern: 'solid', collar: '#f8fafc', sleeve: '#1e3a8a' },
    stats: { att: 7, mid: 8, def: 8, spd: 8, tec: 9 },
    names: ['SATO', 'SUZUKI', 'TAKAHASHI', 'TANAKA', 'WATANABE', 'ITO', 'YAMAMOTO', 'NAKAMURA', 'KOBAYASHI', 'KATO', 'YOSHIDA'],
    bench: [
      { name: 'YAMADA', number: 12, pos: 'GK', role: 'gk' },
      { name: 'SASAKI', number: 13, pos: 'DF', role: 'def' },
      { name: 'MATSUMOTO', number: 16, pos: 'MF', role: 'mid' },
      { name: 'INOUE', number: 17, pos: 'WF', role: 'fwd' },
      { name: 'KIMURA', number: 19, pos: 'CF', role: 'fwd' },
    ],
    look: {
      skins: [0xf1c7a1, 0xe0ac69, 0xffdbac, 0xd4a574, 0xf1c7a1, 0xe0ac69, 0xc68642, 0xffdbac],
      hairs: [0x1a1410, 0x111111, 0x2c1c14, 0x1f140e, 0x0d0d0d, 0x241c18, 0x1a1410, 0x111111],
      styles: [0, 1, 4, 2, 1, 0, 3, 1, 0, 2, 1],
    },
  },
  {
    id: 'cro',
    name: 'Croatia',
    code: 'CRO',
    home: {
      shirt: '#d0121a', shorts: '#f8fafc', socks: '#d0121a', trim: '#f8fafc',
      pattern: 'chequered', patternColor: '#f8fafc', collar: '#f8fafc', sleeve: '#e31c23', cuff: '#f8fafc',
    },
    away: {
      shirt: '#1e3a8a', shorts: '#f8fafc', socks: '#1e3a8a', trim: '#f8fafc',
      pattern: 'solid', collar: '#f8fafc', sleeve: '#e31c23',
    },
    gk: { shirt: '#111827', shorts: '#e31c23', socks: '#111827', trim: '#f8fafc', pattern: 'solid', collar: '#f8fafc', sleeve: '#1f2937' },
    stats: { att: 8, mid: 9, def: 8, spd: 7, tec: 8 },
    names: ['KOVAC', 'HORVAT', 'BABIC', 'MARIC', 'JURIC', 'KNEZEVIC', 'PAVIC', 'TOMIC', 'VIDOVIC', 'BLAZEVIC', 'PERKOVIC'],
    bench: [
      { name: 'NOVAK', number: 12, pos: 'GK', role: 'gk' },
      { name: 'BOZIC', number: 13, pos: 'DF', role: 'def' },
      { name: 'FILIPOVIC', number: 16, pos: 'MF', role: 'mid' },
      { name: 'MATIC', number: 17, pos: 'WF', role: 'fwd' },
      { name: 'LOVRIC', number: 19, pos: 'CF', role: 'fwd' },
    ],
    look: {
      skins: [0xffdbac, 0xf1c7a1, 0xe0ac69, 0xd4a574, 0xffdbac, 0xc68642, 0xf1c7a1, 0xe0ac69],
      hairs: [0x3b2718, 0x1a1410, 0x6a4a28, 0x2c1c14, 0x111111, 0x4a2e1c, 0x1f2933, 0x2c1c14],
      styles: [1, 0, 2, 1, 4, 3, 1, 2, 0, 1, 3],
    },
  },
  {
    id: 'cmr',
    name: 'Cameroon',
    code: 'CMR',
    home: {
      shirt: '#009639', shorts: '#c81e3a', socks: '#009639', trim: '#d4af37',
      pattern: 'solid', collar: '#d4af37', sleeve: '#c81e3a', cuff: '#d4af37', accent: '#c81e3a',
    },
    away: {
      shirt: '#f5d000', shorts: '#009639', socks: '#f5d000', trim: '#009639',
      pattern: 'solid', collar: '#009639', sleeve: '#009639',
    },
    gk: { shirt: '#f5d000', shorts: '#14532d', socks: '#f5d000', trim: '#c81e3a', pattern: 'solid', collar: '#c81e3a', sleeve: '#14532d' },
    stats: { att: 8, mid: 7, def: 8, spd: 9, tec: 7 },
    names: ['NKOMO', 'MBARGA', 'FOTSO', 'ETAME', 'NGONO', 'ABENA', 'TCHOUA', 'EYENGA', 'OWONA', 'BELLA', 'MANGA'],
    bench: [
      { name: 'ESSOMBA', number: 12, pos: 'GK', role: 'gk' },
      { name: 'NJOYA', number: 13, pos: 'DF', role: 'def' },
      { name: 'BIYA', number: 16, pos: 'MF', role: 'mid' },
      { name: 'ATANGANA', number: 17, pos: 'WF', role: 'fwd' },
      { name: 'FONYUY', number: 19, pos: 'CF', role: 'fwd' },
    ],
    look: {
      skins: [0x5c3317, 0x6b4226, 0x8d5524, 0x4a2c17, 0x7a4a28, 0x3d2314, 0x6b4226, 0x8d5524],
      hairs: [0x0d0d0d, 0x111111, 0x1a1410, 0x1f140e, 0x0d0d0d, 0x241c18, 0x111111, 0x1a1410],
      styles: [2, 1, 3, 4, 2, 1, 3, 0, 2, 1, 3],
    },
  },
];

export const MATCH_TEAMS = TEAMS;

export function teamById(id) {
  return TEAMS.find((t) => t.id === id) || TEAMS[0];
}

export function teamRatings(team) {
  const stats = team?.stats || {};
  return {
    att: Number(stats.att) || 7,
    def: Number(stats.def) || 7,
    spd: Number(stats.spd) || 7,
    tec: Number(stats.tec ?? stats.mid) || 7,
  };
}

export function teamBench(team) {
  const list = Array.isArray(team?.bench) ? team.bench : [];
  if (list.length >= 5) return list.slice(0, 5).map((p) => ({ ...p, stamina: 1, used: false }));
  const fallback = [
    { name: 'RESERVE GK', number: 12, pos: 'GK', role: 'gk' },
    { name: 'RESERVE DF', number: 13, pos: 'DF', role: 'def' },
    { name: 'RESERVE MF', number: 14, pos: 'MF', role: 'mid' },
    { name: 'RESERVE WF', number: 15, pos: 'WF', role: 'fwd' },
    { name: 'RESERVE CF', number: 18, pos: 'CF', role: 'fwd' },
  ];
  return fallback.map((p) => ({ ...p, stamina: 1, used: false }));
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

export function kitFor(team, side = 'home') {
  return side === 'away' ? team.away : team.home;
}

export function resolveKits(homeTeam, awayTeam, homeSide = 'home', awaySide = 'home') {
  const resolvedHomeSide = homeSide === 'away' ? 'away' : 'home';
  let resolvedAwaySide = awaySide === 'away' ? 'away' : 'home';
  const homeKit = kitFor(homeTeam, resolvedHomeSide);
  let awayKit = kitFor(awayTeam, resolvedAwaySide);
  let clashed = false;
  if (kitsClash(homeKit, awayKit)) {
    clashed = true;
    const altSide = resolvedAwaySide === 'away' ? 'home' : 'away';
    const altKit = kitFor(awayTeam, altSide);
    if (!kitsClash(homeKit, altKit)) {
      awayKit = altKit;
      resolvedAwaySide = altSide;
    }
  }
  return {
    homeKit,
    awayKit,
    homeGk: homeTeam.gk,
    awayGk: awayTeam.gk,
    homeSide: resolvedHomeSide,
    awaySide: resolvedAwaySide,
    clashed,
  };
}
