
import * as THREE from "https://esm.sh/three@0.161.0";

// ==========================================
// LUDO ROYALE - FIXED CLASSIC BOARD
// ==========================================

// Telegram
const tg = window.Telegram?.WebApp;
tg?.ready();
tg?.expand();

const host = document.querySelector("#board3d");
const status = document.querySelector("#status");
const rollButton = document.querySelector("#rollButton");

if (!host || !status || !rollButton) {
    throw new Error("عناصر بازی در index.html پیدا نشدند.");
}

// ==========================================
// COLORS
// ==========================================

const COLORS = {
    red: 0xf12e50,
    blue: 0x168bff,
    yellow: 0xffd52e,
    green: 0x00d99a,
    white: 0xffffff,
    board: 0xf4f0e8,
    dark: 0x15213c
};

const PLAYERS = [
    { name: "قرمز", color: COLORS.red, row: 0, col: 0 },
    { name: "آبی", color: COLORS.blue, row: 0, col: 9 },
    { name: "زرد", color: COLORS.yellow, row: 9, col: 9 },
    { name: "سبز", color: COLORS.green, row: 9, col: 0 }
];

const TILE = 0.52;
const BOARD_SIZE = 15;

// ==========================================
// SCENE
// ==========================================

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x10142c);

const camera = new THREE.OrthographicCamera(
    -4.8, 4.8, 4.8, -4.8, 0.1, 100
);

camera.position.set(0, 14, 0.01);
camera.lookAt(0, 0, 0);

// Fixed camera: no OrbitControls.

const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false
});

renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, 2)
);

renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

host.appendChild(renderer.domElement);

// ==========================================
// LIGHTING
// ==========================================

scene.add(
    new THREE.HemisphereLight(0xffffff, 0x536080, 2.2)
);

const mainLight = new THREE.DirectionalLight(0xffffff, 2.5);
mainLight.position.set(-4, 10, -5);
mainLight.castShadow = true;
mainLight.shadow.mapSize.set(2048, 2048);
scene.add(mainLight);

const fillLight = new THREE.DirectionalLight(0x8a9dff, 1.1);
fillLight.position.set(5, 8, 5);
scene.add(fillLight);

// ==========================================
// BOARD GROUP
// ==========================================

const board = new THREE.Group();
scene.add(board);

function material(color, options = {}) {
    return new THREE.MeshStandardMaterial({
        color,
        roughness: 0.65,
        metalness: 0.02,
        ...options
    });
}

function addBox(
    parent,
    width,
    height,
    depth,
    color,
    x,
    y,
    z,
    options = {}
) {
    const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(width, height, depth),
        material(color, options)
    );

    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    parent.add(mesh);
    return mesh;
}

function cellPosition(row, col) {
    return {
        x: (col - 7) * TILE,
        z: (row - 7) * TILE
    };
}

// Board base
addBox(
    board,
    8.05,
    0.28,
    8.05,
    0x9b7650,
    0,
    -0.18,
    0
);

addBox(
    board,
    7.92,
    0.08,
    7.92,
    COLORS.board,
    0,
    0,
    0
);

// ==========================================
// TRACK TILES
// ==========================================

const trackGroup = new THREE.Group();
board.add(trackGroup);

for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
        const inVertical = col >= 6 && col <= 8;
        const inHorizontal = row >= 6 && row <= 8;

        if (!inVertical && !inHorizontal) continue;

        const { x, z } = cellPosition(row, col);

        const tileColor = 0xfaf8f2;

        addBox(
            trackGroup,
            TILE * 0.96,
            0.045,
            TILE * 0.96,
            tileColor,
            x,
            0.07,
            z
        );
    }
}

// ==========================================
// FOUR PLAYER HOME AREAS
// ==========================================

const homeGroup = new THREE.Group();
board.add(homeGroup);

const homeTokens = [];

