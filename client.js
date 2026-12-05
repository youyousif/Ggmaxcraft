const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const light = new THREE.DirectionalLight(0xffffff, 1);
light.position.set(10, 20, 10);
scene.add(light);
scene.add(new THREE.AmbientLight(0x707070));

// مجسم شخصيتك (يظهر عند ضغط F5)
const playerMesh = new THREE.Group();
const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshLambertMaterial({ color: 0xffcc99 }));
head.position.y = 1.45;
const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.3), new THREE.MeshLambertMaterial({ color: 0x00acc1 }));
body.position.y = 0.85;
const legs = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.5, 0.25), new THREE.MeshLambertMaterial({ color: 0x3949ab }));
legs.position.y = 0.25;
playerMesh.add(head, body, legs);
playerMesh.visible = false;
scene.add(playerMesh);

// بناء الساحة
const geo = new THREE.BoxGeometry(1, 1, 1);
const blocks = [];
let currentColor = 0x4caf50;

function addBlock(x, y, z, color) {
  const b = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }));
  b.position.set(x, y, z);
  scene.add(b);
  blocks.push(b);
}

for (let x = -12; x <= 12; x++) {
  for (let z = -12; z <= 12; z++) {
    const isWall = Math.abs(x) === 12 || Math.abs(z) === 12;
    addBlock(x, isWall ? 0.5 : -0.5, z, isWall ? 0x757575 : 0x4caf50);
  }
}

// التحكم في النوافذ المنبثقة
function toggleModal(id) {
  const el = document.getElementById(id);
  const isOpen = el.style.display === 'block';
  document.querySelectorAll('.modal').forEach(m => m.style.display = 'none');
  el.style.display = isOpen ? 'none' : 'block';
}

let thirdPerson = false;
function toggleF5() {
  thirdPerson = !thirdPerson;
  playerMesh.visible = thirdPerson;
  document.getElementById('btnF5').classList.toggle('active', thirdPerson);
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {});
  } else {
    document.exitFullscreen();
  }
}

let micOn = false;
function toggleMic() {
  micOn = !micOn;
  const btn = document.getElementById('btnMic');
  btn.innerText = micOn ? 'Mic: ON' : 'Mic: off';
  btn.classList.toggle('active', micOn);
}

function resetSpawn() {
  playerPos.set(0, 1.7, 6);
  yaw = 0;
  pitch = -0.2;
  toggleModal('menuModal');
}

function sendChat() {
  const inp = document.getElementById('chatInput');
  if (!inp.value.trim()) return;
  const log = document.getElementById('chatLog');
  log.innerHTML += `<div><b>Yousid123:</b> ${inp.value}</div>`;
  inp.value = '';
  log.scrollTop = log.scrollHeight;
}

function selectBlock(color, el) {
  currentColor = color;
  document.querySelectorAll('.block-item').forEach(i => i.classList.remove('selected'));
  el.classList.add('selected');
  toggleModal('blocksModal');
}

// البناء والهدم
const raycaster = new THREE.Raycaster();
function placeBlock() {
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  const hits = raycaster.intersectObjects(blocks);
  if (hits.length > 0 && hits[0].distance < 7) {
    const pos = hits[0].object.position.clone().add(hits[0].face.normal);
    addBlock(pos.x, pos.y, pos.z, currentColor);
  }
}

function breakBlock() {
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  const hits = raycaster.intersectObjects(blocks);
  if (hits.length > 0 && hits[0].distance < 7 && hits[0].object.position.y >= 0) {
    scene.remove(hits[0].object);
    blocks.splice(blocks.indexOf(hits[0].object), 1);
  }
}

// حركة اللاعب والكاميرا
const playerPos = new THREE.Vector3(0, 1.7, 6);
const keys = {};
let yaw = 0, pitch = -0.2, velY = 0, grounded = true;

window.addEventListener('keydown', e => {
  if (document.activeElement.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (e.code === 'KeyE') toggleModal('blocksModal');
  if (e.code === 'F5') { e.preventDefault(); toggleF5(); }
});
window.addEventListener('keyup', e => keys[e.code] = false);

let lastX = 0, lastY = 0, dragging = false;
renderer.domElement.addEventListener('touchstart', e => { lastX = e.touches[0].clientX; lastY = e.touches[0].clientY; });
renderer.domElement.addEventListener('touchmove', e => {
  yaw -= (e.touches[0].clientX - lastX) * 0.006;
  pitch = Math.max(-1.5, Math.min(1.5, pitch - (e.touches[0].clientY - lastY) * 0.006));
  lastX = e.touches[0].clientX; lastY = e.touches[0].clientY;
});
renderer.domElement.addEventListener('mousedown', e => {
  if (e.button === 0) breakBlock();
  if (e.button === 2) placeBlock();
  dragging = true; lastX = e.clientX; lastY = e.clientY;
});
window.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('mouseup', () => dragging = false);
window.addEventListener('mousemove', e => {
  if (!dragging) return;
  yaw -= (e.clientX - lastX) * 0.005;
  pitch = Math.max(-1.5, Math.min(1.5, pitch - (e.clientY - lastY) * 0.005));
  lastX = e.clientX; lastY = e.clientY;
});

function bindBtn(id, code) {
  const el = document.getElementById(id);
  el.addEventListener('touchstart', e => { e.preventDefault(); keys[code] = true; });
  el.addEventListener('touchend', e => { e.preventDefault(); keys[code] = false; });
  el.addEventListener('mousedown', () => keys[code] = true);
  el.addEventListener('mouseup', () => keys[code] = false);
}
bindBtn('btnW', 'KeyW'); bindBtn('btnS', 'KeyS'); bindBtn('btnA', 'KeyA'); bindBtn('btnD', 'KeyD'); bindBtn('btnJump', 'Space');

function animate() {
  requestAnimationFrame(animate);
  const spd = 0.12;
  if (keys['KeyW']) { playerPos.x -= Math.sin(yaw) * spd; playerPos.z -= Math.cos(yaw) * spd; }
  if (keys['KeyS']) { playerPos.x += Math.sin(yaw) * spd; playerPos.z += Math.cos(yaw) * spd; }
  if (keys['KeyA']) { playerPos.x -= Math.cos(yaw) * spd; playerPos.z += Math.sin(yaw) * spd; }
  if (keys['KeyD']) { playerPos.x += Math.cos(yaw) * spd; playerPos.z -= Math.sin(yaw) * spd; }
  if (keys['Space'] && grounded) { velY = 0.22; grounded = false; }

  velY -= 0.012;
  playerPos.y += velY;
  if (playerPos.y <= 1.7) { playerPos.y = 1.7; velY = 0; grounded = true; }

  playerMesh.position.set(playerPos.x, playerPos.y - 1.7, playerPos.z);
  playerMesh.rotation.y = yaw;

  if (thirdPerson) {
    camera.position.set(playerPos.x + Math.sin(yaw) * 4, playerPos.y + 1.2, playerPos.z + Math.cos(yaw) * 4);
  } else {
    camera.position.copy(playerPos);
  }

  camera.rotation.order = 'YXZ';
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;
  renderer.render(scene, camera);
}
animate();
