import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { buildWeldedFootballerGeometry, weldedMaterialList } from './footballerMesh.js';

const SKINS = [0xf1c7a1, 0xc68642, 0x8d5524, 0xe0ac69, 0xffdbac, 0xa86b3c, 0x6b4226, 0xd4a574];
const HAIRS = [0x1a1410, 0x2c1c14, 0x111111, 0x3b2718, 0x241c18, 0x1f2933, 0x4a2e1c, 0x6a4a28];

let athleteGltf = null;
let athleteHeight = 4.84;
let loading = null;

const GEO_CACHE = new Map();
const TEX_CACHE = new Map();
const MAT_CACHE = new Map();

function canvasTexture(draw, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function cachedTexture(key, draw, w, h) {
  if (TEX_CACHE.has(key)) return TEX_CACHE.get(key);
  const tex = canvasTexture(draw, w, h);
  TEX_CACHE.set(key, tex);
  return tex;
}

function cachedGeo(key, make) {
  if (GEO_CACHE.has(key)) return GEO_CACHE.get(key);
  const geometry = make();
  GEO_CACHE.set(key, geometry);
  return geometry;
}

function cachedMat(key, make) {
  if (MAT_CACHE.has(key)) return MAT_CACHE.get(key);
  const mat = make();
  MAT_CACHE.set(key, mat);
  return mat;
}

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function cssColor(value) {
  if (typeof value === 'number') return `#${value.toString(16).padStart(6, '0')}`;
  return value || '#888888';
}

function luminance(hex) {
  const n = String(cssColor(hex)).replace('#', '');
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  return (r * 0.3 + g * 0.59 + b * 0.11) / 255;
}

function ensureCylindricalUVs(geometry) {
  if (geometry.attributes.uv) return;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const pos = geometry.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  const height = Math.max(0.001, box.max.y - box.min.y);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    uvs[i * 2] = Math.atan2(x, z) / (Math.PI * 2) + 0.5;
    uvs[i * 2 + 1] = (y - box.min.y) / height;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function setPlanarUVs(geometry, mapUv) {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const pos = geometry.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const mapped = mapUv(pos.getX(i), pos.getY(i), pos.getZ(i), box);
    uvs[i * 2] = mapped[0];
    uvs[i * 2 + 1] = mapped[1];
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function unwrapShirt(geometry) {
  setPlanarUVs(geometry, (x, y, z, box) => {
    const v = (y - box.min.y) / Math.max(0.001, box.max.y - box.min.y);
    if (Math.abs(x) > 0.4 && y > 3.18) {
      const u = x < 0 ? 0.04 + ((-x - 0.4) / 0.52) * 0.16 : 0.8 + ((x - 0.4) / 0.52) * 0.16;
      return [u, 0.08 + v * 0.22];
    }
    const span = Math.max(0.001, 0.4);
    const across = THREE.MathUtils.clamp((x + span) / (span * 2), 0, 1);
    if (z >= 0) return [0.08 + across * 0.4, 0.08 + v * 0.84];
    return [0.52 + (1 - across) * 0.4, 0.08 + v * 0.84];
  });
}

function unwrapShorts(geometry) {
  setPlanarUVs(geometry, (x, y, z, box) => {
    const v = (y - box.min.y) / Math.max(0.001, box.max.y - box.min.y);
    const across = THREE.MathUtils.clamp((x - box.min.x) / Math.max(0.001, box.max.x - box.min.x), 0, 1);
    if (z >= 0) return [0.52 + (1 - across) * 0.42, 0.08 + v * 0.84];
    return [0.06 + across * 0.42, 0.08 + v * 0.84];
  });
}

function unwrapSkin(geometry) {
  setPlanarUVs(geometry, (x, y, z) => {
    if (y > 4.02 && Math.abs(x) < 0.34) {
      // Map the authored face onto the painted PS2 features. CanvasTexture
      // flips Y, so forehead sits near v=0.80 and the chin near v=0.28.
      const u = 0.5 + THREE.MathUtils.clamp(x / 0.248, -1, 1) * 0.198;
      const t = THREE.MathUtils.clamp((y - 4.05) / 0.58, 0, 1);
      const v = 0.29 + t * 0.50;
      if (z > -0.08) return [u, v];
      return [0.08, 0.10];
    }
    if (y < 1.62 && y > 0.22 && Math.abs(x) < 0.28) {
      const u = 0.12 + THREE.MathUtils.clamp((x + 0.22) / 0.44, 0, 1) * 0.28;
      const v = THREE.MathUtils.clamp((y - 0.22) / 1.4, 0, 1);
      return [u, 0.04 + v * 0.12];
    }
    return [0.06, 0.06];
  });
}

function unwrapHair(geometry) {
  setPlanarUVs(geometry, (x, y, z, box) => {
    const u = THREE.MathUtils.clamp((x - box.min.x) / Math.max(0.001, box.max.x - box.min.x), 0, 1);
    const v = THREE.MathUtils.clamp((y - box.min.y) / Math.max(0.001, box.max.y - box.min.y), 0, 1);
    return [0.08 + u * 0.84, 0.08 + v * 0.84];
  });
}

function shrinkEyeSpheres(geometry) {
  const pos = geometry.attributes.position;
  if (!pos) return;
  const centers = [
    { x: -0.1077, y: 4.4673, z: 0.1821 },
    { x: 0.1077, y: 4.4673, z: 0.1821 },
  ];
  const scale = 0.46;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 4) continue;
    const x = pos.getX(i);
    const center = x < 0 ? centers[0] : centers[1];
    pos.setXYZ(
      i,
      center.x + (x - center.x) * scale,
      center.y + (y - center.y) * scale * 0.92,
      center.z + (pos.getZ(i) - center.z) * 0.86,
    );
  }
  pos.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  setPlanarUVs(geometry, (x, y, z) => {
    const cx = x < 0 ? -0.1077 : 0.1077;
    return [0.5 + (x - cx) * 3.4, 0.5 + (y - 4.4673) * 3.4];
  });
}

function subsetGeometry(geometry, keepTriangle) {
  const pos = geometry.attributes.position;
  if (!pos) return null;
  const index = geometry.index;
  const triCount = index ? index.count / 3 : pos.count / 3;
  const used = new Map();
  const nextIndex = [];
  const vertexAt = (i) => (index ? index.getX(i) : i);
  for (let t = 0; t < triCount; t += 1) {
    const ia = vertexAt(t * 3);
    const ib = vertexAt(t * 3 + 1);
    const ic = vertexAt(t * 3 + 2);
    const cy = (pos.getY(ia) + pos.getY(ib) + pos.getY(ic)) / 3;
    const cx = (pos.getX(ia) + pos.getX(ib) + pos.getX(ic)) / 3;
    if (!keepTriangle(cy, cx)) continue;
    for (const src of [ia, ib, ic]) {
      if (!used.has(src)) used.set(src, used.size);
      nextIndex.push(used.get(src));
    }
  }
  if (!nextIndex.length) return null;
  const next = new THREE.BufferGeometry();
  for (const name of Object.keys(geometry.attributes)) {
    const attr = geometry.attributes[name];
    const ArrayType = attr.array.constructor;
    const arr = new ArrayType(used.size * attr.itemSize);
    for (const [src, dst] of used) {
      for (let k = 0; k < attr.itemSize; k += 1) {
        arr[dst * attr.itemSize + k] = attr.getComponent(src, k);
      }
    }
    next.setAttribute(name, new THREE.BufferAttribute(arr, attr.itemSize, attr.normalized));
  }
  next.setIndex(nextIndex);
  next.computeBoundingBox();
  next.computeBoundingSphere();
  next.computeVertexNormals();
  return next;
}

function bootMaterial() {
  return new THREE.MeshStandardMaterial({
    color: 0x171717,
    roughness: 0.46,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
}

function sculptBoots(geometry) {
  const pos = geometry.attributes.position;
  if (!pos) return;
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const side = x < 0 ? -1 : 1;
    const cx = side * 0.30;
    x = cx + (x - cx) * 1.28;
    z *= 1.24;
    y = Math.max(0.002, 0.012 + y * 1.22);
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.computeVertexNormals();
}

function revealAthleteBoots(scene) {
  const eyes = [];
  scene.traverse((obj) => {
    if (!obj.isMesh) return;
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if ((mat?.name || '') === 'Eyes') eyes.push(obj);
  });
  for (const mesh of eyes) {
    const bootGeo = subsetGeometry(mesh.geometry, (cy) => cy < 1.15);
    const eyeGeo = subsetGeometry(mesh.geometry, (cy) => cy >= 1.15);
    if (eyeGeo) mesh.geometry = eyeGeo;
    mesh.visible = false;
    if (!bootGeo) continue;
    sculptBoots(bootGeo);
    const boots = mesh.isSkinnedMesh
      ? new THREE.SkinnedMesh(bootGeo, bootMaterial())
      : new THREE.Mesh(bootGeo, bootMaterial());
    boots.name = 'Boots';
    boots.material.name = 'Boots';
    boots.position.copy(mesh.position);
    boots.quaternion.copy(mesh.quaternion);
    boots.scale.copy(mesh.scale);
    boots.castShadow = true;
    boots.receiveShadow = true;
    boots.frustumCulled = false;
    boots.visible = true;
    if (boots.isSkinnedMesh && mesh.skeleton) {
      boots.bindMode = mesh.bindMode;
      boots.bind(mesh.skeleton, mesh.bindMatrix);
      if (mesh.bindMatrix) boots.bindMatrix.copy(mesh.bindMatrix);
      if (mesh.bindMatrixInverse) boots.bindMatrixInverse.copy(mesh.bindMatrixInverse);
      else boots.bindMatrixInverse.copy(boots.bindMatrix).invert();
    }
    mesh.parent.add(boots);
  }
}

function skinnedWorldPositions(bootMesh) {
  const pos = bootMesh.geometry.attributes.position;
  const worlds = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    if (bootMesh.isSkinnedMesh && typeof bootMesh.applyBoneTransform === 'function') {
      bootMesh.applyBoneTransform(i, v);
    }
    v.applyMatrix4(bootMesh.matrixWorld);
    worlds.push(v.clone());
  }
  return worlds;
}

function extractBootSide(bootMesh, worlds, bone, keepLeft) {
  const geometry = bootMesh.geometry;
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const index = geometry.index;
  const triCount = index ? index.count / 3 : pos.count / 3;
  const vertexAt = (i) => (index ? index.getX(i) : i);
  const boneWorld = new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld);
  const used = new Map();
  const nextIndex = [];
  const boneInv = bone.matrixWorld.clone().invert();
  for (let t = 0; t < triCount; t += 1) {
    const ia = vertexAt(t * 3);
    const ib = vertexAt(t * 3 + 1);
    const ic = vertexAt(t * 3 + 2);
    const cx = (worlds[ia].x + worlds[ib].x + worlds[ic].x) / 3;
    const take = keepLeft ? (boneWorld.x >= 0 ? cx >= 0 : cx < 0) : (boneWorld.x >= 0 ? cx < 0 : cx >= 0);
    if (!take) continue;
    for (const src of [ia, ib, ic]) {
      if (!used.has(src)) used.set(src, used.size);
      nextIndex.push(used.get(src));
    }
  }
  if (!nextIndex.length) return null;
  const next = new THREE.BufferGeometry();
  const positions = new Float32Array(used.size * 3);
  const uvs = uv ? new Float32Array(used.size * 2) : null;
  const local = new THREE.Vector3();
  for (const [src, dst] of used) {
    local.copy(worlds[src]).applyMatrix4(boneInv);
    positions[dst * 3] = local.x;
    positions[dst * 3 + 1] = local.y;
    positions[dst * 3 + 2] = local.z;
    if (uvs) {
      uvs[dst * 2] = uv.getX(src);
      uvs[dst * 2 + 1] = uv.getY(src);
    }
  }
  next.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  if (uvs) next.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  next.setIndex(nextIndex);
  next.computeVertexNormals();
  next.computeBoundingBox();
  next.computeBoundingSphere();
  return next;
}

function findNamedBone(root, names) {
  let found = null;
  root.traverse((obj) => {
    if (!found && names.includes(obj.name)) found = obj;
  });
  return found;
}

function rigidifyAthleteBoots(scene) {
  scene.updateMatrixWorld(true);
  scene.traverse((obj) => {
    if (obj.isSkinnedMesh && obj.skeleton) obj.skeleton.update();
  });
  const boots = [];
  scene.traverse((obj) => {
    if (obj.isMesh && (obj.name === 'Boots' || obj.material?.name === 'Boots')) boots.push(obj);
  });
  const shinL = findNamedBone(scene, ['LowerLegL', 'LowerLeg.L']);
  const shinR = findNamedBone(scene, ['LowerLegR', 'LowerLeg.R']);
  if (!shinL || !shinR) return;
  for (const boot of boots) {
    boot.updateMatrixWorld(true);
    if (boot.isSkinnedMesh && boot.skeleton) boot.skeleton.update();
    const worlds = skinnedWorldPositions(boot);
    const leftGeo = extractBootSide(boot, worlds, shinL, true);
    const rightGeo = extractBootSide(boot, worlds, shinR, false);
    const attach = (geo, bone, side) => {
      if (!geo) return;
      const mesh = new THREE.Mesh(geo, bootMaterial());
      mesh.name = side === 'L' ? 'BootL' : 'BootR';
      mesh.material.name = 'Boots';
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.scale.set(1, 1, 1);
      bone.add(mesh);
    };
    attach(leftGeo, shinL, 'L');
    attach(rightGeo, shinR, 'R');
    boot.visible = false;
    boot.parent?.remove(boot);
  }
}

function hideSkinnedLowerLegs(geometry) {
  const next = subsetGeometry(geometry, (cy, cx) => !(cy < 1.72 && Math.abs(cx) < 0.62));
  return next || geometry;
}

function clampBootRig(mesh) {
  mesh.traverse((obj) => {
    if (obj.name !== 'BootL' && obj.name !== 'BootR' && obj.name !== 'Boots') return;
    obj.scale.set(1, 1, 1);
    if (obj.userData?.rigidBoot) {
      obj.position.copy(obj.userData.ankleOffset);
      obj.quaternion.identity();
      return;
    }
    obj.quaternion.identity();
    if (obj.name === 'Boots') obj.visible = false;
  });
}

const _legPos = new THREE.Vector3();
const _legQuat = new THREE.Quaternion();
const _modelQuat = new THREE.Quaternion();
const _invModelQuat = new THREE.Quaternion();

function makeBootMesh(side, kit = {}) {
  const boot = new THREE.Group();
  boot.name = side === 'L' ? 'BootL' : 'BootR';
  const leather = cachedMat('boot-leather', () => new THREE.MeshStandardMaterial({
    color: 0x1b1511,
    roughness: 0.44,
    metalness: 0.08,
    flatShading: false,
  }));
  const soleMat = cachedMat('boot-sole', () => new THREE.MeshStandardMaterial({
    color: 0x2c2622,
    roughness: 0.76,
    metalness: 0.03,
    flatShading: false,
  }));
  const stripeMat = cachedMat('boot-stripe', () => new THREE.MeshStandardMaterial({
    color: 0xf3efe6,
    roughness: 0.5,
    metalness: 0.04,
    flatShading: false,
  }));
  const accentMat = cachedMat(`boot-accent:${kit.trim || kit.shirt || '#d4a017'}`, () => new THREE.MeshStandardMaterial({
    color: cssColor(kit.trim || kit.shirt || '#d4a017'),
    roughness: 0.48,
    metalness: 0.06,
    flatShading: false,
  }));
  // Athlete units: ~0.70 long after model scale ≈ 0.27m world length.
  const sole = new THREE.Mesh(cachedGeo('boot-sole', () => new THREE.CylinderGeometry(0.062, 0.078, 0.58, 12)), soleMat);
  sole.rotation.x = Math.PI / 2;
  sole.scale.set(1.12, 1, 0.34);
  sole.position.set(0, -0.078, 0.112);
  const upper = new THREE.Mesh(cachedGeo('boot-upper', () => new THREE.CylinderGeometry(0.064, 0.086, 0.52, 14)), leather);
  upper.rotation.x = Math.PI / 2;
  upper.scale.set(1.08, 1, 0.78);
  upper.position.set(0, -0.016, 0.104);
  const toe = new THREE.Mesh(cachedGeo('boot-toe', () => new THREE.SphereGeometry(0.078, 12, 10)), leather);
  toe.scale.set(0.92, 0.56, 1.28);
  toe.position.set(0, -0.032, 0.338);
  const heel = new THREE.Mesh(cachedGeo('boot-heel', () => new THREE.SphereGeometry(0.080, 10, 8)), leather);
  heel.scale.set(1.06, 0.74, 0.88);
  heel.position.set(0, -0.012, -0.128);
  const collar = new THREE.Mesh(cachedGeo('boot-collar', () => new THREE.CylinderGeometry(0.070, 0.084, 0.078, 12)), leather);
  collar.position.set(0, 0.042, -0.022);
  const stripeA = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.044, 0.28), stripeMat);
  stripeA.position.set(side === 'L' ? -0.074 : 0.074, 0.004, 0.108);
  stripeA.rotation.z = side === 'L' ? 0.14 : -0.14;
  const stripeB = stripeA.clone();
  stripeB.position.set(side === 'L' ? -0.076 : 0.076, -0.012, 0.162);
  const accent = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.018, 0.20), accentMat);
  accent.position.set(side === 'L' ? -0.082 : 0.082, 0.024, 0.120);
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.018, 0.16), stripeMat);
  tongue.position.set(0, 0.038, 0.086);
  const studMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d6, roughness: 0.42, metalness: 0.08, flatShading: false });
  const studA = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.028, 8), studMat);
  studA.position.set(-0.028, -0.108, 0.22);
  const studB = studA.clone();
  studB.position.set(0.028, -0.108, 0.22);
  const studC = studA.clone();
  studC.position.set(0, -0.108, -0.08);
  for (const part of [sole, upper, toe, heel, collar, stripeA, stripeB, accent, tongue, studA, studB, studC]) {
    part.castShadow = true;
    part.receiveShadow = true;
    part.frustumCulled = false;
    boot.add(part);
  }
  boot.scale.set(1, 1, 1);
  boot.userData.rigidBoot = true;
  boot.userData.ankleOffset = new THREE.Vector3(0, 1.292, 0.035);
  boot.position.copy(boot.userData.ankleOffset);
  boot.frustumCulled = false;
  return boot;
}

function makeRigidLeg(side, kit, skin) {
  const hipGroup = new THREE.Group();
  hipGroup.name = side === 'L' ? 'HipL' : 'HipR';
  const thighLen = side === 'L' ? 0.828 : 0.833;
  const shinLen = side === 'L' ? 1.296 : 1.292;
  const skinMat = cachedMat(`skin:${skin}`, () => new THREE.MeshStandardMaterial({
    color: skin,
    roughness: 0.64,
    metalness: 0,
    flatShading: false,
  }));
  const sockMat = cachedMat(`socks:${kit.socks}:${kit.trim || ''}`, () => new THREE.MeshStandardMaterial({
    color: kit.socks || 0xf4f1ea,
    roughness: 0.78,
    metalness: 0.02,
    flatShading: false,
    map: socksTexture(kit),
  }));
  const thighMesh = new THREE.Mesh(cachedGeo(`thigh-${side}`, () => new THREE.CylinderGeometry(0.198, 0.172, thighLen * 1.08, 16)), skinMat);
  thighMesh.name = `Thigh${side}`;
  thighMesh.position.y = thighLen * 0.47;
  const kneeGroup = new THREE.Group();
  kneeGroup.name = side === 'L' ? 'KneeL' : 'KneeR';
  kneeGroup.position.set(0, thighLen, 0);
  const kneeCap = new THREE.Mesh(cachedGeo('knee-cap', () => new THREE.SphereGeometry(0.168, 16, 12)), skinMat);
  kneeCap.name = `KneeCap${side}`;
  kneeCap.scale.set(1.06, 0.94, 1.10);
  kneeCap.position.set(0, 0.0, 0.018);
  const kneeSock = new THREE.Mesh(new THREE.SphereGeometry(0.158, 12, 10), sockMat);
  kneeSock.name = `KneeSock${side}`;
  kneeSock.scale.set(1.02, 0.72, 1.04);
  kneeSock.position.set(0, -0.06, 0.01);
  const shinMesh = new THREE.Mesh(cachedGeo(`shin-${side}`, () => new THREE.CylinderGeometry(0.158, 0.122, shinLen * 0.78, 16)), skinMat);
  shinMesh.name = `Shin${side}`;
  shinMesh.position.y = shinLen * 0.34;
  const sockMesh = new THREE.Mesh(cachedGeo(`sock-${side}`, () => new THREE.CylinderGeometry(0.150, 0.128, shinLen * 0.62, 16)), sockMat);
  sockMesh.name = `Sock${side}`;
  sockMesh.material.name = 'Socks';
  sockMesh.position.y = shinLen * 0.60;
  const sockBand = new THREE.Mesh(new THREE.CylinderGeometry(0.164, 0.158, 0.086, 16), sockMat);
  sockBand.name = `SockBand${side}`;
  sockBand.position.y = shinLen * 0.90;
  const shinGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.154, 0.130, shinLen * 0.34, 12, 1, false, -0.7, 1.4), sockMat);
  shinGuard.name = `ShinGuard${side}`;
  shinGuard.position.set(0, shinLen * 0.58, 0.018);
  shinGuard.scale.set(1.04, 1, 1.12);
  const bootMesh = makeBootMesh(side, kit);
  bootMesh.userData.ankleOffset.set(0, shinLen, 0.035);
  bootMesh.position.copy(bootMesh.userData.ankleOffset);
  for (const part of [thighMesh, kneeCap, kneeSock, shinMesh, sockMesh, sockBand, shinGuard]) {
    part.castShadow = true;
    part.receiveShadow = true;
    part.frustumCulled = false;
    part.geometry.computeVertexNormals();
  }
  kneeGroup.add(kneeCap, kneeSock, shinMesh, sockMesh, sockBand, shinGuard, bootMesh);
  hipGroup.add(thighMesh, kneeGroup);
  hipGroup.frustumCulled = false;
  kneeGroup.frustumCulled = false;
  return { hipGroup, kneeGroup, thighMesh, shinMesh, sockMesh, bootMesh, thighLen, shinLen };
}

