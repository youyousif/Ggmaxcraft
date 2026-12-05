
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

let scene, camera, renderer;
let blocks = [];
let started = false;
let yaw = 0;
let pitch = 0;
let player = new THREE.Vector3(0, 2, 5);
let keys = {};
let move = { forward: false, back: false, left: false, right: false };
let selected = 0;

const blockTypes = [
  { name: "Grass", color: 0x55aa44 },
  { name: "Dirt", color: 0x79502c },
  { name: "Stone", color: 0x888888 },
  { name: "Wood", color: 0x996633 }
];

function addBlock(x, y, z, type = 0) {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshLambertMaterial({
    color: blockTypes[type].color
  });

  const block = new THREE.Mesh(geometry, material);
  block.position.set(x, y, z);
  block.userData.type = type;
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

  for (let i = 0; i < 12; i++) {
    const x = Math.floor(Math.random() * 20 - 10);
    const z = Math.floor(Math.random() * 20 - 10);

    for (let y = 1; y <= 3; y++) addBlock(x, y, z, 3);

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
      move[direction] = true;
    });

    ["pointerup", "pointercancel", "pointerleave"].forEach(event => {
      button.addEventListener(event, () => {
        move[direction] = false;
      });
    });
  });

  const canvas = renderer.domElement;

  canvas.addEventListener("pointerdown", e => {
    if (e.pointerType === "touch") {
      canvas.setPointerCapture(e.pointerId);
    }
  });

  canvas.addEventListener("pointermove", e => {
    if (e.pointerType === "touch" && e.buttons) {
      yaw -= e.movementX * 0.004;
      pitch -= e.movementY * 0.004;
      pitch = Math.max(-1.4, Math.min(1.4, pitch));
      updateCamera();
    }
  });

  canvas.addEventListener("click", e => {
    if (e.pointerType === "mouse") {
      yaw -= e.movementX * 0.003;
      updateCamera();
    }
  });

  document.getElementById("gg-break")?.addEventListener("click", breakBlock);
  document.getElementById("gg-place")?.addEventListener("click", placeBlock);

  document.getElementById("gg-camera")?.addEventListener("click", () => {
    alert("كاميرا الشخص الأول مفعلة حالياً");
  });
}

function getTargetBlock() {
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  return raycaster.intersectObjects(blocks)[0];
}

function breakBlock() {
  const hit = getTargetBlock();
  if (!hit || hit.distance > 6) return;

  scene.remove(hit.object);
  blocks = blocks.filter(block => block !== hit.object);
}

function placeBlock() {
  const hit = getTargetBlock();
  if (!hit || hit.distance > 6) return;

  const position = hit.object.position.clone().add(hit.face.normal);

  if (blocks.some(b => b.position.distanceTo(position) < 0.1)) return;

  addBlock(
    Math.round(position.x),
    Math.round(position.y),
    Math.round(position.z),
    selected
  );
}

function animate() {
  requestAnimationFrame(animate);

  const speed = 0.09;
  const direction = new THREE.Vector3();

  if (keys["w"] || move.forward) direction.z -= 1;
  if (keys["s"] || move.back) direction.z += 1;
  if (keys["a"] || move.left) direction.x -= 1;
  if (keys["d"] || move.right) direction.x += 1;

  direction.normalize();
  direction.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);

  player.addScaledVector(direction, speed);
  updateCamera();

  renderer.render(scene, camera);
}

window.startGGWorld = function () {
  if (started) return;

  const root = document.getElementById("gg-game");
  if (!root) {
    console.error("GGMAXCRAFT: gg-game not found");
    return;
  }

  started = true;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);

  camera = new THREE.PerspectiveCamera(
    75,
    root.clientWidth / root.clientHeight,
    0.1,
    1000
  );

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(root.clientWidth, root.clientHeight);
  root.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x667755, 2));

  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(10, 20, 10);
  scene.add(sun);

  createWorld();
  setupControls();
  updateCamera();
  animate();

  window.addEventListener("resize", () => {
    const width = root.clientWidth;
    const height = root.clientHeight;
    if (!width || !height) return;

    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  });
};
