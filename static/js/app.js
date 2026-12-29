
import * as THREE from "https://esm.sh/three@0.161.0";
import { OrbitControls } from "https://esm.sh/three@0.161.0/examples/jsm/controls/OrbitControls.js";

// ----------------------------------
// Telegram initialization
// ----------------------------------

const tg = window.Telegram?.WebApp;

tg?.ready();
tg?.expand();

const host = document.querySelector("#board3d");
const status = document.querySelector("#status");
const rollButton = document.querySelector("#rollButton");

if (!host || !status || !rollButton) {
    throw new Error("Game elements are missing from index.html");
}

// ----------------------------------
// Scene setup
// ----------------------------------

const scene = new THREE.Scene();
scene.background = new THREE.Color("#121c32");

const camera = new THREE.PerspectiveCamera(
    35,
    1,
    0.1,
    100
);

camera.position.set(7, 9, 10);

const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false
});

renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, 2)
);

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

host.appendChild(renderer.domElement);

// ----------------------------------
// Camera controls
// ----------------------------------

const controls = new OrbitControls(
    camera,
    renderer.domElement
);

controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.minDistance = 9;
controls.maxDistance = 19;
controls.maxPolarAngle = Math.PI / 2.15;
controls.target.set(0, 0, 0);

// ----------------------------------
// Lighting
// ----------------------------------

scene.add(
    new THREE.HemisphereLight(
        0xffffff,
        0x39435b,
        2
    )
);

const keyLight = new THREE.DirectionalLight(
    0xffe2b0,
    3
);

keyLight.position.set(5, 9, 6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);

scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(
    0x8ebaff,
    1.2
);

fillLight.position.set(-6, 5, -5);
scene.add(fillLight);

// ----------------------------------
// Board
// ----------------------------------

const board = new THREE.Group();
scene.add(board);

function box(
    w, h, d,
    color,
    x, y, z,
    metallic = false
) {
    const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({
            color,
            roughness: metallic ? 0.28 : 0.65,
            metalness: metallic ? 0.12 : 0.02
        })
    );

    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    board.add(mesh);

    return mesh;
}

// Board base
box(8.4, 0.35, 8.4, "#d8c6a0", 0, -0.2, 0, true);
box(8.05, 0.12, 8.05, "#f5ead1", 0, 0.03, 0);

// ----------------------------------
// Player colors and homes
// ----------------------------------

const colors = [
    "#d83b45",
    "#2d78d5",
    "#e9bd42",
    "#2da66c"
];

const homes = [
    [-2.55, -2.55],
    [2.55, -2.55],
    [2.55, 2.55],
    [-2.55, 2.55]
];

const tokenPositions = [
    [-0.48, -0.48],
    [0.48, -0.48],
    [-0.48, 0.48],
    [0.48, 0.48]
];

homes.forEach(([x, z], playerIndex) => {
    const color = colors[playerIndex];

    box(
        3, 0.10, 3,
        color,
        x, 0.12, z,
        true
    );

    box(
        2.05, 0.07, 2.05,
        "#f7f0df",
        x, 0.22, z
    );

    const tokenMaterial = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.22,
        metalness: 0.18
    });

    const tokenGeometry = new THREE.CylinderGeometry(
        0.23,
        0.27,
        0.22,
        32
    );

    tokenPositions.forEach(([dx, dz]) => {
        const token = new THREE.Mesh(
            tokenGeometry,
            tokenMaterial
        );

        token.position.set(
            x + dx,
            0.43,
            z + dz
        );

        token.castShadow = true;
        token.receiveShadow = true;

        board.add(token);

        const top = new THREE.Mesh(
            new THREE.CylinderGeometry(
                0.16,
                0.16,
                0.035,
                32
            ),
            new THREE.MeshStandardMaterial({
                color: "#fff0c9",
                roughness: 0.3
            })
        );

        top.position.set(
            x + dx,
            0.56,
            z + dz
        );

        board.add(top);
    });
});

// ----------------------------------
// Main track
// ----------------------------------

const tile = 0.52;