function attachRigidLegs(root, model, kit, index, opts = {}) {
  const appearance = lookFor(opts, index);
  const stale = [];
  model.traverse((obj) => {
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const name = mat?.name || obj.name || '';
    if (name === 'Socks') obj.visible = false;
    if (obj.name === 'BootL' || obj.name === 'BootR' || obj.name === 'Boots') stale.push(obj);
  });
  for (const obj of stale) {
    obj.visible = false;
    obj.parent?.remove(obj);
  }
  const legs = {
    L: makeRigidLeg('L', kit, appearance.skin),
    R: makeRigidLeg('R', kit, appearance.skin),
  };
  const upperL = findBone(model, 'UpperLegL');
  const upperR = findBone(model, 'UpperLegR');
  if (upperL) upperL.add(legs.L.hipGroup);
  else model.add(legs.L.hipGroup);
  if (upperR) upperR.add(legs.R.hipGroup);
  else model.add(legs.R.hipGroup);
  root.userData.rigidLegs = legs;
  return legs;
}

function syncRigidLegs(mesh) {
  const u = mesh.userData;
  const legs = u?.rigidLegs;
  if (!legs) return;
  for (const side of ['L', 'R']) {
    const rig = legs[side];
    const lower = side === 'L' ? u.bones.lowerLegL : u.bones.lowerLegR;
    if (!rig || !lower) continue;
    rig.hipGroup.position.set(0, 0, 0);
    rig.hipGroup.quaternion.identity();
    rig.hipGroup.scale.set(1, 1, 1);
    rig.kneeGroup.quaternion.copy(lower.quaternion);
    rig.kneeGroup.position.set(0, rig.thighLen, 0);
    rig.kneeGroup.scale.set(1, 1, 1);
    rig.bootMesh.position.copy(rig.bootMesh.userData.ankleOffset);
    rig.bootMesh.quaternion.identity();
    rig.bootMesh.scale.set(1, 1, 1);
  }
}

function sculptAthleteMesh(geometry, kind) {
  const pos = geometry.attributes.position;
  if (!pos) return;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    if (kind === 'Hair') {
      // Keep the authored cap seated on the sculpted skull.
    } else if (kind === 'Skin') {
      if (y > 3.92 && Math.abs(x) < 0.46) {
        // Keep the original human head, neck, ears, and jaw.
      } else if (y > 3.48 && y < 4.08 && Math.abs(x) > 0.38 && Math.abs(x) < 1.18) {
        const side = x < 0 ? -1 : 1;
        const cy = 3.80;
        const cz = -0.03;
        const dy = y - cy;
        const dz = z - cz;
        const r = Math.hypot(dy, dz);
        if (r > 0.01 && r < 0.24) {
          const s = Math.max(1, 0.205 / r);
          y = cy + dy * s;
          z = cz + dz * s;
        }
        x += side * 0.055;
      } else if (y < 2.55 && y > 0.18 && Math.abs(x) < 0.55) {
        const side = x < 0 ? -1 : 1;
        const cx = side * 0.30;
        const thigh = y > 1.45 ? 1.28 : 1.22;
        x = cx + (x - cx) * thigh;
        z *= y > 1.45 ? 1.24 : 1.20;
      } else if (y < 0.42) {
        x *= 1.22;
        z *= 1.34;
        y *= 0.96;
      } else if (y > 2.55 && y < 3.95 && Math.abs(x) > 0.48) {
        const side = x < 0 ? -1 : 1;
        const upper = y > 3.28;
        const girth = upper ? 1.22 : 1.16;
        x = side * (0.48 + (Math.abs(x) - 0.48) * girth);
        z *= girth;
        y += upper ? 0.012 : 0.004;
      }
    } else if (kind === 'Shirt') {
      if (y > 3.62 && Math.hypot(x, z - 0.01) < 0.42) {
        const r = Math.hypot(x, z - 0.01);
        if (r > 0.02) {
          const target = 0.214;
          const s = Math.min(1.12, Math.max(0.98, target / r));
          x *= s;
          z = 0.01 + (z - 0.01) * s;
        }
        y += 0.012;
      } else if (Math.abs(x) > 0.34 && y > 3.18) {
        const side = x < 0 ? -1 : 1;
        const cy = 3.80;
        const cz = -0.03;
        y = cy + (y - cy) * 1.16;
        z = cz + (z - cz) * 1.22;
        x = side * (Math.abs(x) + (Math.abs(x) > 0.78 ? 0.12 : 0.09));
        if (Math.abs(x) > 0.86) y -= 0.02;
      } else if (y > 3.28) {
        x *= 1.18;
        z *= 1.16;
      } else if (y < 2.78) {
        x *= 0.92;
        z *= 0.98;
        y -= 0.02;
      } else {
        x *= 1.08;
        z *= 1.08;
      }
    } else if (kind === 'Pants') {
      x *= 0.97;
      z *= 0.99;
      if (y < 2.22) {
        x *= 1.02;
        z *= 1.01;
        y -= 0.012;
      }
    } else if (kind === 'Socks') {
      x *= 1.28;
      z *= 1.36;
      y = 0.08 + (y - 0.08) * 1.22;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.computeVertexNormals();
}

function roundCranium(geometry, hairGeo) {
  const pos = geometry.attributes.position;
  const hair = hairGeo?.attributes.position;
  if (!pos) return;
  // Raise the flat crown and occiput until they sit just under the authored
  // hair cap. The face plane stays untouched.
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    if (y < 4.30 || Math.abs(x) > 0.34) continue;
    if (z > 0.13 && y < 4.52) continue;
    let capY = 0;
    if (hair) {
      for (let h = 0; h < hair.count; h++) {
        if (Math.hypot(hair.getX(h) - x, hair.getZ(h) - z) < 0.055) {
          capY = Math.max(capY, hair.getY(h));
        }
      }
    }
    const target = capY > 0 ? capY - 0.016 : 4.50 + 0.28 * Math.max(0, 1 - Math.hypot(x, z + 0.04) / 0.30);
    if (y < target) {
      const weight = THREE.MathUtils.clamp((y - 4.30) / 0.16, 0.55, 1);
      y += (target - y) * weight;
    }
    if (capY > 0 && y > capY - 0.012) y = capY - 0.012;
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}

function collapseBrokenHead(geometry) {
  const pos = geometry.attributes.position;
  if (!pos) return;
  // The authored skull is an open shell. Fold those vertices into the neck
  // so a closed replacement head can sit on the Head bone with no holes.
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    if (y > 4.00 && Math.abs(x) < 0.48) pos.setXYZ(i, 0, 4.06, 0.02);
  }
  pos.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

function headMetrics(skinGeo) {
  const skin = skinGeo.attributes.position;
  let n = 0;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  let maxY = -Infinity;
  let maxR = 0;
  for (let i = 0; i < skin.count; i++) {
    const x = skin.getX(i);
    const y = skin.getY(i);
    const z = skin.getZ(i);
    if (y < 4.06 || Math.abs(x) > 0.5) continue;
    n += 1;
    cx += x;
    cy += y;
    cz += z;
    maxY = Math.max(maxY, y);
    maxR = Math.max(maxR, Math.hypot(x, z - 0.02));
  }
  if (!n) return null;
  return { cx: cx / n, cy: cy / n, cz: cz / n, maxY, maxR, n };
}

function hairlineY(x, z) {
  const ax = Math.abs(x);
  if (z > 0.05 && ax < 0.17) return 4.548;
  if (ax > 0.12) return 4.332;
  if (z < -0.02) return 4.308;
  return 4.39;
}

function seatHairOnScalp(hairGeo, skinGeo) {
  const hair = hairGeo.attributes.position;
  const skin = skinGeo.attributes.position;
  if (!hair || !skin) return;
  const head = [];
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let i = 0; i < skin.count; i++) {
    const x = skin.getX(i);
    const y = skin.getY(i);
    const z = skin.getZ(i);
    if (y < 4.08 || Math.abs(x) > 0.5) continue;
    head.push(x, y, z);
    cx += x;
    cy += y;
    cz += z;
  }
  const n = head.length / 3;
  if (!n) return;
  cx /= n;
  cy /= n;
  cz /= n;
  const offset = 0.012;
  for (let i = 0; i < hair.count; i++) {
    const x = hair.getX(i);
    const y = hair.getY(i);
    const z = hair.getZ(i);
    let best = 0;
    let bestD = Infinity;
    for (let h = 0; h < head.length; h += 3) {
      const d = (x - head[h]) ** 2 + (y - head[h + 1]) ** 2 + (z - head[h + 2]) ** 2;
      if (d < bestD) {
        bestD = d;
        best = h;
      }
    }
    let ox = head[best] - cx;
    let oy = head[best + 1] - cy;
    let oz = head[best + 2] - cz;
    const len = Math.hypot(ox, oy, oz) || 1;
    hair.setXYZ(i, head[best] + (ox / len) * offset, head[best + 1] + (oy / len) * offset, head[best + 2] + (oz / len) * offset);
  }
  hair.needsUpdate = true;
  hairGeo.computeBoundingBox();
  hairGeo.computeBoundingSphere();
  hairGeo.computeVertexNormals();
  skinGeo.computeVertexNormals();
}

function buildHairShell(skinGeo) {
  const src = skinGeo.index ? skinGeo.toNonIndexed() : skinGeo;
  const pos = src.attributes.position;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  let n = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y < 4.10 || Math.abs(x) > 0.42) continue;
    cx += x;
    cy += y;
    cz += z;
    n += 1;
  }
  if (!n) return null;
  cx /= n;
  cy /= n;
  cz /= n;
  const out = [];
  for (let i = 0; i < pos.count; i += 3) {
    const tri = [];
    let keep = true;
    for (let k = 0; k < 3; k++) {
      const x = pos.getX(i + k);
      const y = pos.getY(i + k);
      const z = pos.getZ(i + k);
      if (y < hairlineY(x, z) || y < 4.28 || Math.abs(x) > 0.36 || y > 4.86) keep = false;
      if (z > 0.16 && y < 4.56) keep = false;
      tri.push(x, y, z);
    }
    if (!keep) continue;
    const edge = (a, b) => Math.hypot(tri[a * 3] - tri[b * 3], tri[a * 3 + 1] - tri[b * 3 + 1], tri[a * 3 + 2] - tri[b * 3 + 2]);
    if (edge(0, 1) > 0.085 || edge(1, 2) > 0.085 || edge(2, 0) > 0.085) continue;
    for (let k = 0; k < 3; k++) {
      const x = tri[k * 3];
      const y = tri[k * 3 + 1];
      const z = tri[k * 3 + 2];
      let dx = x - cx;
      let dy = y - cy;
      let dz = z - cz;
      const len = Math.hypot(dx, dy, dz) || 1;
      const lift = y > 4.62 ? 0.020 : 0.014;
      out.push(x + (dx / len) * lift, y + (dy / len) * lift + (y > 4.64 ? 0.006 : 0), z + (dz / len) * lift);
    }
  }
  if (out.length < 9) return null;
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  shell.computeVertexNormals();
  unwrapHair(shell);
  return shell;
}

function copySkinWeights(targetGeo, skinGeo) {
  const src = skinGeo.index ? skinGeo.toNonIndexed() : skinGeo;
  const sp = src.attributes.position;
  const si = src.attributes.skinIndex;
  const sw = src.attributes.skinWeight;
  const tp = targetGeo.attributes.position;
  if (!si || !sw || !tp) return false;
  const index = new Uint16Array(tp.count * 4);
  const weight = new Float32Array(tp.count * 4);
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i);
    const y = tp.getY(i);
    const z = tp.getZ(i);
    let best = 0;
    let bestD = Infinity;
    for (let s = 0; s < sp.count; s++) {
      const d = (x - sp.getX(s)) ** 2 + (y - sp.getY(s)) ** 2 + (z - sp.getZ(s)) ** 2;
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    index[i * 4] = si.getX(best);
    index[i * 4 + 1] = si.getY(best);
    index[i * 4 + 2] = si.getZ(best);
    index[i * 4 + 3] = si.getW(best);
    weight[i * 4] = sw.getX(best);
    weight[i * 4 + 1] = sw.getY(best);
    weight[i * 4 + 2] = sw.getZ(best);
    weight[i * 4 + 3] = sw.getW(best);
  }
  targetGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
  targetGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
  return true;
}

function smoothHeadNormals(geometry) {
  geometry.computeVertexNormals();
  const pos = geometry.attributes.position;
  const nrm = geometry.attributes.normal;
  if (!pos || !nrm) return;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 4.02 || Math.abs(pos.getX(i)) > 0.34) continue;
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let nx = nrm.getX(i);
    let ny = nrm.getY(i);
    let nz = nrm.getZ(i);
    const cx = x;
    const cy = y - 4.38;
    const cz = z - 0.02;
    const cl = Math.hypot(cx, cy, cz) || 1;
    nx = nx * 0.35 + (cx / cl) * 0.65;
    ny = ny * 0.35 + (cy / cl) * 0.65;
    nz = nz * 0.35 + (cz / cl) * 0.65;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nrm.setXYZ(i, nx / nl, ny / nl, nz / nl);
  }
  nrm.needsUpdate = true;
}

function sealNeckAndShoulders(skinGeo, shirtGeo) {
  const skin = skinGeo.attributes.position;
  if (skin) {
    for (let i = 0; i < skin.count; i++) {
      let x = skin.getX(i);
      let y = skin.getY(i);
      let z = skin.getZ(i);
      const r = Math.hypot(x, z - 0.02);
      if (y > 3.66 && y < 4.18 && r < 0.28 && Math.abs(x) < 0.30) {
        const target = 0.180;
        if (r > 0.02) {
          const s = Math.max(1, target / r);
          x *= s;
          z = 0.02 + (z - 0.02) * s;
        }
        if (y < 3.94) y -= 0.07;
        skin.setXYZ(i, x, y, z);
      }
    }
    skin.needsUpdate = true;
    skinGeo.computeVertexNormals();
  }
  const shirt = shirtGeo?.attributes.position;
  if (shirt) {
    for (let i = 0; i < shirt.count; i++) {
      let x = shirt.getX(i);
      let y = shirt.getY(i);
      let z = shirt.getZ(i);
      const r = Math.hypot(x, z - 0.01);
      if (y > 3.60 && r < 0.42 && Math.abs(x) < 0.40) {
        const target = y > 3.94 ? 0.172 : 0.188;
        if (r > 0.015) {
          const s = target / r;
          x *= s;
          z = 0.01 + (z - 0.01) * s;
        }
        if (y > 3.88) y = Math.min(4.18, y + 0.06);
        if (z > 0.02 && y > 3.92) {
          y = Math.min(4.20, y + 0.05);
          const rr = Math.hypot(x, z - 0.02);
          if (rr > 0.162) {
            const s = 0.162 / rr;
            x *= s;
            z = 0.02 + (z - 0.02) * s;
          }
        }
        shirt.setXYZ(i, x, y, z);
      } else if (y > 3.28 && Math.abs(x) > 0.36) {
        const side = x < 0 ? -1 : 1;
        const cy = 3.78;
        const cz = -0.03;
        const dy = y - cy;
        const dz = z - cz;
        const sleeveR = Math.hypot(dy, dz);
        if (sleeveR > 0.01 && sleeveR < 0.22) {
          const s = Math.max(1, 0.168 / sleeveR);
          y = cy + dy * s;
          z = cz + dz * s;
        }
        if (Math.abs(x) > 0.78) x = side * (Math.abs(x) + 0.012);
        shirt.setXYZ(i, x, y, z);
      }
    }
    shirt.needsUpdate = true;
    shirtGeo.computeVertexNormals();
  }
}

function seatAuthoredHair(hairGeo) {
  const hair = hairGeo?.attributes.position;
  if (!hair) return;
  for (let i = 0; i < hair.count; i++) {
    const x = hair.getX(i);
    const y = hair.getY(i);
    const z = hair.getZ(i);
    hair.setXYZ(i, x * 1.012, y - 0.012, z * 1.01 - 0.004);
  }
  hair.needsUpdate = true;
  hairGeo.computeBoundingBox();
  hairGeo.computeBoundingSphere();
  hairGeo.computeVertexNormals();
}

function sculptHands(geometry) {
  const pos = geometry.attributes.position;
  if (!pos) return;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const ax = Math.abs(x);
    if (ax < 1.78) continue;
    const side = x < 0 ? -1 : 1;
    const palmX = side * 1.96;
    const palmY = 3.806;
    const palmZ = -0.072;
    const blend = THREE.MathUtils.clamp((ax - 1.78) / 0.18, 0, 1);
    const compact = 1 - blend * 0.42;
    y = palmY + (y - palmY) * compact;
    z = palmZ + (z - palmZ) * (1 - blend * 0.38);
    x = palmX + (x - palmX) * (1 - blend * 0.46);
    if (ax > 2.02) {
      const finger = THREE.MathUtils.clamp((ax - 2.02) / 0.42, 0, 1);
      x = palmX + (x - palmX) * (1 - finger * 0.38);
      y = palmY + (y - palmY) * (1 - finger * 0.22);
      z = palmZ + (z - palmZ) * (1 - finger * 0.18);
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.computeVertexNormals();
}

function prepareAthlete(gltf) {
  let hairGeo = null;
  gltf.scene.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const name = mat?.name || '';
    if (name === 'Eyes') shrinkEyeSpheres(obj.geometry);
    else ensureCylindricalUVs(obj.geometry);
    if (name === 'Eyes') return;
    sculptAthleteMesh(obj.geometry, name);
    if (name === 'Skin') {
      sculptHands(obj.geometry);
      obj.geometry = hideSkinnedLowerLegs(obj.geometry);
    }
    if (name === 'Hair') hairGeo = obj.geometry;
  });
  revealAthleteBoots(gltf.scene);
  rigidifyAthleteBoots(gltf.scene);
  gltf.scene.traverse((obj) => {
    if (!obj.isMesh) return;
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if ((mat?.name || '') === 'Socks' || obj.name === 'BootL' || obj.name === 'BootR' || obj.name === 'Boots') {
      obj.visible = false;
    }
  });
  if (hairGeo) seatAuthoredHair(hairGeo);
  gltf.userData.hairShell = null;
  gltf.scene.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const name = mat?.name || '';
    if (name === 'Shirt') unwrapShirt(obj.geometry);
    else if (name === 'Pants') unwrapShorts(obj.geometry);
    else if (name === 'Skin') unwrapSkin(obj.geometry);
    else if (name === 'Hair') unwrapHair(obj.geometry);
  });
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((obj) => {
    if (obj.isSkinnedMesh && obj.skeleton) obj.skeleton.update();
  });
  const box = new THREE.Box3().setFromObject(gltf.scene);
  athleteHeight = Math.max(0.1, box.max.y - box.min.y);
}

export function preloadAthletes() {
  if (athleteGltf) return Promise.resolve(athleteGltf);
  if (!loading) {
    loading = new GLTFLoader().loadAsync('./models/athlete.glb').then((gltf) => {
      prepareAthlete(gltf);
      athleteGltf = gltf;
      return gltf;
    });
  }
  return loading;
}

function fabricGrain(g, w, h, alpha = 0.08) {
  for (let y = 0; y < h; y += 2) {
    g.fillStyle = `rgba(255,255,255,${alpha * (y % 4 === 0 ? 1 : 0.35)})`;
    g.fillRect(0, y, w, 1);
  }
  for (let x = 0; x < w; x += 3) {
    g.fillStyle = `rgba(0,0,0,${alpha * 0.55})`;
    g.fillRect(x, 0, 1, h);
  }
}

