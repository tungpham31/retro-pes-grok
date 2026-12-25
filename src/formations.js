export const FORMATION_IDS = ['4-4-2', '4-3-3', '3-5-2', '4-2-3-1'];

export const FORMATIONS = {
  '4-4-2': [
    { slot: 0, role: 'gk', pos: 'GK', x: -46.2, z: 0 },
    { slot: 1, role: 'def', pos: 'LB', x: -34.5, z: -24.5 },
    { slot: 2, role: 'def', pos: 'CB', x: -36.4, z: -8.2 },
    { slot: 3, role: 'def', pos: 'CB', x: -36.4, z: 8.2 },
    { slot: 4, role: 'def', pos: 'RB', x: -34.5, z: 24.5 },
    { slot: 5, role: 'mid', pos: 'LM', x: -16.8, z: -24.2 },
    { slot: 6, role: 'mid', pos: 'CM', x: -18.4, z: -7.4 },
    { slot: 7, role: 'mid', pos: 'CM', x: -18.4, z: 7.4 },
    { slot: 8, role: 'mid', pos: 'RM', x: -16.8, z: 24.2 },
    { slot: 9, role: 'fwd', pos: 'CF', x: -2.4, z: -6.2 },
    { slot: 10, role: 'fwd', pos: 'CF', x: -2.4, z: 6.2 },
  ],
  '4-3-3': [
    { slot: 0, role: 'gk', pos: 'GK', x: -46.2, z: 0 },
    { slot: 1, role: 'def', pos: 'LB', x: -34.2, z: -24.2 },
    { slot: 2, role: 'def', pos: 'CB', x: -36.6, z: -8.0 },
    { slot: 3, role: 'def', pos: 'CB', x: -36.6, z: 8.0 },
    { slot: 4, role: 'def', pos: 'RB', x: -34.2, z: 24.2 },
    { slot: 5, role: 'mid', pos: 'CM', x: -20.4, z: -12.6 },
    { slot: 6, role: 'mid', pos: 'CM', x: -22.2, z: 0.2 },
    { slot: 7, role: 'mid', pos: 'CM', x: -20.4, z: 12.6 },
    { slot: 8, role: 'fwd', pos: 'LW', x: -6.4, z: -22.6 },
    { slot: 9, role: 'fwd', pos: 'CF', x: -2.2, z: 0.1 },
    { slot: 10, role: 'fwd', pos: 'RW', x: -6.4, z: 22.6 },
  ],
  '3-5-2': [
    { slot: 0, role: 'gk', pos: 'GK', x: -46.2, z: 0 },
    { slot: 1, role: 'def', pos: 'CB', x: -36.8, z: -12.6 },
    { slot: 2, role: 'def', pos: 'CB', x: -37.6, z: 0 },
    { slot: 3, role: 'def', pos: 'CB', x: -36.8, z: 12.6 },
    { slot: 4, role: 'mid', pos: 'LWB', x: -22.6, z: -26.4 },
    { slot: 5, role: 'mid', pos: 'CM', x: -20.8, z: -10.2 },
    { slot: 6, role: 'mid', pos: 'CM', x: -23.0, z: 0.1 },
    { slot: 7, role: 'mid', pos: 'CM', x: -20.8, z: 10.4 },
    { slot: 8, role: 'mid', pos: 'RWB', x: -22.6, z: 26.4 },
    { slot: 9, role: 'fwd', pos: 'CF', x: -2.6, z: -6.4 },
    { slot: 10, role: 'fwd', pos: 'CF', x: -2.6, z: 6.4 },
  ],
  '4-2-3-1': [
    { slot: 0, role: 'gk', pos: 'GK', x: -46.2, z: 0 },
    { slot: 1, role: 'def', pos: 'LB', x: -34.4, z: -24.4 },
    { slot: 2, role: 'def', pos: 'CB', x: -36.5, z: -8.1 },
    { slot: 3, role: 'def', pos: 'CB', x: -36.5, z: 8.1 },
    { slot: 4, role: 'def', pos: 'RB', x: -34.4, z: 24.4 },
    { slot: 5, role: 'mid', pos: 'DM', x: -24.4, z: -7.4 },
    { slot: 6, role: 'mid', pos: 'DM', x: -24.4, z: 7.4 },
    { slot: 7, role: 'mid', pos: 'AM', x: -12.4, z: 0.1 },
    { slot: 8, role: 'mid', pos: 'LM', x: -10.6, z: -20.8 },
    { slot: 9, role: 'fwd', pos: 'CF', x: -2.1, z: 0.1 },
    { slot: 10, role: 'mid', pos: 'RM', x: -10.6, z: 20.8 },
  ],
};

export const MENTALITY = [
  { id: 0, name: 'ULTRA DEFENSIVE', short: 'UD', color: '#1d4ed8' },
  { id: 1, name: 'DEFENSIVE', short: 'DF', color: '#22d3ee' },
  { id: 2, name: 'BALANCED', short: 'BL', color: '#e5e7eb' },
  { id: 3, name: 'ATTACKING', short: 'AT', color: '#f59e0b' },
  { id: 4, name: 'ALL-OUT ATTACK', short: 'AO', color: '#ef4444' },
];

export function formationById(id) {
  return FORMATIONS[id] || FORMATIONS['4-4-2'];
}

export function tenManSlot(formationId, slot, sentSlot) {
  const form = formationById(formationId);
  const base = form[slot] || FORMATIONS['4-4-2'][slot];
  if (slot === sentSlot || !base) return base;
  const sent = form[sentSlot];
  if (!sent || base.role === 'gk') return { ...base };
  const mates = form.filter((s) => s.slot !== sentSlot && s.role !== 'gk');
  const sameLine = mates.filter((s) => s.role === base.role);
  let z = base.z;
  if (sameLine.length) {
    const zs = sameLine.map((s) => s.z).sort((a, b) => a - b);
    const idx = sameLine.slice().sort((a, b) => a.z - b.z).findIndex((s) => s.slot === slot);
    const span = Math.max(8.4, (zs[zs.length - 1] - zs[0]) || 8.4);
    const start = -span / 2;
    z = sameLine.length === 1 ? 0 : start + (span * idx) / (sameLine.length - 1);
  } else {
    z = base.z + (sent.z - base.z) * 0.22;
  }
  const x = base.x + (sent.role === base.role ? 0.6 : 0);
  return { ...base, x, z };
}

export function mentalityByLevel(level) {
  const idx = Math.max(0, Math.min(MENTALITY.length - 1, Number(level) || 0));
  return MENTALITY[idx];
}
