
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

let scene;
let camera;
let renderer;
let blocks = [];
let started = false;
let yaw = 0;
let pitch = 0;
let player = new THREE.Vector3(0, 2, 5);
let keys = {};

const materials = [
  new THREE.MeshLambertMaterial({ color: 0x55aa33 }),
  new THREE.MeshLambertMaterial({ color: 0x79502c }),
  new THREE.MeshLambertMaterial({ color: 0x888888 }),
  new THREE.MeshLambertMaterial({ color: 0x996633 })
];

function addBlock(x, y, z, type = 0) {
  const block = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    materials[type]
  );

  block.position.set(x, y, z);
  scene.add(block);
  blocks.push(block);
}

function createWorld() {
  for (let x = -12; x <= 12; x++) {
    for (let z = -12; z <= 12; z++) {
      addBlock(x, 0, z, 0);
      addBlock(x, -1, z, 1);
      addBlock(x, -2, z, 2);
    }
  }

  // أشجار
  for (let i = 0; i < 10; i++) {
    const x = Math.floor(Math.random() * 20 - 10);
    const z = Math.floor(Math.random() * 20 - 10);

    for (let y = 1; y <= 3; y++) {
      addBlock(x, y, z, 3);
    }

    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        addBlock(x + dx, 4, z + dz, 0);
      }
    }
  }
}

function updateCamera() {
  camera.position.copy(player);
  camera.position.y += 0.5;
  camera.rotation.order = "YXZ";
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;
}

function setupControls() {
  document.addEventListener("keydown", e => {
    keys[e.key.toLowerCase()] = true;
  });

  document.addEventListener("keyup", e => {
    keys[e.key.toLowerCase()] = false;
  });

  document.querySelectorAll("[data-move]").forEach(button => {
    const direction = button.dataset.move;

    button.addEventListener("pointerdown", e => {
      e.preventDefault();
      keys[direction] = true;
    });

    ["pointerup", "pointercancel", "pointerleave"].forEach(event => {
      button.addEventListener(event, () => {
        keys[direction] = false;
      });
    });
  });

  document.getElementById("gg-break")
    ?.addEventListener("click", breakBlock);

  document.getElementById("gg-place")
    ?.addEventListener("click", placeBlock);

  let lastX = 0;
  let lastY = 0;

  renderer.domElement.addEventListener("pointerdown", e => {
    lastX = e.clientX;
    lastY = e.clientY;
  });

  renderer.domElement.addEventListener("pointermove", e => {
    if (e.buttons === 0 && e.pointerType !== "touch") return;

    yaw -= (e.clientX - lastX) * 0.004;
    pitch -= (e.clientY - lastY) * 0.004;

    pitch = Math.max(-1.3, Math.min(1.3, pitch));

    lastX = e.clientX;
    lastY = e.clientY;

    updateCamera();
  });
}

function getTarget() {
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  return raycaster.intersectObjects(blocks)[0];
}

function breakBlock() {
  const hit = getTarget();

  if (!hit || hit.distance > 6) return;

  scene.remove(hit.object);
  blocks = blocks.filter(block => block !== hit.object);
}

function placeBlock() {
  const hit = getTarget();

  if (!hit || hit.distance > 6) return;

  const p = hit.object.position.clone().add(hit.face.normal);

  if (blocks.some(block => block.position.distanceTo(p) < 0.1)) return;

  addBlock(Math.round(p.x), Math.round(p.y), Math.round(p.z), 0);
}

function animate() {
  if (!started) return;

  requestAnimationFrame(animate);

  const direction = new THREE.Vector3();

  if (keys.w || keys.forward) direction.z -= 1;
  if (keys.s || keys.back) direction.z += 1;
  if (keys.a || keys.left) direction.x -= 1;
  if (keys.d || keys.right) direction.x += 1;

  direction.normalize();
  direction.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);

  player.addScaledVector(direction, 0.09);
  player.y = 2;

  updateCamera();
  renderer.render(scene, camera);
}

window.startGGWorld = function () {
  const root = document.getElementById("gg-game");

  if (!root) {
    console.error("GGMAXCRAFT: gg-game غير موجود");
    return;
  }

  root.style.display = "block";

  if (started) return;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);

  camera = new THREE.PerspectiveCamera(
    75,
    Math.max(root.clientWidth, 1) / Math.max(root.clientHeight, 1),
    0.1,
    1000
  );

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(root.clientWidth || innerWidth, root.clientHeight || innerHeight);

  root.appendChild(renderer.domElement);

  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.display = "block";

  scene.add(new THREE.HemisphereLight(0xffffff, 0x667755, 2));

  const light = new THREE.DirectionalLight(0xffffff, 2);
  light.position.set(10, 20, 10);
  scene.add(light);

  createWorld();
  setupControls();

  started = true;
  updateCamera();
  animate();

  window.addEventListener("resize", () => {
    camera.aspect = root.clientWidth / Math.max(root.clientHeight, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(root.clientWidth, root.clientHeight);
  });
};

console.log("GGMAXCRAFT ENGINE READY");