function shirtTexture(kit, number) {
  const shirt = cssColor(kit.shirt);
  const trim = cssColor(kit.trim || '#f8fafc');
  const pattern = cssColor(kit.patternColor || kit.trim || '#f8fafc');
  const collar = cssColor(kit.collar || kit.trim || '#f8fafc');
  const sleeve = cssColor(kit.sleeve || kit.trim || '#f8fafc');
  const cuff = cssColor(kit.cuff || kit.sleeve || kit.trim || '#f8fafc');
  const shoulder = cssColor(kit.shoulder || '');
  return canvasTexture((g, w, h) => {
    g.fillStyle = shirt;
    g.fillRect(0, 0, w, h);
    if (kit.pattern === 'stripes') {
      const stripe = w / 10;
      for (let i = 0; i < 10; i++) {
        g.fillStyle = i % 2 === 0 ? shirt : pattern;
        g.fillRect(i * stripe, 0, stripe + 0.5, h);
      }
    } else if (kit.pattern === 'hoops') {
      const band = h / 10;
      for (let i = 0; i < 10; i++) {
        g.fillStyle = i % 2 === 0 ? shirt : pattern;
        g.fillRect(0, i * band, w, band + 0.5);
      }
    } else if (kit.pattern === 'band' && Array.isArray(kit.band)) {
      const top = h * 0.34;
      const bandH = h * 0.055;
      kit.band.forEach((color, i) => {
        g.fillStyle = cssColor(color);
        g.fillRect(0, top + i * bandH, w, bandH + 0.4);
      });
    } else if (kit.pattern === 'chequered') {
      const cols = 6;
      const rows = 6;
      const cw = w / cols;
      const ch = h / rows;
      for (let iy = 0; iy < rows; iy++) {
        for (let ix = 0; ix < cols; ix++) {
          g.fillStyle = (ix + iy) % 2 === 0 ? shirt : pattern;
          g.fillRect(ix * cw, iy * ch, cw + 0.8, ch + 0.8);
        }
      }
    } else if (kit.pattern === 'panels') {
      g.fillStyle = pattern;
      g.fillRect(0, 0, w * 0.16, h);
      g.fillRect(w * 0.84, 0, w * 0.16, h);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(w * 0.155, 0, 3, h);
      g.fillRect(w * 0.84, 0, 3, h);
    }
    const panels = [
      [w * 0.08, h * 0.08, w * 0.4, h * 0.84],
      [w * 0.52, h * 0.08, w * 0.4, h * 0.84],
    ];
    for (const [x, y, pw, ph] of panels) {
      fabricGrain(g, w, h, 0.05);
      const shade = g.createLinearGradient(x, 0, x + pw, 0);
      shade.addColorStop(0, 'rgba(0,0,0,0.22)');
      shade.addColorStop(0.5, 'rgba(255,255,255,0.1)');
      shade.addColorStop(1, 'rgba(0,0,0,0.22)');
      g.fillStyle = shade;
      g.fillRect(x, y, pw, ph);
      g.fillStyle = collar;
      g.fillRect(x, y, pw, ph * 0.07);
      g.fillStyle = trim;
      g.fillRect(x, y + ph * 0.90, pw, ph * 0.10);
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(x, y + ph * 0.07, pw, 4);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fillRect(x + pw * 0.18, y + ph * 0.16, pw * 0.10, ph * 0.62);
      g.strokeStyle = 'rgba(0,0,0,0.16)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x + pw * 0.22, y + ph * 0.22);
      g.quadraticCurveTo(x + pw * 0.48, y + ph * 0.34, x + pw * 0.30, y + ph * 0.58);
      g.moveTo(x + pw * 0.62, y + ph * 0.28);
      g.quadraticCurveTo(x + pw * 0.54, y + ph * 0.46, x + pw * 0.70, y + ph * 0.70);
      g.stroke();
      g.fillStyle = 'rgba(0,0,0,0.12)';
      g.fillRect(x, y + ph * 0.88, pw, ph * 0.04);
      if (kit.shoulder) {
        g.fillStyle = shoulder;
        g.fillRect(x, y + ph * 0.07, pw, ph * 0.08);
      } else {
        g.fillStyle = trim;
        g.fillRect(x, y + ph * 0.075, pw, ph * 0.035);
      }
    }
    g.fillStyle = trim;
    g.beginPath();
    g.moveTo(w * 0.26, h * 0.30);
    g.lineTo(w * 0.30, h * 0.38);
    g.lineTo(w * 0.22, h * 0.38);
    g.closePath();
    g.fill();
    g.fillStyle = shirt;
    g.beginPath();
    g.arc(w * 0.26, h * 0.345, 7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = collar;
    g.beginPath();
    g.moveTo(w * 0.22, h * 0.08);
    g.lineTo(w * 0.28, h * 0.2);
    g.lineTo(w * 0.34, h * 0.08);
    g.closePath();
    g.fill();
    g.fillStyle = shirt;
    g.beginPath();
    g.moveTo(w * 0.245, h * 0.08);
    g.lineTo(w * 0.28, h * 0.155);
    g.lineTo(w * 0.315, h * 0.08);
    g.closePath();
    g.fill();
    g.fillStyle = sleeve;
    g.fillRect(w * 0.04, h * 0.22, w * 0.16, h * 0.07);
    g.fillRect(w * 0.8, h * 0.22, w * 0.16, h * 0.07);
    g.fillStyle = cuff;
    g.fillRect(w * 0.04, h * 0.275, w * 0.16, h * 0.028);
    g.fillRect(w * 0.8, h * 0.275, w * 0.16, h * 0.028);
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.fillRect(w * 0.04, h * 0.30, w * 0.16, 3);
    g.fillRect(w * 0.8, h * 0.30, w * 0.16, 3);
    g.fillStyle = collar;
    g.beginPath();
    g.arc(w * 0.18, h * 0.28, 11, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shirt;
    g.beginPath();
    g.arc(w * 0.18, h * 0.28, 6, 0, Math.PI * 2);
    g.fill();
    const ink = luminance(shirt) > 0.55 || kit.pattern === 'stripes' || kit.pattern === 'chequered' ? '#1f2937' : '#f8fafc';
    g.lineJoin = 'round';
    g.miterLimit = 2;
    g.font = 'bold 132px Arial Black, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 16;
    g.strokeStyle = luminance(ink) > 0.5 ? 'rgba(15,23,42,0.92)' : 'rgba(248,250,252,0.95)';
    g.strokeText(String(number), w * 0.72, h * 0.52);
    g.fillStyle = ink;
    g.fillText(String(number), w * 0.72, h * 0.52);
    if (kit.pattern === 'stripes' || kit.pattern === 'chequered') {
      g.fillStyle = 'rgba(248,250,252,0.9)';
      g.fillRect(w * 0.62, h * 0.34, w * 0.2, h * 0.36);
      g.strokeStyle = 'rgba(15,23,42,0.9)';
      g.strokeText(String(number), w * 0.72, h * 0.52);
      g.fillStyle = '#1f2937';
      g.fillText(String(number), w * 0.72, h * 0.52);
    }
  }, 512, 512);
}

function shortsTexture(kit, number = 0) {
  const shorts = cssColor(kit.shorts);
  const trim = cssColor(kit.trim || '#f8fafc');
  return cachedTexture(`shorts-v61:${shorts}:${trim}:${number}`, (g, w, h) => {
    g.fillStyle = shorts;
    g.fillRect(0, 0, w, h);
    fabricGrain(g, w, h, 0.09);
    const sideShade = g.createLinearGradient(0, 0, w, 0);
    sideShade.addColorStop(0, 'rgba(0,0,0,0.26)');
    sideShade.addColorStop(0.22, 'rgba(255,255,255,0.10)');
    sideShade.addColorStop(0.5, 'rgba(0,0,0,0.08)');
    sideShade.addColorStop(0.78, 'rgba(255,255,255,0.08)');
    sideShade.addColorStop(1, 'rgba(0,0,0,0.26)');
    g.fillStyle = sideShade;
    g.fillRect(0, 0, w, h);
    g.fillStyle = trim;
    g.fillRect(w * 0.06, h * 0.1, w * 0.05, h * 0.78);
    g.fillRect(w * 0.89, h * 0.1, w * 0.05, h * 0.78);
    g.fillRect(0, h * 0.84, w, h * 0.10);
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.fillRect(0, h * 0.84, w, h * 0.018);
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.fillRect(0, h * 0.93, w, h * 0.07);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(0, 0, w, h * 0.1);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(w * 0.2, h * 0.18, w * 0.12, h * 0.62);
    g.strokeStyle = 'rgba(0,0,0,0.20)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(w * 0.18, h * 0.22);
    g.quadraticCurveTo(w * 0.28, h * 0.48, w * 0.20, h * 0.78);
    g.moveTo(w * 0.78, h * 0.22);
    g.quadraticCurveTo(w * 0.70, h * 0.50, w * 0.80, h * 0.78);
    g.stroke();
    g.fillStyle = 'rgba(0,0,0,0.14)';
    g.fillRect(0, h * 0.82, w, h * 0.05);
    if (number) {
      const ink = luminance(shorts) > 0.55 ? '#1f2937' : '#f8fafc';
      g.save();
      g.translate(w * 0.845, h * 0.50);
      g.scale(-1, 1);
      g.font = 'bold 28px Arial Black, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 4;
      g.strokeStyle = luminance(ink) > 0.5 ? 'rgba(15,23,42,0.88)' : 'rgba(248,250,252,0.92)';
      g.strokeText(String(number), 0, 0);
      g.fillStyle = ink;
      g.fillText(String(number), 0, 0);
      g.restore();
    }
  }, 256, 256);
}

function socksTexture(kit) {
  const socks = cssColor(kit.socks);
  const trim = cssColor(kit.trim || '#f8fafc');
  return cachedTexture(`socks:${socks}:${trim}`, (g, w, h) => {
    g.fillStyle = socks;
    g.fillRect(0, 0, w, h);
    fabricGrain(g, w, h, 0.08);
    g.fillStyle = trim;
    g.fillRect(0, h * 0.58, w, h * 0.10);
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(0, h * 0.68, w, h * 0.04);
    g.fillStyle = '#141414';
    g.fillRect(0, 0, w, h * 0.34);
    g.fillStyle = '#2a2a2a';
    g.fillRect(0, h * 0.22, w, h * 0.08);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(0, h * 0.16, w, 3);
  }, 128, 128);
}

function hexToRgb(hex) {
  const n = String(cssColor(hex)).replace('#', '');
  return {
    r: parseInt(n.slice(0, 2), 16),
    g: parseInt(n.slice(2, 4), 16),
    b: parseInt(n.slice(4, 6), 16),
  };
}

function skinTexture(skin, kit) {
  const tone = hexToRgb(skin);
  const socks = cssColor(kit.socks);
  const trim = cssColor(kit.trim || '#f8fafc');
  return canvasTexture((g, w, h) => {
    g.fillStyle = `rgb(${tone.r},${tone.g},${tone.b})`;
    g.fillRect(0, 0, w, h);
    g.fillStyle = socks;
    g.fillRect(w * 0.1, h * 0.84, w * 0.32, h * 0.14);
    g.fillStyle = trim;
    g.fillRect(w * 0.1, h * 0.845, w * 0.32, h * 0.02);
    const shade = (amount, alpha = 0.55) => `rgba(${Math.max(0, tone.r - amount)},${Math.max(0, tone.g - amount)},${Math.max(0, tone.b - amount)},${alpha})`;
    const lift = (amount, alpha = 0.4) => `rgba(${Math.min(255, tone.r + amount)},${Math.min(255, tone.g + amount * 0.82)},${Math.min(255, tone.b + amount * 0.62)},${alpha})`;

    g.fillStyle = shade(34, 0.42);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.5, w * 0.205, h * 0.318, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = `rgb(${tone.r},${tone.g},${tone.b})`;
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.468, w * 0.172, h * 0.272, 0, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = shade(22, 0.38);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.62, w * 0.13, h * 0.09, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(30, 0.34);
    g.beginPath();
    g.ellipse(w * 0.392, h * 0.5, w * 0.055, h * 0.07, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.608, h * 0.5, w * 0.055, h * 0.07, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = lift(18, 0.28);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.3, w * 0.09, h * 0.045, 0, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = shade(46, 0.5);
    g.beginPath();
    g.ellipse(w * 0.392, h * 0.338, 16, 8, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.608, h * 0.338, 16, 8, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f4efe6';
    g.beginPath();
    g.ellipse(w * 0.392, h * 0.342, 16, 9.2, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.608, h * 0.342, 16, 9.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#4a3424';
    g.beginPath();
    g.arc(w * 0.392, h * 0.346, 6.4, 0, Math.PI * 2);
    g.arc(w * 0.608, h * 0.346, 6.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#16110d';
    g.beginPath();
    g.arc(w * 0.392, h * 0.346, 3.1, 0, Math.PI * 2);
    g.arc(w * 0.608, h * 0.346, 3.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.78)';
    g.beginPath();
    g.arc(w * 0.385, h * 0.336, 1.5, 0, Math.PI * 2);
    g.arc(w * 0.601, h * 0.336, 1.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(20,14,10,0.28)';
    g.beginPath();
    g.ellipse(w * 0.392, h * 0.352, 14, 3.2, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.608, h * 0.352, 14, 3.2, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#1a120c';
    g.lineWidth = 2.8;
    g.beginPath();
    g.moveTo(w * 0.338, h * 0.326);
    g.quadraticCurveTo(w * 0.392, h * 0.312, w * 0.446, h * 0.328);
    g.moveTo(w * 0.554, h * 0.328);
    g.quadraticCurveTo(w * 0.608, h * 0.312, w * 0.662, h * 0.326);
    g.stroke();
    g.strokeStyle = '#24180f';
    g.lineWidth = 4.2;
    g.beginPath();
    g.moveTo(w * 0.318, h * 0.288);
    g.quadraticCurveTo(w * 0.392, h * 0.258, w * 0.466, h * 0.290);
    g.moveTo(w * 0.534, h * 0.290);
    g.quadraticCurveTo(w * 0.608, h * 0.258, w * 0.682, h * 0.288);
    g.stroke();

    g.fillStyle = lift(22, 0.34);
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.355);
    g.lineTo(w * 0.486, h * 0.5);
    g.lineTo(w * 0.514, h * 0.5);
    g.closePath();
    g.fill();
    g.fillStyle = shade(42, 0.55);
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.36);
    g.lineTo(w * 0.468, h * 0.508);
    g.lineTo(w * 0.486, h * 0.512);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.36);
    g.lineTo(w * 0.532, h * 0.508);
    g.lineTo(w * 0.514, h * 0.512);
    g.closePath();
    g.fill();
    g.fillStyle = shade(58, 0.7);
    g.beginPath();
    g.ellipse(w * 0.476, h * 0.548, 4.4, 2.8, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.524, h * 0.548, 4.4, 2.8, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(28, 0.4);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.538, 11, 5.2, 0, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = shade(50, 0.55);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.578, 20, 6.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = `rgb(${Math.min(255, tone.r + 10)},${Math.max(0, tone.g - 16)},${Math.max(0, tone.b - 18)})`;
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.576, 16, 3.2, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = shade(62, 0.7);
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(w * 0.456, h * 0.578);
    g.quadraticCurveTo(w * 0.5, h * 0.586, w * 0.544, h * 0.578);
    g.stroke();

    g.fillStyle = shade(26, 0.4);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.705, w * 0.12, h * 0.048, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(18, 0.28);
    g.fillRect(w * 0.38, h * 0.74, w * 0.24, h * 0.05);

    g.fillStyle = shade(28, 0.5);
    g.beginPath();
    g.ellipse(w * 0.318, h * 0.47, 10, 17, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.682, h * 0.47, 10, 17, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(42, 0.55);
    g.beginPath();
    g.ellipse(w * 0.314, h * 0.47, 4.4, 8.4, 0, 0, Math.PI * 2);
    g.ellipse(w * 0.686, h * 0.47, 4.4, 8.4, 0, 0, Math.PI * 2);
    g.fill();
  }, 512, 512);
}

function hairTexture(color) {
  const tone = hexToRgb(color);
  return canvasTexture((g, w, h) => {
    g.fillStyle = `rgb(${Math.max(0, tone.r - 6)},${Math.max(0, tone.g - 6)},${Math.max(0, tone.b - 4)})`;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.fillRect(0, h * 0.72, w, h * 0.28);
    for (let i = 0; i < 640; i++) {
      const x = hash(i * 3.7) * w;
      const y0 = hash(i * 1.9) * h * 0.42;
      const lift = 8 + (i % 7) * 4;
      g.strokeStyle = `rgba(${Math.min(255, tone.r + lift)},${Math.min(255, tone.g + lift * 0.7)},${Math.min(255, tone.b + lift * 0.4)},0.38)`;
      g.lineWidth = 0.7 + (i % 3) * 0.22;
      g.beginPath();
      g.moveTo(x, y0);
      g.quadraticCurveTo(x + 5 - (i % 6), y0 + h * 0.26, x - 2 + (i % 5), Math.min(h * 0.78, y0 + h * 0.58));
      g.stroke();
    }
    const fade = g.createLinearGradient(0, h * 0.62, 0, h);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(0.55, 'rgba(0,0,0,0.28)');
    fade.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = fade;
    g.fillRect(0, h * 0.62, w, h * 0.38);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(0, 0, w * 0.08, h);
    g.fillRect(w * 0.92, 0, w * 0.08, h);
    g.fillStyle = 'rgba(255,255,255,0.07)';
    g.fillRect(w * 0.28, 0, w * 0.14, h * 0.36);
  }, 256, 256);
}

function eyeTexture() {
  return canvasTexture((g, w, h) => {
    g.fillStyle = '#f3efe6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#3b2a1c';
    g.beginPath();
    g.arc(w * 0.5, h * 0.52, w * 0.22, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#120e0a';
    g.beginPath();
    g.arc(w * 0.5, h * 0.52, w * 0.1, 0, Math.PI * 2);
    g.fill();
  }, 64, 64);
}

function applyBroadcastRim(material, amount = 0.20) {
  if (!material) return material;
  material.userData = material.userData || {};
  if (material.userData.rimApplied) return material;
  material.userData.rimApplied = true;
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    if (typeof prev === 'function') prev(shader);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `{
        vec3 rimN = normalize(normal);
        vec3 rimV = normalize(vViewPosition);
        float rim = pow(1.0 - saturate(dot(rimN, rimV)), 2.05);
        gl_FragColor.rgb += vec3(1.0, 0.90, 0.68) * rim * ${amount.toFixed(3)};
      }
      #include <dithering_fragment>`,
    );
  };
  material.customProgramCacheKey = () => `pes-rim-${amount}`;
  material.needsUpdate = true;
  return material;
}

function clothMaterial(map, color) {
  return applyBroadcastRim(new THREE.MeshStandardMaterial({
    color: map ? 0xffffff : color,
    map: map || null,
    roughness: 0.44,
    metalness: 0.07,
    side: THREE.DoubleSide,
    flatShading: false,
  }), 0.34);
}

function skinMaterial(color, map = null) {
  return applyBroadcastRim(new THREE.MeshStandardMaterial({
    color: map ? 0xffffff : color,
    map: map || null,
    roughness: 0.56,
    metalness: 0.04,
    side: THREE.DoubleSide,
    flatShading: false,
  }), 0.12);
}

function markSmooth(mesh) {
  if (!mesh) return mesh;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = true;
  if (mesh.geometry && !mesh.geometry.userData?.smoothed) {
    mesh.geometry.computeVertexNormals();
    mesh.geometry.userData = mesh.geometry.userData || {};
    mesh.geometry.userData.smoothed = true;
  }
  if (mesh.material) mesh.material.flatShading = false;
  return mesh;
}

function athleticTorsoGeometry() {
  // Multi-ring V-taper: broad deltoid shelf, athletic chest, clean waist,
  // hem tucked into the shorts. Flattened front-to-back like a ribcage.
  const rings = [
    { y: -1.12, rx: 0.350, rz: 0.254 },
    { y: -0.96, rx: 0.348, rz: 0.252 },
    { y: -0.78, rx: 0.342, rz: 0.248 },
    { y: -0.56, rx: 0.328, rz: 0.238 },
    { y: -0.32, rx: 0.292, rz: 0.216 },
    { y: -0.08, rx: 0.262, rz: 0.204 },
    { y: 0.18, rx: 0.304, rz: 0.224 },
    { y: 0.42, rx: 0.352, rz: 0.246 },
    { y: 0.64, rx: 0.398, rz: 0.252 },
    { y: 0.82, rx: 0.442, rz: 0.246 },
    { y: 0.96, rx: 0.462, rz: 0.234 },
    { y: 1.08, rx: 0.392, rz: 0.214 },
    { y: 1.18, rx: 0.278, rz: 0.190 },
  ];
  const segs = 22;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const chestBand = ring.y > 0.42 && ring.y < 0.92;
    const shoulderBand = ring.y > 0.88 && ring.y < 1.14;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const a = t * Math.PI * 2;
      const front = Math.max(0, Math.cos(a));
      const pec = chestBand ? front * 0.022 : 0;
      const delt = shoulderBand ? Math.abs(Math.sin(a)) * 0.028 : 0;
      const x = Math.sin(a) * (ring.rx + delt);
      const z = Math.cos(a) * ring.rz + pec;
      positions.push(x, ring.y, z);
      uvs.push((Math.atan2(x, z) / (Math.PI * 2) + 1) % 1, r / (rings.length - 1));
    }
  }
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * (segs + 1) + s;
      const b = a + segs + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.userData.athleticTorso = true;
  return geo;
}

function ovalHeadGeometry() {
  const geo = new THREE.SphereGeometry(0.248, 20, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    x *= 0.88;
    y *= 1.18;
    z *= 0.98;
    if (y < 0.02) {
      const t = Math.min(1, (0.02 - y) / 0.30);
      x *= 1 - t * 0.26;
      z *= 1 - t * 0.10;
      if (z > 0) z += t * 0.022;
      y -= t * 0.012;
    }
    if (z > 0.08 && y > -0.04 && y < 0.10) {
      z += 0.012 * Math.max(0, 1 - Math.abs(x) / 0.08);
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  geo.userData.ovalHead = true;
  return geo;
}

function hideAuthoredBody(model) {
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    const name = obj.material?.name || obj.name || '';
    if (name === 'Skin' || name === 'Shirt' || name === 'Pants' || name === 'Socks' || name === 'Eyes' || name === 'Hair' || name === 'Boots') {
      obj.visible = false;
    }
  });
}

function torsoKitTexture(kit, number, collarStyle = 'v', captain = false, armband = '#f0c14b') {
  const shirt = cssColor(kit.shirt);
  const trim = cssColor(kit.trim || '#f8fafc');
  const collar = cssColor(kit.collar || kit.trim || '#f8fafc');
  const pattern = cssColor(kit.patternColor || kit.trim || '#f8fafc');
  const band = cssColor(armband || kit.trim || '#f0c14b');
  const key = `torso-v61:${shirt}:${trim}:${collar}:${pattern}:${kit.pattern || ''}:${number}:${collarStyle}:${captain ? band : ''}`;
  return cachedTexture(key, (g, w, h) => {
    g.fillStyle = shirt;
    g.fillRect(0, 0, w, h);
    if (kit.pattern === 'stripes') {
      const stripe = w / 12;
      for (let i = 0; i < 12; i++) {
        g.fillStyle = i % 2 === 0 ? shirt : pattern;
        g.fillRect(i * stripe, 0, stripe + 0.5, h);
      }
    } else if (kit.pattern === 'hoops') {
      const band = h / 10;
      for (let i = 0; i < 10; i++) {
        g.fillStyle = i % 2 === 0 ? shirt : pattern;
        g.fillRect(0, i * band, w, band + 0.5);
      }
    }
    fabricGrain(g, w, h, 0.09);
    const shade = g.createLinearGradient(0, 0, w, 0);
    shade.addColorStop(0, 'rgba(0,0,0,0.30)');
    shade.addColorStop(0.18, 'rgba(255,255,255,0.12)');
    shade.addColorStop(0.42, 'rgba(0,0,0,0.10)');
    shade.addColorStop(0.58, 'rgba(255,255,255,0.08)');
    shade.addColorStop(0.82, 'rgba(0,0,0,0.16)');
    shade.addColorStop(1, 'rgba(0,0,0,0.32)');
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
    const chest = g.createLinearGradient(0, h * 0.14, 0, h * 0.70);
    chest.addColorStop(0, 'rgba(255,255,255,0.14)');
    chest.addColorStop(0.38, 'rgba(0,0,0,0.06)');
    chest.addColorStop(0.72, 'rgba(0,0,0,0.14)');
    chest.addColorStop(1, 'rgba(0,0,0,0.22)');
    g.fillStyle = chest;
    g.fillRect(0, h * 0.12, w, h * 0.62);
    g.strokeStyle = 'rgba(0,0,0,0.38)';
    g.lineWidth = 3.6;
    for (let i = 0; i < 9; i++) {
      const x = w * (0.06 + i * 0.11);
      g.beginPath();
      g.moveTo(x, h * 0.12);
      g.quadraticCurveTo(x + 14, h * 0.42, x - 12, h * 0.92);
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 1.8;
    for (let i = 0; i < 8; i++) {
      const x = w * (0.09 + i * 0.11);
      g.beginPath();
      g.moveTo(x, h * 0.16);
      g.quadraticCurveTo(x - 8, h * 0.46, x + 6, h * 0.88);
      g.stroke();
    }
    g.strokeStyle = 'rgba(0,0,0,0.18)';
    g.lineWidth = 2.0;
    g.beginPath();
    g.moveTo(w * 0.18, h * 0.28);
    g.quadraticCurveTo(w * 0.50, h * 0.36, w * 0.82, h * 0.28);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.10)';
    g.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      const x = w * (0.16 + i * 0.15);
      g.beginPath();
      g.moveTo(x, h * 0.20);
      g.quadraticCurveTo(x - 8, h * 0.48, x + 6, h * 0.82);
      g.stroke();
    }
    g.fillStyle = collar;
    g.fillRect(0, 0, w, h * 0.092);
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fillRect(0, 0, w, h * 0.016);
    g.fillStyle = 'rgba(0,0,0,0.34)';
    g.fillRect(0, h * 0.074, w, h * 0.026);
    g.strokeStyle = collar;
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(w * 0.08, h * 0.02);
    g.quadraticCurveTo(w * 0.25, h * 0.12, w * 0.42, h * 0.02);
    g.stroke();
    if (collarStyle === 'crew') {
      g.fillStyle = collar;
      g.beginPath();
      g.ellipse(w * 0.25, h * 0.028, w * 0.092, h * 0.048, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = shirt;
      g.beginPath();
      g.ellipse(w * 0.25, h * 0.034, w * 0.058, h * 0.028, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = collar;
      g.lineWidth = 7;
      g.beginPath();
      g.ellipse(w * 0.25, h * 0.030, w * 0.078, h * 0.038, 0, 0.12, Math.PI - 0.12);
      g.stroke();
    } else {
      g.fillStyle = collar;
      g.beginPath();
      g.moveTo(w * 0.16, 0);
      g.lineTo(w * 0.25, h * 0.18);
      g.lineTo(w * 0.34, 0);
      g.closePath();
      g.fill();
      g.fillStyle = shirt;
      g.beginPath();
      g.moveTo(w * 0.205, 0);
      g.lineTo(w * 0.25, h * 0.10);
      g.lineTo(w * 0.295, 0);
      g.closePath();
      g.fill();
    }
    g.fillStyle = trim;
    g.beginPath();
    g.moveTo(w * 0.22, h * 0.28);
    g.lineTo(w * 0.27, h * 0.36);
    g.lineTo(w * 0.17, h * 0.36);
    g.closePath();
    g.fill();
    g.fillStyle = shirt;
    g.beginPath();
    g.arc(w * 0.22, h * 0.325, 8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = trim;
    g.fillRect(0, h * 0.90, w, h * 0.10);
    const ink = luminance(shirt) > 0.55 || kit.pattern === 'stripes' ? '#1f2937' : '#f8fafc';
    g.font = 'bold 148px Arial Black, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 16;
    g.strokeStyle = luminance(ink) > 0.5 ? 'rgba(15,23,42,0.92)' : 'rgba(248,250,252,0.95)';
    g.strokeText(String(number), w * 0.75, h * 0.50);
    g.fillStyle = ink;
    g.fillText(String(number), w * 0.75, h * 0.50);
    if (captain) {
      const paintBand = (u0, u1) => {
        const x = w * u0;
        const bw = w * (u1 - u0);
        g.fillStyle = band;
        g.fillRect(x, h * 0.236, bw, h * 0.168);
        g.fillStyle = '#fff7d6';
        g.fillRect(x, h * 0.292, bw, h * 0.036);
        g.fillStyle = 'rgba(15,23,42,0.35)';
        g.fillRect(x, h * 0.396, bw, h * 0.012);
      };
      paintBand(0.418, 0.496);
      paintBand(0.504, 0.582);
    }
  }, 512, 512);
}

function attachSmoothFootballer(root, model, kit, index, opts = {}) {
  const appearance = lookFor(opts, index);
  const number = opts.number ?? ((index % 11) + 1);
  const collarStyle = opts.collarStyle || kit.collarStyle || ((Math.floor(index / 11) % 2) === 0 ? 'v' : 'crew');
  const shirtMap = torsoKitTexture(kit, number, collarStyle, !!opts.captain, opts.armband || kit.trim || '#f0c14b');
  const shortMap = shortsTexture(kit, number);
  const skinMap = headTexture(appearance.skin);
  const shirtMat = cachedMat(`shirt:${kit.shirt}:${number}:${kit.pattern || ''}:${opts.captain ? 'c' : ''}`, () => {
    const mat = clothMaterial(shirtMap, kit.shirt);
    mat.name = 'Shirt';
    return mat;
  });
  const shortsMat = cachedMat(`shorts:${kit.shorts}:${kit.trim || ''}`, () => {
    const mat = clothMaterial(shortMap, kit.shorts);
    mat.name = 'Pants';
    return mat;
  });
  const skinMat = cachedMat(`skin:${appearance.skin}`, () => skinMaterial(appearance.skin));
  const faceMat = cachedMat(`face:${appearance.skin}`, () => skinMaterial(appearance.skin, skinMap));
  const hairMat = cachedMat(`hair:${appearance.hair}`, () => new THREE.MeshStandardMaterial({
    color: appearance.hair,
    roughness: 0.86,
    metalness: 0,
    flatShading: false,
  }));
  const sleeveMat = cachedMat(`sleeve:${kit.sleeve || kit.shirt}`, () => {
    const mat = clothMaterial(null, kit.sleeve || kit.shirt);
    mat.name = 'Shirt';
    return mat;
  });

  const hips = findBone(model, 'Hips');
  const abdomen = findBone(model, 'Abdomen');
  const torso = findBone(model, 'Torso');
  const neck = findBone(model, 'Neck');
  const head = findBone(model, 'Head');

  if (hips) {
    const pelvis = markSmooth(new THREE.Mesh(cachedGeo('shorts-pelvis-v5', () => new THREE.CylinderGeometry(0.352, 0.318, 0.66, 18, 1, true)), shortsMat));
    pelvis.name = 'SmoothShorts';
    pelvis.position.set(0, 0.22, 0.01);
    hips.add(pelvis);
  }
  if (abdomen) {
    // Athletic V-taper jersey from the collar shelf down into the shorts waistband.
    const jersey = markSmooth(new THREE.Mesh(
      cachedGeo('shirt-jersey-v5', () => athleticTorsoGeometry()),
      shirtMat,
    ));
    jersey.name = 'SmoothTorso';
    jersey.position.set(0, 0.70, 0.012);
    abdomen.add(jersey);
    const hem = markSmooth(new THREE.Mesh(
      cachedGeo('shirt-hem-v5', () => new THREE.CylinderGeometry(0.338, 0.332, 0.14, 18, 1, true)),
      shirtMat,
    ));
    hem.name = 'SmoothAbdomen';
    hem.position.set(0, -0.30, 0.012);
    abdomen.add(hem);
  }
  void torso;
  if (neck) {
    const neckFill = markSmooth(new THREE.Mesh(cachedGeo('skin-neck-v2', () => new THREE.CylinderGeometry(0.122, 0.138, 0.38, 16, 1, false)), skinMat));
    neckFill.name = 'SmoothNeck';
    neckFill.position.set(0, 0.04, 0.012);
    neck.add(neckFill);
    const collar = markSmooth(new THREE.Mesh(cachedGeo('shirt-collar', () => new THREE.CylinderGeometry(0.152, 0.168, 0.07, 16, 1, true)), shirtMat));
    collar.name = 'SmoothCollar';
    collar.position.set(0, -0.02, 0.01);
    neck.add(collar);
  }
  if (head) {
    const skull = markSmooth(new THREE.Mesh(cachedGeo('skin-head-v5', () => ovalHeadGeometry()), faceMat));
    skull.name = 'SmoothHead';
    skull.position.set(0, 0.30, 0.02);
    head.add(skull);
    const earGeo = cachedGeo('skin-ear-v5', () => new THREE.SphereGeometry(0.052, 10, 8));
    const earL = markSmooth(new THREE.Mesh(earGeo, skinMat));
    earL.name = 'SmoothEarL';
    earL.scale.set(0.42, 0.78, 0.62);
    earL.position.set(-0.198, 0.30, 0.01);
    const earR = markSmooth(new THREE.Mesh(earGeo, skinMat));
    earR.name = 'SmoothEarR';
    earR.scale.set(0.42, 0.78, 0.62);
    earR.position.set(0.198, 0.30, 0.01);
    const nose = markSmooth(new THREE.Mesh(cachedGeo('skin-nose-v5', () => new THREE.SphereGeometry(0.038, 10, 8)), skinMat));
    nose.name = 'SmoothNose';
    nose.scale.set(0.62, 0.78, 1.18);
    nose.position.set(0, 0.292, 0.228);
    head.add(earL, earR, nose);
    const cap = markSmooth(new THREE.Mesh(
      cachedGeo('hair-cap-v5', () => new THREE.SphereGeometry(0.258, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.50)),
      hairMat,
    ));
    cap.name = 'SmoothHair';
    cap.scale.set(0.90, 1.08, 0.98);
    cap.position.set(0, 0.338, 0.004);
    head.add(cap);
  }

  for (const side of ['L', 'R']) {
    const shoulder = findBone(model, `Shoulder${side}`);
    const upper = findBone(model, `UpperArm${side}`);
    const lower = findBone(model, `LowerArm${side}`);
    const upperLen = side === 'L' ? 0.742 : 0.683;
    const lowerLen = side === 'L' ? 0.822 : 0.831;
    void shoulder;
    if (upper) {
      const sleeve = markSmooth(new THREE.Mesh(cachedGeo('shirt-sleeve-v5', () => new THREE.CylinderGeometry(0.128, 0.112, 0.36, 16, 1, false)), sleeveMat));
      sleeve.name = `SmoothSleeve${side}`;
      sleeve.position.set(0, 0.16, 0);
      const arm = markSmooth(new THREE.Mesh(cachedGeo(`skin-upper-v2-${side}`, () => new THREE.CylinderGeometry(0.096, 0.082, upperLen * 0.98, 16, 1, false)), skinMat));
      arm.name = `SmoothUpperArm${side}`;
      arm.position.set(0, upperLen * 0.50, 0);
      const elbow = markSmooth(new THREE.Mesh(cachedGeo('skin-elbow-v2', () => new THREE.SphereGeometry(0.098, 16, 12)), skinMat));
      elbow.name = `SmoothElbow${side}`;
      elbow.position.set(0, upperLen, 0);
      upper.add(sleeve, arm, elbow);
    }
    if (lower) {
      const forearm = markSmooth(new THREE.Mesh(cachedGeo(`skin-fore-v2-${side}`, () => new THREE.CylinderGeometry(0.080, 0.062, lowerLen * 0.94, 16, 1, false)), skinMat));
      forearm.name = `SmoothForearm${side}`;
      forearm.position.set(0, lowerLen * 0.48, 0);
      lower.add(forearm);
    }
    const thigh = findBone(model, `UpperLeg${side}`);
    if (thigh) {
      const hipBlend = markSmooth(new THREE.Mesh(cachedGeo('shorts-hip-v2', () => new THREE.SphereGeometry(0.186, 16, 12)), shortsMat));
      hipBlend.name = `SmoothHip${side}`;
      hipBlend.scale.set(1.08, 0.92, 1.06);
      hipBlend.position.set(0, 0.04, 0.01);
      const sleeve = markSmooth(new THREE.Mesh(cachedGeo('shorts-sleeve-v2', () => new THREE.CylinderGeometry(0.224, 0.208, 0.70, 16, 1, false)), shortsMat));
      sleeve.name = `ShortsSleeve${side}`;
      sleeve.position.set(0, 0.36, 0.008);
      thigh.add(hipBlend, sleeve);
    }
  }

  root.userData.smoothKit = { shirtMap, shirtMat, shortsMat, number };
  applyHairStyle(model, appearance.style, appearance.hair);
}

function lookFor(opts, index) {
  const look = opts.look || {};
  const skins = look.skins?.length ? look.skins : SKINS;
  const hairs = look.hairs?.length ? look.hairs : HAIRS;
  const styles = look.styles?.length ? look.styles : [0, 1, 2, 3, 4];
  const slot = opts.slot ?? index;
  const team = Math.floor((index || 0) / 11);
  return {
    skin: skins[slot % skins.length],
    hair: hairs[(slot * 3 + 1 + team) % hairs.length],
    style: styles[(slot + team * 2) % styles.length],
  };
}

function applyHairStyle(model, style, hairColor) {
  const head = findBone(model, 'Head') || model;
  const extras = [];
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor || 0x1a1410,
    roughness: 0.86,
    metalness: 0,
  });
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    if (obj.name !== 'SmoothHair' && obj.name !== 'Hair') return;
    if (style === 0) {
      obj.scale.set(0.90, 1.02, 0.96);
      obj.position.y = 0.332;
    } else if (style === 1) {
      obj.scale.set(0.92, 1.10, 0.98);
      obj.position.set(0.012, 0.342, 0.002);
    } else if (style === 2) {
      obj.scale.set(0.88, 0.92, 0.94);
      obj.position.y = 0.318;
    } else if (style === 3) {
      obj.scale.set(1.08, 1.18, 1.10);
      obj.position.y = 0.348;
    } else {
      obj.scale.set(0.94, 1.06, 0.98);
    }
  });
  if (style === 0) {
    const crop = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), hairMat);
    crop.scale.set(1.12, 0.38, 0.78);
    crop.position.set(0, 0.40, 0.10);
    extras.push(crop);
  } else if (style === 1) {
    const part = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), hairMat);
    part.scale.set(1.22, 0.36, 0.70);
    part.position.set(0.06, 0.40, 0.12);
    extras.push(part);
  } else if (style === 2) {
    const buzz = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), hairMat);
    buzz.scale.set(0.90, 0.72, 0.94);
    buzz.position.set(0, 0.34, 0.01);
    extras.push(buzz);
  } else if (style === 3) {
    for (const [x, y, z, s] of [[-0.10, 0.40, 0.08, 0.09], [0.11, 0.41, 0.06, 0.085], [0, 0.46, -0.04, 0.10], [-0.08, 0.38, -0.10, 0.08], [0.09, 0.37, -0.09, 0.078]]) {
      const curl = new THREE.Mesh(new THREE.SphereGeometry(s, 8, 6), hairMat);
      curl.position.set(x, y, z);
      extras.push(curl);
    }
  } else {
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), hairMat);
    tail.scale.set(0.72, 1.55, 0.72);
    tail.position.set(0, -0.02, -0.22);
    extras.push(tail);
  }
  for (const extra of extras) {
    extra.castShadow = true;
    extra.frustumCulled = false;
    extra.name = 'HairExtra';
    head.add(extra);
  }
}

