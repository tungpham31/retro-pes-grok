import * as THREE from 'three';

const MAT = {
  SHIRT: 0,
  SHORTS: 1,
  SKIN: 2,
  FACE: 3,
  SOCKS: 4,
  BOOT: 5,
  TRIM: 6,
};

function boneIndex(skeleton, names) {
  const list = Array.isArray(names) ? names : [names];
  for (const name of list) {
    const i = skeleton.bones.findIndex((bone) => bone.name === name || bone.name === name.replace(/\./g, ''));
    if (i >= 0) return i;
  }
  return 0;
}

class WeldBuilder {
  constructor(skeleton) {
    this.skeleton = skeleton;
    this.pos = [];
    this.uv = [];
    this.skinIndex = [];
    this.skinWeight = [];
    this.indices = [];
    this.groups = [];
    this.bones = {
      hips: boneIndex(skeleton, ['Hips']),
      abdomen: boneIndex(skeleton, ['Abdomen']),
      torso: boneIndex(skeleton, ['Torso']),
      neck: boneIndex(skeleton, ['Neck']),
      head: boneIndex(skeleton, ['Head']),
      shoulderL: boneIndex(skeleton, ['ShoulderL', 'Shoulder.L']),
      upperArmL: boneIndex(skeleton, ['UpperArmL', 'UpperArm.L']),
      lowerArmL: boneIndex(skeleton, ['LowerArmL', 'LowerArm.L']),
      palmL: boneIndex(skeleton, ['PalmL', 'Palm.L']),
      shoulderR: boneIndex(skeleton, ['ShoulderR', 'Shoulder.R']),
      upperArmR: boneIndex(skeleton, ['UpperArmR', 'UpperArm.R']),
      lowerArmR: boneIndex(skeleton, ['LowerArmR', 'LowerArm.R']),
      palmR: boneIndex(skeleton, ['PalmR', 'Palm.R']),
      upperLegL: boneIndex(skeleton, ['UpperLegL', 'UpperLeg.L']),
      lowerLegL: boneIndex(skeleton, ['LowerLegL', 'LowerLeg.L']),
      footL: boneIndex(skeleton, ['FootL', 'Foot.L']),
      upperLegR: boneIndex(skeleton, ['UpperLegR', 'UpperLeg.R']),
      lowerLegR: boneIndex(skeleton, ['LowerLegR', 'LowerLeg.R']),
      footR: boneIndex(skeleton, ['FootR', 'Foot.R']),
    };
  }

  addVertex(x, y, z, u, v, influences) {
    const id = this.pos.length / 3;
    this.pos.push(x, y, z);
    this.uv.push(u, v);
    const inf = influences.slice(0, 4);
    while (inf.length < 4) inf.push([0, 0]);
    const sum = inf.reduce((acc, pair) => acc + pair[1], 0) || 1;
    this.skinIndex.push(inf[0][0], inf[1][0], inf[2][0], inf[3][0]);
    this.skinWeight.push(inf[0][1] / sum, inf[1][1] / sum, inf[2][1] / sum, inf[3][1] / sum);
    return id;
  }

