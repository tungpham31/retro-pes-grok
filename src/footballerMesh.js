import * as THREE from 'three';

const MAT = {
  SHIRT: 0,
  SHORTS: 1,
  SKIN: 2,
  FACE: 3,
  SOCKS: 4,
  BOOT: 5,
  TRIM: 6,
  SOLE: 7,
};

// Athlete bind space is ~4.84 units tall. A 1.82m player therefore maps
// 1 bind unit ≈ 0.376m. Boot targets: 0.26m long, 0.095m wide.
const BIND_PER_M = 4.84 / 1.82;
const BOOT_LEN = 0.248 * BIND_PER_M;
const BOOT_WID = 0.095 * BIND_PER_M;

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

  addRingAlong(cx, cy, cz, ax, ay, az, ra, rb, segs, uvFn, weightFn, extra = null) {
    const axis = new THREE.Vector3(ax, ay, az);
    if (axis.lengthSq() < 1e-8) axis.set(1, 0, 0);
    axis.normalize();
    const helper = Math.abs(axis.y) < 0.92 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const u = new THREE.Vector3().crossVectors(helper, axis).normalize();
    const v = new THREE.Vector3().crossVectors(axis, u).normalize();
    const start = this.pos.length / 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const a = t * Math.PI * 2;
      let x = cx + u.x * Math.cos(a) * ra + v.x * Math.sin(a) * rb;
      let y = cy + u.y * Math.cos(a) * ra + v.y * Math.sin(a) * rb;
      let z = cz + u.z * Math.cos(a) * ra + v.z * Math.sin(a) * rb;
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
    polishWeldedContours(geo);
    return geo;
  }
}

