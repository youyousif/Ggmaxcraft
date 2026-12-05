// كود معدل للعمل مباشرة على GitHub (للهاتف والكمبيوتر) بدون سيرفر
document.addEventListener('DOMContentLoaded', () => {
  const joinBtn = document.querySelector('button');
  if (joinBtn) {
    joinBtn.addEventListener('click', (e) => {
      e.preventDefault();
      // إخفاء شاشة الدخول والدخول للعبة فوراً
      const box = joinBtn.closest('div');
      if (box && box.parentElement) box.parentElement.style.display = 'none';
      startOfflineGame();
    });
  }
});

function startOfflineGame() {
  // التأكد من وجود مكتبة Three.js
  if (typeof THREE === 'undefined') {
    const script = document.createElement('script');
    script.src = 'https://cloudflare.com';
    script.onload = initWorld;
    document.head.appendChild(script);
  } else {
    initWorld();
  }
}

function initWorld() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);
  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.domElement.style.position = 'fixed';
  renderer.domElement.style.top = '0';
  renderer.domElement.style.left = '0';
  document.body.appendChild(renderer.domElement);

  const light = new THREE.DirectionalLight(0xffffff, 1);
  light.position.set(10, 20, 10);
  scene.add(light);
  scene.add(new THREE.AmbientLight(0x707070));

  // بناء ساحة المكعبات
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const grass = new THREE.MeshLambertMaterial({ color: 0x4caf50 });
  const stone = new THREE.MeshLambertMaterial({ color: 0x888888 });
  for (let x = -12; x <= 12; x++) {
    for (let z = -12; z <= 12; z++) {
      const b = new THREE.Mesh(geo, (Math.abs(x) === 12 || Math.abs(z) === 12) ? stone : grass);
      b.position.set(x, (Math.abs(x) === 12 || Math.abs(z) === 12) ? 0.5 : -0.5, z);
      scene.add(b);
    }
  }

  camera.position.set(0, 1.7, 5);
  const keys = {};
  let yaw = 0, pitch = 0, velY = 0, grounded = true;

  // تحكم الكمبيوتر (كيبورد وماوس)
  window.addEventListener('keydown', e => keys[e.code] = true);
  window.addEventListener('keyup', e => keys[e.code] = false);
  renderer.domElement.addEventListener('click', () => {
    if (renderer.domElement.requestPointerLock) renderer.domElement.requestPointerLock();
  });
  window.addEventListener('mousemove', e => {
    if (document.pointerLockElement === renderer.domElement) {
      yaw -= e.movementX * 0.002;
      pitch = Math.max(-1.5, Math.min(1.5, pitch - e.movementY * 0.002));
    }
  });

  // تحكم الهاتف (سحب لتدوير الكاميرا + أزرار لمس)
  let lastTouchX = 0, lastTouchY = 0;
  renderer.domElement.addEventListener('touchstart', e => {
    lastTouchX = e.touches[0].clientX;
    lastTouchY = e.touches[0].clientY;
  });
  renderer.domElement.addEventListener('touchmove', e => {
    const dx = e.touches[0].clientX - lastTouchX;
    const dy = e.touches[0].clientY - lastTouchY;
    lastTouchX = e.touches[0].clientX;
    lastTouchY = e.touches[0].clientY;
    yaw -= dx * 0.005;
    pitch = Math.max(-1.5, Math.min(1.5, pitch - dy * 0.005));
  });

  // أزرار الحركة والقفز على الشاشة
  const controls = [
    { txt: '⬆️', code: 'KeyW', bottom: '80px', left: '60px' },
    { txt: '⬇️', code: 'KeyS', bottom: '20px', left: '60px' },
    { txt: '⬅️', code: 'KeyA', bottom: '50px', left: '15px' },
    { txt: '➡️', code: 'KeyD', bottom: '50px', left: '105px' },
    { txt: 'قفز', code: 'Space', bottom: '50px', right: '25px' }
  ];
  controls.forEach(c => {
    const btn = document.createElement('button');
    btn.innerText = c.txt;
    Object.assign(btn.style, {
      position: 'fixed', bottom: c.bottom, left: c.left || 'auto', right: c.right || 'auto',
      width: '50px', height: '50px', fontSize: '18px', zIndex: '9999',
      opacity: '0.7', borderRadius: '50%', border: 'none', background: '#222', color: '#fff'
    });
    btn.addEventListener('touchstart', e => { e.preventDefault(); keys[c.code] = true; });
    btn.addEventListener('touchend', e => { e.preventDefault(); keys[c.code] = false; });
    btn.addEventListener('mousedown', () => keys[c.code] = true);
    btn.addEventListener('mouseup', () => keys[c.code] = false);
    document.body.appendChild(btn);
  });

  function animate() {
    requestAnimationFrame(animate);
    const spd = 0.12;
    if (keys['KeyW']) { camera.position.x -= Math.sin(yaw) * spd; camera.position.z -= Math.cos(yaw) * spd; }
    if (keys['KeyS']) { camera.position.x += Math.sin(yaw) * spd; camera.position.z += Math.cos(yaw) * spd; }
    if (keys['KeyA']) { camera.position.x -= Math.cos(yaw) * spd; camera.position.z += Math.sin(yaw) * spd; }
    if (keys['KeyD']) { camera.position.x += Math.cos(yaw) * spd; camera.position.z -= Math.sin(yaw) * spd; }
    if (keys['Space'] && grounded) { velY = 0.22; grounded = false; }

    velY -= 0.012;
    camera.position.y += velY;
    if (camera.position.y <= 1.7) { camera.position.y = 1.7; velY = 0; grounded = true; }

    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
    renderer.render(scene, camera);
  }
  animate();
}