function applyKit(model, kit, index, number, opts = {}) {
  const appearance = lookFor(opts, index);
  const skin = appearance.skin;
  const hair = appearance.hair;
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.visible = false;
    obj.userData.skin = skin;
    obj.userData.hair = hair;
    obj.castShadow = false;
    obj.receiveShadow = false;
    obj.frustumCulled = true;
  });
  void kit;
  void number;
}

function nameTexture(label) {
  return canvasTexture((g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = 'bold 40px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(8, 12, 10, 0.72)';
    g.strokeText(label, w / 2, h / 2);
    g.fillStyle = 'rgba(255,255,255,0.98)';
    g.fillText(label, w / 2, h / 2);
  }, 256, 72);
}

function cursorNumberTexture(label) {
  return canvasTexture((g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = 'bold 52px Arial Black, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(8, 16, 28, 0.8)';
    g.strokeText(label, w / 2, h / 2);
    g.fillStyle = '#f8fafc';
    g.fillText(label, w / 2, h / 2);
  }, 64, 64);
}

function findBone(model, name) {
  let found = null;
  const dotted = name.replace(/([LR])$/, '.$1');
  model.traverse((obj) => {
    if (!found && (obj.name === name || obj.name === dotted)) found = obj;
  });
  return found;
}

function findSkinnedSource(model) {
  let found = null;
  model.traverse((obj) => {
    if (!found && obj.isSkinnedMesh && obj.skeleton) found = obj;
  });
  return found;
}

function sculptFlushHair(geo, rearPull = 0.96) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    if (z < 0) z *= rearPull;
    if (z > 0.02) z = 0.02 + (z - 0.02) * 0.92;
    if (y > 0.08) y = 0.08 + (y - 0.08) * 0.92;
    if (y < 0.02) y = 0.02 + (y - 0.02) * 0.42;
    if (z < -0.02 && y < 0.08) y -= 0.018;
    if (z > 0.04 && y < 0.06) y += 0.028;
    x *= 1.04;
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

