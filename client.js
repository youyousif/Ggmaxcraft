const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 25, 75);
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const light = new THREE.DirectionalLight(0xffffff, 1);
light.position.set(20, 40, 20);
scene.add(light, new THREE.AmbientLight(0x757575));

// اليد اليسرى
const leftHandGroup = new THREE.Group();
const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.65), new THREE.MeshLambertMaterial({ color: 0xffcc99 }));
armMesh.position.set(-0.42, -0.32, -0.55); armMesh.rotation.set(0.2, 0.15, 0);
const heldItemMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.08), new THREE.MeshLambertMaterial({ color: 0x00e5ff }));
heldItemMesh.position.set(-0.42, -0.15, -0.82); heldItemMesh.rotation.set(-0.4, 0, 0);
leftHandGroup.add(armMesh, heldItemMesh);
camera.add(leftHandGroup); scene.add(camera);
let swingTime = 0;

// مجسم الشخصية F5
const playerMesh = new THREE.Group();
const pHead = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshLambertMaterial({ color: 0xffcc99 })); pHead.position.y = 1.45;
const pBody = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.3), new THREE.MeshLambertMaterial({ color: 0x00acc1 })); pBody.position.y = 0.85;
const pLegs = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.5, 0.25), new THREE.MeshLambertMaterial({ color: 0x3949ab })); pLegs.position.y = 0.25;
playerMesh.add(pHead, pBody, pLegs); playerMesh.visible = false; scene.add(playerMesh);

// العالم المفتوح
const geo = new THREE.BoxGeometry(1, 1, 1);
const blocks = [], blockMap = new Map();
function addBlock(x, y, z, color, op = 1) {
  const k = `${x},${y},${z}`; if (blockMap.has(k)) return;
  const b = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, transparent: op < 1, opacity: op }));
  b.position.set(x, y, z); scene.add(b); blocks.push(b); blockMap.set(k, b);
}

for (let x = -22; x <= 22; x++) {
  for (let z = -22; z <= 22; z++) {
    const h = Math.floor(Math.sin(x * 0.18) * 1.5 + Math.cos(z * 0.18) * 1.5);
    addBlock(x, h - 1, z, 0x795548);
    if (h < -1) { addBlock(x, h, z, 0xfff59d); addBlock(x, -1, z, 0x29b6f6, 0.7); }
    else {
      addBlock(x, h, z, 0x4caf50);
      if (Math.abs(x) > 3 && Math.abs(z) > 3 && Math.random() < 0.025) {
        for (let ty = 1; ty <= 3; ty++) addBlock(x, h + ty, z, 0x4e342e);
        for (let lx = -1; lx <= 1; lx++) for (let lz = -1; lz <= 1; lz++) addBlock(x + lx, h + 4, z + lz, 0x2e7d32, 0.92);
        addBlock(x, h + 5, z, 0x2e7d32, 0.92);
      }
    }
  }
}

