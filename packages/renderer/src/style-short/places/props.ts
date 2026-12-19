// Placed props (vocab.ts PROPS of kind "placed"), built in the kits' manner: painted boxes and simple solids, a soft
// roughness, shadows on. Each builder returns a group with its origin at the bottom centre.
import * as THREE from 'three';
import { canvasTexture, paint } from '../engine/paint';

const std = (color: string, rough = 0.8, metal = 0, emissive?: string, ei = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...(emissive ? { emissive, emissiveIntensity: ei } : {}) });

function add(g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  g.add(o);
  return o;
}

function parcel() {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(0.5, 0.36, 0.4), std('#c8965a', 0.9), 0, 0.18, 0);
  add(g, new THREE.BoxGeometry(0.08, 0.365, 0.405), std('#d8c8a0', 0.6), 0, 0.18, 0);
  return g;
}

function pottedPlant() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.2, 0.15, 0.36, 18), std('#b0583a', 0.8), 0, 0.18, 0);
  const leaf = std('#3e7a3a', 0.7);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const l = add(g, new THREE.SphereGeometry(0.16, 10, 8), leaf, Math.cos(a) * 0.14, 0.62 + (i % 3) * 0.16, Math.sin(a) * 0.14);
    l.scale.set(1, 1.5, 0.6);
    l.rotation.y = a;
  }
  return g;
}

function laptop() {
  const g = new THREE.Group();
  const shell = std('#b8bcc4', 0.3, 0.7);
  add(g, new THREE.BoxGeometry(0.36, 0.02, 0.26), shell, 0, 0.01, 0);
  const lid = add(g, new THREE.BoxGeometry(0.36, 0.24, 0.012), shell, 0, 0.13, -0.13);
  lid.rotation.x = -0.25;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.35, 1.6) }));
  screen.position.set(0, 0.13, -0.122);
  screen.rotation.x = -0.25;
  g.add(screen);
  return g;
}

let billTex: THREE.Texture | null = null;
function cashStack() {
  billTex ??= canvasTexture(256, 128, (c) => {
    c.fillStyle = '#7fae6a';
    c.fillRect(0, 0, 256, 128);
    c.fillStyle = '#f4ecd0';
    c.fillRect(110, 0, 36, 128);
    c.fillStyle = '#2e5a2a';
    c.font = '900 40px Inter';
    c.textAlign = 'center';
    c.fillText('$', 60, 80);
    c.fillText('$', 196, 80);
  });
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ map: billTex, roughness: 0.85 });
  for (let k = 0; k < 4; k++) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) add(g, new THREE.BoxGeometry(0.28, 0.12, 0.17), m, -0.15 + i * 0.3, 0.06 + k * 0.122, -0.09 + j * 0.18).rotation.y = (i + j + k) % 2 ? 0.03 : -0.02;
  return g;
}

function crate() {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(0.6, 0.5, 0.5), paint('wood', { base: '#9a6a3a', seed: 77, grime: 0.15 }), 0, 0.25, 0);
  return g;
}

export const PROP_BUILDERS: Record<string, () => THREE.Group> = { parcel, potted_plant: pottedPlant, laptop, cash_stack: cashStack, crate };
