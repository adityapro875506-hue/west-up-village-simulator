// Street lamps on the power poles: a bracket, a bulb and a pool of light at night.
import * as THREE from 'three';
import { Frame } from './Frame.js';
import { POLES } from './villageLayout.js';

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(0.45, '#666666');
  gradient.addColorStop(1, '#000000');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export function buildLamps(context) {
  const { metal, lamp } = context.materials;
  const circles = [];
  for (const { x, z } of POLES) {
    const frame = new Frame(context, x, z);
    frame.box(metal, [1.1, 0.05, 0.05], [-0.55, 5.1, 0], 0x55595c);
    frame.box(metal, [0.34, 0.1, 0.18], [-1.12, 5.06, 0], 0x55595c);
    frame.box(lamp, [0.24, 0.05, 0.14], [-1.12, 4.99, 0], 0xfff0c8);
    const circle = new THREE.CircleGeometry(3.6, 20);
    circle.rotateX(-Math.PI / 2);
    circle.translate(x - 1.3, 0.045, z);
    circles.push(circle);
  }
  const material = new THREE.MeshBasicMaterial({
    map: glowTexture(),
    color: 0xffa348,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const positions = [];
  const uvs = [];
  for (const circle of circles) {
    const flat = circle.toNonIndexed();
    positions.push(...flat.attributes.position.array);
    uvs.push(...flat.attributes.uv.array);
    circle.dispose();
    flat.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const pools = new THREE.Mesh(geometry, material);
  pools.visible = false;
  context.scene.add(pools);

  return {
    setNight(night) {
      material.opacity = night * 0.42;
      pools.visible = night > 0.02;
    },
  };
}