function polishWeldedContours(geometry) {
  const pos = geometry.attributes.position;
  if (!pos) return;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const ax = Math.abs(x);
    if (ax > 0.38 && ax < 0.78 && y > 3.28 && y < 3.78) {
      const t = THREE.MathUtils.clamp((ax - 0.38) / 0.40, 0, 1);
      const ceiling = 3.742 - t * 0.18;
      if (y > ceiling) y = ceiling - 0.003;
    }
    if (y > 1.36 && y < 1.62 && ax > 0.08 && ax < 0.50) {
      const hem = 1 - Math.abs(y - 1.48) / 0.14;
      if (hem > 0) {
        const grow = 1 + hem * 0.018;
        x *= grow;
        z = 0.04 + (z - 0.04) * grow;
        y -= hem * 0.006;
      }
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  // Close the neck join and soften the shorts shelf after the authored rings.
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const r = Math.hypot(x, z + 0.004);
    if (y > 3.98 && y < 4.18 && r < 0.24) {
      const target = 0.182;
      if (r > 0.02 && r < target) {
        const s = target / r;
        x *= s;
        z = -0.004 + (z + 0.004) * s;
      }
    }
    if (y > 1.74 && y < 2.06 && Math.abs(x) < 0.48) {
      const t = 1 - Math.abs(y - 1.90) / 0.16;
      if (t > 0) {
        const targetR = 0.30 + Math.abs(x) * 0.18;
        const rr = Math.hypot(x, z - 0.03);
        if (rr > 0.04 && rr < targetR) {
          const s = 1 + (targetR / rr - 1) * 0.35 * t;
          x *= s;
          z = 0.03 + (z - 0.03) * s;
        }
        y += (1.90 - y) * 0.12 * t;
      }
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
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
  const v = THREE.MathUtils.clamp((y - 1.48) / 0.86, 0, 1);
  const across = THREE.MathUtils.clamp((x + 0.46) / 0.92, 0, 1);
  if (z >= 0) return [0.52 + (1 - across) * 0.42, 0.08 + v * 0.84];
  return [0.06 + across * 0.42, 0.08 + v * 0.84];
}

function skinUv(x, y) {
  return [0.18 + THREE.MathUtils.clamp((x + 0.5) / 1.0, 0, 1) * 0.2, THREE.MathUtils.clamp(y / 4.8, 0, 1)];
}

function faceUv(x, y, z) {
  const u = 0.5 - THREE.MathUtils.clamp(x / 0.28, -1, 1) * 0.38;
  const v = 0.10 + THREE.MathUtils.clamp((y - 3.94) / 0.74, 0, 1) * 0.80;
  // Chest crest and shirt front live on z >= -0.02. The back number lives on
  // the opposite hemisphere, so the face must use the chest side.
  if (z < 0.01) return [0.08, 0.10];
  return [u, v];
}

function socksUv(x, y) {
  return [0.2 + THREE.MathUtils.clamp((x + 0.4) / 0.8, 0, 1) * 0.6, THREE.MathUtils.clamp((y - 0.12) / 1.15, 0, 1)];
}

function bootUv(x, y, z, t) {
  const along = THREE.MathUtils.clamp((z + 0.08) / BOOT_LEN, 0, 1);
  const around = t;
  return [0.08 + around * 0.84, 0.10 + along * 0.78];
}

function torsoWeights(b, y) {
  if (y > 3.98) return blend2(b.neck, b.head, 0.55);
  if (y > 3.90) return blend2(b.neck, b.head, 0.28);
  if (y > 3.48) return blend2(b.torso, b.neck, (y - 3.48) / 0.46);
  if (y > 2.72) return blend2(b.abdomen, b.torso, (y - 2.72) / 0.78);
  if (y > 2.12) return blend2(b.hips, b.abdomen, (y - 2.12) / 0.60);
  return [[b.hips, 1]];
}

function sleeveWeights(b, side, along) {
  const shoulder = side === 'L' ? b.shoulderL : b.shoulderR;
  const upper = side === 'L' ? b.upperArmL : b.upperArmR;
  const lower = side === 'L' ? b.lowerArmL : b.lowerArmR;
  const palm = side === 'L' ? b.palmL : b.palmR;
  if (along < 0.18) return blend2(b.torso, shoulder, 0.42 + along * 1.6);
  if (along < 0.38) return blend2(shoulder, upper, (along - 0.18) / 0.20);
  if (along < 0.62) return [[upper, 1]];
  if (along < 0.78) return blend2(upper, lower, (along - 0.62) / 0.16);
  if (along < 0.92) return [[lower, 1]];
  if (along < 0.98) return blend2(lower, palm, (along - 0.92) / 0.06);
  return [[palm, 1]];
}

function hipCreaseWeights(b, side, y) {
  const thigh = side === 'L' ? b.upperLegL : b.upperLegR;
  const shin = side === 'L' ? b.lowerLegL : b.lowerLegR;
  const foot = side === 'L' ? b.footL : b.footR;
  if (y > 2.06) return blend2(b.hips, thigh, 0.12);
  if (y > 1.86) return blend2(b.hips, thigh, 0.18);
  if (y > 1.62) return blend2(b.hips, thigh, 0.20 + (1.86 - y) / 0.48);
  if (y > 1.48) return blend2(b.hips, thigh, 0.78);
  if (y > 1.16) return blend2(thigh, shin, (1.48 - y) / 0.32);
  if (y > 0.30) return [[shin, 1]];
  if (y > 0.20) return blend2(shin, foot, (0.30 - y) / 0.10);
  return [[foot, 1]];
}

function addTorso(builder) {
  const b = builder.bones;
  const segs = 16;
  const rings = [
    { y: 4.14, rx: 0.170, rz: 0.156, cz: -0.002, mat: MAT.FACE, uv: faceUv },
    { y: 4.02, rx: 0.174, rz: 0.160, cz: -0.002, mat: MAT.FACE, uv: faceUv },
    { y: 3.96, rx: 0.182, rz: 0.168, cz: 0.000, mat: MAT.FACE, uv: faceUv },
    { y: 3.88, rx: 0.236, rz: 0.190, cz: -0.004, mat: MAT.SHIRT, uv: shirtUv },
    { y: 3.80, rx: 0.338, rz: 0.214, cz: -0.010, mat: MAT.SHIRT, uv: shirtUv },
    { y: 3.70, rx: 0.528, rz: 0.258, cz: -0.006, mat: MAT.SHIRT, uv: shirtUv },
    { y: 3.60, rx: 0.628, rz: 0.300, cz: -0.002, mat: MAT.SHIRT, uv: shirtUv },
    { y: 3.50, rx: 0.642, rz: 0.316, cz: 0.00, mat: MAT.SHIRT, uv: shirtUv },
    { y: 3.36, rx: 0.562, rz: 0.308, cz: 0.00, mat: MAT.SHIRT, uv: shirtUv },
    { y: 3.18, rx: 0.524, rz: 0.310, cz: 0.01, mat: MAT.SHIRT, uv: shirtUv },
    { y: 2.98, rx: 0.472, rz: 0.294, cz: 0.01, mat: MAT.SHIRT, uv: shirtUv },
    { y: 2.78, rx: 0.426, rz: 0.274, cz: 0.00, mat: MAT.SHIRT, uv: shirtUv },
    { y: 2.58, rx: 0.396, rz: 0.260, cz: 0.00, mat: MAT.SHIRT, uv: shirtUv },
    { y: 2.40, rx: 0.412, rz: 0.272, cz: 0.01, mat: MAT.SHIRT, uv: shirtUv },
    { y: 2.24, rx: 0.428, rz: 0.284, cz: 0.012, mat: MAT.SHORTS, uv: shortsUv },
    { y: 2.14, rx: 0.424, rz: 0.282, cz: 0.016, mat: MAT.SHORTS, uv: shortsUv },
    { y: 2.06, rx: 0.418, rz: 0.276, cz: 0.018, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.98, rx: 0.412, rz: 0.272, cz: 0.020, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.90, rx: 0.406, rz: 0.268, cz: 0.022, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.82, rx: 0.398, rz: 0.262, cz: 0.024, mat: MAT.SHORTS, uv: shortsUv },
  ];
  const starts = [];
  for (const ring of rings) {
    starts.push(builder.addRingY(0, ring.y, ring.cz, ring.rx, ring.rz, segs, ring.uv, (x, y) => torsoWeights(b, y), (x, y, z, a) => {
      const pec = ring.y > 3.10 && ring.y < 3.46 ? Math.max(0, Math.cos(a)) * 0.034 : 0;
      const delt = ring.y > 3.38 && ring.y < 3.74 ? Math.abs(Math.sin(a)) * 0.058 : 0;
      const trap = ring.y > 3.62 && ring.y < 3.86 ? Math.abs(Math.sin(a)) * 0.016 : 0;
      const seat = ring.y > 1.96 && ring.y < 2.18 ? Math.max(0, -Math.cos(a)) * 0.016 : 0;
      const slope = ring.y > 3.50 && ring.y < 3.70 ? -Math.abs(Math.sin(a)) * 0.010 : 0;
      const fold = ring.y > 2.48 && ring.y < 3.28 ? Math.sin(a * 3.0) * 0.006 : 0;
      const jawClear = 0;
      return { x: x + Math.sign(x || 1) * (delt + trap), y: y + slope, z: z + pec - seat + fold + jawClear };
    }));
  }
  for (let i = 0; i < rings.length - 1; i++) {
    builder.stitch(starts[i], starts[i + 1], segs, rings[i + 1].mat);
  }
  return {
    starts,
    segs,
    neck: starts[0],
    shoulder: starts[7],
    hem: starts[starts.length - 1],
    hemY: rings[rings.length - 1].y,
  };
}

function boneLocal(skeleton, meshSpace, names) {
  const bone = skeleton.bones[boneIndex(skeleton, names)];
  const world = new THREE.Vector3();
  bone.updateWorldMatrix(true, false);
  bone.getWorldPosition(world);
  if (meshSpace) meshSpace.worldToLocal(world);
  return world;
}

function armRig(skeleton, meshSpace, side) {
  const shoulder = boneLocal(skeleton, meshSpace, [`Shoulder${side}`, `Shoulder.${side}`]);
  const upper = boneLocal(skeleton, meshSpace, [`UpperArm${side}`, `UpperArm.${side}`]);
  const lower = boneLocal(skeleton, meshSpace, [`LowerArm${side}`, `LowerArm.${side}`]);
  const palm = boneLocal(skeleton, meshSpace, [`Palm${side}`, `Palm.${side}`]);
  return { shoulder, upper, lower, palm };
}

function lerp3(a, b, t) {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  };
}

function addArm(builder, side, torso, rig) {
  const b = builder.bones;
  const sign = side === 'L' ? 1 : -1;
  const segs = 10;
  const hang = THREE.MathUtils.degToRad(60);
  const fallbackUpper = { x: sign * 0.47, y: 3.82, z: -0.03 };
  const fallbackLower = {
    x: fallbackUpper.x + sign * Math.cos(hang) * 0.72,
    y: fallbackUpper.y - Math.sin(hang) * 0.72,
    z: 0.02,
  };
  const fallbackPalm = {
    x: fallbackLower.x + sign * Math.cos(hang + 0.18) * 0.78,
    y: fallbackLower.y - Math.sin(hang + 0.18) * 0.78,
    z: 0.04,
  };
  const upper = rig?.upper || fallbackUpper;
  const lower = rig?.lower || fallbackLower;
  const palm = rig?.palm || fallbackPalm;
  const shoulder = rig?.shoulder || { x: sign * 0.24, y: 3.60, z: -0.02 };
  const root = lerp3(shoulder, upper, 0.02);
  const stations = [
    { t: 0.00, r: 0.228, mat: MAT.SHIRT, from: root, to: upper },
    { t: 0.28, r: 0.198, mat: MAT.SHIRT, from: root, to: upper },
    { t: 0.56, r: 0.172, mat: MAT.SHIRT, from: root, to: upper },
    { t: 0.84, r: 0.154, mat: MAT.SHIRT, from: root, to: upper },
    { t: 1.00, r: 0.146, mat: MAT.SHIRT, from: upper, to: lower },
    { t: 0.22, r: 0.136, mat: MAT.SHIRT, from: upper, to: lower },
    { t: 0.46, r: 0.126, mat: MAT.SHIRT, from: upper, to: lower },
    { t: 0.70, r: 0.114, mat: MAT.SKIN, from: upper, to: lower },
    { t: 1.00, r: 0.104, mat: MAT.SKIN, from: upper, to: lower },
    { t: 0.28, r: 0.096, mat: MAT.SKIN, from: lower, to: palm },
    { t: 0.56, r: 0.088, mat: MAT.SKIN, from: lower, to: palm },
    { t: 0.82, r: 0.094, mat: MAT.SKIN, from: lower, to: palm },
    { t: 1.00, r: 0.078, mat: MAT.SKIN, from: lower, to: palm },
    { t: 1.12, r: 0.052, mat: MAT.SKIN, from: lower, to: palm },
  ];
  const starts = [];
  const axis = new THREE.Vector3();
  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const p = lerp3(st.from, st.to, Math.min(1, st.t));
    const nxt = i < stations.length - 1
      ? lerp3(stations[i + 1].from, stations[i + 1].to, Math.min(1, stations[i + 1].t))
      : lerp3(st.from, st.to, Math.min(1.18, st.t + 0.12));
    axis.set(nxt.x - p.x, nxt.y - p.y, nxt.z - p.z);
    if (axis.lengthSq() < 1e-8) axis.set(sign, -1, 0);
    const along = i / (stations.length - 1);
    starts.push(builder.addRingAlong(
      p.x,
      p.y,
      p.z,
      axis.x,
      axis.y,
      axis.z,
      st.r,
      st.r * 0.92,
      segs,
      st.mat === MAT.SHIRT ? shirtUv : skinUv,
      () => sleeveWeights(b, side, along),
      (px, y, z, a) => {
        const top = Math.max(0, Math.cos(a));
        const outer = Math.abs(Math.sin(a));
        const delt = along < 0.22 ? (top * 0.022 + outer * 0.018) * (1 - along / 0.22) : 0;
        const cuff = along > 0.46 && along < 0.58 ? 0.010 : 0;
        const bicep = along > 0.24 && along < 0.48 ? Math.max(0, -Math.cos(a)) * 0.014 : 0;
        const elbow = along > 0.58 && along < 0.74 ? Math.max(0, -Math.cos(a)) * 0.016 : 0;
        return { x: px + sign * delt * 0.35, y: y + delt * 0.15, z: z + bicep + elbow + cuff };
      },
    ));
  }

  const weldStart = builder.indices.length;
  const shoulderRing = torso.shoulder;
  const torsoSegs = torso.segs;
  const sideCenter = side === 'L' ? Math.round(torsoSegs * 0.25) : Math.round(torsoSegs * 0.75);
  for (let s = 0; s < segs; s++) {
    const t0 = s / segs;
    const t1 = (s + 1) / segs;
    const span = 6;
    const torsoA = shoulderRing + ((sideCenter + Math.round((t0 - 0.5) * span) + torsoSegs) % torsoSegs);
    const torsoB = shoulderRing + ((sideCenter + Math.round((t1 - 0.5) * span) + torsoSegs) % torsoSegs);
    const armA = starts[0] + s;
    const armB = starts[0] + s + 1;
    builder.indices.push(torsoA, armA, torsoB, torsoB, armA, armB);
  }
  builder.groups.push({ start: weldStart, count: segs * 6, materialIndex: MAT.SHIRT });

  for (let i = 0; i < stations.length - 1; i++) {
    builder.stitch(starts[i], starts[i + 1], segs, stations[i + 1].mat);
  }
  const palmBone = side === 'L' ? b.palmL : b.palmR;
  const lastP = lerp3(lower, palm, 1.16);
  builder.capRing(
    starts[starts.length - 1],
    segs,
    lastP.x,
    lastP.y,
    lastP.z,
    0.3,
    0.3,
    [[palmBone, 1]],
    MAT.SKIN,
    true,
  );
}