for (let r = 0; r < 15; r++) {
    for (let c = 0; c < 15; c++) {
        const inVertical = c >= 6 && c <= 8;
        const inHorizontal = r >= 6 && r <= 8;

        if (!inVertical && !inHorizontal) {
            continue;
        }

        const x = (c - 7) * tile;
        const z = (r - 7) * tile;

        const trackTile = new THREE.Mesh(
            new THREE.BoxGeometry(
                tile * 0.96,
                0.055,
                tile * 0.96
            ),
            new THREE.MeshStandardMaterial({
                color: "#eee5d3",
                roughness: 0.72
            })
        );

        trackTile.position.set(x, 0.16, z);
        trackTile.receiveShadow = true;

        board.add(trackTile);
    }
}

// ----------------------------------
// Home lanes
// ----------------------------------

for (let i = 0; i < 6; i++) {
    const offset = (i - 2.5) * tile;

    box(
        0.48, 0.07, 0.48,
        colors[0],
        offset, 0.22, -tile * 6.5
    );

    box(
        0.48, 0.07, 0.48,
        colors[1],
        tile * 6.5, 0.22, offset
    );

    box(
        0.48, 0.07, 0.48,
        colors[2],
        offset, 0.22, tile * 6.5
    );

    box(
        0.48, 0.07, 0.48,
        colors[3],
        -tile * 6.5, 0.22, offset
    );
}

// Center
box(
    1.5, 0.12, 1.5,
    "#d7b36b",
    0, 0.24, 0,
    true
);

// ----------------------------------
// 3D Dice
// ----------------------------------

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

// Dice dots
const dotMaterial = new THREE.MeshStandardMaterial({
    color: "#17233b",
    roughness: 0.35
});

function addDot(x, y, z) {
    const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 16, 16),
        dotMaterial
    );

    dot.position.set(x, y, z);
    dice.add(dot);
}

const dotPositions = [
    [-0.17, 0.17],
    [0, 0],
    [0.17, -0.17],
    [-0.17, -0.17],
    [0.17, 0.17],
    [-0.17, 0],
    [0.17, 0]
];

dotPositions.forEach(([x, y]) => {
    addDot(x, y, 0.365);
});

// ----------------------------------
// Responsive rendering
// ----------------------------------

function resize() {
    const width = host.clientWidth;
    const height = host.clientHeight;

    if (!width || !height) {
        return;
    }

    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    renderer.setSize(width, height);
}

const resizeObserver = new ResizeObserver(resize);
resizeObserver.observe(host);

resize();

// ----------------------------------
// Animation loop
// ----------------------------------

let rolling = false;
let animationFrame = 0;

function animate() {
    animationFrame = requestAnimationFrame(animate);

    controls.update();

    if (!rolling) {
        dice.rotation.y += 0.002;
    }

    renderer.render(scene, camera);
}

animate();

// ----------------------------------
// Dice rolling
// ----------------------------------

rollButton.addEventListener("click", () => {
    if (rolling) {
        return;
    }

    rolling = true;
    rollButton.disabled = true;

    const value = Math.floor(Math.random() * 6) + 1;

    const started = performance.now();
    const duration = 1000;

    const initialX = dice.rotation.x;
    const initialY = dice.rotation.y;

    status.textContent = "🎲 Rolling dice...";

    function spin(now) {
        const elapsed = now - started;
        const progress = Math.min(elapsed / duration, 1);

        const easing = 1 - Math.pow(1 - progress, 3);

        dice.rotation.x =
            initialX + easing * Math.PI * 4;

        dice.rotation.y =
            initialY + easing * Math.PI * 5;

        dice.rotation.z =
            easing * Math.PI * 2;

        if (progress < 1) {
            requestAnimationFrame(spin);
        } else {
            dice.rotation.set(0, 0, 0);

            status.textContent =
                `🎲 You rolled a ${value}. Game movement will be connected in the next milestone.`;

            rolling = false;
            rollButton.disabled = false;
        }
    }

    requestAnimationFrame(spin);
});

// ----------------------------------
// Game mode buttons
// ----------------------------------

document.querySelectorAll(".mode-card").forEach(card => {
    card.addEventListener("click", () => {
        const title = card.querySelector("b");

        const modeName = title
            ? title.textContent.trim()
            : "Game mode";

        status.textContent =
            `${modeName}: Coming soon!`;
    });
});

// ----------------------------------
// Cleanup
// ----------------------------------

window.addEventListener("beforeunload", () => {
    cancelAnimationFrame(animationFrame);
    resizeObserver.disconnect();
    controls.dispose();
    renderer.dispose();
});