function seatHairCapOnCranium(model, display) {
  const head = findBone(model, 'Head');
  let hair = null;
  model.traverse((obj) => {
    if (!hair && obj.name === 'WeldedHair') hair = obj;
  });
  if (!head || !hair || !display?.geometry) return;
  model.updateMatrixWorld(true);
  display.updateMatrixWorld(true);
  head.updateMatrixWorld(true);
  const invHead = head.matrixWorld.clone().invert();
  const pos = display.geometry.attributes.position;
  const v = new THREE.Vector3();
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  let n = 0;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    display.localToWorld(v);
    v.applyMatrix4(invHead);
    if (v.y < 0.24 || v.y > 0.62) continue;
    if (Math.hypot(v.x, v.z) > 0.28) continue;
    if (v.z > 0.16) continue;
    minX = Math.min(minX, v.x);
    minY = Math.min(minY, v.y);
    minZ = Math.min(minZ, v.z);
    maxX = Math.max(maxX, v.x);
    maxY = Math.max(maxY, v.y);
    maxZ = Math.max(maxZ, v.z);
    n += 1;
  }
  if (n < 8) return;
  hair.geometry.computeBoundingBox();
  const hb = hair.geometry.boundingBox;
  const hx = Math.max(0.04, (hb.max.x - hb.min.x) * 0.5);
  const hy = Math.max(0.04, hb.max.y - hb.min.y);
  const hz = Math.max(0.04, (hb.max.z - hb.min.z) * 0.5);
  const needX = ((maxX - minX) * 0.5 + 0.008) / hx;
  const needZ = ((maxZ - minZ) * 0.5 + 0.010) / hz;
  const needY = (maxY - minY + 0.012) / hy;
  hair.scale.set(
    Math.min(1.06, Math.max(0.96, needX * 1.01)),
    Math.min(1.06, Math.max(0.96, needY * 1.00)),
    Math.min(1.06, Math.max(0.96, needZ * 1.01)),
  );
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5 - 0.010;
  const prev = hair.position.clone();
  hair.position.x = cx;
  hair.position.z = THREE.MathUtils.clamp(cz - 0.012, -0.03, 0.02);
  hair.position.y = maxY - hb.max.y * hair.scale.y - 0.012;
  hair.updateMatrix();
  const dx = hair.position.x - prev.x;
  const dy = hair.position.y - prev.y;
  const dz = hair.position.z - prev.z;
  model.traverse((obj) => {
    if (obj.name !== 'HairExtra') return;
    obj.position.x += dx;
    obj.position.y += dy;
    obj.position.z += dz;
  });
}

function attachHairOnSkull(model, style, hairColor) {
  const head = findBone(model, 'Head') || model;
  const hairMat = applyBroadcastRim(new THREE.MeshStandardMaterial({
    color: hairColor || 0x1a1410,
    roughness: 0.62,
    metalness: 0.05,
    flatShading: false,
  }), 0.28);
  const extras = [];
  const capGeo = new THREE.SphereGeometry(0.188, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
  sculptFlushHair(capGeo, 0.99);
  const cap = new THREE.Mesh(capGeo, hairMat);
  cap.name = 'WeldedHair';
  cap.scale.set(1.02, 1.04, 1.02);
  cap.position.set(0, 0.206, -0.004);
  extras.push(cap);
  const hairline = new THREE.Mesh(new THREE.SphereGeometry(0.118, 12, 8), hairMat);
  hairline.scale.set(1.16, 0.16, 0.38);
  hairline.position.set(0, 0.278, 0.052);
  extras.push(hairline);
  for (const side of [-1, 1]) {
    const burn = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), hairMat);
    burn.scale.set(0.40, 1.12, 0.58);
    burn.position.set(side * 0.176, 0.168, 0.028);
    extras.push(burn);
  }
  if (style === 0) {
    cap.scale.set(1.00, 0.96, 1.00);
    cap.position.set(0, 0.202, -0.006);
    const crop = new THREE.Mesh(new THREE.SphereGeometry(0.108, 10, 8), hairMat);
    crop.scale.set(1.12, 0.26, 0.68);
    crop.position.set(0, 0.318, 0.054);
    extras.push(crop);
  } else if (style === 1) {
    cap.scale.set(1.02, 0.98, 1.02);
    cap.position.set(0.004, 0.200, -0.006);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.128, 12, 10), hairMat);
    crown.scale.set(1.06, 0.38, 0.98);
    crown.position.set(0.016, 0.332, 0.014);
    extras.push(crown);
    const sweep = new THREE.Mesh(new THREE.SphereGeometry(0.102, 10, 8), hairMat);
    sweep.scale.set(1.22, 0.28, 0.66);
    sweep.position.set(0.048, 0.304, 0.078);
    extras.push(sweep);
  } else if (style === 2) {
    cap.scale.set(0.98, 0.90, 0.98);
    cap.position.set(0, 0.196, -0.006);
    const buzz = new THREE.Mesh(new THREE.SphereGeometry(0.188, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48), hairMat);
    buzz.scale.set(0.94, 0.54, 0.96);
    buzz.position.set(0, 0.236, 0.002);
    extras.push(buzz);
  } else if (style === 3) {
    cap.scale.set(1.04, 0.98, 1.04);
    cap.position.set(0, 0.200, -0.006);
    const fade = new THREE.Mesh(new THREE.SphereGeometry(0.196, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48), hairMat);
    fade.scale.set(1.02, 0.72, 1.00);
    fade.position.set(0, 0.268, 0.000);
    extras.push(fade);
    for (const [x, y, z, s] of [[-0.12, 0.34, 0.07, 0.092], [0.13, 0.35, 0.06, 0.090], [0, 0.42, 0.00, 0.102], [-0.10, 0.38, -0.06, 0.086], [0.11, 0.37, -0.05, 0.084], [0.00, 0.39, 0.10, 0.088], [-0.04, 0.43, 0.04, 0.080]]) {
      const curl = new THREE.Mesh(new THREE.SphereGeometry(s, 8, 6), hairMat);
      curl.position.set(x, y, z);
      extras.push(curl);
    }
  } else {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.138, 12, 10), hairMat);
    crown.scale.set(1.06, 0.40, 1.02);
    crown.position.set(0, 0.348, 0.018);
    extras.push(crown);
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.188, 0.016, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.55, metalness: 0.04 }),
    );
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.24, 0.028);
    extras.push(band);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), hairMat);
    tail.scale.set(0.70, 1.28, 0.68);
    tail.position.set(0, 0.02, -0.18);
    extras.push(tail);
  }
  for (const extra of extras) {
    extra.castShadow = true;
    extra.receiveShadow = true;
    extra.frustumCulled = false;
    if (!extra.name) extra.name = 'HairExtra';
    head.add(extra);
  }
}

function rotateBoneTowardWorldDir(bone, child, targetDir) {
  if (!bone || !child) return;
  bone.updateWorldMatrix(true, false);
  child.updateWorldMatrix(true, false);
  const origin = new THREE.Vector3();
  const tip = new THREE.Vector3();
  bone.getWorldPosition(origin);
  child.getWorldPosition(tip);
  const current = tip.sub(origin);
  if (current.lengthSq() < 1e-8) return;
  current.normalize();
  const target = targetDir.clone().normalize();
  const delta = new THREE.Quaternion().setFromUnitVectors(current, target);
  const worldQ = new THREE.Quaternion();
  bone.getWorldQuaternion(worldQ);
  const parentQ = new THREE.Quaternion();
  if (bone.parent) bone.parent.getWorldQuaternion(parentQ);
  else parentQ.identity();
  bone.quaternion.copy(parentQ.invert().multiply(delta.multiply(worldQ)));
  bone.updateWorldMatrix(false, true);
}

function rebindSkeletonToAPose(model, skeleton) {
  if (!skeleton) return;
  const savedPos = model.position.clone();
  const savedQuat = model.quaternion.clone();
  const savedScale = model.scale.clone();
  model.position.set(0, 0, 0);
  model.quaternion.identity();
  model.scale.set(1, 1, 1);
  skeleton.pose();
  model.updateMatrixWorld(true);
  const hang = THREE.MathUtils.degToRad(60);
  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? 1 : -1;
    const upper = findBone(model, `UpperArm${side}`);
    const lower = findBone(model, `LowerArm${side}`);
    const palm = findBone(model, `Palm${side}`);
    rotateBoneTowardWorldDir(upper, lower, new THREE.Vector3(sign * Math.cos(hang), -Math.sin(hang), 0.05));
    rotateBoneTowardWorldDir(lower, palm, new THREE.Vector3(sign * Math.cos(hang + 0.16), -Math.sin(hang + 0.16), 0.08));
  }
  model.updateMatrixWorld(true);
  skeleton.update();
  skeleton.calculateInverses();
  model.position.copy(savedPos);
  model.quaternion.copy(savedQuat);
  model.scale.copy(savedScale);
  model.updateMatrixWorld(true);
  skeleton.update();
}

function attachWeldedFootballer(root, model, kit, index, opts = {}) {
  const appearance = lookFor(opts, index);
  const number = opts.number ?? ((index % 11) + 1);
  const source = findSkinnedSource(model);
  if (!source) throw new Error('Athlete skeleton is missing');
  const collarStyle = opts.collarStyle || kit.collarStyle || ((Math.floor(index / 11) % 2) === 0 ? 'v' : 'crew');
  const shirtMap = torsoKitTexture(kit, number, collarStyle, !!opts.captain, opts.armband || kit.trim || '#f0c14b');
  const shortMap = shortsTexture(kit, number);
  const sockMap = socksTexture(kit);
  const faceMap = headTexture(appearance.skin);
  const shirtMat = clothMaterial(shirtMap, kit.shirt);
  shirtMat.name = 'Shirt';
  shirtMat.side = THREE.DoubleSide;
  const shortsMat = clothMaterial(shortMap, kit.shorts);
  shortsMat.name = 'Pants';
  shortsMat.side = THREE.DoubleSide;
  const skinMat = skinMaterial(appearance.skin);
  skinMat.side = THREE.DoubleSide;
  const faceMat = skinMaterial(appearance.skin, faceMap);
  faceMat.side = THREE.DoubleSide;
  const socksMat = clothMaterial(sockMap, kit.socks);
  socksMat.name = 'Socks';
  socksMat.side = THREE.DoubleSide;
  const bootMap = bootTexture();
  const bootMat = applyBroadcastRim(new THREE.MeshStandardMaterial({
    color: 0x2a221c,
    map: bootMap,
    roughness: 0.52,
    metalness: 0.06,
    flatShading: false,
  }), 0.04);
  bootMat.color.set(0x2a221c);
  bootMat.name = 'Boots';
  bootMat.polygonOffset = true;
  bootMat.polygonOffsetFactor = -1;
  bootMat.polygonOffsetUnits = -1;
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xf3efe6,
    roughness: 0.48,
    metalness: 0.04,
    flatShading: false,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0x100e0c,
    roughness: 0.78,
    metalness: 0.04,
    flatShading: false,
  });
  soleMat.name = 'Sole';
  rebindSkeletonToAPose(model, source.skeleton);
  const built = buildWeldedFootballerGeometry(source.skeleton, source);
  const mesh = new THREE.SkinnedMesh(built.geometry, weldedMaterialList({
    shirt: shirtMat,
    shorts: shortsMat,
    skin: skinMat,
    face: faceMat,
    socks: socksMat,
    boot: bootMat,
    trim: trimMat,
    sole: soleMat,
  }));
  mesh.name = 'WeldedFootballer';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.position.copy(source.position);
  mesh.quaternion.copy(source.quaternion);
  mesh.scale.copy(source.scale);
  mesh.bindMode = source.bindMode;
  mesh.bind(source.skeleton, source.bindMatrix);
  mesh.bindMatrixInverse.copy(source.bindMatrixInverse);
  (source.parent || model).add(mesh);
  const display = new THREE.Mesh(built.geometry.clone(), mesh.material);
  display.name = 'WeldedFootballerDisplay';
  display.castShadow = true;
  display.receiveShadow = true;
  display.frustumCulled = false;
  display.position.copy(mesh.position);
  display.quaternion.copy(mesh.quaternion);
  display.scale.copy(mesh.scale);
  mesh.visible = false;
  (source.parent || model).add(display);
  attachHairOnSkull(model, appearance.style, appearance.hair);
  root.userData.smoothKit = { shirtMap, shirtMat, shortsMat, number, captain: !!opts.captain, armband: opts.armband || kit.trim || '#f0c14b', collarStyle };
  root.userData.welded = {
    mesh,
    display,
    triangleCount: built.triangleCount,
    skeleton: source.skeleton,
  };
  bakeWeldedDisplay(root);
  seatHairCapOnCranium(model, display);
  return mesh;
}

const _bakeVertex = new THREE.Vector3();

function bakeWeldedDisplay(root) {
  const welded = root?.userData?.welded;
  const skinned = welded?.mesh;
  const display = welded?.display;
  if (!skinned || !display) return;
  root.updateMatrixWorld(true);
  skinned.updateMatrixWorld(true);
  skinned.skeleton?.update();
  const src = skinned.geometry.attributes.position;
  const dst = display.geometry.attributes.position;
  for (let i = 0; i < src.count; i++) {
    _bakeVertex.fromBufferAttribute(src, i);
    skinned.applyBoneTransform(i, _bakeVertex);
    if (_bakeVertex.y < 0.006) _bakeVertex.y = 0.006;
    dst.setXYZ(i, _bakeVertex.x, _bakeVertex.y, _bakeVertex.z);
  }
  dst.needsUpdate = true;
  display.geometry.computeVertexNormals();
}

function clipName(pose) {
  if (pose.slide && pose.tackleT > 0) return 'Man_Roll';
  if ((pose.gkRollT || 0) > 0) return 'Man_Roll';
  if (pose.diveT > 0) return 'Man_Jump';
  if ((pose.bicycleT || 0) > 0 || (pose.diveHeaderT || 0) > 0) return 'Man_Jump';
  if ((pose.headerT || 0) > 0) return 'Man_Jump';
  if (pose.celebrate && pose.celebStyle === 'kneeslide' && pose.celebSlide) return 'Man_Standing';
  if (pose.celebrate && (pose.speed || 0) > 1.15) return 'Man_Run';
  if (pose.celebrate) return 'Man_Standing';
  if (pose.shield) return 'Man_Idle';
  if (pose.trophyLift) return 'Man_Standing';
  if (pose.concede) return 'Man_Standing';
  const speed = pose.speed || 0;
  if (pose.jockey) return speed > 0.28 ? 'Man_Walk' : 'Man_Idle';
  if (pose.backpedal) return speed > 0.35 ? 'Man_Walk' : 'Man_Idle';
  if (speed > 6.15 || pose.sprint) return 'Man_Run';
  if (speed > 0.35) return 'Man_Walk';
  return 'Man_Idle';
}

function headTexture(skin) {
  const tone = hexToRgb(skin);
  return cachedTexture(`head-v66:${skin}`, (g, w, h) => {
    const rgb = (r, gv, b, a = 1) => `rgba(${Math.max(0, Math.min(255, r))},${Math.max(0, Math.min(255, gv))},${Math.max(0, Math.min(255, b))},${a})`;
    const shade = (amount, alpha = 0.5) => rgb(tone.r - amount, tone.g - amount * 0.92, tone.b - amount * 0.82, alpha);
    const lift = (amount, alpha = 0.35) => rgb(tone.r + amount, tone.g + amount * 0.78, tone.b + amount * 0.55, alpha);
    const warm = rgb(Math.min(255, tone.r + 10), Math.min(255, tone.g + 4), Math.max(0, tone.b - 4), 1);
    const cx = w * 0.50;

    const base = g.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, lift(8, 1));
    base.addColorStop(0.38, warm);
    base.addColorStop(0.72, rgb(tone.r, tone.g, tone.b, 1));
    base.addColorStop(1, shade(18, 1));
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);

    g.fillStyle = shade(22, 0.20);
    g.fillRect(0, 0, w * 0.14, h);
    g.fillRect(w * 0.86, 0, w * 0.14, h);

    const forehead = g.createRadialGradient(cx, h * 0.28, 10, cx, h * 0.30, w * 0.34);
    forehead.addColorStop(0, lift(18, 0.34));
    forehead.addColorStop(1, lift(0, 0));
    g.fillStyle = forehead;
    g.fillRect(0, 0, w, h * 0.48);

    const jaw = g.createRadialGradient(cx, h * 0.78, 12, cx, h * 0.70, w * 0.38);
    jaw.addColorStop(0, shade(8, 0.04));
    jaw.addColorStop(0.55, shade(26, 0.22));
    jaw.addColorStop(1, shade(48, 0.40));
    g.fillStyle = jaw;
    g.beginPath();
    g.ellipse(cx, h * 0.74, w * 0.30, h * 0.22, 0, 0, Math.PI * 2);
    g.fill();

    const earShade = (ex, dir) => {
      const ear = g.createRadialGradient(ex, h * 0.52, 4, ex, h * 0.52, w * 0.08);
      ear.addColorStop(0, shade(36, 0.34));
      ear.addColorStop(0.62, shade(22, 0.18));
      ear.addColorStop(1, shade(8, 0));
      g.fillStyle = ear;
      g.beginPath();
      g.ellipse(ex, h * 0.52, w * 0.055, h * 0.10, dir * 0.16, 0, Math.PI * 2);
      g.fill();
    };
    earShade(cx - w * 0.34, 1);
    earShade(cx + w * 0.34, -1);

    g.fillStyle = rgb(Math.min(255, tone.r + 18), Math.max(0, tone.g - 8), Math.max(0, tone.b - 10), 0.16);
    g.beginPath();
    g.ellipse(cx - w * 0.16, h * 0.575, w * 0.09, h * 0.055, 0, 0, Math.PI * 2);
    g.ellipse(cx + w * 0.16, h * 0.575, w * 0.09, h * 0.055, 0, 0, Math.PI * 2);
    g.fill();

    const socket = (ex) => {
      const well = g.createRadialGradient(ex, h * 0.50, 6, ex, h * 0.508, 42);
      well.addColorStop(0, shade(48, 0.34));
      well.addColorStop(0.7, shade(26, 0.18));
      well.addColorStop(1, shade(8, 0));
      g.fillStyle = well;
      g.beginPath();
      g.ellipse(ex, h * 0.508, 40, 20, 0, 0, Math.PI * 2);
      g.fill();
    };
    socket(cx - 70);
    socket(cx + 70);

    const brow = (x0, x1) => {
      g.fillStyle = shade(72, 0.78);
      g.beginPath();
      g.moveTo(x0, h * 0.438);
      g.quadraticCurveTo((x0 + x1) * 0.5, h * 0.392, x1, h * 0.438);
      g.quadraticCurveTo((x0 + x1) * 0.5, h * 0.462, x0, h * 0.438);
      g.fill();
    };
    brow(cx - 124, cx - 14);
    brow(cx + 14, cx + 124);

    const drawEye = (ex, flip) => {
      g.fillStyle = '#fffaf3';
      g.beginPath();
      g.ellipse(ex, h * 0.50, 78.0, 42.0, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#243f5c';
      g.beginPath();
      g.ellipse(ex + flip * 0.8, h * 0.520, 26.0, 24.0, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#0b0908';
      g.beginPath();
      g.arc(ex + flip * 0.8, h * 0.521, 8.8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,252,246,0.95)';
      g.beginPath();
      g.arc(ex + flip * 0.8 - 3.2, h * 0.508, 2.8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = shade(58, 0.55);
      g.beginPath();
      g.ellipse(ex, h * 0.504, 34.0, 8.4, 0, Math.PI, Math.PI * 2);
      g.fill();
    };
    drawEye(cx - 78, -1);
    drawEye(cx + 78, 1);

    const bridge = g.createLinearGradient(cx - 12, 0, cx + 14, 0);
    bridge.addColorStop(0, shade(22, 0));
    bridge.addColorStop(0.36, lift(22, 0.42));
    bridge.addColorStop(0.70, shade(30, 0.32));
    bridge.addColorStop(1, shade(12, 0));
    g.fillStyle = bridge;
    g.beginPath();
    g.ellipse(cx, h * 0.578, 11.5, 34, 0, 0, Math.PI * 2);
    g.fill();

    const tip = g.createRadialGradient(cx - 1, h * 0.616, 2, cx, h * 0.622, 20);
    tip.addColorStop(0, lift(16, 0.34));
    tip.addColorStop(0.55, shade(20, 0.22));
    tip.addColorStop(1, shade(8, 0));
    g.fillStyle = tip;
    g.beginPath();
    g.ellipse(cx, h * 0.620, 16, 10, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(40, 0.38);
    g.beginPath();
    g.ellipse(cx - 10.2, h * 0.626, 4.4, 2.8, 0.2, 0, Math.PI * 2);
    g.ellipse(cx + 10.2, h * 0.626, 4.4, 2.8, -0.2, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = shade(18, 0.16);
    g.beginPath();
    g.ellipse(cx, h * 0.676, 28, 8.4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = rgb(Math.min(255, tone.r + 8), Math.max(0, tone.g - 48), Math.max(0, tone.b - 36), 0.95);
    g.beginPath();
    g.ellipse(cx, h * 0.70, 46, 14.0, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(36, 0.55);
    g.beginPath();
    g.ellipse(cx, h * 0.62, 18, 12, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = rgb(Math.min(255, tone.r - 6), Math.max(0, tone.g - 42), Math.max(0, tone.b - 32), 0.70);
    g.beginPath();
    g.ellipse(cx, h * 0.700, 22, 5.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(28, 0.22);
    g.beginPath();
    g.ellipse(cx, h * 0.708, 18, 3.4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(36, 0.22);
    g.beginPath();
    g.ellipse(cx, h * 0.758, w * 0.11, h * 0.040, 0, 0, Math.PI * 2);
    g.fill();
  }, 512, 512);
}

function bootTexture() {
  return cachedTexture('boot-v65', (g, w, h) => {
    g.fillStyle = '#14110f';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1c1714';
    g.fillRect(0, h * 0.62, w, h * 0.38);
    g.fillStyle = '#0b0908';
    g.fillRect(0, h * 0.82, w, h * 0.18);
    g.fillStyle = '#3a342e';
    g.fillRect(w * 0.10, h * 0.30, w * 0.028, h * 0.22);
    g.fillRect(w * 0.872, h * 0.30, w * 0.028, h * 0.22);
    g.fillStyle = '#2c2722';
    g.fillRect(w * 0.45, h * 0.30, w * 0.10, h * 0.20);
    g.strokeStyle = '#3f3832';
    g.lineWidth = 2.4;
    for (let i = 0; i < 5; i++) {
      const y = h * (0.28 + i * 0.07);
      g.beginPath();
      g.moveTo(w * 0.40, y);
      g.lineTo(w * 0.60, y + 4);
      g.stroke();
    }
    g.fillStyle = 'rgba(48,42,36,0.35)';
    g.fillRect(w * 0.30, h * 0.12, w * 0.18, h * 0.08);
  }, 256, 256);
}

function addBodyFillers(model, skin, shirt, hair) {
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: headTexture(skin),
    roughness: 0.64,
    metalness: 0,
  });
  const neckMat = new THREE.MeshStandardMaterial({
    color: skin,
    roughness: 0.66,
    metalness: 0,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: shirt || 0xf5d000,
    roughness: 0.78,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hair,
    roughness: 0.86,
    metalness: 0,
  });
  const neck = findBone(model, 'Neck');
  const head = findBone(model, 'Head');
  const fillers = {};
  // Head local +Y is up and local +Z is the face after the rig turn.
  if (head) {
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.255, 14, 12), skinMat);
    skull.scale.set(0.96, 1.12, 0.94);
    skull.position.set(0, 0.30, 0.02);
    skull.rotation.y = 0;
    head.add(skull);
    fillers.skull = skull;

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.268, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.46),
      hairMat,
    );
    cap.scale.set(0.98, 1.05, 0.96);
    cap.position.set(0, 0.332, 0.008);
    cap.rotation.y = 0;
    head.add(cap);
    fillers.hair = cap;
  }
  if (neck) {
    const neckFill = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.138, 0.34, 12, 1, false), neckMat);
    neckFill.position.set(0, 0.10, 0.015);
    neck.add(neckFill);
    fillers.neck = neckFill;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.172, 0.07, 12, 1, true), shirtMat);
    collar.position.set(0, -0.02, 0.012);
    neck.add(collar);
    fillers.collar = collar;
  }
  return fillers;
}