// البلوكات والأسلحة
const allBlocks = [
  { name: 'تراب', color: 0x795548, op: 1 }, { name: 'خشب بلوط', color: 0xa1887f, op: 1 }, { name: 'جذع شجرة', color: 0x4e342e, op: 1 },
  { name: 'أوراق', color: 0x2e7d32, op: 0.9 }, { name: 'رمل', color: 0xfff59d, op: 1 }, { name: 'حصى', color: 0x757575, op: 1 },
  { name: 'طوب أحمر', color: 0xb71c1c, op: 1 }, { name: 'بيدروك', color: 0x1a1a1a, op: 1 }, { name: 'زجاج شفاف', color: 0xe0f7fa, op: 0.45 },
  { name: 'ماء', color: 0x29b6f6, op: 0.65 }, { name: 'لافا', color: 0xff5722, op: 0.92 }, { name: 'ثلج', color: 0xffffff, op: 1 },
  { name: 'ذهب', color: 0xffd54f, op: 1 }, { name: 'حديد', color: 0xd7ccc8, op: 1 }, { name: 'زمرد', color: 0x00e676, op: 1 },
  { name: 'ريدستون', color: 0xd50000, op: 1 }, { name: 'لابيز', color: 0x1565c0, op: 1 }, { name: 'أوبسيديان', color: 0x311b92, op: 1 },
  { name: 'نذراك', color: 0x880e4f, op: 1 }, { name: 'جلوستون', color: 0xffee58, op: 1 }, { name: 'إند ستون', color: 0xf0f4c3, op: 1 },
  { name: 'TNT', color: 0xe53935, op: 1 }, { name: 'مكتبة', color: 0x6d4c41, op: 1 }, { name: 'يقطين', color: 0xef6c00, op: 1 }
];
const allWeapons = [
  { name: 'سيف ألماس', color: 0x00e5ff, dmg: 8, isWeapon: true }, { name: 'سيف نذرايت', color: 0x3e2723, dmg: 10, isWeapon: true },
  { name: 'سيف ذهب', color: 0xffd54f, dmg: 5, isWeapon: true }, { name: 'سيف حديد', color: 0xbdbdbd, dmg: 6, isWeapon: true },
  { name: 'فأس قتال', color: 0x00acc1, dmg: 9, isWeapon: true }, { name: 'مطرقة Mace', color: 0x546e7a, dmg: 12, isWeapon: true },
  { name: 'رمح Spear', color: 0x8d6e63, dmg: 7, isWeapon: true }, { name: 'ترايدنت', color: 0x26a69a, dmg: 9, isWeapon: true },
  { name: 'بيكاكس ألماس', color: 0x00bcd4, dmg: 5, isWeapon: true }
];
let selectedItem = allWeapons[0];

function renderInventory() {
  const bGrid = document.getElementById('blocksGrid'), wGrid = document.getElementById('weaponsGrid');
  allBlocks.forEach(item => {
    const d = document.createElement('div'); d.className = 'item-card'; d.style.background = '#' + item.color.toString(16).padStart(6, '0');
    d.innerText = item.name; d.onclick = () => equipItem(item, d); bGrid.appendChild(d);
  });
  allWeapons.forEach((item, i) => {
    const d = document.createElement('div'); d.className = 'item-card' + (i === 0 ? ' selected' : '');
    d.style.background = '#' + item.color.toString(16).padStart(6, '0'); d.innerText = `${item.name} (${item.dmg})`;
    d.onclick = () => equipItem(item, d); wGrid.appendChild(d);
  });
}

function equipItem(item, el) {
  selectedItem = item; document.querySelectorAll('.item-card').forEach(c => c.classList.remove('selected')); el.classList.add('selected');
  document.getElementById('hudInfo').innerText = `اليد اليسرى: ${item.name}`; heldItemMesh.material.color.setHex(item.color);
  heldItemMesh.geometry = item.isWeapon ? new THREE.BoxGeometry(0.1, 0.6, 0.08) : new THREE.BoxGeometry(0.24, 0.24, 0.24);
  heldItemMesh.position.set(-0.42, item.isWeapon ? -0.15 : -0.25, item.isWeapon ? -0.82 : -0.85);
  toggleModal('blocksModal');
}

function switchTab(tab) {
  document.getElementById('weaponsGrid').style.display = tab === 'weapons' ? 'grid' : 'none';
  document.getElementById('blocksGrid').style.display = tab === 'blocks' ? 'grid' : 'none';
  document.getElementById('tabW').classList.toggle('active', tab === 'weapons');
  document.getElementById('tabB').classList.toggle('active', tab === 'blocks');
}