  addRingY(cx, cy, cz, rx, rz, segs, uvFn, weightFn, extra = null) {
    const start = this.pos.length / 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const a = t * Math.PI * 2;
      let x = cx + Math.sin(a) * rx;
      let z = cz + Math.cos(a) * rz;
      let y = cy;
      if (extra) {
        const sculpted = extra(x, y, z, a, t);
        x = sculpted.x;
        y = sculpted.y;
        z = sculpted.z;
      }
      const uv = uvFn(x, y, z, t);
      this.addVertex(x, y, z, uv[0], uv[1], weightFn(x, y, z, t));
    }
    return start;
  }

  addRingX(cx, cy, cz, ry, rz, segs, uvFn, weightFn, extra = null) {
    const start = this.pos.length / 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const a = t * Math.PI * 2;
      let y = cy + Math.cos(a) * ry;
      let z = cz + Math.sin(a) * rz;
      let x = cx;
      if (extra) {
        const sculpted = extra(x, y, z, a, t);
        x = sculpted.x;
        y = sculpted.y;
        z = sculpted.z;
      }
      const uv = uvFn(x, y, z, t);
      this.addVertex(x, y, z, uv[0], uv[1], weightFn(x, y, z, t));
    }
    return start;
  }

  stitch(a, b, segs, materialIndex) {
    const start = this.indices.length;
    for (let s = 0; s < segs; s++) {
      const i0 = a + s;
      const i1 = a + s + 1;
      const i2 = b + s;
      const i3 = b + s + 1;
      this.indices.push(i0, i2, i1, i2, i3, i1);
    }
    this.groups.push({ start, count: segs * 6, materialIndex });
  }

  capRing(ring, segs, cx, cy, cz, u, v, influences, materialIndex, flip = false) {
    const center = this.addVertex(cx, cy, cz, u, v, influences);
    const start = this.indices.length;
    for (let s = 0; s < segs; s++) {
      if (flip) this.indices.push(center, ring + s + 1, ring + s);
      else this.indices.push(center, ring + s, ring + s + 1);
    }
    this.groups.push({ start, count: segs * 3, materialIndex });
  }

  geometry() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(Uint8Array.from(this.skinIndex), 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Float32Array.from(this.skinWeight), 4));
    geo.setIndex(this.indices);
    for (const group of this.groups) geo.addGroup(group.start, group.count, group.materialIndex);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    for (const attr of Object.values(geo.attributes)) attr.needsUpdate = true;
    if (geo.index) geo.index.needsUpdate = true;
    geo.userData.weldedFootballer = true;
    geo.userData.triangleCount = this.indices.length / 3;
    return geo;
  }
}

function blend2(i0, i1, t) {
  const k = THREE.MathUtils.clamp(t, 0, 1);
  return [[i0, 1 - k], [i1, k]];
}

function shirtUv(x, y, z) {
  const v = THREE.MathUtils.clamp((y - 2.28) / 1.82, 0, 1);
  const across = THREE.MathUtils.clamp((x + 0.62) / 1.24, 0, 1);
  if (z >= -0.02) return [0.08 + across * 0.40, 0.08 + v * 0.84];
  return [0.52 + (1 - across) * 0.40, 0.08 + v * 0.84];
}

function shortsUv(x, y, z) {
  const v = THREE.MathUtils.clamp((y - 1.62) / 0.78, 0, 1);
  const across = THREE.MathUtils.clamp((x + 0.46) / 0.92, 0, 1);
  if (z >= 0) return [0.52 + (1 - across) * 0.42, 0.08 + v * 0.84];
  return [0.06 + across * 0.42, 0.08 + v * 0.84];
}

function skinUv(x, y) {
  return [0.18 + THREE.MathUtils.clamp((x + 0.5) / 1.0, 0, 1) * 0.2, THREE.MathUtils.clamp(y / 4.8, 0, 1)];
}

function faceUv(x, y, z) {
  // After the athlete bind transform, the visible face sits on the -Z side of the skull.
  const u = 0.5 - THREE.MathUtils.clamp(x / 0.20, -1, 1) * 0.30;
  const v = 0.18 + THREE.MathUtils.clamp((y - 4.12) / 0.54, 0, 1) * 0.66;
  if (z > -0.01) return [0.07, 0.09];
  return [u, v];
}

function socksUv(x, y) {
  return [0.2 + THREE.MathUtils.clamp((x + 0.4) / 0.8, 0, 1) * 0.6, THREE.MathUtils.clamp((y - 0.12) / 1.15, 0, 1)];
}