export function restylePlayer(mesh, kit, number, name) {
  if (!mesh?.userData?.model) return;
  const shirtMap = shirtTexture(kit, number);
  mesh.userData.model.traverse((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat?.name === 'Shirt') {
        mat.map = shirtMap;
        mat.needsUpdate = true;
      }
    }
  });
  if (mesh.userData.smoothKit?.shirtMat) {
    const kitState = mesh.userData.smoothKit || {};
    const next = torsoKitTexture(kit, number, kitState.collarStyle || kit.collarStyle || 'v', !!kitState.captain, kitState.armband || kit.trim || '#f0c14b');
    mesh.userData.smoothKit.shirtMat.map = next;
    mesh.userData.smoothKit.shirtMat.needsUpdate = true;
    mesh.userData.smoothKit.shirtMap = next;
  }
  if (mesh.userData.cursorNum) {
    mesh.userData.cursorNum.material.map = cursorNumberTexture(String(number));
    mesh.userData.cursorNum.material.needsUpdate = true;
  }
  if (name && mesh.userData.setName) {
    mesh.userData.setName(name.charAt(0) + name.slice(1).toLowerCase());
  }
}

export function createPlayerMesh(kit, index, opts = {}) {
  if (!athleteGltf) throw new Error('Athlete model is not loaded');
  const root = new THREE.Group();
  const model = cloneSkinned(athleteGltf.scene);
  const number = opts.number ?? ((index % 11) + 1);
  applyKit(model, kit, index, number, opts);

  const builds = [
    { height: 1.76, girth: 0.98 },
    { height: 1.82, girth: 1.04 },
    { height: 1.88, girth: 1.10 },
    { height: 1.94, girth: 1.06 },
    { height: 1.86, girth: 1.16 },
  ];
  const build = builds[index % builds.length];
  const height = build.height;
  const girth = build.girth;
  const scale = height / athleteHeight;
  model.scale.set(scale * girth, scale, scale * girth);
  model.rotation.y = Math.PI / 2;
  model.updateMatrixWorld(true);
  model.traverse((obj) => {
    if (obj.isSkinnedMesh && obj.skeleton) obj.skeleton.update();
  });
  const box = new THREE.Box3().setFromObject(model);
  model.position.y -= box.min.y;
  model.position.x -= (box.min.x + box.max.x) * 0.5;
  model.position.z -= (box.min.z + box.max.z) * 0.5;

  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of athleteGltf.animations) {
    const action = mixer.clipAction(clip);
    action.enabled = true;
    actions[clip.name] = action;
  }
  if (actions.Man_Idle) {
    actions.Man_Idle.play();
    mixer.update(0.45);
  }
  model.userData.idleReady = true;

  const shadowMap = canvasTexture((g, w, h) => {
    g.clearRect(0, 0, w, h);
    const grad = g.createRadialGradient(w * 0.50, h * 0.5, 2, w * 0.5, h * 0.5, w * 0.48);
    grad.addColorStop(0, 'rgba(4, 8, 4, 0.94)');
    grad.addColorStop(0.34, 'rgba(6, 12, 6, 0.62)');
    grad.addColorStop(1, 'rgba(10, 18, 10, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, 64, 64);
  shadowMap.wrapS = THREE.ClampToEdgeWrapping;
  const umbraMap = canvasTexture((g, w, h) => {
    g.clearRect(0, 0, w, h);
    const grad = g.createRadialGradient(w * 0.50, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.50);
    grad.addColorStop(0, 'rgba(8, 14, 8, 0.42)');
    grad.addColorStop(0.55, 'rgba(10, 18, 10, 0.18)');
    grad.addColorStop(1, 'rgba(10, 18, 10, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, 64, 64);
  const umbra = new THREE.Mesh(
    new THREE.PlaneGeometry(2.10, 1.02),
    new THREE.MeshBasicMaterial({ map: umbraMap, transparent: true, opacity: 0.86, depthWrite: false }),
  );
  umbra.rotation.x = -Math.PI / 2;
  umbra.position.y = 0.014;
  umbra.name = 'ContactUmbra';
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.56, 0.70),
    new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity: 0.96, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  const footMap = canvasTexture((g, w, h) => {
    g.clearRect(0, 0, w, h);
    const grad = g.createRadialGradient(w * 0.5, h * 0.5, 1, w * 0.5, h * 0.5, w * 0.48);
    grad.addColorStop(0, 'rgba(3, 6, 3, 0.96)');
    grad.addColorStop(0.42, 'rgba(6, 10, 6, 0.55)');
    grad.addColorStop(1, 'rgba(4, 8, 4, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, 32, 32);
  const footShadowL = new THREE.Mesh(
    new THREE.PlaneGeometry(0.48, 0.30),
    new THREE.MeshBasicMaterial({ map: footMap, transparent: true, opacity: 0.98, depthWrite: false }),
  );
  const footShadowR = footShadowL.clone();
  footShadowL.rotation.x = -Math.PI / 2;
  footShadowR.rotation.x = -Math.PI / 2;
  footShadowL.position.set(-0.16, 0.022, 0.07);
  footShadowR.position.set(0.16, 0.022, 0.07);
  footShadowL.name = 'FootShadowL';
  footShadowR.name = 'FootShadowR';

  const indicator = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: nameTexture('PLAYER'), transparent: true, depthTest: false }),
  );
  indicator.scale.set(1.18, 0.3, 1);
  indicator.position.y = 2.64;
  indicator.visible = false;
  indicator.material.sizeAttenuation = true;

  const cursor = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.22, 3),
    new THREE.MeshBasicMaterial({ color: 0x2f6fe0 }),
  );
  cursor.rotation.x = Math.PI;
  cursor.position.y = 2.02;
  cursor.visible = false;

  const cursorNum = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: cursorNumberTexture(String(number)),
      transparent: true,
      depthTest: false,
    }),
  );
  cursorNum.scale.set(0.26, 0.26, 1);
  cursorNum.position.y = 2.16;
  cursorNum.visible = false;

  const runCue = new THREE.Group();
  const chevronMat = new THREE.MeshBasicMaterial({ color: 0xf0c14b });
  const chevronL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.045), chevronMat);
  const chevronR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.045), chevronMat);
  chevronL.position.set(-0.08, 0.04, 0);
  chevronR.position.set(0.08, 0.04, 0);
  chevronL.rotation.z = 0.72;
  chevronR.rotation.z = -0.72;
  const chevronTip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 3), chevronMat);
  chevronTip.rotation.x = Math.PI;
  chevronTip.position.y = -0.08;
  runCue.add(chevronL, chevronR, chevronTip);
  runCue.position.y = 2.92;
  runCue.visible = false;

  const pressCue = new THREE.Group();
  const pressAmber = new THREE.MeshBasicMaterial({ color: 0xf0a12a });
  const pressCyan = new THREE.MeshBasicMaterial({ color: 0x4de2ff });
  const pressL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.05), pressAmber);
  const pressR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.05), pressCyan);
  pressL.position.set(-0.09, 0.05, 0);
  pressR.position.set(0.09, 0.05, 0);
  pressL.rotation.z = 0.72;
  pressR.rotation.z = -0.72;
  const pressTip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.18, 3), pressAmber);
  pressTip.rotation.x = Math.PI;
  pressTip.position.y = -0.09;
  pressCue.add(pressL, pressR, pressTip);
  pressCue.position.y = 2.52;
  pressCue.visible = false;

  const pressRing = new THREE.Mesh(
    new THREE.RingGeometry(0.52, 0.68, 24),
    new THREE.MeshBasicMaterial({ color: 0x4de2ff, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false }),
  );
  pressRing.rotation.x = -Math.PI / 2;
  pressRing.position.y = 0.045;
  pressRing.visible = false;

  root.add(umbra, shadow, footShadowL, footShadowR, cursor, cursorNum, model, indicator, runCue, pressCue, pressRing);
  root.frustumCulled = false;
  shadow.frustumCulled = false;
  umbra.frustumCulled = false;
  footShadowL.frustumCulled = false;
  footShadowR.frustumCulled = false;
  root.userData = {
    shadow,
    umbra,
    footShadowL,
    footShadowR,
    model,
    mixer,
    actions,
    current: 'Man_Idle',
    fillers: {},
    gait: 0,
    stridePhase: 0,
    head: findBone(model, 'Head') || model,
    bones: {
      upperArmL: findBone(model, 'UpperArmL'),
      lowerArmL: findBone(model, 'LowerArmL'),
      upperArmR: findBone(model, 'UpperArmR'),
      lowerArmR: findBone(model, 'LowerArmR'),
      shoulderL: findBone(model, 'ShoulderL'),
      shoulderR: findBone(model, 'ShoulderR'),
      upperLegL: findBone(model, 'UpperLegL'),
      lowerLegL: findBone(model, 'LowerLegL') || findBone(model, 'LowerLeg.L'),
      upperLegR: findBone(model, 'UpperLegR'),
      lowerLegR: findBone(model, 'LowerLegR') || findBone(model, 'LowerLeg.R'),
      footL: findBone(model, 'FootL') || findBone(model, 'Foot.L'),
      footR: findBone(model, 'FootR') || findBone(model, 'Foot.R'),
      abdomen: findBone(model, 'Abdomen'),
      torso: findBone(model, 'Torso'),
      neck: findBone(model, 'Neck'),
      head: findBone(model, 'Head'),
      hips: findBone(model, 'Hips'),
      palmL: findBone(model, 'PalmL'),
      palmR: findBone(model, 'PalmR'),
      fingersL: findBone(model, 'FingersL'),
      fingersR: findBone(model, 'FingersR'),
    },
    arrow: indicator,
    ring: cursor,
    cursor,
    cursorNum,
    indicator,
    nameSprite: indicator,
    runCue,
    pressCue,
    pressRing,
    nameLabel: '',
    setName(label) {
      const next = nameTexture(label || 'PLAYER');
      indicator.material.map = next;
      indicator.material.needsUpdate = true;
      this.nameLabel = label;
    },
    celebrateT: 0,
    gloves: [],
    armband: null,
    card: null,
    rigidLegs: null,
    welded: null,
  };
  hideAuthoredBody(model);
  attachWeldedFootballer(root, model, kit, index, { ...opts, number });
  if (actions.Man_Idle) {
    mixer.update(0.45);
  }
  if (opts.keeper) addKeeperGloves(root, kit);
  if (opts.referee) addRefereeCard(root);
  return root;
}

function attachElbowCaps(root, skin) {
  const mat = new THREE.MeshStandardMaterial({
    color: skin,
    roughness: 0.64,
    metalness: 0,
  });
  const model = root.userData.model;
  for (const [boneName, capName] of [['LowerArmL', 'ElbowCapL'], ['LowerArmR', 'ElbowCapR']]) {
    const bone = findBone(model, boneName);
    if (!bone) continue;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.108, 14, 12), mat);
    cap.name = capName;
    cap.scale.set(1.08, 0.96, 1.10);
    cap.position.set(0, 0.02, 0.01);
    cap.castShadow = true;
    cap.receiveShadow = true;
    cap.frustumCulled = false;
    bone.add(cap);
  }
}

function attachCompactHands(root, skin) {
  const mat = new THREE.MeshStandardMaterial({
    color: skin,
    roughness: 0.62,
    metalness: 0,
  });
  const model = root.userData.model;
  for (const [boneName, handName] of [['PalmL', 'CompactHandL'], ['PalmR', 'CompactHandR']]) {
    const bone = findBone(model, boneName) || findBone(model, boneName.replace('Palm', 'Fingers'));
    if (!bone) continue;
    const fist = new THREE.Mesh(cachedGeo('compact-hand', () => new THREE.SphereGeometry(0.078, 14, 12)), mat);
    fist.name = handName;
    fist.scale.set(0.96, 0.82, 1.22);
    fist.position.set(0, -0.01, 0.02);
    fist.castShadow = true;
    fist.receiveShadow = true;
    fist.frustumCulled = false;
    bone.add(fist);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), mat);
    palm.scale.set(0.86, 0.62, 1.05);
    palm.position.set(0, -0.028, 0.01);
    palm.castShadow = true;
    palm.frustumCulled = false;
    bone.add(palm);
  }
}

function addKeeperGloves(mesh, kit) {
  const color = cssColor(kit.trim || kit.sleeve || '#f8fafc');
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.42,
    metalness: 0.04,
  });
  const gloves = [];
  for (const bone of [mesh.userData.bones.palmL, mesh.userData.bones.palmR]) {
    if (!bone) continue;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), mat);
    glove.scale.set(1.42, 0.98, 1.68);
    glove.position.set(0.01, 0.015, 0.03);
    glove.castShadow = true;
    bone.add(glove);
    gloves.push(glove);
  }
  mesh.userData.gloves = gloves;
}

function addRefereeCard(mesh) {
  const card = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.4, 0.03),
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.28,
      metalness: 0.04,
      emissive: 0xfacc15,
      emissiveIntensity: 0.35,
    }),
  );
  card.position.set(0.42, 2.28, 0.08);
  card.visible = false;
  mesh.add(card);
  mesh.userData.card = card;
}

export function setRefereeCard(mesh, color) {
  const card = mesh?.userData?.card;
  if (!card) return;
  if (!color) {
    card.visible = false;
    return;
  }
  card.visible = true;
  card.material.color.set(color);
  card.material.emissive.set(color);
  card.material.emissiveIntensity = 0.28;
}

function setArm(u, side, x, y, z, elbow = -0.22) {
  const upper = side === 'L' ? u.bones.upperArmL : u.bones.upperArmR;
  const lower = side === 'L' ? u.bones.lowerArmL : u.bones.lowerArmR;
  const shoulder = side === 'L' ? u.bones.shoulderL : u.bones.shoulderR;
  if (shoulder) shoulder.rotation.set(0, 0, side === 'L' ? -0.16 : 0.16);
  if (upper) {
    upper.rotation.x = x;
    upper.rotation.y = y;
    upper.rotation.z = z;
  }
  if (lower) {
    lower.rotation.x = elbow;
    lower.rotation.y = 0;
    lower.rotation.z = side === 'L' ? 0.04 : -0.04;
  }
}

function applyCelebratePose(u, pose) {
  if (pose.embrace === 'mate') {
    if (u.bones.shoulderR) u.bones.shoulderR.rotation.z += 0.10;
    if (u.bones.upperArmR) {
      u.bones.upperArmR.rotation.z += 0.92;
      u.bones.upperArmR.rotation.x -= 0.72;
    }
    if (u.bones.lowerArmR) u.bones.lowerArmR.rotation.x -= 0.62;
    if (u.bones.upperArmL) {
      u.bones.upperArmL.rotation.z -= 0.18;
      u.bones.upperArmL.rotation.x -= 0.08;
    }
    if (u.bones.lowerArmL) u.bones.lowerArmL.rotation.x -= 0.22;
    if (u.bones.head) {
      u.bones.head.rotation.y += 0.22;
      u.bones.head.rotation.x -= 0.04;
    }
    return;
  }
  if (pose.embrace === 'scorer') {
    if (u.bones.shoulderR) u.bones.shoulderR.rotation.z += 0.12;
    if (u.bones.upperArmR) {
      u.bones.upperArmR.rotation.z += 1.88;
      u.bones.upperArmR.rotation.x -= 0.04;
    }
    if (u.bones.lowerArmR) u.bones.lowerArmR.rotation.x -= 0.18;
    if (u.bones.upperArmL) {
      u.bones.upperArmL.rotation.z -= 0.16;
      u.bones.upperArmL.rotation.x -= 0.10;
    }
    if (u.bones.lowerArmL) u.bones.lowerArmL.rotation.x -= 0.24;
    if (u.bones.head) {
      u.bones.head.rotation.y -= 0.55;
      u.bones.head.rotation.x -= 0.04;
    }
    return;
  }

  const style = pose.celebStyle || 'mate';
  const t = u.celebrateT || 0;
  if (style === 'airplane') {
    setArm(u, 'L', -0.08, 0.08, 1.42, -0.08);
    setArm(u, 'R', -0.08, -0.08, -1.42, -0.08);
    if (u.bones.abdomen) u.bones.abdomen.rotation.x += 0.16;
    if (u.bones.head) u.bones.head.rotation.x -= 0.08;
    return;
  }
  if (style === 'fist') {
    const pump = Math.sin(t * 11.5);
    setArm(u, 'R', -1.72 - pump * 0.34, -0.12, -0.22, -1.22);
    setArm(u, 'L', -0.42, 0.22, 0.55, -0.62);
    if (u.bones.head) u.bones.head.rotation.x -= 0.12;
    if (u.bones.abdomen) u.bones.abdomen.rotation.x -= 0.08;
    return;
  }
  if (style === 'trophy') {
    setArm(u, 'L', 0.6, 0.08, 0.15, -0.15);
    setArm(u, 'R', 0.6, -0.08, -0.15, -0.15);
    if (u.bones.abdomen) u.bones.abdomen.rotation.x -= 0.08;
    if (u.bones.head) u.bones.head.rotation.x -= 0.18;
    return;
  }
  if (style === 'kneeslide' && pose.celebSlide) {
    setArm(u, 'L', -0.55, 0.22, 0.88, -0.28);
    setArm(u, 'R', -0.18, -0.32, -1.12, -0.12);
    if (u.bones.abdomen) u.bones.abdomen.rotation.x -= 0.34;
    if (u.bones.upperLegL) u.bones.upperLegL.rotateX(1.28);
    if (u.bones.upperLegR) u.bones.upperLegR.rotateX(1.36);
    if (u.bones.lowerLegL) u.bones.lowerLegL.rotateX(-1.48);
    if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(-1.55);
    if (u.bones.head) u.bones.head.rotation.x -= 0.22;
    return;
  }

  const arm = Math.max(0.22, Math.min(1.15, pose.celebArm ?? 0.62));
  const swing = Math.sin(t * (5.4 + arm * 2.2) + (pose.celebPhase || 0));
  setArm(u, 'L', -0.12 - arm * 0.55, 0.12, 0.28 + arm * 0.55 + swing * 0.08, -0.18 - arm * 0.12);
  setArm(u, 'R', -0.08 - arm * 0.35, -0.16, -0.22 - arm * 0.42 - swing * 0.1, -0.16);
  if (u.bones.head) u.bones.head.rotation.x -= 0.06 + arm * 0.05;
}

function tuckArms(u, amount) {
  // V44: keep a natural outward clearance. Upper-arm local X is the
  // abduction axis; a positive offset hangs the arms slightly outside
  // the hips so they never tuck into the waist.
  const flare = 0.22 + Math.max(0, amount) * 0.16;
  if (u.bones.upperArmL) u.bones.upperArmL.rotateZ(flare);
  if (u.bones.upperArmR) u.bones.upperArmR.rotateZ(-flare);
}

function dropShoulders(u, amount) {
  if (u.bones.shoulderL) u.bones.shoulderL.rotateZ(amount);
  if (u.bones.shoulderR) u.bones.shoulderR.rotateZ(-amount);
}