function addLeg(builder, side, hipStart, hipSegs) {
  const b = builder.bones;
  const sign = side === 'L' ? 1 : -1;
  const segs = 10;
  const foot = side === 'L' ? b.footL : b.footR;
  const stations = [
    { y: 1.82, rx: 0.228, rz: 0.218, cx: sign * 0.168, cz: 0.022, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.74, rx: 0.220, rz: 0.210, cx: sign * 0.198, cz: 0.030, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.66, rx: 0.214, rz: 0.204, cx: sign * 0.236, cz: 0.040, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.58, rx: 0.206, rz: 0.196, cx: sign * 0.276, cz: 0.050, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.50, rx: 0.200, rz: 0.190, cx: sign * 0.298, cz: 0.058, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.42, rx: 0.192, rz: 0.182, cx: sign * 0.306, cz: 0.062, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.34, rx: 0.176, rz: 0.168, cx: sign * 0.307, cz: 0.072, mat: MAT.SKIN, uv: skinUv },
    { y: 1.24, rx: 0.170, rz: 0.166, cx: sign * 0.308, cz: 0.092, mat: MAT.SKIN, uv: skinUv },
    { y: 1.14, rx: 0.162, rz: 0.164, cx: sign * 0.308, cz: 0.100, mat: MAT.SOCKS, uv: socksUv },
    { y: 0.96, rx: 0.156, rz: 0.160, cx: sign * 0.308, cz: 0.082, mat: MAT.SOCKS, uv: socksUv },
    { y: 0.76, rx: 0.144, rz: 0.150, cx: sign * 0.308, cz: 0.058, mat: MAT.SOCKS, uv: socksUv },
    { y: 0.54, rx: 0.126, rz: 0.128, cx: sign * 0.307, cz: 0.030, mat: MAT.SOCKS, uv: socksUv },
    { y: 0.34, rx: 0.106, rz: 0.106, cx: sign * 0.306, cz: 0.012, mat: MAT.SOCKS, uv: socksUv },
    { y: 0.24, rx: 0.102, rz: 0.104, cx: sign * 0.306, cz: 0.022, mat: MAT.SOCKS, uv: socksUv },
    { y: 0.175, rx: 0.108, rz: 0.118, cx: sign * 0.306, cz: 0.04, mat: MAT.BOOT, uv: bootUv },
    { y: 0.115, rx: BOOT_WID * 0.50, rz: BOOT_LEN * 0.34, cx: sign * 0.306, cz: 0.11, mat: MAT.BOOT, uv: bootUv },
    { y: 0.068, rx: BOOT_WID * 0.51, rz: BOOT_LEN * 0.38, cx: sign * 0.306, cz: 0.15, mat: MAT.BOOT, uv: bootUv },
    { y: 0.032, rx: BOOT_WID * 0.48, rz: BOOT_LEN * 0.40, cx: sign * 0.306, cz: 0.16, mat: MAT.SOLE, uv: bootUv },
  ];
  const starts = [];
  for (const st of stations) {
    starts.push(builder.addRingY(st.cx, st.y, st.cz, st.rx, st.rz, segs, st.uv, (x, y) => hipCreaseWeights(b, side, y), (x, y, z, a) => {
      const knee = st.y > 1.24 && st.y < 1.40 ? Math.max(0, Math.cos(a)) * 0.016 : 0;
      const calf = st.y > 0.62 && st.y < 1.12 ? Math.max(0, -Math.cos(a)) * 0.026 : 0;
      const shinPad = st.y > 0.50 && st.y < 1.10 ? Math.max(0, Math.cos(a)) * 0.016 : 0;
      const hemDrape = st.y > 1.36 && st.y < 1.56 ? Math.sin(((1.56 - st.y) / 0.20) * Math.PI) : 0;
      const hemCurve = st.mat === MAT.SHORTS && st.y < 1.48 ? Math.abs(Math.sin(a)) * 0.012 : 0;
      const toeRound = st.y < 0.09 ? Math.max(0, Math.cos(a)) * 0.010 : 0;
      const heel = st.y < 0.09 ? Math.max(0, -Math.cos(a)) * -0.008 : 0;
      const soleDrop = st.mat === MAT.SOLE ? -0.006 : 0;
      return {
        x: x + sign * hemDrape * 0.014,
        y: y + soleDrop - hemDrape * 0.016 - hemCurve,
        z: z + knee + calf + shinPad + toeRound + heel + hemDrape * 0.010,
      };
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
    builder.stitch(starts[i], starts[i + 1], segs, stations[i].mat);
  }
  builder.capRing(starts[starts.length - 1], segs, sign * 0.306, 0.016, 0.22, 0.5, 0.18, [[foot, 1]], MAT.SOLE, false);

  const tongue = builder.addRingY(sign * 0.306, 0.112, 0.14, 0.030, 0.058, 6, () => [0.5, 0.62], () => [[foot, 1]]);
  builder.capRing(tongue, 6, sign * 0.306, 0.124, 0.16, 0.5, 0.70, [[foot, 1]], MAT.TRIM, true);
  const lace = builder.addRingY(sign * 0.306, 0.100, 0.20, 0.016, 0.038, 6, () => [0.5, 0.74], () => [[foot, 1]]);
  builder.capRing(lace, 6, sign * 0.306, 0.108, 0.21, 0.5, 0.78, [[foot, 1]], MAT.TRIM, true);
}

function addHead(builder, torso) {
  const b = builder.bones;
  const segs = 16;
  const rings = [
    { y: 4.08, rx: 0.158, rz: 0.148, z: 0.004 },
    { y: 4.12, rx: 0.176, rz: 0.164, z: 0.010 },
    { y: 4.16, rx: 0.198, rz: 0.178, z: 0.016 },
    { y: 4.22, rx: 0.222, rz: 0.196, z: 0.018 },
    { y: 4.28, rx: 0.238, rz: 0.210, z: 0.016 },
    { y: 4.34, rx: 0.246, rz: 0.220, z: 0.012 },
    { y: 4.40, rx: 0.242, rz: 0.216, z: 0.006 },
    { y: 4.46, rx: 0.226, rz: 0.202, z: -0.002 },
    { y: 4.52, rx: 0.196, rz: 0.176, z: -0.012 },
    { y: 4.58, rx: 0.142, rz: 0.130, z: -0.022 },
    { y: 4.63, rx: 0.078, rz: 0.072, z: -0.028 },
  ];
  const starts = [];
  for (const ring of rings) {
    starts.push(builder.addRingY(0, ring.y, ring.z, ring.rx, ring.rz, segs, faceUv, () => (ring.y < 4.10 ? blend2(b.neck, b.head, 0.22) : ring.y < 4.18 ? blend2(b.neck, b.head, 0.62) : [[b.head, 1]]), (x, y, z, a) => {
      let nx = x;
      let ny = y;
      let nz = z;
      const front = Math.max(0, Math.cos(a));
      const sideAmt = Math.abs(Math.sin(a));
      const jaw = ring.y > 4.06 && ring.y < 4.24;
      if (jaw) {
        const oval = 0.70 + 0.30 * front;
        nx *= oval;
        nz += front * 0.028;
        ny -= (1 - front) * 0.022;
        if (front > 0.50) nz += 0.018;
        if (front > 0.70 && ring.y < 4.16) {
          nz += 0.022;
          ny -= 0.016;
        }
      }
      if (ring.y > 4.18 && ring.y < 4.42 && front > 0.32) {
        nz += 0.042 * front;
        ny += 0.002;
        if (front > 0.76) nz += 0.034;
        if (front > 0.88) {
          nz += 0.016;
          ny -= 0.006;
        }
      }
      if (ring.y > 4.20 && ring.y < 4.40 && sideAmt > 0.48) {
        nx *= 0.962;
        nz += 0.004;
      }
      if (ring.y > 4.34 && ring.y < 4.52 && front > 0.28) {
        nz += 0.016 * front;
        ny -= 0.006 * front;
      }
      const earBand = ring.y > 4.16 && ring.y < 4.40;
      if (earBand && sideAmt > 0.62) {
        const ear = (sideAmt - 0.62) / 0.38;
        nx += Math.sign(x || 1) * 0.048 * ear;
        nz -= 0.016 * ear;
        ny += 0.006 * ear;
      }
      return { x: nx, y: ny, z: nz };
    }));
  }
  builder.stitch(torso.neck, starts[0], segs, MAT.FACE);
  for (let i = 0; i < rings.length - 1; i++) {
    builder.stitch(starts[i], starts[i + 1], segs, MAT.FACE);
  }
  builder.capRing(starts[starts.length - 1], segs, 0, 4.70, -0.03, 0.5, 0.92, [[b.head, 1]], MAT.FACE, false);
}

function addCrotch(builder, hipStart, hipSegs) {
  const b = builder.bones;
  const front = hipStart;
  const back = hipStart + Math.floor(hipSegs / 2);
  const start = builder.indices.length;
  const crotch = builder.addVertex(0, 1.82, 0.03, 0.5, 0.2, [[b.hips, 1]]);
  builder.indices.push(front, crotch, hipStart + hipSegs);
  builder.indices.push(back, hipStart + hipSegs, crotch);
  builder.groups.push({ start, count: 6, materialIndex: MAT.SHORTS });
}

export function buildWeldedFootballerGeometry(skeleton, meshSpace = null) {
  const builder = new WeldBuilder(skeleton);
  const torso = addTorso(builder);
  addHead(builder, torso);
  addArm(builder, 'L', torso, armRig(skeleton, meshSpace, 'L'));
  addArm(builder, 'R', torso, armRig(skeleton, meshSpace, 'R'));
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
    kitMats.sole,
  ];
}

export { MAT as WELDED_MAT };