PLAYERS.forEach((player, playerIndex) => {
    const startX = player.col;
    const startZ = player.row;

    const centerX = (startX === 0 ? -2.34 : 2.34);
    const centerZ = (startZ === 0 ? -2.34 : 2.34);

    // Colored home background
    addBox(
        homeGroup,
        TILE * 6,
        0.10,
        TILE * 6,
        player.color,
        centerX,
        0.10,
        centerZ
    );

    // White inner area
    addBox(
        homeGroup,
        TILE * 4.35,
        0.08,
        TILE * 4.35,
        0xffffff,
        centerX,
        0.20,
        centerZ
    );

    // Inner border
    const innerSize = TILE * 4.35;

    const frameMaterial = material(0xffffff, {
        roughness: 0.35
    });

    const frame = new THREE.Mesh(
        new THREE.BoxGeometry(innerSize, 0.035, innerSize),
        frameMaterial
    );

    frame.position.set(centerX, 0.245, centerZ);
    frame.castShadow = true;
    homeGroup.add(frame);

    // Four token spaces
    const spacing = 0.56;

    const tokenOffsets = [
        [-spacing / 2, -spacing / 2],
        [spacing / 2, -spacing / 2],
        [-spacing / 2, spacing / 2],
        [spacing / 2, spacing / 2]
    ];

    tokenOffsets.forEach(([dx, dz], tokenIndex) => {
        const tokenGroup = new THREE.Group();

        const base = new THREE.Mesh(
            new THREE.CylinderGeometry(
                0.19,
                0.23,
                0.16,
                32
            ),
            material(player.color, {
                metalness: 0.18,
                roughness: 0.25
            })
        );

        base.position.y = 0.12;
        base.castShadow = true;
        tokenGroup.add(base);

        const top = new THREE.Mesh(
            new THREE.SphereGeometry(
                0.17,
                32,
                24
            ),
            material(player.color, {
                metalness: 0.15,
                roughness: 0.22
            })
        );

        top.scale.y = 0.65;
        top.position.y = 0.22;
        top.castShadow = true;
        tokenGroup.add(top);

        const highlight = new THREE.Mesh(
            new THREE.SphereGeometry(0.045, 16, 16),
            material(0xffffff, {
                roughness: 0.2,
                emissive: 0xffffff,
                emissiveIntensity: 0.12
            })
        );

        highlight.position.set(-0.06, 0.29, -0.05);
        tokenGroup.add(highlight);

        tokenGroup.position.set(
            centerX + dx,
            0.28,
            centerZ + dz
        );

        homeGroup.add(tokenGroup);

        homeTokens.push({
            player: playerIndex,
            token: tokenIndex,
            mesh: tokenGroup,
            homeX: centerX + dx,
            homeZ: centerZ + dz
        });
    });
});

// ==========================================
// COLORED HOME LANES
// ==========================================

function addLane(row, col, color) {
    const { x, z } = cellPosition(row, col);

    addBox(
        board,
        TILE * 0.96,
        0.065,
        TILE * 0.96,
        color,
        x,
        0.12,
        z
    );
}

// Red lane
for (let col = 1; col <= 5; col++) {
    addLane(7, col, COLORS.red);
}

// Blue lane
for (let row = 1; row <= 5; row++) {
    addLane(row, 7, COLORS.blue);
}

// Yellow lane
for (let col = 9; col <= 13; col++) {
    addLane(7, col, COLORS.yellow);
}

// Green lane
for (let row = 9; row <= 13; row++) {
    addLane(row, 7, COLORS.green);
}

// ==========================================
// CENTER FINISH AREA
// ==========================================

const center = new THREE.Group();
board.add(center);

function addTriangle(color, rotation) {
    const shape = new THREE.Shape();

    shape.moveTo(0, 0);
    shape.lineTo(1.5, 0);
    shape.lineTo(0, 1.5);
    shape.closePath();

    const geometry = new THREE.ShapeGeometry(shape);

    const mesh = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({
            color,
            side: THREE.DoubleSide,
            roughness: 0.5
        })
    );

    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = rotation;
    mesh.position.y = 0.19;

    center.add(mesh);
}

addTriangle(COLORS.red, 0);
addTriangle(COLORS.blue, Math.PI / 2);
addTriangle(COLORS.yellow, Math.PI);
addTriangle(COLORS.green, -Math.PI / 2);

// Center decorative circle
const centerCircle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.06, 40),
    material(0xffffff, {
        metalness: 0.15,
        roughness: 0.3
    })
);

centerCircle.position.y = 0.25;
center.add(centerCircle);