function torsoWeights(b, y) {
  if (y > 3.96) return blend2(b.neck, b.head, (y - 3.96) / 0.18);
  if (y > 3.46) return blend2(b.torso, b.neck, (y - 3.46) / 0.50);
  if (y > 2.72) return blend2(b.abdomen, b.torso, (y - 2.72) / 0.74);
  if (y > 2.12) return blend2(b.hips, b.abdomen, (y - 2.12) / 0.60);
  return [[b.hips, 1]];
}

function sleeveWeights(b, side, along) {
  const shoulder = side === 'L' ? b.shoulderL : b.shoulderR;
  const upper = side === 'L' ? b.upperArmL : b.upperArmR;
  const lower = side === 'L' ? b.lowerArmL : b.lowerArmR;
  const palm = side === 'L' ? b.palmL : b.palmR;
  if (along < 0.28) return blend2(b.torso, shoulder, along / 0.28);
  if (along < 0.52) return blend2(shoulder, upper, (along - 0.28) / 0.24);
  if (along < 0.92) return [[upper, 1]];
  if (along < 1.28) return blend2(upper, lower, (along - 0.92) / 0.36);
  if (along < 1.72) return [[lower, 1]];
  if (along < 2.02) return blend2(lower, palm, (along - 1.72) / 0.30);
  return [[palm, 1]];
}

function legWeights(b, side, y) {
  const hip = b.hips;
  const thigh = side === 'L' ? b.upperLegL : b.upperLegR;
  const shin = side === 'L' ? b.lowerLegL : b.lowerLegR;
  const foot = side === 'L' ? b.footL : b.footR;
  if (y > 1.96) return blend2(hip, thigh, (2.16 - y) / 0.20);
  if (y > 1.52) return [[thigh, 1]];
  if (y > 1.18) return blend2(thigh, shin, (1.52 - y) / 0.34);
  if (y > 0.24) return [[shin, 1]];
  if (y > 0.08) return blend2(shin, foot, (0.24 - y) / 0.16);
  return [[foot, 1]];
}

function addTorso(builder) {
  const b = builder.bones;
  const segs = 16;
  // Proportions follow the athlete bind mesh: shirt depth ~0.72, pants width ~0.88.
  const rings = [
    { y: 4.10, rx: 0.132, rz: 0.124, cz: -0.04, mat: MAT.SKIN, uv: skinUv },
    { y: 3.98, rx: 0.158, rz: 0.142, cz: -0.03, mat: MAT.SKIN, uv: skinUv },
    { y: 3.86, rx: 0.210, rz: 0.168, cz: -0.02, mat: MAT.SKIN, uv: skinUv },
    { y: 3.74, rx: 0.340, rz: 0.230, cz: -0.02, mat: MAT.SHIRT, uv: shirtUv },
    { y: 3.60, rx: 0.560, rz: 0.268, cz: -0.01, mat: MAT.SHIRT, uv: shirtUv },
    { y: 3.44, rx: 0.528, rz: 0.292, cz: 0.00, mat: MAT.SHIRT, uv: shirtUv },
    { y: 3.26, rx: 0.492, rz: 0.308, cz: 0.01, mat: MAT.SHIRT, uv: shirtUv },
    { y: 3.06, rx: 0.456, rz: 0.296, cz: 0.01, mat: MAT.SHIRT, uv: shirtUv },
    { y: 2.84, rx: 0.404, rz: 0.272, cz: 0.00, mat: MAT.SHIRT, uv: shirtUv },
    { y: 2.62, rx: 0.368, rz: 0.256, cz: 0.00, mat: MAT.SHIRT, uv: shirtUv },
    { y: 2.42, rx: 0.386, rz: 0.268, cz: 0.01, mat: MAT.SHIRT, uv: shirtUv },
    { y: 2.26, rx: 0.418, rz: 0.286, cz: 0.01, mat: MAT.SHORTS, uv: shortsUv },
    { y: 2.08, rx: 0.418, rz: 0.286, cz: 0.02, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.90, rx: 0.392, rz: 0.270, cz: 0.02, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.82, rx: 0.348, rz: 0.242, cz: 0.02, mat: MAT.SHORTS, uv: shortsUv },
  ];
  const starts = [];
  for (const ring of rings) {
    starts.push(builder.addRingY(0, ring.y, ring.cz, ring.rx, ring.rz, segs, ring.uv, (x, y) => torsoWeights(b, y), (x, y, z, a) => {
      const pec = ring.y > 3.08 && ring.y < 3.52 ? Math.max(0, Math.cos(a)) * 0.036 : 0;
      const delt = ring.y > 3.50 && ring.y < 3.72 ? Math.abs(Math.sin(a)) * 0.042 : 0;
      const seat = ring.y > 1.86 && ring.y < 2.20 ? Math.max(0, -Math.cos(a)) * 0.028 : 0;
      return { x: x + Math.sign(x || 1) * delt * 0.18, y, z: z + pec - seat };
    }));
  }
  for (let i = 0; i < rings.length - 1; i++) {
    builder.stitch(starts[i], starts[i + 1], segs, rings[i + 1].mat);
  }
  builder.capRing(starts[0], segs, 0, 4.06, -0.04, 0.2, 0.2, [[b.neck, 1]], MAT.SKIN, true);
  return { starts, segs, hem: starts[starts.length - 1], hemY: rings[rings.length - 1].y };
}

