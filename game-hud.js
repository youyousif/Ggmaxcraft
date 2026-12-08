const GameHud = {
  panel: null, thirdPerson: false, captures: new Set(), lastMap: 0,
  touchMedia: matchMedia('(pointer: coarse), (hover: none)'),
  isTouch() {
    const preference = $('setting-touch').value;
    return preference === 'on' || (preference === 'auto' && this.touchMedia.matches);
  },
  panelOpen() { return this.panel !== null; },
  canPlay() { return Game.running && Game.ready && !Game.paused && !player.dead && !Screens.isOpen() && !this.panelOpen(); },
  inventory() { if (this.canPlay()) { this.resetInput(); Screens.open('inventory'); } },
  resetInput() {
    for (const release of [...this.captures]) release();
    Input.keys = {}; Input.buttons = [false, false, false];
    Input.touchActive = false; Input.consumeMouse();
  },
  openPanel(kind) {
    if (!this.canPlay() && !this.panelOpen()) return;
    this.panel = kind;
    this.resetInput(); Input.unlock();
    $('gg-overlay').classList.remove('hidden');
    $('gg-voice-panel').classList.toggle('hidden', kind !== 'voice');
    $('gg-chat-panel').classList.toggle('hidden', kind !== 'chat');
    if (kind === 'voice') VoiceRoom.render();
    $(kind === 'voice' ? 'gg-voice-panel' : 'gg-chat-panel').querySelector('[data-close-panel]').focus();
  },
  closePanel(lock = true) {
    if (!this.panelOpen()) return;
    this.panel = null;
    $('gg-overlay').classList.add('hidden');
    if (lock && this.canPlay()) Input.lock();
  },
  toggleCamera() {
    if (!this.canPlay()) return;
    this.thirdPerson = !this.thirdPerson;
    if (this.avatar) this.avatar.visible = this.thirdPerson;
    $('gg-camera').setAttribute('aria-pressed', String(this.thirdPerson));
    HUD.message(this.thirdPerson ? 'Third-person camera' : 'First-person camera');
  },
  offsetCamera(camera) {
    if (!this.avatar) {
      const avatar = this.avatar = new THREE.Group();
      Mobs.box(avatar, 8, 8, 8, 0, 25, 0, '#b88761');
      Mobs.box(avatar, 8.2, 2, 8.2, 0, 28, 0, '#3d3128');
      Mobs.box(avatar, 8, 12, 4, 0, 15, 0, '#527959');
      Mobs.box(avatar, 4, 10, 4, -6, 14, 0, '#b88761');
      Mobs.box(avatar, 4, 10, 4, 6, 14, 0, '#b88761');
      Mobs.box(avatar, 4, 10, 4, -2, 5, 0, '#3c4c62');
      Mobs.box(avatar, 4, 10, 4, 2, 5, 0, '#3c4c62');
      Game.scene.add(avatar);
    }
    const [dx, dy, dz] = Player.lookDir();
    const hit = Interaction.raycast(player.x, player.y + player.eyeHeight, player.z, -dx, -dy, -dz, 4);
    const distance = hit ? Math.max(0, hit.dist - 0.2) : 4;
    camera.position.x -= dx * distance; camera.position.y -= dy * distance; camera.position.z -= dz * distance;
    this.avatar.visible = distance > 0.8 && !player.dead;
    this.avatar.position.set(player.x, player.y, player.z);
    this.avatar.rotation.y = player.yaw;
  },
  renderHeld() {
    if (!Game.ready || player.dead || this.thirdPerson) return;
    if (!this.handScene) {
      this.handScene = new THREE.Scene();
      this.handCamera = new THREE.PerspectiveCamera(61, 1, 0.05, 4);
      this.hand = new THREE.Group();
      this.handScene.add(this.hand, new THREE.HemisphereLight(0xfff3d0, 0x626e56, 1.2));
      const sun = new THREE.DirectionalLight(0xffffff, 0.75); sun.position.set(-2, 3, 5); this.handScene.add(sun);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.48, 0.18), new THREE.MeshLambertMaterial({ color: 0xad7d55 }));
      arm.position.set(0.14, -0.26, 0.06); arm.rotation.set(-0.42, -0.1, 0.47); this.hand.add(arm);
      this.heldMesh = new THREE.Mesh(new THREE.BufferGeometry(), Mesher.material);
      this.hand.add(this.heldMesh);
      Events.on('atlasRebuilt', () => { this.heldName = undefined; });
    }
    const name = Player.held()?.name || null;
    this.heldMesh.visible = !!name;
    if (name !== this.heldName) {
      this.heldName = name;
      if (name) {
        const geometry = Entities.itemGeometry(name, player.x, player.y + 1, player.z);
        this.heldMesh.geometry.dispose();
        this.heldMesh.geometry = geometry;
        const block = Blocks.byId[Items.get(name)?.block]?.icon === 'cube';
        this.heldMesh.rotation.set(block ? 0.39 : 0, block ? -0.61 : 0.1, block ? 0.07 : 0.3);
        this.heldMesh.scale.setScalar(block ? 1.22 : 0.79);
      }
    }
    const aspect = Game.camera.aspect;
    if (aspect !== this.handCamera.aspect) { this.handCamera.aspect = aspect; this.handCamera.updateProjectionMatrix(); }
    this.hand.scale.setScalar(clamp(aspect * 1.2, 0.66, 1));
    this.hand.position.set(aspect * 0.225, -0.35, -1.12);
    const renderer = Game.renderer;
    renderer.autoClear = false;
    try { renderer.clearDepth(); renderer.render(this.handScene, this.handCamera); }
    finally { renderer.autoClear = true; }
  },
  bindPointer(element, start, move, end) {
    let active = null;
    const finish = () => {
      if (active === null) return;
      const id = active; active = null;
      this.captures.delete(finish);
      if (element.hasPointerCapture(id)) element.releasePointerCapture(id);
      end?.();
    };
    element.addEventListener('pointerdown', (event) => {
      if (active !== null || event.button !== 0 || !this.canPlay()) return;
      event.preventDefault(); active = event.pointerId;
      element.setPointerCapture(active);
      this.captures.add(finish); Input.touchActive = true;
      start(event);
    });
    element.addEventListener('pointermove', (event) => { if (event.pointerId === active) move?.(event); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) element.addEventListener(type, (event) => { if (event.pointerId === active) finish(); });
  },
  init() {
    VoiceRoom.init();
    const bindClick = (id, handler) => $(id).addEventListener('click', handler);
    bindClick('gg-menu', () => { if (this.canPlay()) { this.resetInput(); Game.pause(); } });
    bindClick('gg-inv', () => this.inventory());
    bindClick('gg-chat', () => this.openPanel('chat'));
    bindClick('gg-players', () => this.openPanel('voice'));
    bindClick('gg-mic', () => VoiceRoom.toggleMic());
    bindClick('gg-camera', () => this.toggleCamera());
    bindClick('gg-full', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
        else HUD.message('Fullscreen is not available in this browser.');
      } catch { HUD.message('Fullscreen is not available in this browser.'); }
    });
    $('gg-overlay').addEventListener('click', (event) => { if (event.target === $('gg-overlay') || event.target.closest('[data-close-panel]')) this.closePanel(); });
    $('gg-chat-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const input = $('gg-chat-input'), lines = $('gg-chat-lines');
      if (!input.value.trim()) return;
      const message = document.createElement('p'); message.textContent = `You: ${input.value.trim()}`;
      lines.appendChild(message); input.value = '';
      if (lines.childElementCount > 25) lines.firstElementChild.remove();
      lines.scrollTop = lines.scrollHeight;
    });
    for (const button of $('dimension-travel').querySelectorAll('button')) button.addEventListener('click', () => Dimensions.enter(button.dataset.dimension));
    for (const id of ['setting-map', 'setting-coords', 'setting-touch']) $(id).addEventListener('change', () => this.update());
    this.touchMedia.addEventListener('change', () => { this.resetInput(); this.update(); });
    window.addEventListener('blur', () => this.resetInput());
    Events.on('keypress', (code, event) => {
      if (code !== 'Escape' || event.defaultPrevented || !Game.running || !Game.ready || player.dead) return;
      if (this.panelOpen()) this.closePanel(false);
      else if (Game.paused) Game.resume();
      else if (!Input.locked && this.canPlay()) Game.pause();
    });
    let lookX, lookY;
    this.bindPointer($('gg-look-zone'), (event) => { lookX = event.clientX; lookY = event.clientY; }, (event) => {
      Input.dx += (event.clientX - lookX) * 1.35; Input.dy += (event.clientY - lookY) * 1.35;
      lookX = event.clientX; lookY = event.clientY;
    });
    const joy = $('gg-joy'), knob = $('gg-knob');
    const move = (event) => {
      const rect = joy.getBoundingClientRect(), limit = rect.width * 0.31;
      const dx = event.clientX - rect.left - rect.width / 2, dy = event.clientY - rect.top - rect.height / 2;
      const scale = Math.min(1, limit / (Math.hypot(dx, dy) || 1));
      knob.style.transform = `translate(${dx * scale}px,${dy * scale}px)`;
      Input.keys.KeyW = dy < -limit * 0.22; Input.keys.KeyS = dy > limit * 0.22;
      Input.keys.KeyA = dx < -limit * 0.22; Input.keys.KeyD = dx > limit * 0.22;
    };
    this.bindPointer(joy, move, move, () => {
      for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) Input.keys[code] = false;
      knob.style.transform = '';
    });
    for (const [id, code] of [['gg-up', 'Space'], ['gg-down', 'ShiftLeft'], ['gg-sprint', 'ControlLeft']]) {
      this.bindPointer($(id), () => {
        Input.keys[code] = true;
        if (code === 'Space') Player.handleKey(code);
      }, null, () => { Input.keys[code] = false; });
    }
    for (const [id, button] of [['gg-break', 0], ['gg-place', 2]]) {
      this.bindPointer($(id), () => { Input.buttons[button] = true; Events.emit('mousedown', button); Interaction.update(0); }, null, () => { Input.buttons[button] = false; });
    }
    bindClick('gg-fly', () => { if (this.canPlay()) { Player.toggleFly(); this.update(); } });
    bindClick('gg-drop', () => { if (this.canPlay()) Interaction.dropHeld(false); });
    this.update();
  },
  update() {
    const playing = Game.running && Game.ready && !player.dead;
    $('gg-game-ui').classList.toggle('hidden', !playing);
    $('hud').classList.toggle('game-ready', playing);
    if (!Game.running && this.avatar) this.avatar.visible = false;
    const touch = this.isTouch();
    $('gg-touch').classList.toggle('hidden', !touch || Game.paused || this.panelOpen() || Screens.isOpen());
    Input.touchActive = touch && this.canPlay();
    if (!playing) return;
    $('gg-fly').classList.toggle('hidden', !Player.isCreative());
    $('gg-fly').setAttribute('aria-pressed', String(player.flying));
    $('gg-fly').textContent = player.flying ? 'هبوط' : 'طيران';
    for (const button of $('dimension-travel').querySelectorAll('button')) button.disabled = button.dataset.dimension === Dimensions.current;
    const coords = $('gg-coords'), showCoords = $('setting-coords').checked;
    coords.classList.toggle('hidden', !showCoords);
    if (showCoords) coords.textContent = `X ${floor(player.x)}   Z ${floor(player.z)}`;
    const showMap = $('setting-map').checked;
    $('gg-map-frame').classList.toggle('hidden', !showMap);
    if (showMap) this.drawMap();
  },
  drawMap() {
    const canvas = $('gg-map'), context = canvas.getContext('2d');
    const now = performance.now(), centerX = floor(player.x), centerZ = floor(player.z);
    if (!this.map || now - this.lastMap > 250 || this.mapDimension !== Dimensions.current) {
      this.lastMap = now; this.mapDimension = Dimensions.current;
      const size = 48;
      if (!this.map) { this.map = document.createElement('canvas'); this.map.width = this.map.height = size; }
      const raster = this.map.getContext('2d'), image = raster.createImageData(size, size);
      for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) {
        const x = centerX + column - size / 2, z = centerZ + row - size / 2;
        const height = world.getHeight(x, z), id = world.getBlock(x, height - 1, z), block = Blocks.byId[id];
        const index = (row * size + column) * 4;
        const tone = block.tiles ? Atlas.avgColor.subarray(block.tiles[FACE_PY] * 3, block.tiles[FACE_PY] * 3 + 3) : null;
        const color = id === AIR ? [0.1, 0.11, 0.14] : id === B.grass_block ? [0.40, 0.61, 0.24] : isLeaves(id) ? [0.23, 0.41, 0.17] : id === B.water ? [0.17, 0.42, 0.65] : tone;
        const shade = clamp(1 + (height - world.getHeight(x, z - 1)) * 0.065, 0.69, 1.19);
        for (let channel = 0; channel < 3; channel++) image.data[index + channel] = (color?.[channel] ?? 0.19) * shade * 255;
        image.data[index + 3] = 255;
      }
      raster.putImageData(image, 0, 0);
    }
    context.imageSmoothingEnabled = false;
    context.drawImage(this.map, 0, 0, 96, 96);
    context.save(); context.translate(48, 48); context.rotate(-player.yaw);
    context.beginPath(); context.moveTo(0, -8); context.lineTo(6, 6); context.lineTo(0, 3); context.lineTo(-6, 6); context.closePath();
    context.lineWidth = 3; context.strokeStyle = '#1b211b'; context.stroke(); context.fillStyle = '#fff9e6'; context.fill(); context.restore();
  }
};
