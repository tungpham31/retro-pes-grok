import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const SKINS = [0xf1c7a1, 0xc68642, 0x8d5524, 0xe0ac69, 0xffdbac, 0xa86b3c, 0x6b4226, 0xd4a574];
const HAIRS = [0x1c1917, 0x3f2a1d, 0x111827, 0x6b4423, 0x292524, 0x44403c, 0x7c4a2d, 0xc4a574];

let athleteGltf = null;
let athleteHeight = 4.84;
let loading = null;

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

function shrinkEyeSpheres(geometry) {
  const pos = geometry.attributes.position;
  if (!pos) return;
  const centers = [
    { x: -0.1077, y: 4.4673, z: 0.1821 },
    { x: 0.1077, y: 4.4673, z: 0.1821 },
  ];
  const scale = 0.8;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 4) continue;
    const x = pos.getX(i);
    const center = x < 0 ? centers[0] : centers[1];
    pos.setXYZ(
      i,
      center.x + (x - center.x) * scale,
      center.y + (y - center.y) * scale,
      center.z + (pos.getZ(i) - center.z) * 0.78,
    );
  }
  pos.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

function prepareAthlete(gltf) {
  gltf.scene.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if (mat?.name === 'Eyes') shrinkEyeSpheres(obj.geometry);
    ensureCylindricalUVs(obj.geometry);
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

function shirtTexture(kit, number) {
  const shirt = cssColor(kit.shirt);
  const trim = cssColor(kit.trim || '#f8fafc');
  const pattern = cssColor(kit.patternColor || kit.trim || '#f8fafc');
  return canvasTexture((g, w, h) => {
    g.fillStyle = shirt;
    g.fillRect(0, 0, w, h);
    if (kit.pattern === 'stripes') {
      g.fillStyle = pattern;
      const stripe = w / 16;
      for (let i = 0; i < 16; i += 2) g.fillRect(i * stripe, 0, stripe, h);
    } else if (kit.pattern === 'hoops') {
      g.fillStyle = pattern;
      const band = h / 10;
      for (let i = 0; i < 10; i += 2) g.fillRect(0, i * band, w, band);
    }
    const shade = g.createLinearGradient(0, 0, w, 0);
    shade.addColorStop(0, 'rgba(0,0,0,0.28)');
    shade.addColorStop(0.5, 'rgba(255,255,255,0.08)');
    shade.addColorStop(1, 'rgba(0,0,0,0.28)');
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
    g.fillStyle = trim;
    g.fillRect(0, h * 0.9, w, h * 0.1);
    g.fillRect(0, 0, w, h * 0.06);
    g.fillStyle = shirt;
    g.fillRect(w * 0.42, h * 0.9, w * 0.16, h * 0.08);
    const ink = luminance(shirt) > 0.62 ? '#1f2937' : '#f8fafc';
    g.fillStyle = ink;
    g.font = 'bold 92px Arial Black, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(number), w * 0.02, h * 0.48);
    g.fillText(String(number), w * 0.98, h * 0.48);
    g.font = 'bold 54px Arial Black, sans-serif';
    g.fillText(String(number), w * 0.5, h * 0.42);
  }, 512, 512);
}

function shortsTexture(kit) {
  const shorts = cssColor(kit.shorts);
  const trim = cssColor(kit.trim || '#f8fafc');
  return canvasTexture((g, w, h) => {
    g.fillStyle = shorts;
    g.fillRect(0, 0, w, h);
    g.fillStyle = trim;
    g.fillRect(0, h * 0.86, w, h * 0.08);
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.fillRect(0, 0, w, h * 0.08);
  }, 128, 128);
}

function socksTexture(kit) {
  const socks = cssColor(kit.socks);
  const trim = cssColor(kit.trim || '#f8fafc');
  return canvasTexture((g, w, h) => {
    g.fillStyle = socks;
    g.fillRect(0, 0, w, h);
    g.fillStyle = trim;
    g.fillRect(0, h * 0.72, w, h * 0.1);
    g.fillStyle = '#1a1a1a';
    g.fillRect(0, 0, w, h * 0.28);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(0, h * 0.18, w, 4);
  }, 128, 128);
}

function clothMaterial(map, color) {
  return new THREE.MeshStandardMaterial({
    color: map ? 0xffffff : color,
    map: map || null,
    roughness: 0.72,
    metalness: 0.02,
  });
}

function applyKit(model, kit, index, number) {
  const skin = SKINS[index % SKINS.length];
  const hair = HAIRS[(index * 3) % HAIRS.length];
  const shirtMap = shirtTexture(kit, number);
  const shortMap = shortsTexture(kit);
  const sockMap = socksTexture(kit);
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    const source = Array.isArray(obj.material) ? obj.material : [obj.material];
    const next = source.map((mat) => {
      const name = mat?.name || '';
      if (name === 'Shirt') return clothMaterial(shirtMap, kit.shirt);
      if (name === 'Pants') return clothMaterial(shortMap, kit.shorts);
      if (name === 'Socks') return clothMaterial(sockMap, kit.socks);
      if (name === 'Skin') {
        return new THREE.MeshStandardMaterial({ color: skin, roughness: 0.62, metalness: 0.0 });
      }
      if (name === 'Hair') {
        return new THREE.MeshStandardMaterial({ color: hair, roughness: 0.78, metalness: 0.0 });
      }
      if (name === 'Eyes') {
        return new THREE.MeshLambertMaterial({ color: 0x241c16 });
      }
      return mat.clone();
    });
    obj.material = Array.isArray(obj.material) ? next : next[0];
    obj.castShadow = false;
    obj.frustumCulled = false;
  });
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
  model.traverse((obj) => {
    if (!found && obj.name === name) found = obj;
  });
  return found;
}