function applyThrowPose(u, swing = 0) {
  const t = THREE.MathUtils.clamp(swing, 0, 1);
  // This athlete rig raises the hands overhead on local Z. Hold the ball
  // above the head, then swing both arms forward through the release.
  const armZ = THREE.MathUtils.lerp(1.02, 0.18, t);
  const armX = THREE.MathUtils.lerp(-0.12, -1.15, t);
  const elbowX = THREE.MathUtils.lerp(-0.22, 0.48, t);
  if (u.bones.shoulderL) {
    u.bones.shoulderL.rotation.z = -0.12;
    u.bones.shoulderL.rotation.x = -0.08;
  }
  if (u.bones.shoulderR) {
    u.bones.shoulderR.rotation.z = 0.12;
    u.bones.shoulderR.rotation.x = -0.08;
  }
  if (u.bones.upperArmL) {
    u.bones.upperArmL.rotation.x = armX;
    u.bones.upperArmL.rotation.y = 0.08;
    u.bones.upperArmL.rotation.z = armZ;
  }
  if (u.bones.upperArmR) {
    u.bones.upperArmR.rotation.x = armX;
    u.bones.upperArmR.rotation.y = -0.08;
    u.bones.upperArmR.rotation.z = -armZ;
  }
  if (u.bones.lowerArmL) {
    u.bones.lowerArmL.rotation.x = elbowX;
    u.bones.lowerArmL.rotation.z = 0.06;
  }
  if (u.bones.lowerArmR) {
    u.bones.lowerArmR.rotation.x = elbowX;
    u.bones.lowerArmR.rotation.z = -0.06;
  }
  if (u.bones.palmL) u.bones.palmL.rotation.x = -0.18;
  if (u.bones.palmR) u.bones.palmR.rotation.x = -0.18;
  if (u.bones.abdomen) u.bones.abdomen.rotation.x = THREE.MathUtils.lerp(-0.08, 0.2, t);
  if (u.bones.head) u.bones.head.rotation.x = THREE.MathUtils.lerp(0.08, -0.1, t);
}

function applyShieldPose(u) {
  // Wide hold-up. Upper-arm local X abducts the arms away from the ribs,
  // local Z drops the hands from overhead to chest/rib height, and a small
  // local Y plus a forward elbow bend keeps the palms out to the front-sides
  // so the carrier can fend a presser without folding the forearms behind
  // the back or lifting the hands overhead.
  if (u.bones.shoulderL) u.bones.shoulderL.rotation.set(0.02, 0.04, -0.18);
  if (u.bones.shoulderR) u.bones.shoulderR.rotation.set(0.02, -0.04, 0.18);
  if (u.bones.upperArmL) u.bones.upperArmL.rotation.set(0.34, 0.24, -1.86);
  if (u.bones.upperArmR) u.bones.upperArmR.rotation.set(0.34, -0.24, 1.86);
  if (u.bones.lowerArmL) u.bones.lowerArmL.rotation.set(-0.92, 0.26, 0.20);
  if (u.bones.lowerArmR) u.bones.lowerArmR.rotation.set(-0.92, -0.26, -0.20);
  if (u.bones.palmL) u.bones.palmL.rotation.set(-0.08, 0.10, 0.12);
  if (u.bones.palmR) u.bones.palmR.rotation.set(-0.08, -0.10, -0.12);
  if (u.bones.abdomen) {
    u.bones.abdomen.rotation.x += 0.18;
    u.bones.abdomen.rotation.y += 0.16;
  }
  if (u.bones.torso) u.bones.torso.rotation.x += 0.08;
  if (u.bones.upperLegL) u.bones.upperLegL.rotateZ(0.24);
  if (u.bones.upperLegR) u.bones.upperLegR.rotateZ(-0.24);
  if (u.bones.lowerLegL) u.bones.lowerLegL.rotateX(0.2);
  if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.2);
  if (u.bones.head) {
    u.bones.head.rotation.y -= 0.22;
    u.bones.head.rotation.x += 0.1;
  }
}

function applyFakeShotPose(u, pose) {
  const window = 0.34;
  const t = 1 - Math.min(1, (pose.fakeShotT || 0) / window);
  const cut = Math.sin(Math.min(1, t) * Math.PI);
  if (u.bones.upperLegR) u.bones.upperLegR.rotateX(-0.72 * cut);
  if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.48 * cut);
  if (u.bones.abdomen) u.bones.abdomen.rotateY((pose.fakeCut || 1) * 0.28 * cut);
  if (u.bones.upperArmL) u.bones.upperArmL.rotateZ(0.22 * cut);
  if (u.bones.upperArmR) u.bones.upperArmR.rotateZ(-0.18 * cut);
}

function settleArmsToRest(u, amount = 0.7) {
  if (!u.restPose) return;
  for (const key of ['shoulderL', 'shoulderR', 'upperArmL', 'upperArmR', 'lowerArmL', 'lowerArmR']) {
    const bone = u.bones[key];
    const quat = u.restPose[key];
    if (bone && quat) bone.quaternion.slerp(quat, amount);
  }
}

function applyAthleticArms(u, pose = {}) {
  const speed = pose.speed || 0;
  const sprint = speed > 6.15 || !!pose.sprint;
  const run = speed > 3.2 || !!pose.sprint;
  const phase = u.stridePhase || 0;
  const swing = run ? Math.sin(phase) : 0;
  const pump = swing * (sprint ? 0.78 : run ? 0.56 : 0.05);
  // This athlete rig abducts on upper-arm local Y and flexes the elbow
  // forward on forearm local Z. Forearm local X folds the hand across
  // the stomach, so the bend stays on Z and the upper arms stay outside.
  settleArmsToRest(u, 0.88);
  // ~7° outward shoulder abduction keeps both arms hanging clear of the ribcage.
  if (u.bones.shoulderL) u.bones.shoulderL.rotateZ(-0.126);
  if (u.bones.shoulderR) u.bones.shoulderR.rotateZ(0.126);
  if (u.bones.upperArmL) {
    u.bones.upperArmL.rotateY(-0.22);
    u.bones.upperArmL.rotateZ(pump);
  }
  if (u.bones.upperArmR) {
    u.bones.upperArmR.rotateY(0.22);
    u.bones.upperArmR.rotateZ(pump);
  }
  const bend = sprint ? 1.02 : run ? 0.92 : 0.74;
  if (u.bones.lowerArmL) u.bones.lowerArmL.rotateZ(-(bend + (run ? swing * 0.08 : 0)));
  if (u.bones.lowerArmR) u.bones.lowerArmR.rotateZ(bend - (run ? swing * 0.08 : 0));
  if (u.bones.fingersL) u.bones.fingersL.rotateX(-0.22);
  if (u.bones.fingersR) u.bones.fingersR.rotateX(-0.22);
}

function applyIdleArms(u, pose = {}) {
  applyAthleticArms(u, pose);
  const breath = Math.sin((pose.time || 0) * 2.15) * 0.018;
  if (u.bones.abdomen) {
    u.bones.abdomen.rotation.z *= 0.15;
    u.bones.abdomen.rotateX(0.02 + breath);
  }
  if (u.bones.torso) {
    u.bones.torso.rotation.z *= 0.15;
    u.bones.torso.rotateX(0.01 + breath * 0.4);
  }
  if (u.bones.neck) u.bones.neck.rotation.x = 0.02;
  if (u.bones.head) {
    u.bones.head.rotation.x = 0.04;
    u.bones.head.rotation.z *= 0.12;
    u.bones.head.rotation.y *= 0.20;
  }
  if (u.bones.lowerLegL) u.bones.lowerLegL.rotateX(0.16);
  if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.16);
  if (u.bones.upperLegL) u.bones.upperLegL.rotateX(-0.06);
  if (u.bones.upperLegR) u.bones.upperLegR.rotateX(-0.06);
}

function applyJockeyPose(u, pose) {
  const phase = u.stridePhase || 0;
  const side = Math.sin(phase);
  if (u.bones.hips) {
    u.bones.hips.rotateX(0.18);
    u.bones.hips.rotateY(side * 0.10);
  }
  if (u.bones.abdomen) u.bones.abdomen.rotateX(0.34);
  if (u.bones.torso) u.bones.torso.rotateX(0.16);
  if (u.bones.upperLegL) {
    u.bones.upperLegL.rotateX(0.28);
    u.bones.upperLegL.rotateZ(0.26 + side * 0.12);
  }
  if (u.bones.upperLegR) {
    u.bones.upperLegR.rotateX(0.28);
    u.bones.upperLegR.rotateZ(-0.26 + side * 0.12);
  }
  if (u.bones.lowerLegL) u.bones.lowerLegL.rotateX(0.52);
  if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.52);
  applyAthleticArms(u, pose);
  if (u.bones.head) u.bones.head.rotateX(-0.12);
  if (pose.meshDrop) {
    // reserved for callers that pass mesh context
  }
}

function compactStride(u, amount) {
  const rest = u.restPose;
  if (!rest) return;
  for (const key of ['upperLegL', 'lowerLegL', 'upperLegR', 'lowerLegR']) {
    const bone = u.bones[key];
    const quat = rest[key];
    if (bone && quat) bone.quaternion.slerp(quat, amount);
  }
}

function plantStrideFeet(u, pose) {
  const speed = pose.speed || 0;
  if (speed < 0.28 || pose.celebrate || pose.slide) return;
  const phase = u.stridePhase || 0;
  const leftPlant = Math.max(0, Math.cos(phase));
  const rightPlant = Math.max(0, -Math.cos(phase));
  const lock = (bone, plant) => {
    if (!bone || plant < 0.42) return;
    const flatten = (plant - 0.42) / 0.58;
    bone.rotateX(0.10 * flatten);
  };
  lock(u.bones.footL, leftPlant);
  lock(u.bones.footR, rightPlant);
}

function applyRunPose(u, pose) {
  const speed = pose.speed || 0;
  const sprint = speed > 6.15 || !!pose.sprint;
  const run = speed > 3.2;
  const backpedal = !!pose.backpedal;
  const phase = u.stridePhase || 0;
  const swing = Math.sin(phase);
  // Model local +Z is travel after the Y=PI/2 rig turn.
  // Positive rotateX pitches the chest toward +Z / forward.
  const lean = backpedal ? -0.05 : sprint ? 0.16 : run ? 0.11 : 0.07;
  if (u.bones.abdomen) u.bones.abdomen.rotateX(lean);
  if (u.bones.torso) u.bones.torso.rotateX(lean * 0.42);
  if (u.bones.head) u.bones.head.rotateX(-lean * 0.06);
  if (u.bones.neck) u.bones.neck.rotateX(-lean * 0.04);
  if (u.bones.hips) u.bones.hips.rotateY(swing * (sprint ? 0.14 : 0.10));
  if (u.bones.abdomen) u.bones.abdomen.rotateY(-swing * (sprint ? 0.12 : 0.08));
  if (u.bones.torso) u.bones.torso.rotateY(-swing * (sprint ? 0.10 : 0.07));

  applyAthleticArms(u, pose);
  compactStride(u, sprint ? 0.04 : 0.02);
  plantStrideFeet(u, pose);
}

function applyJostlePose(u, pose) {
  const amt = THREE.MathUtils.clamp(pose.jostle || 0, 0, 1);
  if (amt <= 0.02) return;
  const side = pose.jostleSide || 1;
  // Compact tucked-arm shoulder dip. Upper arms stay 10–25° from the ribs;
  // elbows stay 85–115° forward-down. Forearms never splay sideways.
  if (u.bones.abdomen) {
    u.bones.abdomen.rotateX(0.18 * amt);
    u.bones.abdomen.rotateZ(-side * 0.16 * amt);
  }
  if (u.bones.torso) u.bones.torso.rotateZ(-side * 0.10 * amt);
  if (u.restPose) {
    for (const key of ['shoulderL', 'shoulderR', 'upperArmL', 'upperArmR', 'lowerArmL', 'lowerArmR', 'palmL', 'palmR']) {
      const bone = u.bones[key];
      const quat = u.restPose[key];
      if (bone && quat) bone.quaternion.slerp(quat, 0.82 * amt);
    }
  }
  applyAthleticArms(u, pose);
  if (u.bones.upperArmL) u.bones.upperArmL.rotateY(-0.04);
  if (u.bones.upperArmR) u.bones.upperArmR.rotateY(0.04);
  if (side > 0) {
    if (u.bones.shoulderR) u.bones.shoulderR.rotateZ(0.06 * amt);
    if (u.bones.abdomen) u.bones.abdomen.rotateZ(-0.06 * amt);
  } else {
    if (u.bones.shoulderL) u.bones.shoulderL.rotateZ(-0.06 * amt);
    if (u.bones.abdomen) u.bones.abdomen.rotateZ(0.06 * amt);
  }
  if (u.bones.fingersL) u.bones.fingersL.rotateX(-0.34);
  if (u.bones.fingersR) u.bones.fingersR.rotateX(-0.34);
  if (u.bones.head) u.bones.head.rotateY(side * 0.14 * amt);
  if (u.bones.lowerLegL) u.bones.lowerLegL.rotateX(0.18 * amt);
  if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.18 * amt);
}

// Three.js skips a bone write when the clip value matches the previous
// sample. Procedural offsets would then stack every frame and fold the
// runner over. Restore the mixer pose before the next update.
function restoreAnimatedPose(u) {
  if (!u.animPose) return;
  for (const key of Object.keys(u.bones)) {
    const bone = u.bones[key];
    const quat = u.animPose[key];
    if (bone && quat) bone.quaternion.copy(quat);
  }
}

function captureAnimatedPose(u) {
  if (!u.animPose) u.animPose = {};
  for (const key of Object.keys(u.bones)) {
    const bone = u.bones[key];
    if (!bone) continue;
    if (!u.animPose[key]) u.animPose[key] = bone.quaternion.clone();
    else u.animPose[key].copy(bone.quaternion);
  }
}

function captureRestPose(u) {
  if (u.restPose) return;
  u.restPose = {};
  for (const key of Object.keys(u.bones)) {
    const bone = u.bones[key];
    if (bone) u.restPose[key] = bone.quaternion.clone();
  }
}

function fadeTo(u, name, duration = 0.22) {
  if (!u.actions[name] || u.current === name) return;
  const next = u.actions[name];
  const prev = u.actions[u.current];
  next.reset();
  next.setEffectiveWeight(1);
  next.play();
  if (prev) next.crossFadeFrom(prev, duration, false);
  u.current = name;
}

function blendDisplayedPose(u, dt) {
  if (!u.blendPose) {
    u.blendPose = {};
    for (const key of Object.keys(u.bones)) {
      const bone = u.bones[key];
      if (bone) u.blendPose[key] = bone.quaternion.clone();
    }
    return;
  }
  const lambda = 11.4;
  const a = 1 - Math.exp(-lambda * Math.max(dt || 1 / 60, 1 / 120));
  for (const key of Object.keys(u.bones)) {
    const bone = u.bones[key];
    if (!bone) continue;
    if (!u.blendPose[key]) u.blendPose[key] = bone.quaternion.clone();
    else {
      u.blendPose[key].slerp(bone.quaternion, a);
      bone.quaternion.copy(u.blendPose[key]);
    }
  }
}

