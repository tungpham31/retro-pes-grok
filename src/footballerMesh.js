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
  throw new Error(`Footballer bone is missing: ${list.join(', ')}`);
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
    const inf = normalizeInfluences(influences);
    this.skinIndex.push(inf[0][0], inf[1][0], inf[2][0], inf[3][0]);
    this.skinWeight.push(inf[0][1], inf[1][1], inf[2][1], inf[3][1]);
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
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(this.skinIndex), 4));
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
    sanitizeSkinBindings(geo, this.bones);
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
    // Keep hanging A-pose arms out of the torso shoulder polish so sleeve
    // verts stay seated on the arm bones instead of being yanked inward.
    if (ax > 0.36 && ax < 0.56 && y > 3.32 && y < 3.82) {
      const t = THREE.MathUtils.clamp((ax - 0.36) / 0.20, 0, 1);
      const ceiling = 3.792 - t * 0.22;
      if (y > ceiling) y = ceiling - (y - ceiling) * 0.16;
      const round = 0.498 + Math.sin(t * Math.PI) * 0.028;
      if (ax > round) x = Math.sign(x || 1) * (round + (ax - round) * 0.55);
      y -= t * 0.006;
      z *= 1 - t * 0.012;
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
  // Seat the cylindrical neck into the collar without inflating the jaw.
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const r = Math.hypot(x, z + 0.004);
    if (y > 3.88 && y < 4.08 && r < 0.22) {
      const target = 0.124;
      if (r > 0.02 && r < target) {
        const s = target / r;
        x *= s;
        z = -0.002 + (z + 0.002) * s;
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

function normalizeInfluences(influences) {
  const inf = (influences || []).filter((pair) => pair && Number.isFinite(pair[0]) && pair[1] > 0).slice(0, 4);
  while (inf.length < 4) inf.push([0, 0]);
  const sum = inf.reduce((acc, pair) => acc + pair[1], 0) || 1;
  return inf.map((pair) => [pair[0], pair[1] / sum]);
}

function writeInfluences(skinIndex, skinWeight, i, influences) {
  const inf = normalizeInfluences(influences);
  skinIndex.setXYZW(i, inf[0][0], inf[1][0], inf[2][0], inf[3][0]);
  skinWeight.setXYZW(i, inf[0][1], inf[1][1], inf[2][1], inf[3][1]);
}

function sanitizeSkinBindings(geometry, bones) {
  const pos = geometry.attributes.position;
  const skinIndex = geometry.attributes.skinIndex;
  const skinWeight = geometry.attributes.skinWeight;
  if (!pos || !skinIndex || !skinWeight) return;

  const leftArm = new Set([bones.shoulderL, bones.upperArmL, bones.lowerArmL, bones.palmL]);
  const rightArm = new Set([bones.shoulderR, bones.upperArmR, bones.lowerArmR, bones.palmR]);
  const leftLeg = new Set([bones.upperLegL, bones.lowerLegL, bones.footL]);
  const rightLeg = new Set([bones.upperLegR, bones.lowerLegR, bones.footR]);
  const spine = new Set([bones.hips, bones.abdomen, bones.torso, bones.neck, bones.head]);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const ids = [skinIndex.getX(i), skinIndex.getY(i), skinIndex.getZ(i), skinIndex.getW(i)];
    const ws = [skinWeight.getX(i), skinWeight.getY(i), skinWeight.getZ(i), skinWeight.getW(i)];
    const current = ids.map((id, k) => [id, ws[k]]).filter((pair) => pair[1] > 0.0001);

    // Boots, socks, and lower legs stay locked to one side. Cross-leg blends
    // are what stretch a ski-bar of polygons between the feet in a stride.
    if (y < 1.86) {
      if (x > 0.045) {
        writeInfluences(skinIndex, skinWeight, i, hipCreaseWeights(bones, 'L', y));
        continue;
      }
      if (x < -0.045) {
        writeInfluences(skinIndex, skinWeight, i, hipCreaseWeights(bones, 'R', y));
        continue;
      }
      writeInfluences(skinIndex, skinWeight, i, [[bones.hips, 1]]);
      continue;
    }

    const hasLeftArm = current.some((pair) => leftArm.has(pair[0]));
    const hasRightArm = current.some((pair) => rightArm.has(pair[0]));
    const hasLeftLeg = current.some((pair) => leftLeg.has(pair[0]));
    const hasRightLeg = current.some((pair) => rightLeg.has(pair[0]));

    if (hasLeftArm && hasRightArm) {
      writeInfluences(skinIndex, skinWeight, i, sleeveWeights(bones, x >= 0 ? 'L' : 'R', THREE.MathUtils.clamp((3.82 - y) / 1.55, 0, 1)));
      continue;
    }
    if (hasLeftLeg || hasRightLeg) {
      writeInfluences(skinIndex, skinWeight, i, hipCreaseWeights(bones, x >= 0 ? 'L' : 'R', y));
      continue;
    }

    let kept = current.filter((pair) => {
      if (x >= 0 && (rightArm.has(pair[0]) || rightLeg.has(pair[0]))) return false;
      if (x < 0 && (leftArm.has(pair[0]) || leftLeg.has(pair[0]))) return false;
      return true;
    });

    // Upper torso and chest stay on the spine. Arm bones never leak onto
    // shirt verts that sit inside the deltoid ring.
    if (y > 1.86 && y < 3.92 && Math.abs(x) < 0.34) {
      kept = kept.filter((pair) => spine.has(pair[0]));
      if (!kept.length) kept = torsoWeights(bones, y);
    }

    if (hasLeftArm && !hasRightArm) {
      kept = kept.filter((pair) => leftArm.has(pair[0]) || (spine.has(pair[0]) && y > 3.42 && x < 0.50));
      if (!kept.length) kept = sleeveWeights(bones, 'L', THREE.MathUtils.clamp((3.82 - y) / 1.55, 0, 1));
    } else if (hasRightArm && !hasLeftArm) {
      kept = kept.filter((pair) => rightArm.has(pair[0]) || (spine.has(pair[0]) && y > 3.42 && x > -0.50));
      if (!kept.length) kept = sleeveWeights(bones, 'R', THREE.MathUtils.clamp((3.82 - y) / 1.55, 0, 1));
    }

    writeInfluences(skinIndex, skinWeight, i, kept.length ? kept : torsoWeights(bones, y));
  }

  skinIndex.needsUpdate = true;
  skinWeight.needsUpdate = true;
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
  // Dedicated upright head: eyes sit at mid-cranium, mouth in the lower third.
  // Side, ear, and rear verts keep a skin-only corner so the face never pinches.
  if (z < 0.00 || Math.abs(x) > 0.21) return [0.08, 0.12];
  const u = 0.5 - THREE.MathUtils.clamp(x / 0.16, -1, 1) * 0.34;
  const v = 0.08 + THREE.MathUtils.clamp((y - 4.16) / 0.58, 0, 1) * 0.82;
  return [u, v];
}

function socksUv(x, y) {
  return [0.2 + THREE.MathUtils.clamp((x + 0.4) / 0.8, 0, 1) * 0.6, THREE.MathUtils.clamp((y - 0.12) / 1.15, 0, 1)];
}

function bootUv(x, y, z, t) {
  const along = THREE.MathUtils.clamp((z + 0.08) / BOOT_LEN, 0, 1);
  const around = t;
  // Keep the sole and lower welt on the dark leather band so white side
  // stripes cannot smear onto the turf in the Wide camera.
  if (y < 0.092) return [0.50, 0.04];
  return [0.18 + around * 0.64, 0.22 + along * 0.62];
}

function torsoWeights(b, y) {
  if (y > 4.00) return blend2(b.neck, b.head, 0.42);
  if (y > 3.94) return blend2(b.neck, b.head, 0.18);
  if (y > 3.52) return blend2(b.torso, b.neck, (y - 3.52) / 0.44);
  if (y > 2.72) return blend2(b.abdomen, b.torso, (y - 2.72) / 0.80);
  if (y > 2.12) return blend2(b.hips, b.abdomen, (y - 2.12) / 0.60);
  return [[b.hips, 1]];
}

function sleeveWeights(b, side, along) {
  const shoulder = side === 'L' ? b.shoulderL : b.shoulderR;
  const upper = side === 'L' ? b.upperArmL : b.upperArmR;
  const lower = side === 'L' ? b.lowerArmL : b.lowerArmR;
  const palm = side === 'L' ? b.palmL : b.palmR;
  // Keep the deltoid cap on the torso/shoulder so idle and run poses cannot
  // stretch a locked ring into a hanging sleeve ring.
  if (along < 0.08) return blend2(b.torso, shoulder, 0.28);
  if (along < 0.20) return blend2(shoulder, upper, 0.22 + (along - 0.08) * 2.4);
  if (along < 0.38) return blend2(shoulder, upper, 0.50 + (along - 0.20) * 2.4);
  if (along < 0.56) return [[upper, 1]];
  if (along < 0.70) return blend2(upper, lower, (along - 0.56) / 0.14);
  if (along < 0.88) return [[lower, 1]];
  if (along < 0.96) return blend2(lower, palm, (along - 0.88) / 0.08);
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
  if (y > 0.34) return [[shin, 1]];
  if (y > 0.22) return blend2(shin, foot, (0.34 - y) / 0.12);
  return [[foot, 1]];
}

function addTorso(builder) {
  const b = builder.bones;
  const segs = 16;
  const rings = [
    { y: 3.92, rx: 0.228, rz: 0.202, cz: -0.002, mat: MAT.SHIRT, uv: shirtUv },
    { y: 3.86, rx: 0.292, rz: 0.228, cz: -0.006, mat: MAT.SHIRT, uv: shirtUv },
    { y: 3.80, rx: 0.312, rz: 0.230, cz: -0.006, mat: MAT.SHIRT, uv: shirtUv },
    { y: 3.72, rx: 0.356, rz: 0.240, cz: -0.004, mat: MAT.SHIRT, uv: shirtUv },
    { y: 3.64, rx: 0.388, rz: 0.246, cz: -0.002, mat: MAT.SHIRT, uv: shirtUv },
    { y: 3.54, rx: 0.428, rz: 0.260, cz: 0.00, mat: MAT.SHIRT, uv: shirtUv },
    { y: 3.42, rx: 0.468, rz: 0.278, cz: 0.00, mat: MAT.SHIRT, uv: shirtUv },
    { y: 3.18, rx: 0.498, rz: 0.304, cz: 0.01, mat: MAT.SHIRT, uv: shirtUv },
    { y: 2.98, rx: 0.518, rz: 0.316, cz: 0.01, mat: MAT.SHIRT, uv: shirtUv },
    { y: 2.78, rx: 0.468, rz: 0.296, cz: 0.00, mat: MAT.SHIRT, uv: shirtUv },
    { y: 2.58, rx: 0.436, rz: 0.282, cz: 0.00, mat: MAT.SHIRT, uv: shirtUv },
    { y: 2.40, rx: 0.452, rz: 0.294, cz: 0.01, mat: MAT.SHIRT, uv: shirtUv },
    { y: 2.24, rx: 0.468, rz: 0.306, cz: 0.012, mat: MAT.SHORTS, uv: shortsUv },
    { y: 2.14, rx: 0.462, rz: 0.302, cz: 0.016, mat: MAT.SHORTS, uv: shortsUv },
    { y: 2.06, rx: 0.454, rz: 0.296, cz: 0.018, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.98, rx: 0.446, rz: 0.290, cz: 0.020, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.90, rx: 0.438, rz: 0.286, cz: 0.022, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.82, rx: 0.428, rz: 0.280, cz: 0.024, mat: MAT.SHORTS, uv: shortsUv },
  ];
  const starts = [];
  for (const ring of rings) {
    starts.push(builder.addRingY(0, ring.y, ring.cz, ring.rx, ring.rz, segs, ring.uv, (x, y) => torsoWeights(b, y), (x, y, z, a) => {
      const pec = ring.y > 3.10 && ring.y < 3.48 ? Math.max(0, Math.cos(a)) * 0.036 : 0;
      const delt = ring.y > 3.42 && ring.y < 3.70 ? Math.abs(Math.sin(a)) * 0.010 : 0;
      const trap = ring.y > 3.70 && ring.y < 3.92 ? Math.abs(Math.sin(a)) * 0.008 : 0;
      const seat = ring.y > 1.96 && ring.y < 2.18 ? Math.max(0, -Math.cos(a)) * 0.018 : 0;
      const slope = ring.y > 3.48 && ring.y < 3.84 ? -Math.abs(Math.sin(a)) * 0.042 : 0;
      const fold = ring.y > 2.48 && ring.y < 3.28 ? Math.sin(a * 3.0) * 0.010 : 0;
      const backRidge = ring.y > 3.46 && ring.y < 3.78 ? Math.max(0, -Math.cos(a)) * -0.008 : 0;
      const collarDip = ring.y > 3.86 && ring.y < 3.98 ? Math.max(0, Math.cos(a)) * -0.010 : 0;
      const roundShoulder = ring.y > 3.50 && ring.y < 3.78 ? Math.abs(Math.sin(a)) * 0.016 : 0;
      return { x: x + Math.sign(x || 1) * (delt + trap), y: y + slope + collarDip - roundShoulder, z: z + pec - seat + fold + backRidge };
    }));
  }
  for (let i = 0; i < rings.length - 1; i++) {
    builder.stitch(starts[i], starts[i + 1], segs, rings[i + 1].mat);
  }
  return {
    starts,
    segs,
    neck: starts[0],
    shoulder: starts[4],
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
  const segs = 14;
  const hang = THREE.MathUtils.degToRad(58);
  const fallbackUpper = { x: sign * 0.50, y: 3.78, z: 0.04 };
  const fallbackLower = {
    x: fallbackUpper.x + sign * Math.cos(hang) * 0.72,
    y: fallbackUpper.y - Math.sin(hang) * 0.72,
    z: 0.06,
  };
  const fallbackPalm = {
    x: fallbackLower.x + sign * Math.cos(hang + 0.18) * 0.78,
    y: fallbackLower.y - Math.sin(hang + 0.18) * 0.78,
    z: 0.08,
  };
  const upper = rig?.upper || fallbackUpper;
  const lower = rig?.lower || fallbackLower;
  const palm = rig?.palm || fallbackPalm;
  const shoulder = rig?.shoulder || { x: sign * 0.26, y: 3.58, z: 0.02 };
  const delt = lerp3(shoulder, upper, 0.38);
  const stations = [
    { t: 0.00, r: 0.148, mat: MAT.SHIRT, from: shoulder, to: delt },
    { t: 0.28, r: 0.154, mat: MAT.SHIRT, from: shoulder, to: delt },
    { t: 0.54, r: 0.158, mat: MAT.SHIRT, from: shoulder, to: delt },
    { t: 0.78, r: 0.160, mat: MAT.SHIRT, from: shoulder, to: delt },
    { t: 1.00, r: 0.160, mat: MAT.SHIRT, from: delt, to: upper },
    { t: 0.22, r: 0.158, mat: MAT.SHIRT, from: upper, to: lower },
    { t: 0.46, r: 0.156, mat: MAT.SHIRT, from: upper, to: lower },
    { t: 0.70, r: 0.152, mat: MAT.SHIRT, from: upper, to: lower },
    { t: 1.00, r: 0.148, mat: MAT.SHIRT, from: upper, to: lower },
    { t: 0.22, r: 0.142, mat: MAT.SHIRT, from: lower, to: palm },
    { t: 0.46, r: 0.136, mat: MAT.SKIN, from: lower, to: palm },
    { t: 0.68, r: 0.130, mat: MAT.SKIN, from: lower, to: palm },
    { t: 0.86, r: 0.124, mat: MAT.SKIN, from: lower, to: palm },
    { t: 1.00, r: 0.118, mat: MAT.SKIN, from: lower, to: palm },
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
      st.r * (along < 0.28 ? 0.86 : 0.94),
      segs,
      st.mat === MAT.SHIRT ? shirtUv : skinUv,
      () => sleeveWeights(b, side, along),
      (px, y, z, a) => {
        const top = Math.max(0, Math.cos(a));
        const outer = Math.abs(Math.sin(a));
        const cap = along < 0.26 ? (top * 0.012 + outer * 0.010) * (1 - along / 0.26) : 0;
        const cuff = along > 0.48 && along < 0.56 ? 0.006 : 0;
        const bicep = along > 0.24 && along < 0.50 ? Math.max(0, -Math.cos(a)) * 0.016 : 0;
        const elbow = along > 0.54 && along < 0.72 ? Math.max(0, -Math.cos(a)) * 0.014 : 0;
        const drape = along > 0.18 && along < 0.52 ? 0.008 : 0;
        const slope = along < 0.22 ? -0.006 * (1 - along / 0.22) : 0;
        return { x: px + sign * cap * 0.10, y: y - cap * 0.10 + slope, z: z + bicep + elbow + cuff + drape };
      },
    ));
  }

  const weldStart = builder.indices.length;
  const shoulderRing = torso.shoulder;
  const torsoSegs = torso.segs;
  const nearestTorso = (armIndex) => {
    const ax = builder.pos[armIndex * 3];
    const ay = builder.pos[armIndex * 3 + 1];
    const az = builder.pos[armIndex * 3 + 2];
    let best = 0;
    let bestD = Infinity;
    for (let s = 0; s < torsoSegs; s++) {
      const i = shoulderRing + s;
      const tx = builder.pos[i * 3];
      if (tx * sign < 0.04) continue;
      const dx = tx - ax;
      const dy = builder.pos[i * 3 + 1] - ay;
      const dz = builder.pos[i * 3 + 2] - az;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return { index: shoulderRing + best, dist: Math.sqrt(bestD) };
  };
  for (let s = 0; s < segs; s++) {
    const armA = starts[0] + s;
    const armB = starts[0] + s + 1;
    const hitA = nearestTorso(armA);
    const hitB = nearestTorso(armB);
    if (hitA.dist > 0.34 && hitB.dist > 0.34) continue;
    const torsoA = hitA.index;
    const torsoB = hitB.index;
    if (torsoA === torsoB) builder.indices.push(torsoA, armA, armB);
    else builder.indices.push(torsoA, armA, torsoB, torsoB, armA, armB);
  }
  builder.groups.push({ start: weldStart, count: builder.indices.length - weldStart, materialIndex: MAT.SHIRT });

  for (let i = 0; i < stations.length - 1; i++) {
    builder.stitch(starts[i], starts[i + 1], segs, stations[i + 1].mat);
  }
  const palmBone = side === 'L' ? b.palmL : b.palmR;
  addBlockHand(builder, side, starts[starts.length - 1], segs, lower, palm, palmBone);
}

function addBlockHand(builder, side, wristRing, segs, lower, palm, palmBone) {
  const sign = side === 'L' ? 1 : -1;
  const axis = new THREE.Vector3(palm.x - lower.x, palm.y - lower.y, palm.z - lower.z);
  if (axis.lengthSq() < 1e-8) axis.set(sign, -1, 0);
  axis.normalize();
  const helper = Math.abs(axis.y) < 0.92 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const across = new THREE.Vector3().crossVectors(helper, axis).normalize();
  const thick = new THREE.Vector3().crossVectors(axis, across).normalize();
  const wrist = lerp3(lower, palm, 1.00);
  const palmMid = {
    x: wrist.x + axis.x * 0.10,
    y: wrist.y + axis.y * 0.10,
    z: wrist.z + axis.z * 0.10,
  };
  const fingerRoot = {
    x: wrist.x + axis.x * 0.20,
    y: wrist.y + axis.y * 0.20,
    z: wrist.z + axis.z * 0.20,
  };
  const fingerTip = {
    x: wrist.x + axis.x * 0.30,
    y: wrist.y + axis.y * 0.30,
    z: wrist.z + axis.z * 0.30,
  };
  const palmRing = builder.addRingAlong(
    palmMid.x, palmMid.y, palmMid.z,
    axis.x, axis.y, axis.z,
    0.078, 0.128,
    segs,
    skinUv,
    () => [[palmBone, 1]],
    (x, y, z, a) => {
      const square = 0.86 + 0.14 * Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      return {
        x: palmMid.x + (x - palmMid.x) / square,
        y: palmMid.y + (y - palmMid.y) / square,
        z: palmMid.z + (z - palmMid.z) / square,
      };
    },
  );
  const fingerRing = builder.addRingAlong(
    fingerRoot.x, fingerRoot.y, fingerRoot.z,
    axis.x, axis.y, axis.z,
    0.062, 0.122,
    segs,
    skinUv,
    () => [[palmBone, 1]],
    (x, y, z, a) => {
      const groove = Math.abs(Math.sin(a * 2)) * 0.006;
      const square = 0.88 + 0.12 * Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      return {
        x: fingerRoot.x + (x - fingerRoot.x) / square - thick.x * groove,
        y: fingerRoot.y + (y - fingerRoot.y) / square - thick.y * groove,
        z: fingerRoot.z + (z - fingerRoot.z) / square - thick.z * groove,
      };
    },
  );
  const tipRing = builder.addRingAlong(
    fingerTip.x, fingerTip.y, fingerTip.z,
    axis.x, axis.y, axis.z,
    0.054, 0.114,
    segs,
    skinUv,
    () => [[palmBone, 1]],
  );
  builder.stitch(wristRing, palmRing, segs, MAT.SKIN);
  builder.stitch(palmRing, fingerRing, segs, MAT.SKIN);
  builder.stitch(fingerRing, tipRing, segs, MAT.SKIN);
  builder.capRing(tipRing, segs, fingerTip.x + axis.x * 0.012, fingerTip.y + axis.y * 0.012, fingerTip.z + axis.z * 0.012, 0.3, 0.3, [[palmBone, 1]], MAT.SKIN, true);

  const thumbBase = {
    x: palmMid.x + across.x * sign * 0.10 + axis.x * 0.02,
    y: palmMid.y + across.y * sign * 0.10 + axis.y * 0.02,
    z: palmMid.z + across.z * sign * 0.10 + axis.z * 0.02,
  };
  const thumbTip = {
    x: thumbBase.x + across.x * sign * 0.07 + axis.x * 0.05,
    y: thumbBase.y + across.y * sign * 0.07 + axis.y * 0.05,
    z: thumbBase.z + across.z * sign * 0.07 + axis.z * 0.05,
  };
  const thumbA = builder.addRingAlong(
    thumbBase.x, thumbBase.y, thumbBase.z,
    across.x * sign + axis.x * 0.4, across.y * sign + axis.y * 0.4, across.z * sign + axis.z * 0.4,
    0.034, 0.030,
    8,
    skinUv,
    () => [[palmBone, 1]],
  );
  const thumbB = builder.addRingAlong(
    thumbTip.x, thumbTip.y, thumbTip.z,
    across.x * sign + axis.x * 0.4, across.y * sign + axis.y * 0.4, across.z * sign + axis.z * 0.4,
    0.028, 0.026,
    8,
    skinUv,
    () => [[palmBone, 1]],
  );
  builder.stitch(thumbA, thumbB, 8, MAT.SKIN);
  builder.capRing(thumbB, 8, thumbTip.x + across.x * sign * 0.012, thumbTip.y + across.y * sign * 0.012, thumbTip.z + across.z * sign * 0.012, 0.3, 0.3, [[palmBone, 1]], MAT.SKIN, true);
}

function legRig(skeleton, meshSpace, side) {
  const thigh = boneLocal(skeleton, meshSpace, [`UpperLeg${side}`, `UpperLeg.${side}`]);
  const shin = boneLocal(skeleton, meshSpace, [`LowerLeg${side}`, `LowerLeg.${side}`]);
  const foot = boneLocal(skeleton, meshSpace, [`Foot${side}`, `Foot.${side}`]);
  return { thigh, shin, foot };
}

function addLeg(builder, side, hipStart, hipSegs, rig) {
  const b = builder.bones;
  const sign = side === 'L' ? 1 : -1;
  const segs = 10;
  const footBone = side === 'L' ? b.footL : b.footR;
  const thigh = rig?.thigh || { x: sign * 0.30, y: 2.14, z: 0.11 };
  const shin = rig?.shin || { x: sign * 0.34, y: 1.32, z: 0.22 };
  const foot = rig?.foot || { x: sign * 0.31, y: 0.05, z: -0.04 };
  const stations = [
    { y: 1.82, rx: 0.246, rz: 0.234, cx: thigh.x * 0.62, cz: 0.028, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.74, rx: 0.238, rz: 0.226, cx: thigh.x * 0.74, cz: 0.036, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.66, rx: 0.230, rz: 0.220, cx: thigh.x * 0.86, cz: 0.046, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.58, rx: 0.222, rz: 0.212, cx: thigh.x * 0.94, cz: 0.056, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.50, rx: 0.216, rz: 0.206, cx: thigh.x, cz: 0.064, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.42, rx: 0.208, rz: 0.198, cx: thigh.x, cz: 0.070, mat: MAT.SHORTS, uv: shortsUv },
    { y: 1.34, rx: 0.194, rz: 0.186, cx: thigh.x, cz: 0.080, mat: MAT.SKIN, uv: skinUv },
    { y: 1.24, rx: 0.188, rz: 0.182, cx: (thigh.x + shin.x) * 0.5, cz: 0.100, mat: MAT.SKIN, uv: skinUv },
    { y: 1.14, rx: 0.180, rz: 0.178, cx: shin.x, cz: 0.108, mat: MAT.SOCKS, uv: socksUv },
    { y: 0.96, rx: 0.172, rz: 0.174, cx: shin.x, cz: 0.090, mat: MAT.SOCKS, uv: socksUv },
    { y: 0.76, rx: 0.160, rz: 0.164, cx: shin.x, cz: 0.064, mat: MAT.SOCKS, uv: socksUv },
    { y: 0.54, rx: 0.142, rz: 0.144, cx: (shin.x + foot.x) * 0.5, cz: 0.034, mat: MAT.SOCKS, uv: socksUv },
    { y: 0.36, rx: 0.122, rz: 0.122, cx: foot.x, cz: 0.010, mat: MAT.SOCKS, uv: socksUv },
    { y: 0.26, rx: 0.116, rz: 0.118, cx: foot.x, cz: 0.018, mat: MAT.SOCKS, uv: socksUv },
    { y: 0.208, rx: 0.116, rz: 0.126, cx: foot.x, cz: 0.046, mat: MAT.BOOT, uv: bootUv },
    { y: 0.150, rx: BOOT_WID * 0.52, rz: BOOT_LEN * 0.35, cx: foot.x, cz: 0.10, mat: MAT.BOOT, uv: bootUv },
    { y: 0.104, rx: BOOT_WID * 0.53, rz: BOOT_LEN * 0.38, cx: foot.x, cz: 0.14, mat: MAT.BOOT, uv: bootUv },
    { y: 0.068, rx: BOOT_WID * 0.50, rz: BOOT_LEN * 0.40, cx: foot.x, cz: 0.148, mat: MAT.SOLE, uv: bootUv },
  ];
  const starts = [];
  for (const st of stations) {
    starts.push(builder.addRingY(st.cx, st.y, st.cz, st.rx, st.rz, segs, st.uv, (x, y) => hipCreaseWeights(b, side, y), (x, y, z, a) => {
      const knee = st.y > 1.24 && st.y < 1.40 ? Math.max(0, Math.cos(a)) * 0.018 : 0;
      const calf = st.y > 0.62 && st.y < 1.12 ? Math.max(0, -Math.cos(a)) * 0.032 : 0;
      const shinPad = st.y > 0.50 && st.y < 1.10 ? Math.max(0, Math.cos(a)) * 0.018 : 0;
      const hemDrape = st.y > 1.36 && st.y < 1.56 ? Math.sin(((1.56 - st.y) / 0.20) * Math.PI) : 0;
      const hemCurve = st.mat === MAT.SHORTS && st.y < 1.48 ? Math.abs(Math.sin(a)) * 0.012 : 0;
      const toeRound = st.y < 0.09 ? Math.max(0, Math.cos(a)) * 0.010 : 0;
      const heel = st.y < 0.09 ? Math.max(0, -Math.cos(a)) * -0.008 : 0;
      const soleDrop = st.mat === MAT.SOLE ? 0.004 : 0;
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
    const hipAx = builder.pos[hipA * 3];
    const hipBx = builder.pos[hipB * 3];
    if (side === 'L' && (hipAx < -0.02 || hipBx < -0.02)) continue;
    if (side === 'R' && (hipAx > 0.02 || hipBx > 0.02)) continue;
    const legA = starts[0] + s;
    const legB = starts[0] + s + 1;
    builder.indices.push(hipA, legA, hipB, hipB, legA, legB);
  }
  builder.groups.push({ start: weldStart, count: segs * 6, materialIndex: MAT.SHORTS });

  for (let i = 0; i < stations.length - 1; i++) {
    builder.stitch(starts[i], starts[i + 1], segs, stations[i].mat);
  }
  const sole = stations[stations.length - 1];
  builder.capRing(starts[starts.length - 1], segs, sole.cx, 0.054, sole.cz + 0.04, 0.5, 0.04, [[footBone, 1]], MAT.SOLE, false);

  const tongue = builder.addRingY(sole.cx, 0.128, sole.cz - 0.01, 0.030, 0.058, 6, () => [0.5, 0.62], () => [[footBone, 1]]);
  builder.capRing(tongue, 6, sole.cx, 0.140, sole.cz + 0.01, 0.5, 0.70, [[footBone, 1]], MAT.BOOT, true);
  const lace = builder.addRingY(sole.cx, 0.116, sole.cz + 0.05, 0.016, 0.038, 6, () => [0.42, 0.70], () => [[footBone, 1]]);
  builder.capRing(lace, 6, sole.cx, 0.124, sole.cz + 0.06, 0.5, 0.74, [[footBone, 1]], MAT.BOOT, true);
}

function addNeck(builder, torso) {
  const b = builder.bones;
  const segs = torso.segs;
  const rings = [
    { y: 3.96, rx: 0.132, rz: 0.126, z: 0.006 },
    { y: 4.04, rx: 0.128, rz: 0.122, z: 0.008 },
    { y: 4.12, rx: 0.130, rz: 0.124, z: 0.010 },
  ];
  const starts = [];
  for (const ring of rings) {
    starts.push(builder.addRingY(
      0,
      ring.y,
      ring.z,
      ring.rx,
      ring.rz,
      segs,
      skinUv,
      () => (ring.y < 4.00 ? blend2(b.torso, b.neck, 0.55) : blend2(b.neck, b.head, 0.22)),
    ));
  }
  builder.stitch(torso.neck, starts[0], segs, MAT.SKIN);
  for (let i = 0; i < rings.length - 1; i++) {
    builder.stitch(starts[i], starts[i + 1], segs, MAT.SKIN);
  }
  return { top: starts[starts.length - 1], segs };
}

function addHead(builder, neck) {
  const b = builder.bones;
  const segs = neck.segs;
  // Upright human oval: cranium-to-jaw height/width ~1.35, tapered chin,
  // modest nose bridge, and side ears. Width stays narrower than the old
  // mushroom silhouette so the hairline can sit without a bowl overhang.
  const rings = [
    { y: 4.12, rx: 0.128, rz: 0.140, z: 0.024 },
    { y: 4.20, rx: 0.162, rz: 0.172, z: 0.026 },
    { y: 4.28, rx: 0.188, rz: 0.194, z: 0.024 },
    { y: 4.36, rx: 0.206, rz: 0.206, z: 0.018 },
    { y: 4.45, rx: 0.216, rz: 0.212, z: 0.010 },
    { y: 4.54, rx: 0.218, rz: 0.210, z: 0.000 },
    { y: 4.63, rx: 0.206, rz: 0.198, z: -0.008 },
    { y: 4.71, rx: 0.172, rz: 0.164, z: -0.014 },
    { y: 4.78, rx: 0.118, rz: 0.112, z: -0.016 },
    { y: 4.83, rx: 0.056, rz: 0.052, z: -0.018 },
  ];
  const starts = [];
  for (const ring of rings) {
    starts.push(builder.addRingY(0, ring.y, ring.z, ring.rx, ring.rz, segs, faceUv, () => (
      ring.y < 4.20 ? blend2(b.neck, b.head, 0.62) : [[b.head, 1]]
    ), (x, y, z, a) => {
      let nx = x;
      let ny = y;
      let nz = z;
      const front = Math.max(0, Math.cos(a));
      const sideAmt = Math.abs(Math.sin(a));
      const jaw = ring.y > 4.12 && ring.y < 4.30;
      if (jaw) {
        nx *= 0.86 + 0.10 * front;
        nz += front * 0.014;
        if (front > 0.58 && ring.y < 4.22) {
          nz += 0.018;
          ny -= 0.012;
        }
      }
      if (ring.y > 4.30 && ring.y < 4.46 && front > 0.28) {
        nz += 0.020 * front;
        if (front > 0.78) nz += 0.018;
      }
      if (ring.y > 4.44 && ring.y < 4.56 && front > 0.22) {
        nz += 0.014 * front;
        ny -= 0.003 * front;
      }
      const earBand = ring.y > 4.30 && ring.y < 4.50;
      if (earBand && sideAmt > 0.62) {
        const ear = (sideAmt - 0.62) / 0.38;
        nx += Math.sign(x || 1) * 0.042 * ear;
        nz -= 0.010 * ear;
        ny += 0.003 * ear;
      }
      return { x: nx, y: ny, z: nz };
    }));
  }
  builder.stitch(neck.top, starts[0], segs, MAT.FACE);
  for (let i = 0; i < rings.length - 1; i++) {
    builder.stitch(starts[i], starts[i + 1], segs, MAT.FACE);
  }
  builder.capRing(starts[starts.length - 1], segs, 0, 4.86, -0.018, 0.5, 0.92, [[b.head, 1]], MAT.FACE, false);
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
  const neck = addNeck(builder, torso);
  addHead(builder, neck);
  addArm(builder, 'L', torso, armRig(skeleton, meshSpace, 'L'));
  addArm(builder, 'R', torso, armRig(skeleton, meshSpace, 'R'));
  addLeg(builder, 'L', torso.hem, torso.segs, legRig(skeleton, meshSpace, 'L'));
  addLeg(builder, 'R', torso.hem, torso.segs, legRig(skeleton, meshSpace, 'R'));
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