function addArm(builder, side) {
  const b = builder.bones;
  const sign = side === 'L' ? 1 : -1;
  const segs = 8;
  const stations = [
    { along: 0.28, cy: 3.70, cz: -0.02, ry: 0.176, rz: 0.162, mat: MAT.SHIRT },
    { along: 0.44, cy: 3.78, cz: -0.03, ry: 0.168, rz: 0.154, mat: MAT.SHIRT },
    { along: 0.60, cy: 3.82, cz: -0.03, ry: 0.152, rz: 0.140, mat: MAT.SHIRT },
    { along: 0.78, cy: 3.82, cz: -0.04, ry: 0.136, rz: 0.126, mat: MAT.SHIRT },
    { along: 0.96, cy: 3.80, cz: -0.05, ry: 0.124, rz: 0.116, mat: MAT.SKIN },
    { along: 1.16, cy: 3.78, cz: -0.07, ry: 0.116, rz: 0.108, mat: MAT.SKIN },
    { along: 1.34, cy: 3.77, cz: -0.08, ry: 0.108, rz: 0.100, mat: MAT.SKIN },
    { along: 1.54, cy: 3.78, cz: -0.08, ry: 0.096, rz: 0.090, mat: MAT.SKIN },
    { along: 1.74, cy: 3.79, cz: -0.08, ry: 0.084, rz: 0.078, mat: MAT.SKIN },
    { along: 1.92, cy: 3.80, cz: -0.08, ry: 0.074, rz: 0.068, mat: MAT.SKIN },
    { along: 2.08, cy: 3.80, cz: -0.07, ry: 0.092, rz: 0.058, mat: MAT.SKIN },
    { along: 2.22, cy: 3.79, cz: -0.06, ry: 0.074, rz: 0.046, mat: MAT.SKIN },
  ];
  const starts = [];
  for (const st of stations) {
    starts.push(builder.addRingX(
      sign * st.along,
      st.cy,
      st.cz,
      st.ry,
      st.rz,
      segs,
      st.mat === MAT.SHIRT ? shirtUv : skinUv,
      () => sleeveWeights(b, side, st.along),
      (px, y, z, a) => {
        const delt = st.along < 0.62 ? Math.max(0, Math.cos(a)) * 0.018 : 0;
        const bicep = st.along > 0.86 && st.along < 1.22 ? Math.max(0, -Math.cos(a)) * 0.016 : 0;
        return { x: px, y: y + delt, z: z + bicep };
      },
    ));
  }
  for (let i = 0; i < stations.length - 1; i++) {
    builder.stitch(starts[i], starts[i + 1], segs, stations[i + 1].mat);
  }
  const palm = side === 'L' ? b.palmL : b.palmR;
  builder.capRing(starts[starts.length - 1], segs, sign * 2.28, 3.79, -0.06, 0.3, 0.3, [[palm, 1]], MAT.SKIN, side === 'R');
}