// الموبات
const mobs = [], mobTypes = [
  { bodyCol: 0x2e7d32, headCol: 0x4caf50, hp: 20, h: 1.8 }, { bodyCol: 0xe0e0e0, headCol: 0xf5f5f5, hp: 18, h: 1.8 },
  { bodyCol: 0x00c853, headCol: 0x00e676, hp: 20, h: 1.6 }, { bodyCol: 0x111111, headCol: 0xaa00ff, hp: 30, h: 2.5 },
  { bodyCol: 0xf48fb1, headCol: 0xf8bbd0, hp: 10, h: 0.9 }, { bodyCol: 0xffffff, headCol: 0xd7ccc8, hp: 10, h: 1.0 }
];
function spawnAllMobs() {
  mobTypes.forEach(t => {
    for (let c = 0; c < 2; c++) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, t.h * 0.65, 0.4), new THREE.MeshLambertMaterial({ color: t.bodyCol })); b.position.y = t.h * 0.35;
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshLambertMaterial({ color: t.headCol })); h.position.y = t.h * 0.85;
      g.add(b, h); g.position.set((Math.random() - 0.5) * 30, 2, (Math.random() - 0.5) * 30); scene.add(g);
      mobs.push({ mesh: g, bodyMesh: b, headMesh: h, hp: t.hp, dir: Math.random() * 6.28, timer: 0 });
    }
  });
}

// التفاعل والضرب والبناء
const raycaster = new THREE.Raycaster();
function attackOrBreak() {
  swingTime = 1.0; raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  const mHits = raycaster.intersectObjects(mobs.flatMap(m => [m.bodyMesh, m.headMesh]));
  if (mHits.length > 0 && mHits[0].distance < 5.5) {
    const mob = mobs.find(m => m.bodyMesh === mHits[0].object || m.headMesh === mHits[0].object);
    if (mob) {
      mob.hp -= selectedItem.isWeapon ? selectedItem.dmg : 2;
      mob.bodyMesh.material.emissive.setHex(0xff0000);
      setTimeout(() => { if (mob.bodyMesh) mob.bodyMesh.material.emissive.setHex(0x000000); }, 180);
      if (mob.hp <= 0) { scene.remove(mob.mesh); mobs.splice(mobs.indexOf(mob), 1); }
      return;
    }
  }
  const hits = raycaster.intersectObjects(blocks);
  if (hits.length > 0 && hits[0].distance < 6.5) {
    const b = hits[0].object; scene.remove(b); blocks.splice(blocks.indexOf(b), 1);
    blockMap.delete(`${b.position.x},${b.position.y},${b.position.z}`);
  }
}

function placeBlock() {
  swingTime = 1.0; if (selectedItem.isWeapon) return;
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  const hits = raycaster.intersectObjects(blocks);
  if (hits.length > 0 && hits[0].distance < 6.5) {
    const pos = hits[0].object.position.clone().add(hits[0].face.normal);
    addBlock(pos.x, pos.y, pos.z, selectedItem.color, selectedItem.op);
  }
}

// الأزرار العلوية
function toggleModal(id) {
  const el = document.getElementById(id), open = el.style.display === 'block';
  document.querySelectorAll('.modal').forEach(m => m.style.display = 'none'); el.style.display = open ? 'none' : 'block';
}
let thirdPerson = false;
function toggleF5() {
  thirdPerson = !thirdPerson; playerMesh.visible = thirdPerson; leftHandGroup.visible = !thirdPerson;
  document.getElementById('btnF5').classList.toggle('active', thirdPerson);
}
function toggleFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); else document.exitFullscreen();
}
let micOn = false;
function toggleMic() {
  micOn = !micOn; const btn = document.getElementById('btnMic');
  btn.innerText = micOn ? 'Mic: ON' : 'Mic: off'; btn.classList.toggle('active', micOn);
}
function resetSpawn() { playerPos.set(0, 4, 0); velY = 0; toggleModal('menuModal'); }
function sendChat() {
  const inp = document.getElementById('chatInput'); if (!inp.value.trim()) return;
  const log = document.getElementById('chatLog'); log.innerHTML += `<div><b>Yousid123:</b> ${inp.value}</div>`;
  inp.value = ''; log.scrollTop = log.scrollHeight;
}

// التحكم والحركة
const playerPos = new THREE.Vector3(0, 4, 0), keys = {};
let yaw = 0, pitch = -0.2, velY = 0, grounded = false, lastX = 0, lastY = 0, dragging = false;