// ==========================================
// DICE TEXTURES
// ==========================================

function createDiceTexture(number) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;

    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#fffaf0";
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = "#18233d";

    const positions = {
        1: [[128, 128]],
        2: [[65, 65], [191, 191]],
        3: [[65, 65], [128, 128], [191, 191]],
        4: [[65, 65], [191, 65], [65, 191], [191, 191]],
        5: [[65, 65], [191, 65], [128, 128], [65, 191], [191, 191]],
        6: [[65, 55], [191, 55], [65, 128], [191, 128], [65, 201], [191, 201]]
    };

    for (const [x, y] of positions[number]) {
        ctx.beginPath();
        ctx.arc(x, y, 20, 0, Math.PI * 2);
        ctx.fill();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    return texture;
}

const diceTextures = [1, 2, 3, 4, 5, 6].map(createDiceTexture);

const diceMaterials = diceTextures.map(texture =>
    new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.28
    })
);

const dice = new THREE.Group();
scene.add(dice);

const diceBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.72, 0.72),
    diceMaterials
);

diceBody.castShadow = true;
dice.add(diceBody);

dice.position.set(0, 0.95, 0);

// ==========================================
// RESIZE
// ==========================================

function resize() {
    const width = host.clientWidth;
    const height = host.clientHeight;

    if (!width || !height) return;

    const aspect = width / height;
    const viewSize = 4.8;

    camera.left = -viewSize * aspect;
    camera.right = viewSize * aspect;
    camera.top = viewSize;
    camera.bottom = -viewSize;

    camera.updateProjectionMatrix();

    renderer.setSize(width, height);
}

const resizeObserver = new ResizeObserver(resize);
resizeObserver.observe(host);
resize();

// ==========================================
// DICE ROLL
// ==========================================

let rolling = false;
let animationFrame = 0;

function rollDice() {
    if (rolling) return;

    rolling = true;
    rollButton.disabled = true;

    const value = Math.floor(Math.random() * 6) + 1;

    status.textContent = "🎲 تاس در حال چرخش است...";

    const start = performance.now();
    const duration = 1100;

    const startRotation = {
        x: dice.rotation.x,
        y: dice.rotation.y,
        z: dice.rotation.z
    };

    function animateRoll(now) {
        const progress = Math.min((now - start) / duration, 1);
        const ease = 1 - Math.pow(1 - progress, 3);

        dice.rotation.x =
            startRotation.x + ease * Math.PI * 5;

        dice.rotation.y =
            startRotation.y + ease * Math.PI * 6;

        dice.rotation.z =
            startRotation.z + ease * Math.PI * 4;

        if (progress < 1) {
            requestAnimationFrame(animateRoll);
        } else {
            // Show the rolled number on the upper face.
            diceMaterials[2].map = diceTextures[value - 1];
            diceMaterials[2].needsUpdate = true;

            dice.rotation.set(0, 0, 0);

            status.textContent =
                `🎲 عدد تاس شما: ${value}`;

            rolling = false;
            rollButton.disabled = false;
        }
    }

    requestAnimationFrame(animateRoll);
}

rollButton.addEventListener("click", rollDice);

// ==========================================
// MODE BUTTONS
// ==========================================

document.querySelectorAll(".mode-card").forEach(card => {
    card.addEventListener("click", () => {
        const title =
            card.querySelector("strong") ||
            card.querySelector("b");

        const modeName = title
            ? title.textContent.trim()
            : "بازی";

        status.textContent =
            `${modeName} به‌زودی فعال می‌شود.`;
    });
});

// ==========================================
// RENDER LOOP
// ==========================================

function animate() {
    animationFrame = requestAnimationFrame(animate);

    // No camera movement. Board stays fixed.
    renderer.render(scene, camera);
}

animate();

// ==========================================
// CLEANUP
// ==========================================

window.addEventListener("beforeunload", () => {
    cancelAnimationFrame(animationFrame);
    resizeObserver.disconnect();

    renderer.dispose();

    scene.traverse(object => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
            const materials = Array.isArray(object.material)
                ? object.material
                : [object.material];

            materials.forEach(item => {
                if (item.map) item.map.dispose();
                item.dispose();
            });
        }
    });
});