function addLeg(builder, side, hipStart, hipSegs) {
  const b = builder.bones;
  const sign = side === 'L' ? 1 : -1;
  const segs = 10;
  const cx = sign * 0.30;
  const stations = [
    { y: 1.82, rx: 0.188, rz: 0.176, cz: 0.03, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.66, rx: 0.180, rz: 0.170, cz: 0.04, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.52, rx: 0.172, rz: 0.164, cz: 0.05, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.44, rx: 0.176, rz: 0.168, cz: 0.06, mat: MAT.SKIN, uv: skinUv },
    { y: 1.30, rx: 0.162, rz: 0.158, cz: 0.10, mat: MAT.SKIN, uv: skinUv },
    { y: 1.16, rx: 0.150, rz: 0.148, cz: 0.12, mat: MAT.SOCKS, uv: socksUv },
    { y: 0.98, rx: 0.146, rz: 0.150, cz: 0.10, mat: MAT.SOCKS, uv: socksUv },
    { y: 0.78, rx: 0.136, rz: 0.142, cz: 0.07, mat: MAT.SOCKS, uv: socksUv },
    { y: 0.56, rx: 0.118, rz: 0.120, cz: 0.04, mat: MAT.SOCKS, uv: socksUv },
    { y: 0.34, rx: 0.104, rz: 0.104, cz: 0.01, mat: MAT.SOCKS, uv: socksUv },
    { y: 0.18, rx: 0.096, rz: 0.108, cz: 0.00, mat: MAT.BOOT, uv: skinUv },
    { y: 0.09, rx: 0.104, rz: 0.156, cz: 0.08, mat: MAT.BOOT, uv: skinUv },
    { y: 0.035, rx: 0.108, rz: 0.198, cz: 0.16, mat: MAT.BOOT, uv: skinUv },
  ];
  const starts = [];
  for (const st of stations) {
    starts.push(builder.addRingY(cx, st.y, st.cz, st.rx, st.rz, segs, st.uv, (x, y) => legWeights(b, side, y), (x, y, z, a) => {
      const knee = st.y > 1.22 && st.y < 1.40 ? Math.max(0, Math.cos(a)) * 0.020 : 0;
      const calf = st.y > 0.70 && st.y < 1.06 ? Math.max(0, -Math.cos(a)) * 0.022 : 0;
      const toe = st.y < 0.10 ? Math.max(0, Math.cos(a)) * 0.05 : 0;
      return { x, y, z: z + knee + calf + toe };
    }));
  }

  const weldStart = builder.indices.length;
  const hipHalf = Math.floor(hipSegs / 2);
  const offset = side === 'L' ? 0 : hipHalf;
  for (let s = 0; s < segs; s++) {
    const hipA = hipStart + offset + Math.round((s / segs) * hipHalf);
    const hipB = hipStart + offset + Math.round(((s + 1) / segs) * hipHalf);
    const legA = starts[0] + s;
    const legB = starts[0] + s + 1;
    builder.indices.push(hipA, legA, hipB, hipB, legA, legB);
  }
  builder.groups.push({ start: weldStart, count: segs * 6, materialIndex: MAT.SHORTS });

  for (let i = 0; i < stations.length - 1; i++) {
    builder.stitch(starts[i], starts[i + 1], segs, stations[i + 1].mat);
  }
  const foot = side === 'L' ? b.footL : b.footR;
  builder.capRing(starts[starts.length - 1], segs, cx, 0.014, 0.18, 0.4, 0.2, [[foot, 1]], MAT.BOOT, false);

  const tongue = builder.addRingY(cx, 0.12, 0.12, 0.040, 0.078, 6, () => [0.5, 0.5], () => [[foot, 1]]);
  builder.capRing(tongue, 6, cx, 0.138, 0.14, 0.5, 0.5, [[foot, 1]], MAT.TRIM, true);
}