window.addEventListener('keydown', e => {
if (document.activeElement.tagName === 'INPUT') return; keys[e.code] = true;
if (e.code === 'KeyE') toggleModal('blocksModal'); if (e.code === 'F5') { e.preventDefault(); toggleF5(); }
});
window.addEventListener('keyup', e => keys[e.code] = false);
renderer.domElement.addEventListener('touchstart', e => { lastX = e.touches[0].clientX; lastY = e.touches[0].clientY; });
renderer.domElement.addEventListener('touchmove', e => {
yaw -= (e.touches[0].clientX - lastX) * 0.006; pitch = Math.max(-1.5, Math.min(1.5, pitch - (e.touches[0].clientY - lastY) * 0.006));
lastX = e.touches[0].clientX; lastY = e.touches[0].clientY;
});
renderer.domElement.addEventListener('mousedown', e => {
if (e.button === 0) attackOrBreak(); if (e.button === 2) placeBlock(); dragging = true; lastX = e.clientX; lastY = e.clientY;
});
window.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('mouseup', () => dragging = false);
window.addEventListener('mousemove', e => {
if (!dragging) return; yaw -= (e.clientX - lastX) * 0.005; pitch = Math.max(-1.5, Math.min(1.5, pitch - (e.clientY - lastY) * 0.005));
lastX = e.clientX; lastY = e.clientY;
});
function bindBtn(id, code) {
const el = document.getElementById(id);
el.addEventListener('touchstart', e => { e.preventDefault(); keys[code] = true; });
el.addEventListener('touchend', e => { e.preventDefault(); keys[code] = false; });
el.addEventListener('mousedown', () => keys[code] = true); el.addEventListener('mouseup', () => keys[code] = false);
}
bindBtn('btnW', 'KeyW'); bindBtn('btnS', 'KeyS'); bindBtn('btnA', 'KeyA'); bindBtn('btnD', 'KeyD'); bindBtn('btnJump', 'Space');
renderInventory(); spawnAllMobs();
function getGroundHeight(x, z) {
const gx = Math.round(x), gz = Math.round(z);
for (let y = 10; y >= -5; y--) if (blockMap.has(${gx},${y},${gz})) return y + 0.5;
return -2;
}
function animate() {
requestAnimationFrame(animate);
const spd = 0.13;
if (keys['KeyW']) { playerPos.x -= Math.sin(yaw) * spd; playerPos.z -= Math.cos(yaw) * spd; }
if (keys['KeyS']) { playerPos.x += Math.sin(yaw) * spd; playerPos.z += Math.cos(yaw) * spd; }
if (keys['KeyA']) { playerPos.x -= Math.cos(yaw) * spd; playerPos.z += Math.sin(yaw) * spd; }
if (keys['KeyD']) { playerPos.x += Math.cos(yaw) * spd; playerPos.z -= Math.sin(yaw) * spd; }
if (keys['Space'] && grounded) { velY = 0.24; grounded = false; }
const groundY = getGroundHeight(playerPos.x, playerPos.z) + 1.7;
velY -= 0.013; playerPos.y += velY;
if (playerPos.y <= groundY) { playerPos.y = groundY; velY = 0; grounded = true; }
if (swingTime > 0) { swingTime -= 0.12; leftHandGroup.rotation.x = Math.sin(swingTime * Math.PI) * 0.8; }
else leftHandGroup.rotation.x = 0;
mobs.forEach(m => {
m.timer--; if (m.timer <= 0) { m.dir = Math.random() * 6.28; m.timer = 60 + Math.random() * 100; }
m.mesh.position.x += Math.sin(m.dir) * 0.03; m.mesh.position.z += Math.cos(m.dir) * 0.03;
m.mesh.rotation.y = m.dir; m.mesh.position.y = getGroundHeight(m.mesh.position.x, m.mesh.position.z);
});
playerMesh.position.set(playerPos.x, playerPos.y - 1.7, playerPos.z); playerMesh.rotation.y = yaw;
if (thirdPerson) camera.position.set(playerPos.x + Math.sin(yaw) * 4, playerPos.y + 1.2, playerPos.z + Math.cos(yaw) * 4);
else camera.position.copy(playerPos);
camera.rotation.order = 'YXZ'; camera.rotation.y = yaw; camera.rotation.x = pitch;
renderer.render(scene, camera);
}
animate();