function clipName(pose) {
  if (pose.slide && pose.tackleT > 0) return 'Man_Roll';
  if (pose.diveT > 0) return 'Man_Jump';
  if (pose.celebrate && pose.huddle) return 'Man_Standing';
  if (pose.celebrate) return 'Man_Clapping';
  if (pose.concede) return 'Man_Standing';
  if ((pose.kickT || 0) > 0) return pose.shot ? 'Man_Punch' : 'Man_Punch';
  const speed = pose.speed || 0;
  if (speed > 4.4) return 'Man_Run';
  if (speed > 0.35) return 'Man_Walk';
  return 'Man_Idle';
}

export function createPlayerMesh(kit, index, opts = {}) {
  if (!athleteGltf) throw new Error('Athlete model is not loaded');
  const root = new THREE.Group();
  const model = cloneSkinned(athleteGltf.scene);
  const number = opts.number ?? ((index % 7) + 1);
  applyKit(model, kit, index, number);

  const scale = 1.88 / athleteHeight;
  model.scale.setScalar(scale);
  model.rotation.y = Math.PI / 2;
  model.updateMatrixWorld(true);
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
  }

  const shadowMap = canvasTexture((g, w, h) => {
    g.clearRect(0, 0, w, h);
    const grad = g.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.48);
    grad.addColorStop(0, 'rgba(0,0,0,0.55)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, 64, 64);
  shadowMap.wrapS = THREE.ClampToEdgeWrapping;
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.7),
    new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity: 0.7, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;

  const indicator = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: nameTexture('PLAYER'), transparent: true, depthTest: false }),
  );
  indicator.scale.set(1.42, 0.38, 1);
  indicator.position.y = 2.28;
  indicator.visible = false;

  const cursor = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.22, 3),
    new THREE.MeshBasicMaterial({ color: 0x2f6fe0 }),
  );
  cursor.rotation.x = Math.PI;
  cursor.position.y = 2.08;
  cursor.visible = false;

  const cursorNum = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: cursorNumberTexture(String(number)),
      transparent: true,
      depthTest: false,
    }),
  );
  cursorNum.scale.set(0.3, 0.3, 1);
  cursorNum.position.y = 2.2;
  cursorNum.visible = false;

  root.add(shadow, cursor, cursorNum, model, indicator);
  root.userData = {
    shadow,
    model,
    mixer,
    actions,
    current: 'Man_Idle',
    head: findBone(model, 'Head') || model,
    bones: {
      upperArmL: findBone(model, 'UpperArmL'),
      lowerArmL: findBone(model, 'LowerArmL'),
      upperArmR: findBone(model, 'UpperArmR'),
      lowerArmR: findBone(model, 'LowerArmR'),
      upperLegR: findBone(model, 'UpperLegR'),
      lowerLegR: findBone(model, 'LowerLegR'),
      torso: findBone(model, 'Torso'),
      head: findBone(model, 'Head'),
    },
    arrow: indicator,
    ring: cursor,
    cursor,
    cursorNum,
    indicator,
    nameSprite: indicator,
    nameLabel: '',
    setName(label) {
      const next = nameTexture(label || 'PLAYER');
      indicator.material.map = next;
      indicator.material.needsUpdate = true;
      this.nameLabel = label;
    },
    celebrateT: 0,
  };
  return root;
}