function addHead(builder) {
  const b = builder.bones;
  const segs = 12;
  // Original athlete eyes sit at y ≈ 4.46, z ≈ 0.18. Head bone bind is y 4.25, z -0.135.
  const rings = [
    { y: 4.06, rx: 0.128, rz: 0.122, z: -0.02 },
    { y: 4.16, rx: 0.176, rz: 0.164, z: 0.00 },
    { y: 4.26, rx: 0.214, rz: 0.196, z: 0.01 },
    { y: 4.36, rx: 0.236, rz: 0.214, z: 0.02 },
    { y: 4.46, rx: 0.242, rz: 0.220, z: 0.02 },
    { y: 4.56, rx: 0.228, rz: 0.208, z: 0.01 },
    { y: 4.66, rx: 0.188, rz: 0.174, z: -0.01 },
    { y: 4.74, rx: 0.112, rz: 0.108, z: -0.03 },
  ];
  const starts = [];
  for (const ring of rings) {
    starts.push(builder.addRingY(0, ring.y, ring.z, ring.rx, ring.rz, segs, faceUv, () => [[b.head, 1]], (x, y, z, a) => {
      let nx = x;
      let ny = y;
      let nz = z;
      const front = Math.max(0, Math.cos(a));
      if (ring.y < 4.26) {
        nx *= 0.90;
        nz += front * 0.018;
        ny -= 0.010;
      }
      if (ring.y > 4.32 && ring.y < 4.50 && front > 0.50) {
        nz += 0.034 * front;
        ny += 0.003;
      }
      if (ring.y > 4.50 && ring.y < 4.62 && front > 0.30) {
        nz += 0.012 * front;
      }
      const ear = Math.abs(Math.sin(a)) > 0.90 && ring.y > 4.32 && ring.y < 4.50;
      if (ear) nx += Math.sign(x || 1) * 0.032;
      return { x: nx, y: ny, z: nz };
    }));
  }
  for (let i = 0; i < rings.length - 1; i++) {
    builder.stitch(starts[i], starts[i + 1], segs, MAT.FACE);
  }
  builder.capRing(starts[0], segs, 0, 4.02, -0.02, 0.5, 0.18, [[b.head, 1]], MAT.FACE, true);
  builder.capRing(starts[starts.length - 1], segs, 0, 4.78, -0.03, 0.5, 0.92, [[b.head, 1]], MAT.FACE, false);
}

function addCrotch(builder, hipStart, hipSegs) {
  const b = builder.bones;
  const front = hipStart;
  const back = hipStart + Math.floor(hipSegs / 2);
  const start = builder.indices.length;
  const crotch = builder.addVertex(0, 1.70, 0.04, 0.5, 0.2, [[b.hips, 1]]);
  builder.indices.push(front, crotch, hipStart + hipSegs);
  builder.indices.push(back, hipStart + hipSegs, crotch);
  builder.groups.push({ start, count: 6, materialIndex: MAT.SHORTS });
}

export function buildWeldedFootballerGeometry(skeleton) {
  const builder = new WeldBuilder(skeleton);
  const torso = addTorso(builder);
  addHead(builder);
  addArm(builder, 'L');
  addArm(builder, 'R');
  addLeg(builder, 'L', torso.hem, torso.segs);
  addLeg(builder, 'R', torso.hem, torso.segs);
  addCrotch(builder, torso.hem, torso.segs);
  const geometry = builder.geometry();
  return {
    geometry,
    triangleCount: geometry.userData.triangleCount,
    materials: MAT,
  };
}

export function weldedMaterialList(kitMats) {
  return [
    kitMats.shirt,
    kitMats.shorts,
    kitMats.skin,
    kitMats.face,
    kitMats.socks,
    kitMats.boot,
    kitMats.trim,
  ];
}

export { MAT as WELDED_MAT };
