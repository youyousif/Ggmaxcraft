
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

let scene, camera, renderer;
let world = [];
let move = { forward: false, backward: false, left: false, right: false };
let started = false;

const BLOCK = 1;

function addBlock(x, y, z, color) {
  const geometry = new THREE.BoxGeometry(BLOCK, BLOCK, BLOCK);
  const material = new THREE.MeshLambertMaterial({ color });
  const block = new THREE.Mesh(geometry, material);

  block.position.set(x, y, z);
  scene.add(block);
  world.push(block);
  return block;
}

function createWorld() {
  for (let x = -15; x <= 15; x++) {
    for (let z = -15; z <= 15; z++) {
      addBlock(x, -1, z, (x + z) % 3 === 0 ? 0x398c35 : 0x48a83d);
    }
  }

  for (let i = 0; i < 12; i++) {
    const x = Math.floor(Math.random() * 24 - 12);
    const z = Math.floor(Math.random() * 24 - 12);

    for (let y = 0; y < 3; y++) {
      addBlock(x, y, z, 0x79502c);
    }

    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        if (Math.abs(dx) + Math.abs(dz) < 4) {
          addBlock(x + dx, 3, z + dz, 0x237c28);
        }
      }
    }
  }
}

function setupControls() {
  document.querySelectorAll("[data-move]").forEach(button => {
    const direction = button.dataset.move;

    button.addEventListener("pointerdown", e => {
      e.preventDefault();
      move[direction] = true;
    });

    ["pointerup", "pointerleave", "pointercancel"].forEach(event => {
      button.addEventListener(event, () => {
        move[direction] = false;
      });
    });
  });

  document.getElementById("gg-break")?.addEventListener("click", breakBlock);
  document.getElementById("gg-place")?.addEventListener("click", placeBlock);
}

function breakBlock() {
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(0, 0), camera);

  const hits = ray.intersectObjects(world);

  if (hits.length && hits[0].distance < 6) {
    const block = hits[0].object;
    scene.remove(block);
    world = world.filter(item => item !== block);
  }
}

function placeBlock() {
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(0, 0), camera);

  const hits = ray.intersectObjects(world);

  if (hits.length && hits[0].distance < 6) {
    const hit = hits[0];
    const normal = hit.face.normal.clone();
    const position = hit.object.position.clone().add(normal);

    addBlock(
      Math.round(position.x),
      Math.round(position.y),
      Math.round(position.z),
      0x79502c
    );
  }
}

function animate() {
  requestAnimationFrame(animate);

  const speed = 0.09;

  if (move.forward) camera.position.z -= speed;
  if (move.backward) camera.position.z += speed;
  if (move.left) camera.position.x -= speed;
  if (move.right) camera.position.x += speed;

  camera.position.x = THREE.MathUtils.clamp(camera.position.x, -14, 14);
  camera.position.z = THREE.MathUtils.clamp(camera.position.z, -14, 14);

  renderer.render(scene, camera);
}

window.startGGWorld = function () {
  if (started) {
    renderer.setSize(
      document.getElementById("gg-game").clientWidth,
      document.getElementById("gg-game").clientHeight
    );
    return;
  }

  const container = document.getElementById("gg-game");

  if (!container) {
    alert("لم يتم العثور على مساحة العالم");
    return;
  }

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);

  camera = new THREE.PerspectiveCamera(
    75,
    container.clientWidth / container.clientHeight,
    0.1,
    1000
  );

  camera.position.set(0, 2, 7);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);

  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x526044, 2));

  const sunlight = new THREE.DirectionalLight(0xffffff, 2);
  sunlight.position.set(10, 20, 10);
  scene.add(sunlight);

  createWorld();
  setupControls();

  window.addEventListener("resize", () => {
    const width = container.clientWidth;
    const height = container.clientHeight;

    if (!width || !height) return;

    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  });

  started = true;
  animate();
};
