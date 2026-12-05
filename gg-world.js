
import * as THREE from
"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

const root = document.getElementById("gg-game");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 25, 90);

const camera = new THREE.PerspectiveCamera(
  75, innerWidth / innerHeight, 0.1, 150
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});

renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
root.appendChild(renderer.domElement);

// Lighting
scene.add(new THREE.HemisphereLight(0xffffff, 0x64734a, 2));

const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(20, 30, 10);
scene.add(sun);

// Block materials
const materials = {
  grass: new THREE.MeshLambertMaterial({color: 0x55a630}),
  dirt: new THREE.MeshLambertMaterial({color: 0x79502f}),
  stone: new THREE.MeshLambertMaterial({color: 0x888888}),
  wood: new THREE.MeshLambertMaterial({color: 0x89552e}),
  sand: new THREE.MeshLambertMaterial({color: 0xd9c27a})
};

const cube = new THREE.BoxGeometry(1, 1, 1);
const blocks = [];

function addBlock(x, y, z, type = "grass") {
  const block = new THREE.Mesh(
    cube,
    materials[type] || materials.grass
  );

  block.position.set(x, y, z);
  block.userData.type = type;

  scene.add(block);
  blocks.push(block);

  return block;
}

// Generate terrain
for (let x = -16; x <= 16; x++) {
  for (let z = -16; z <= 16; z++) {
    addBlock(x, -0.5, z, "grass");

    addBlock(x, -1.5, z, "dirt");
    addBlock(x, -2.5, z, "stone");

    if ((x + z) % 9 === 0 && Math.abs(x) > 4) {
      addBlock(x, 0.5, z, "stone");
    }
  }
}

// Trees
function makeTree(x, z) {
  for (let y = 0; y < 4; y++) {
    addBlock(x, y + 0.5, z, "wood");
  }

  const leaves = new THREE.MeshLambertMaterial({
    color: 0x247a24
  });

  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      for (let dy = 3; dy <= 5; dy++) {
        if (Math.abs(dx) + Math.abs(dz) < 4) {
          const leaf = new THREE.Mesh(cube, leaves);
          leaf.position.set(x + dx, dy + 0.5, z + dz);
          scene.add(leaf);
          blocks.push(leaf);
        }
      }
    }
  }
}

makeTree(7, 7);
makeTree(-7, -7);
makeTree(10, -8);

// Player
const player = new THREE.Group();
scene.add(player);

const body = new THREE.Mesh(
  new THREE.BoxGeometry(0.65, 1.5, 0.4),
  new THREE.MeshLambertMaterial({color: 0x2468d8})
);

body.position.y = 0.75;
player.add(body);

player.position.set(0, 0, 4);

// Camera
let yaw = 0;
let pitch = 0;
let thirdPerson = false;

function updateCamera() {
  if (thirdPerson) {
    body.visible = true;

    camera.position.set(
      player.position.x + Math.sin(yaw) * 4,
      player.position.y + 2.3,
      player.position.z + Math.cos(yaw) * 4
    );

    camera.lookAt(
      player.position.x,
      player.position.y + 1,
      player.position.z
    );
  } else {
    body.visible = false;

    camera.position.set(
      player.position.x,
      player.position.y + 1.5,
      player.position.z
    );

    camera.rotation.order = "YXZ";
    camera.rotation.set(pitch, yaw, 0);
  }
}

// Switch camera
document.getElementById("gg-camera")
  .addEventListener("click", () => {
    thirdPerson = !thirdPerson;
    updateCamera();
  });

// Mobile movement
const keys = {};

document.querySelectorAll("[data-move]").forEach(button => {
  const key = button.dataset.move;

  button.addEventListener("pointerdown", e => {
    e.preventDefault();
    keys[key] = true;
    button.setPointerCapture(e.pointerId);
  });

  ["pointerup", "pointercancel", "lostpointercapture"]
    .forEach(event => {
      button.addEventListener(event, () => {
        keys[key] = false;
      });
    });
});

// Keyboard movement
window.addEventListener("keydown", e => {
  const map = {
    w: "forward", s: "backward",
    a: "left", d: "right",
    " ": "jump"
  };

  if (map[e.key.toLowerCase()]) {
    keys[map[e.key.toLowerCase()]] = true;
  }
});

window.addEventListener("keyup", e => {
  const map = {
    w: "forward", s: "backward",
    a: "left", d: "right",
    " ": "jump"
  };

  if (map[e.key.toLowerCase()]) {
    keys[map[e.key.toLowerCase()]] = false;
  }
});

// Touch camera
let lastX = 0;
let lastY = 0;
let looking = false;

renderer.domElement.addEventListener("pointerdown", e => {
  looking = true;
  lastX = e.clientX;
  lastY = e.clientY;
});

renderer.domElement.addEventListener("pointermove", e => {
  if (!looking) return;

  yaw -= (e.clientX - lastX) * 0.004;
  pitch -= (e.clientY - lastY) * 0.004;

  pitch = Math.max(-1.4, Math.min(1.4, pitch));

  lastX = e.clientX;
  lastY = e.clientY;
});

renderer.domElement.addEventListener("pointerup", () => {
  looking = false;
});

renderer.domElement.addEventListener("pointercancel", () => {
  looking = false;
});

// Raycasting
const raycaster = new THREE.Raycaster();
const center = new THREE.Vector2(0, 0);

function targetBlock() {
  updateCamera();
  raycaster.setFromCamera(center, camera);

  const hits = raycaster.intersectObjects(blocks);

  if (!hits.length || hits[0].distance > 6) return null;

  return hits[0];
}

// Break blocks
document.getElementById("gg-break")
  .addEventListener("click", () => {
    const hit = targetBlock();
    if (!hit) return;

    scene.remove(hit.object);

    const index = blocks.indexOf(hit.object);
    if (index !== -1) blocks.splice(index, 1);
  });

// Place blocks
document.getElementById("gg-place")
  .addEventListener("click", () => {
    const hit = targetBlock();
    if (!hit) return;

    const normal = hit.face.normal.clone()
      .transformDirection(hit.object.matrixWorld);

    const pos = hit.object.position.clone().add(normal);

    if (blocks.some(b =>
      b.position.distanceTo(pos) < 0.1
    )) return;

    if (pos.distanceTo(player.position) < 1.5) return;

    addBlock(
      Math.round(pos.x),
      Math.round(pos.y),
      Math.round(pos.z),
      "grass"
    );
  });

// Gravity and jumping
let velocityY = 0;
let grounded = false;

function physics() {
  const speed = 0.09;

  const forward = new THREE.Vector3(
    -Math.sin(yaw), 0, -Math.cos(yaw)
  );

  const right = new THREE.Vector3(
    Math.cos(yaw), 0, -Math.sin(yaw)
  );

  if (keys.forward) player.position.addScaledVector(forward, speed);
  if (keys.backward) player.position.addScaledVector(forward, -speed);
  if (keys.right) player.position.addScaledVector(right, speed);
  if (keys.left) player.position.addScaledVector(right, -speed);

  if (keys.jump && grounded) {
    velocityY = 0.16;
    grounded = false;
  }

  velocityY -= 0.008;
  player.position.y += velocityY;

  if (player.position.y <= 0) {
    player.position.y = 0;
    velocityY = 0;
    grounded = true;
  }
}

// Start world
window.startGGWorld = function() {
  root.style.display = "block";
  updateCamera();
};

// Game loop
function animate() {
  requestAnimationFrame(animate);

  physics();
  updateCamera();

  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

animate();