function applyHuddlePose(u, arm) {
  if (arm === 'wrap') {
    if (u.bones.upperArmL) {
      u.bones.upperArmL.rotation.z -= 2.15;
      u.bones.upperArmL.rotation.x -= 1.12;
      u.bones.upperArmL.rotation.y -= 1.08;
    }
    if (u.bones.lowerArmL) {
      u.bones.lowerArmL.rotation.z += 2.15;
      u.bones.lowerArmL.rotation.y -= 0.35;
    }
    if (u.bones.torso) u.bones.torso.rotation.y += 0.28;
    if (u.bones.head) u.bones.head.rotation.y += 0.42;
  } else {
    if (u.bones.upperArmR) {
      u.bones.upperArmR.rotation.z += 0.28;
      u.bones.upperArmR.rotation.x -= 0.12;
    }
    if (u.bones.head) u.bones.head.rotation.x -= 0.06;
  }
}

function fadeTo(u, name, duration = 0.16) {
  if (!u.actions[name] || u.current === name) return;
  const next = u.actions[name];
  const prev = u.actions[u.current];
  next.reset();
  next.setEffectiveWeight(1);
  next.play();
  if (prev) next.crossFadeFrom(prev, duration, false);
  u.current = name;
}

export function animatePlayer(mesh, pose, dt) {
  const u = mesh.userData;
  if (!u?.mixer) return;
  const name = clipName(pose);
  fadeTo(u, name, name === 'Man_Run' || name === 'Man_Walk' ? 0.12 : 0.08);
  const action = u.actions[u.current];
  if (action) {
    if (u.current === 'Man_Run') action.setEffectiveTimeScale(1.05 + Math.min(0.45, (pose.speed || 0) * 0.04));
    else if (u.current === 'Man_Walk') action.setEffectiveTimeScale(0.95 + Math.min(0.35, (pose.speed || 0) * 0.08));
    else action.setEffectiveTimeScale(1);
  }
  u.mixer.update(dt);

  if (pose.kickT > 0 && u.bones.upperLegR) {
    const window = pose.shot ? 0.42 : 0.28;
    const t = 1 - Math.min(1, pose.kickT / window);
    const kick = Math.sin(t * Math.PI);
    u.bones.upperLegR.rotateX(-0.85 * kick);
    if (u.bones.lowerLegR) u.bones.lowerLegR.rotateX(0.45 * kick);
  }

  if (pose.celebrate && pose.huddle) {
    applyHuddlePose(u, pose.huddleArm);
  }

  if (pose.slide && pose.tackleT > 0) {
    mesh.rotation.z = -0.35;
    mesh.position.y = 0.02;
  } else if (!(pose.celebrate && !pose.huddle)) {
    mesh.rotation.z = 0;
    if (!pose.diveT) mesh.position.y = 0;
  }

  if (pose.celebrate && !pose.huddle) {
    u.celebrateT += dt;
    mesh.position.y = Math.abs(Math.sin(u.celebrateT * 7.2)) * 0.08;
  } else {
    u.celebrateT = 0;
  }
}

export function setKit(mesh, kit) {
  void mesh;
  void kit;
}
