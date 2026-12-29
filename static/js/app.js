import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js";
import { OrbitControls } from "https://cdn.jsdelivr.net/npm/three@0.161.0/examples/jsm/controls/OrbitControls.js";

const tg = window.Telegram?.WebApp;
tg?.ready();
tg?.expand();

const host = document.querySelector("#board3d");
const status = document.querySelector("#status");
const rollButton = document.querySelector("#rollButton");

if (!host || !status || !rollButton) {
  throw new Error("Game elements are missing from index.html");
}

const scene = new THREE.Scene();
scene.background = new THREE.Color("#121c32");

const camera = new THREE.PerspectiveCamera(
  35,
  host.clientWidth / host.clientHeight,
  0.1,
  100
);
camera.position.set(7, 9, 10);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(host.clientWidth, host.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
host.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 9;
controls.maxDistance = 19;
controls.maxPolarAngle = Math.PI / 2.15;
controls.target.set(0, 0, 0);

scene.add(new THREE.HemisphereLight(0xffffff, 0x39435b, 2));

const keyLight = new THREE.DirectionalLight(0xffe2b0, 3);
keyLight.position.set(5, 9, 6);
keyLight.castShadow = true;
scene.add(keyLight);

const board = new THREE.Group();
scene.add(board);

function box(w, h, d, color, x, y, z, bevel = false) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({
      color,
      roughness: bevel ? 0.28 : 0.65,
      metalness: bevel ? 0.12 : 0.02
    })
  );

  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  board.add(mesh);
  return mesh;
}

box(8.4, 0.35, 8.4, "#d8c6a0", 0, -0.2, 0, true);
box(8.05, 0.12, 8.05, "#f5ead1", 0, 0.03, 0);

const colors = ["#d83b45", "#2d78d5", "#e9bd42", "#2da66c"];

const homes = [
  [-2.55, -2.55],
  [2.55, -2.55],
  [2.55, 2.55],
  [-2.55, 2.55]
];

homes.forEach(([x, z], i) => {
  box(3, 0.10, 3, colors[i], x, 0.12, z, true);
  box(2.05, 0.07, 2.05, "#f7f0df", x, 0.22, z);

  const tokenMat = new THREE.MeshStandardMaterial({
    color: colors[i],
    roughness: 0.22,
    metalness: 0.18
  });

  const tokenGeo = new THREE.CylinderGeometry(0.23, 0.27, 0.22, 32);

  [[-0.48,-0.48],[0.48,-0.48],[-0.48,0.48],[0.48,0.48]].forEach(([dx,dz]) => {
    const token = new THREE.Mesh(tokenGeo, tokenMat);
    token.position.set(x + dx, 0.43, z + dz);
    token.castShadow = true;
    board.add(token);

    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.035, 32),
      new THREE.MeshStandardMaterial({ color: "#fff0c9", roughness: 0.3 })
    );

    top.position.set(x + dx, 0.56, z + dz);
    board.add(top);
  });
});

const tile = 0.52;

for (let r = 0; r < 15; r++) {
  for (let c = 0; c < 15; c++) {
    const inVertical = c >= 6 && c <= 8;
    const inHorizontal = r >= 6 && r <= 8;

    if (!(inVertical || inHorizontal)) continue;

    const x = (c - 7) * tile;
    const z = (r - 7) * tile;

    const m = new THREE.Mesh(
      new THREE.BoxGeometry(tile * 0.96, 0.055, tile * 0.96),
      new THREE.MeshStandardMaterial({
        color: "#eee5d3",
        roughness: 0.72
      })
    );

    m.position.set(x, 0.16, z);
    m.receiveShadow = true;
    board.add(m);
  }
}

const laneColors = ["#d83b45", "#2d78d5", "#e9bd42", "#2da66c"];

for (let i = 0; i < 6; i++) {
  box(0.48, 0.07, 0.48, laneColors[0], (i - 2.5) * tile, 0.22, -tile * 6.5);
  box(0.48, 0.07, 0.48, laneColors[1], tile * 6.5, 0.22, (i - 2.5) * tile);
  box(0.48, 0.07, 0.48, laneColors[2], (i - 2.5) * tile, 0.22, tile * 6.5);
  box(0.48, 0.07, 0.48, laneColors[3], -tile * 6.5, 0.22, (i - 2.5) * tile);
}

box(1.5, 0.12, 1.5, "#d7b36b", 0, 0.24, 0, true);

const dice = new THREE.Group();
scene.add(dice);

const diceBody = new THREE.Mesh(
  new THREE.BoxGeometry(0.72, 0.72, 0.72),
  new THREE.MeshStandardMaterial({
    color: "#fffaf0",
    roughness: 0.25
  })
);

diceBody.castShadow = true;
dice.add(diceBody);
dice.position.set(0, 1.3, 0);

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  dice.rotation.x += 0.002;
  dice.rotation.y += 0.003;
  renderer.render(scene, camera);
}

animate();

const resize = () => {
  const w = host.clientWidth;
  const h = host.clientHeight;

  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
};

new ResizeObserver(resize).observe(host);

let rolling = false;

rollButton.addEventListener("click", () => {
  if (rolling) return;

  rolling = true;

  const value = Math.floor(Math.random() * 6) + 1;
  const started = performance.now();
  const duration = 850;

  const spin = () => {
    const elapsed = performance.now() - started;

    if (elapsed < duration) {
      dice.rotation.x += 0.35;
      dice.rotation.y += 0.43;
      requestAnimationFrame(spin);
    } else {
      dice.rotation.set(0, 0, 0);
      status.textContent = `You rolled a ${value}. Multiplayer turns and legal moves are being built next.`;
      rolling = false;
    }
  };

  status.textContent = "Rolling...";
  spin();
});

document.querySelectorAll(".mode-card").forEach(card => {
  card.addEventListener("click", () => {
    status.textContent =
      `${card.querySelector("b").textContent}: this mode will be connected in the multiplayer milestone.`;
  });
});