export function animatePlayer(mesh, pose, dt) {
  const u = mesh.userData;
  if (!u?.mixer) return;
  captureRestPose(u);
  const name = clipName(pose);
  fadeTo(u, name, name === 'Man_Walk' || name === 'Man_Run' ? 0.26 : 0.22);
  const action = u.actions[u.current];
  const speed = pose.speed || 0;
  if (action) {
    if (u.current === 'Man_Walk' || u.current === 'Man_Run') {
      const sprinting = u.current === 'Man_Run' || pose.sprint || speed > 6.15;
      const strideLength = pose.backpedal
        ? 1.08
        : sprinting
          ? 1.84
          : speed > 3.6
            ? 1.46
            : 1.24;
      const cycle = action.getClip().duration || 1;
      u.strideLength = strideLength;
      const px = mesh.position.x;
      const pz = mesh.position.z;
      let ds = speed * dt;
      if (u.lastStrideX != null) {
        ds = Math.hypot(px - u.lastStrideX, pz - u.lastStrideZ);
      }
      u.lastStrideX = px;
      u.lastStrideZ = pz;
      u.stridePhase = (u.stridePhase || 0) + ds / Math.max(0.35, strideLength) * Math.PI * 2;
      u.gait = u.stridePhase;
      action.setEffectiveTimeScale(0);
      const t = ((u.stridePhase / (Math.PI * 2)) % 1) * cycle;
      action.time = t;
    } else {
      action.setEffectiveTimeScale(1);
    }
  }
  restoreAnimatedPose(u);
  u.mixer.update(dt);
  captureAnimatedPose(u);
  if ((pose.speed || 0) < 0.4 && !pose.celebrate && !pose.slide) tuckArms(u, 0.55);

  if ((pose.rouletteT || 0) > 0 && u.bones.hips) {
    const window = 0.62;
    const t = 1 - Math.min(1, pose.rouletteT / window);
    const spin = t * Math.PI * 2 * (pose.rouletteSide || 1);
    const drag = Math.sin(t * Math.PI * 4);
    u.bones.hips.rotateY(spin * 0.42);
    if (u.bones.abdomen) u.bones.abdomen.rotateY(spin * 0.38);
    if (u.bones.torso) u.bones.torso.rotateY(spin * 0.28);
    if (u.bones.upperLegL) {
      u.bones.upperLegL.rotateX(-0.18 + 0.42 * Math.max(0, drag));
      u.bones.upperLegL.rotateZ(0.22 * drag);
    }
    if (u.bones.upperLegR) {
      u.bones.upperLegR.rotateX(-0.18 + 0.42 * Math.max(0, -drag));
      u.bones.upperLegR.rotateZ(-0.22 * drag);
    }
    if (u.bones.lowerLegL) u.bones.lowerLegL.rotateX(0.55 * Math.max(0.15, Math.abs(drag)));
    if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.55 * Math.max(0.15, Math.abs(drag)));
    if (u.bones.upperArmL) u.bones.upperArmL.rotateZ(0.42);
    if (u.bones.upperArmR) u.bones.upperArmR.rotateZ(-0.42);
    mesh.rotation.y += spin * 0.08;
  } else if ((pose.bodyFeintT || 0) > 0) {
    const window = 0.48;
    const t = 1 - Math.min(1, pose.bodyFeintT / window);
    const side = pose.bodyFeintSide || 1;
    const drop = t < 0.42 ? t / 0.42 : 1;
    const burst = t > 0.42 ? (t - 0.42) / 0.58 : 0;
    mesh.rotation.z = -side * 0.38 * drop + side * 0.12 * burst;
    mesh.rotation.x = 0.10 * drop - 0.16 * burst;
    if (u.bones.abdomen) u.bones.abdomen.rotateZ(-side * 0.46 * drop);
    if (u.bones.torso) u.bones.torso.rotateZ(-side * 0.32 * drop);
    if (u.bones.hips) u.bones.hips.rotateY(side * 0.28 * drop);
    const plantL = side < 0;
    if (plantL && u.bones.upperLegL) u.bones.upperLegL.rotateX(0.42 * drop);
    if (!plantL && u.bones.upperLegR) u.bones.upperLegR.rotateX(0.42 * drop);
    if (plantL && u.bones.lowerLegL) u.bones.lowerLegL.rotateX(0.28 * drop);
    if (!plantL && u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.28 * drop);
    if (!plantL && u.bones.upperLegL) u.bones.upperLegL.rotateX(-0.72 * burst);
    if (plantL && u.bones.upperLegR) u.bones.upperLegR.rotateX(-0.72 * burst);
    if (u.bones.upperArmL) u.bones.upperArmL.rotateZ(side * 0.55 * drop);
    if (u.bones.upperArmR) u.bones.upperArmR.rotateZ(side * 0.55 * drop);
  } else if ((pose.stepOverT || 0) > 0 && u.bones.upperLegR) {
    const window = 0.42;
    const t = 1 - Math.min(1, pose.stepOverT / window);
    const sweep = Math.sin(t * Math.PI * 4);
    const lift = Math.abs(Math.sin(t * Math.PI * 2));
    u.bones.upperLegR.rotateX(-0.82 * lift);
    u.bones.upperLegR.rotateZ(1.05 * sweep);
    if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.52 * lift);
    if (u.bones.upperLegL) {
      u.bones.upperLegL.rotateX(-0.82 * (1 - lift));
      u.bones.upperLegL.rotateZ(-1.05 * sweep);
    }
    if (u.bones.lowerLegL) u.bones.lowerLegL.rotateX(0.52 * (1 - lift));
    if (u.bones.abdomen) u.bones.abdomen.rotateY(0.18 * sweep);
  }

  if ((pose.backheelT || 0) > 0 && u.bones.upperLegR) {
    const t = 1 - Math.min(1, pose.backheelT / 0.32);
    const flick = Math.sin(Math.min(1, t) * Math.PI);
    u.bones.upperLegR.rotateX(0.92 * flick);
    if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(-0.78 * flick);
    if (u.bones.abdomen) u.bones.abdomen.rotateY(-0.22 * flick);
    if (u.bones.upperArmL) u.bones.upperArmL.rotateZ(0.28 * flick);
  } else if ((pose.rabonaT || 0) > 0 && u.bones.upperLegR) {
    const t = 1 - Math.min(1, pose.rabonaT / 0.46);
    const wrap = Math.sin(Math.min(1, t) * Math.PI);
    u.bones.upperLegR.rotateX(-1.18 * wrap);
    u.bones.upperLegR.rotateZ(-1.22 * wrap);
    if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.84 * wrap);
    if (u.bones.upperLegL) u.bones.upperLegL.rotateZ(0.28 * wrap);
    if (u.bones.abdomen) u.bones.abdomen.rotateY(0.42 * wrap);
    if (u.bones.upperArmL) u.bones.upperArmL.rotateZ(0.55 * wrap);
    if (u.bones.upperArmR) u.bones.upperArmR.rotateZ(-0.38 * wrap);
  } else if ((pose.trapT || 0) > 0 && u.bones.upperLegR) {
    const t = 1 - Math.min(1, pose.trapT / 0.28);
    const trap = Math.sin(Math.min(1, t) * Math.PI);
    u.bones.upperLegR.rotateX(-0.42 * trap);
    if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.78 * trap);
    if (u.bones.abdomen) u.bones.abdomen.rotateX(0.18 * trap);
    if (u.bones.upperLegL) u.bones.upperLegL.rotateX(0.12 * trap);
  } else if (pose.kickT > 0 && (u.bones.upperLegR || u.bones.upperLegL)) {
    const window = pose.volley ? 0.32 : pose.shot ? 0.46 : 0.34;
    const t = 1 - Math.min(1, pose.kickT / window);
    const wind = t < 0.38 ? t / 0.38 : 1;
    const strike = t < 0.38 ? 0 : Math.min(1, (t - 0.38) / 0.34);
    const follow = t > 0.72 ? (t - 0.72) / 0.28 : 0;
    const kick = Math.sin(Math.min(1, strike) * Math.PI);
    const reach = pose.volley ? 1.42 : pose.shot ? 1.18 : 0.78;
    const left = pose.foot === 'L';
    const plantUpper = left ? u.bones.upperLegR : u.bones.upperLegL;
    const plantLower = left ? u.bones.lowerLegR : u.bones.lowerLegL;
    const kickUpper = left ? u.bones.upperLegL : u.bones.upperLegR;
    const kickLower = left ? u.bones.lowerLegL : u.bones.lowerLegR;
    const hipSign = left ? 1 : -1;
    if (plantUpper) {
      plantUpper.rotateX((pose.volley ? 0.18 : 0.28) * wind);
      plantUpper.rotateZ((left ? -0.12 : 0.12) * wind);
    }
    if (plantLower) plantLower.rotateX(0.32 * wind);
    if (kickUpper) {
      kickUpper.rotateX(-reach * kick - 0.48 * wind * (1 - strike) + 0.36 * follow);
      if (pose.volley) kickUpper.rotateZ(hipSign * -0.42 * kick);
    }
    if (kickLower) kickLower.rotateX((pose.volley ? 0.92 : 0.62) * kick - 0.38 * wind * (1 - strike));
    if (u.bones.hips) u.bones.hips.rotateY(hipSign * ((pose.volley ? 0.52 : 0.40) * kick + 0.22 * wind + 0.18 * follow));
    if (u.bones.abdomen) u.bones.abdomen.rotateY(hipSign * (0.32 * kick + 0.16 * follow));
    if (u.bones.torso) u.bones.torso.rotateY(hipSign * (0.28 * kick + 0.20 * follow));
    if (u.bones.abdomen) u.bones.abdomen.rotateX((pose.volley ? 0.22 : 0.10) * kick + 0.08 * follow);
    if (u.bones.torso && pose.volley) u.bones.torso.rotateX(0.18 * kick);
    if (u.bones.upperArmL) u.bones.upperArmL.rotateZ((pose.volley ? 0.38 : 0.16) * kick);
    if (u.bones.upperArmR) u.bones.upperArmR.rotateZ((pose.volley ? -0.34 : -0.14) * kick);
    if (pose.volley) {
      mesh.position.y = Math.max(mesh.position.y, 0.10 + kick * 0.16);
      mesh.rotation.x = 0.12 * kick;
    }
  }

  if (pose.throwIn) {
    applyThrowPose(u, pose.throwSwing || 0);
    mesh.updateMatrixWorld(true);
    mesh.traverse((obj) => obj.skeleton?.update());
  } else if (pose.jockey && !pose.celebrate) {
    applyJockeyPose(u, pose);
    mesh.position.y = Math.min(mesh.position.y, 0) - 0.07;
    mesh.rotation.x = 0.10;
  } else if ((u.current === 'Man_Walk' || u.current === 'Man_Run') && !pose.celebrate) {
    applyRunPose(u, pose);
  } else if (!pose.celebrate && !pose.slide) {
    applyIdleArms(u, pose);
  }

  if (pose.celebrate) {
    applyCelebratePose(u, pose);
  }

  if (pose.trophyLift) {
    applyCelebratePose(u, { ...pose, celebrate: true, celebStyle: 'trophy' });
  }

  if (pose.shield) {
    applyShieldPose(u);
  }

  if ((pose.jostle || 0) > 0.02) {
    applyJostlePose(u, pose);
  }

  if ((pose.brakeT || 0) > 0 || (pose.cutPlant || 0) > 0) {
    const plant = Math.min(1, Math.max(pose.brakeT || 0, pose.cutPlant || 0) / 0.22);
    const braking = (pose.brakeT || 0) > 0 && (pose.cutPlant || 0) <= 0.02;
    const outside = pose.cutSide || 1;
    const hipDrop = Math.min(1, pose.hipDrop || plant);
    const chop = Math.sin((pose.time || 0) * 22.0);
    if (braking) {
      mesh.rotation.x = -0.22 * plant;
      mesh.rotation.z = chop * 0.06 * plant;
      if (u.bones.abdomen) u.bones.abdomen.rotateX(-0.28 * plant);
      if (u.bones.torso) u.bones.torso.rotateX(-0.16 * plant);
      if (u.bones.head) u.bones.head.rotateX(0.10 * plant);
      if (u.bones.upperLegL) u.bones.upperLegL.rotateX((0.22 + chop * 0.18) * plant);
      if (u.bones.upperLegR) u.bones.upperLegR.rotateX((0.22 - chop * 0.18) * plant);
      if (u.bones.lowerLegL) u.bones.lowerLegL.rotateX((0.28 - chop * 0.10) * plant);
      if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX((0.28 + chop * 0.10) * plant);
      if (u.bones.upperArmL) u.bones.upperArmL.rotateZ(0.18 * plant);
      if (u.bones.upperArmR) u.bones.upperArmR.rotateZ(-0.18 * plant);
    } else {
      mesh.rotation.x = 0.16 * plant;
      mesh.rotation.z = -outside * 0.30 * hipDrop;
      const counter = Math.sin((pose.time || 0) * 9.4) * 0.10 * plant;
      if (u.bones.upperArmL) {
        u.bones.upperArmL.rotateZ((outside >= 0 ? 0.22 : -0.10) * plant + counter);
        u.bones.upperArmL.rotateY(-0.08 * plant);
      }
      if (u.bones.upperArmR) {
        u.bones.upperArmR.rotateZ((outside >= 0 ? 0.10 : -0.22) * plant - counter);
        u.bones.upperArmR.rotateY(0.08 * plant);
      }
      if (u.bones.lowerArmL) u.bones.lowerArmL.rotateZ(-0.12 * plant);
      if (u.bones.lowerArmR) u.bones.lowerArmR.rotateZ(0.12 * plant);
      if (u.bones.hips) {
        u.bones.hips.rotateZ(-outside * 0.22 * hipDrop);
        u.bones.hips.rotateY(0.18 * plant * outside);
      }
      if (u.bones.abdomen) {
        u.bones.abdomen.rotateX(-0.22 * plant);
        u.bones.abdomen.rotateZ(-outside * 0.16 * hipDrop);
      }
      if (u.bones.torso) {
        u.bones.torso.rotateX(-0.10 * plant);
        u.bones.torso.rotateZ(-outside * 0.10 * hipDrop);
      }
      if (outside >= 0) {
        if (u.bones.upperLegL) u.bones.upperLegL.rotateX(0.40 * plant);
        if (u.bones.lowerLegL) u.bones.lowerLegL.rotateX(0.30 * plant);
        if (u.bones.upperLegR) u.bones.upperLegR.rotateX(-0.18 * plant);
      } else {
        if (u.bones.upperLegR) u.bones.upperLegR.rotateX(0.40 * plant);
        if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.30 * plant);
        if (u.bones.upperLegL) u.bones.upperLegL.rotateX(-0.18 * plant);
      }
    }
  }

  if ((pose.stumbleT || 0) > 0) {
    const wobble = Math.min(1, pose.stumbleT / 0.28);
    const recover = pose.stumbleT < 0.18 ? (0.18 - pose.stumbleT) / 0.18 : 0;
    const step = Math.sin((pose.time || 0) * 18.0);
    mesh.rotation.z = 0.18 * wobble * (1 - recover * 0.55);
    if (u.bones.abdomen) u.bones.abdomen.rotateX(-0.14 * wobble + 0.10 * recover);
    if (u.bones.upperArmL) u.bones.upperArmL.rotateZ(0.24 * wobble);
    if (u.bones.upperArmR) u.bones.upperArmR.rotateZ(-0.20 * wobble);
    if (u.bones.upperLegL) u.bones.upperLegL.rotateX((-0.28 + step * 0.16) * (wobble + recover));
    if (u.bones.upperLegR) u.bones.upperLegR.rotateX((0.22 - step * 0.16) * (wobble + recover));
    if (u.bones.lowerLegL) u.bones.lowerLegL.rotateX(0.24 * recover);
    if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.18 * recover);
    if (u.bones.hips) u.bones.hips.rotateY(step * 0.10 * recover);
  }

  if ((pose.fakeShotT || 0) > 0) {
    applyFakeShotPose(u, pose);
  }

  if (pose.cardRaise) {
    setArm(u, 'R', -2.42, -0.08, -0.18, -0.12);
    setArm(u, 'L', -0.18, 0.16, 0.38, -0.42);
    if (u.bones.head) u.bones.head.rotation.x -= 0.08;
  }

  if (pose.slide && pose.tackleT > 0) {
    const t = 1 - Math.min(1, pose.tackleT / 0.52);
    const extend = Math.sin(Math.min(1, t) * Math.PI);
    mesh.rotation.z = -1.12 * Math.max(0.55, extend);
    mesh.rotation.x = 0.28 * extend;
    mesh.position.y = -0.06 + extend * 0.04;
    if (u.bones.upperLegR) {
      u.bones.upperLegR.rotateX(-1.18 * extend);
      u.bones.upperLegR.rotateZ(-0.22 * extend);
    }
    if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.18 * extend);
    if (u.bones.upperLegL) {
      u.bones.upperLegL.rotateX(0.92 * extend);
      u.bones.upperLegL.rotateZ(0.38 * extend);
    }
    if (u.bones.lowerLegL) u.bones.lowerLegL.rotateX(-1.22 * extend);
    if (u.bones.abdomen) u.bones.abdomen.rotateX(0.22 * extend);
    if (u.bones.upperArmL) u.bones.upperArmL.rotateZ(0.72 * extend);
    if (u.bones.upperArmR) u.bones.upperArmR.rotateZ(-0.48 * extend);
  } else if (pose.tackleT > 0 && !pose.slide) {
    mesh.rotation.z = -0.16;
    mesh.position.y = 0;
    if (u.bones.upperLegR) u.bones.upperLegR.rotateX(-0.55);
    if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.28);
  } else if ((pose.bicycleT || 0) > 0) {
    const t = 1 - Math.min(1, pose.bicycleT / 0.72);
    const flip = Math.sin(Math.min(1, t) * Math.PI);
    mesh.rotation.x = -1.92 * flip;
    mesh.rotation.z = 0.12 * flip;
    mesh.position.y = 0.22 + flip * 0.78;
    if (u.bones.upperLegR) u.bones.upperLegR.rotateX(-1.35 * flip);
    if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.85 * flip);
    if (u.bones.upperLegL) u.bones.upperLegL.rotateX(0.55 * flip);
    if (u.bones.upperArmL) u.bones.upperArmL.rotateZ(0.95 * flip);
    if (u.bones.upperArmR) u.bones.upperArmR.rotateZ(-0.95 * flip);
    if (u.bones.head) u.bones.head.rotateX(0.35 * flip);
  } else if ((pose.diveHeaderT || 0) > 0) {
    const t = 1 - Math.min(1, pose.diveHeaderT / 0.62);
    const lunge = Math.sin(Math.min(1, t) * Math.PI);
    const recover = t > 0.62 ? (t - 0.62) / 0.38 : 0;
    mesh.rotation.x = 1.28 * lunge;
    mesh.rotation.z = -0.16 * lunge;
    mesh.position.y = 0.10 + lunge * 0.50 - recover * 0.06;
    if (u.bones.upperArmL) {
      u.bones.upperArmL.rotation.x = -1.28 * lunge;
      u.bones.upperArmL.rotation.z = 0.62 * lunge;
    }
    if (u.bones.upperArmR) {
      u.bones.upperArmR.rotation.x = -1.28 * lunge;
      u.bones.upperArmR.rotation.z = -0.62 * lunge;
    }
    if (u.bones.head) u.bones.head.rotateX(-0.50 * lunge);
    if (u.bones.abdomen) u.bones.abdomen.rotateX(0.34 * lunge);
    if (u.bones.upperLegL) u.bones.upperLegL.rotateX(-0.42 * lunge);
    if (u.bones.upperLegR) u.bones.upperLegR.rotateX(0.28 * lunge);
  } else if ((pose.headerT || 0) > 0) {
    const t = 1 - Math.min(1, pose.headerT / 0.52);
    const hop = Math.sin(Math.min(1, t) * Math.PI);
    const coil = t < 0.34 ? t / 0.34 : 1;
    mesh.rotation.z = 0;
    mesh.rotation.x = -0.08 * hop;
    mesh.position.y = hop * 0.68;
    if (u.bones.abdomen) u.bones.abdomen.rotateX(0.10 + hop * 0.22);
    if (u.bones.torso) u.bones.torso.rotateX(0.10 + hop * 0.08);
    if (u.bones.head) u.bones.head.rotateX(-0.18 - hop * 0.36);
    if (u.bones.upperArmL) u.bones.upperArmL.rotateZ(0.52 * hop);
    if (u.bones.upperArmR) u.bones.upperArmR.rotateZ(-0.52 * hop);
    if (u.bones.upperLegL) u.bones.upperLegL.rotateX(-0.38 * coil);
    if (u.bones.upperLegR) u.bones.upperLegR.rotateX(-0.32 * coil);
    if (u.bones.lowerLegL) u.bones.lowerLegL.rotateX(0.55 * coil);
    if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.48 * coil);
  } else if (pose.diveT > 0 && pose.keeperDive) {
    const tip = !!pose.tipSave;
    const t = 1 - Math.min(1, pose.diveT / (tip ? 0.68 : 0.56));
    const stretch = Math.sin(Math.min(1, t) * Math.PI);
    const side = pose.diveSide || 1;
    mesh.rotation.z = side * (tip ? -1.74 : -1.42) * stretch;
    mesh.rotation.x = tip ? -0.32 * stretch : -0.12 * stretch;
    mesh.position.y = stretch * (tip ? 0.62 : 0.28);
    if (u.bones.upperArmL) {
      const lead = side > 0;
      u.bones.upperArmL.rotation.z = lead ? (tip ? 1.96 : 1.28) * stretch : (tip ? 0.22 : 0.35) * stretch;
      u.bones.upperArmL.rotation.x = (tip && lead ? -1.78 : -0.95) * stretch;
    }
    if (u.bones.upperArmR) {
      const lead = side < 0;
      u.bones.upperArmR.rotation.z = lead ? (tip ? -1.96 : -1.28) * stretch : (tip ? -0.22 : -0.35) * stretch;
      u.bones.upperArmR.rotation.x = (tip && lead ? -1.78 : -0.95) * stretch;
    }
    if (u.bones.lowerArmL && tip && side > 0) u.bones.lowerArmL.rotateX(-0.52 * stretch);
    if (u.bones.lowerArmR && tip && side < 0) u.bones.lowerArmR.rotateX(-0.52 * stretch);
    if (u.bones.palmL && tip && side > 0) u.bones.palmL.rotateX(-0.34 * stretch);
    if (u.bones.palmR && tip && side < 0) u.bones.palmR.rotateX(-0.34 * stretch);
    if (u.bones.head) u.bones.head.rotateX((tip ? -0.38 : -0.16) * stretch);
    if (u.bones.abdomen) u.bones.abdomen.rotateZ(side * (tip ? 0.22 : 0.10) * stretch);
    if (u.bones.upperLegL) u.bones.upperLegL.rotateX(-0.28 * stretch);
    if (u.bones.upperLegR) u.bones.upperLegR.rotateX(0.18 * stretch);
  } else if ((pose.gkRollT || 0) > 0 && pose.keeperDive) {
    const t = 1 - Math.min(1, pose.gkRollT / 0.48);
    const roll = Math.sin(Math.min(1, t) * Math.PI);
    const side = pose.diveSide || 1;
    mesh.rotation.z = side * (-1.15 + t * 1.05);
    mesh.rotation.x = 0.42 * roll;
    mesh.position.y = 0.08 + roll * 0.10;
    if (u.bones.abdomen) u.bones.abdomen.rotateX(0.28 * roll);
    if (u.bones.upperArmL) u.bones.upperArmL.rotateZ(0.55 * roll);
    if (u.bones.upperArmR) u.bones.upperArmR.rotateZ(-0.55 * roll);
  } else if (!pose.celebrate) {
    mesh.rotation.z = 0;
    mesh.rotation.x = 0;
    if (!pose.diveT) mesh.position.y = 0;
    if ((pose.brakeT || 0) > 0 || (pose.cutPlant || 0) > 0 || (pose.hipDrop || 0) > 0) {
      const plant = Math.min(1, Math.max(pose.brakeT || 0, pose.cutPlant || 0, pose.hipDrop || 0) / 0.22);
      const braking = (pose.brakeT || 0) > 0 && (pose.cutPlant || 0) <= 0.02;
      const outside = pose.cutSide || 1;
      mesh.rotation.x = (braking ? -0.22 : 0.16) * plant;
      mesh.rotation.z = braking ? 0 : -outside * 0.30 * plant;
    } else if ((pose.stumbleT || 0) > 0) {
      const wobble = Math.min(1, pose.stumbleT / 0.28);
      mesh.rotation.z = 0.18 * wobble;
    }
  }

  const aerialPose = (pose.bicycleT || 0) > 0 || (pose.diveHeaderT || 0) > 0;
  if (pose.celebrate) {
    u.celebrateT += dt;
    if (pose.celebStyle === 'kneeslide' && pose.celebSlide) {
      mesh.rotation.z = -0.22;
      mesh.rotation.x = 0.22;
      mesh.position.y = -0.36;
    } else if (pose.celebStyle === 'airplane') {
      mesh.rotation.x = 0.12;
      mesh.position.y = 0.04 + Math.abs(Math.sin(u.celebrateT * 5.2)) * 0.03;
    } else if (pose.celebStyle === 'fist') {
      mesh.rotation.x = 0.06;
      mesh.position.y = Math.abs(Math.sin(u.celebrateT * 8.2)) * 0.18;
    } else if (pose.celebStyle === 'trophy') {
      mesh.rotation.x = 0;
      mesh.position.y = 0.02 + Math.abs(Math.sin(u.celebrateT * 4.6)) * 0.05;
    } else {
      mesh.rotation.x = 0;
      mesh.position.y = Math.abs(Math.sin(u.celebrateT * (5.2 + (pose.celebArm || 0.5) * 2.4))) * (0.03 + (pose.slotBob || 0.02));
    }
  } else {
    u.celebrateT = 0;
    if (!aerialPose) mesh.rotation.x = 0;
    if (pose.trophyLift) {
      u.celebrateT = (u.trophyT || 0) + dt;
      u.trophyT = u.celebrateT;
      mesh.position.y = 0.02 + Math.abs(Math.sin((u.trophyT || 0) * 4.6)) * 0.05;
    } else {
      u.trophyT = 0;
    }
    if (pose.clapJump) {
      mesh.position.y = Math.abs(Math.sin((pose.celebPhase || 0) + (pose.time || 0) * 8.4)) * 0.16;
    }
  }

  blendDisplayedPose(u, dt);
  if (u.rigidLegs) syncRigidLegs(mesh);
  clampBootRig(mesh);
  mesh.traverse((obj) => {
    if (obj.isSkinnedMesh && obj.skeleton) obj.skeleton.update();
  });
  bakeWeldedDisplay(mesh);

  if (pose.wallJumpT > 0) {
    const t = 1 - Math.min(1, pose.wallJumpT / 0.58);
    mesh.position.y = Math.sin(Math.min(1, t) * Math.PI) * 0.86;
  }

  if (pose.diveT > 0 && !pose.keeperDive) {
    const t = 1 - Math.min(1, pose.diveT / 0.48);
    mesh.position.y = Math.max(mesh.position.y, Math.sin(Math.min(1, t) * Math.PI) * 0.18);
  }
}

export function setKit(mesh, kit) {
  void mesh;
  void kit;
}
