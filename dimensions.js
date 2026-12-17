const Dimensions = {
  current: 'overworld', worlds: {}, visits: {},
  info: {
    overworld: { name: 'Overworld' },
    nether: { name: 'Nether City', spawn: [0.5, 39, 0.5], yaw: 0 },
    end: { name: 'End City', spawn: [0.5, 57, 0.5], yaw: -Math.PI / 2 }
  },
  reset(seed) {
    for (const area of new Set([world, ...Object.values(this.worlds)])) area.reset(seed);
    world = new World();
    world.seed = seed;
    this.current = 'overworld';
    this.worlds = { overworld: world };
    this.visits = {};
  },
  snapshot() {
    return {
      position: [player.x, player.y, player.z, player.yaw, player.pitch], spawn: [...player.spawn],
      flying: player.flying, time: Sky.time, day: Sky.day, raining: Weather.raining
    };
  },
  position([x, y, z, yaw = player.yaw, pitch = 0]) {
    Object.assign(player, { x, y, z, yaw, pitch, vx: 0, vy: 0, vz: 0, fallStart: y, onGround: false, headInWater: false, inWater: false, inLava: false, onLadder: false, lastSpaceTap: 0 });
  },
  enter(destination) {
    if (!Object.hasOwn(this.info, destination) || this.current === destination || !Game.running || !Game.ready || player.dead) return;
    GameHud.resetInput();
    Input.unlock();
    Interaction.target = Interaction.targetMob = Interaction.breaking = null;
    Interaction.highlight.visible = Interaction.crack.visible = false;
    $('breakhint').style.display = 'none';
    this.visits[this.current] = this.snapshot();
    for (const chunk of world.chunks.values()) {
      ChunkManager.disposeMesh(chunk);
      if (chunk.modified) world.stored.set(chunk.key, chunk);
    }
    world.chunks.clear();
    world.pendingFeatures.clear();
    world.lastChunk = null;
    this.current = destination;
    world = this.worlds[destination] ||= new World();
    world.seed = Game.seed;
    const visited = this.visits[destination], info = this.info[destination];
    player.spawn = [...(visited?.spawn || info.spawn)];
    this.position(visited?.position || [...player.spawn, info.yaw]);
    player.flying = Player.isCreative() && !!(visited?.flying ?? player.flying);
    player.fire = 0;
    Sky.time = visited?.time ?? 6000;
    Sky.day = visited?.day ?? 0;
    Weather.raining = visited?.raining ?? false;
    Weather.amount = 0;
    Weather.points.visible = false;
    Scheduler.clear(); Entities.clear(); Mobs.clear(); Particles.n = 0;
    ChunkManager.needsScan = true;
    ChunkManager.stats = { generated: 0, meshed: 0, loaded: 0 };
    Game.ready = false;
    Game.paused = false;
    Game.freshSpawn = false;
    Game.tickAccum = 0;
    $('pause').classList.add('hidden');
    $('loading').classList.remove('hidden');
    $('loadbar').firstElementChild.style.width = '0%';
    $('loadtext').textContent = `Traveling to ${info.name}…`;
    HUD.message(`${info.name} · Change dimensions from Game Settings`);
  },
  generate(chunk, terrain) {
    const random = terrain.chunkRand(chunk.cx, chunk.cz, this.current);
    for (let localX = 0; localX < 16; localX++) for (let localZ = 0; localZ < 16; localZ++) {
      const x = chunk.cx * 16 + localX, z = chunk.cz * 16 + localZ;
      const base = bidx(localX, 0, localZ);
      const put = (y, id, meta = 0) => { chunk.blocks[base | y] = id; chunk.meta[base | y] = meta; };
      if (this.current === 'nether') this.netherColumn(x, z, put, terrain, random, chunk, base);
      else this.endColumn(x, z, put, terrain, chunk, base);
    }
    chunk.recomputeHeights();
    chunk.state = CH_GENERATED;
  },
  netherColumn(x, z, put, terrain, random, chunk, base) {
    const hills = terrain.nDetail.noise2(x * 0.045, z * 0.045);
    const ridge = terrain.nDetail.noise2(x * 0.013 + 71, z * 0.013);
    const landing = Math.abs(x) <= 6 && Math.abs(z) <= 6;
    const surface = landing ? 38 : floor(29 + hills * 12 + ridge * 21);
    const cityPath = x >= 7 && x <= 13 && Math.abs(z) <= 2;
    const city = x >= 14 && x <= 42 && Math.abs(z) <= 12;
    if (cityPath || city) {
      put(0, B.bedrock);
      for (let height = 1; height <= 37; height++) put(height, B.netherrack);
      put(38, B.nether_bricks);
      if (city) this.netherCity(x, z, put, chunk, base);
      return;
    }
    put(0, B.bedrock);
    for (let height = 1; height <= surface; height++) put(height, height === surface && landing ? B.nether_bricks : B.netherrack);
    for (let height = surface + 1; height <= 29; height++) put(height, B.lava);
    if (landing) {
      if (Math.abs(x) === 2 && z === -4) for (let height = 39; height <= 43; height++) put(height, B.obsidian);
      if (Math.abs(x) <= 2 && z === -4) put(43, B.obsidian);
      if (x === 0 && z === -4) { put(39, B.obsidian); put(40, B.return_gate); put(41, B.return_gate); }
    } else if (surface > 29 && random.chance(0.031)) {
      const height = 1 + random.int(5);
      for (let offset = 1; offset <= height; offset++) put(surface + offset, offset === height && random.chance(0.45) ? B.glowstone : B.nether_bricks);
    }
  },
  netherCity(x, z, put, chunk, base) {
    const edge = x === 14 || x === 42 || Math.abs(z) === 12;
    const gate = (x === 14 && Math.abs(z) <= 2);
    if (edge && !gate) { put(39, B.nether_bricks); put(40, (x + z) % 4 === 0 ? B.glowstone : B.nether_bricks); }
    if ((x === 20 || x === 36) && Math.abs(z) === 8) for (let h = 39; h <= 41; h++) put(h, h === 41 ? B.glowstone : B.nether_bricks);
    for (const tower of [{ x: 25, z: -6, height: 14 }, { x: 35, z: 6, height: 19 }]) {
      const dx = x - tower.x, dz = z - tower.z;
      const ring = Math.max(Math.abs(dx), Math.abs(dz));
      if (ring > 4) continue;
      for (let level = 1; level <= tower.height; level++) {
        if (ring > 3 && level < tower.height - 1) continue;
        const entrance = dx === 0 && dz === -3 && level <= 2;
        const slit = (dx === 0 || dz === 0) && level >= 3 && level % 5 === 0;
        if (level === tower.height - 1 && !(dx === 0 && dz === 2)) put(38 + level, B.nether_bricks);
        else if (ring >= 3 && !entrance) put(38 + level, slit ? B.glowstone : B.nether_bricks);
        else if (dx === 0 && dz === 2) put(38 + level, B.ladder, 2);
      }
      if (dx === 0 && dz === 0) {
        const y = 38 + tower.height;
        put(y, B.chest);
        const slots = Array(27).fill(null);
        slots[9] = { name: 'enchanted_book', count: 1 };
        slots[11] = { name: 'gold_ingot', count: 10 };
        slots[13] = { name: 'diamond', count: tower.height === 14 ? 2 : 4 };
        slots[15] = { name: 'ender_eye', count: 2 };
        slots[17] = { name: 'written_book', count: 1 };
        chunk.tiles.set(base | y, { type: 'chest', slots });
      }
    }
  },
  endColumn(x, z, put, terrain, chunk, base) {
    const variation = terrain.nDetail.noise2(x * 0.057 + 52, z * 0.057);
    const cellX = Math.round(x / 64) * 64, cellZ = Math.round(z / 64) * 64;
    const island = Math.max(27 - Math.hypot(x, z), 24 - Math.hypot(x - 38, z), 14 - Math.hypot(x - cellX, z - cellZ)) + variation * 8;
    const path = x >= -5 && x <= 49 && Math.abs(z) <= 2;
    const city = x >= 26 && x <= 51 && Math.abs(z) <= 12;
    const landing = Math.abs(x) <= 5 && Math.abs(z) <= 5;
    if (island > 0 || city || path) {
      const surface = city || path || landing ? 56 : floor(54 + variation * 5);
      const bottom = city && island <= 0 ? 54 : surface - clamp(floor(island * 0.66), 0, 16) - 2;
      for (let height = bottom; height <= surface; height++) put(height, B.end_stone);
    }
    if (path || city) put(56, B.purpur_block);
    if (x === -4 && z === 0) { put(57, B.return_gate); put(58, B.return_gate); }
    if (x === -4 && Math.abs(z) === 1) put(57, B.end_light);
    if (city && (x === 26 || x === 51 || Math.abs(z) === 12) && Math.abs(z) > 2) put(57, B.purpur_block);
    for (const tower of [{ x: 35, z: -6, height: 17 }, { x: 45, z: 6, height: 23 }]) {
      const dx = x - tower.x, dz = z - tower.z;
      const edge = Math.max(Math.abs(dx), Math.abs(dz));
      if (edge > 4) continue;
      for (let level = 1; level <= tower.height; level++) {
        if (edge > 3 && level < tower.height - 1) continue;
        const entrance = dx === 0 && dz === -3 && level <= 2;
        const window = (dx === 0 || dz === 0) && level >= 3 && level % 5 === 0;
        if (level === tower.height - 1 && !(dx === 0 && dz === 2)) put(56 + level, B.purpur_block);
        else if (edge >= 3 && !entrance) put(56 + level, window ? B.glass : (level % 6 === 0 && Math.abs(dx) === Math.abs(dz) ? B.end_light : B.purpur_block));
        else if (dx === 0 && dz === 2) put(56 + level, B.ladder, 2);
      }
      if (dx === 0 && dz === 0) {
        const y = 56 + tower.height;
        put(y, B.chest);
        const slots = Array(27).fill(null);
        slots[10] = { name: 'diamond', count: tower.height === 17 ? 3 : 5 };
        slots[13] = { name: 'gold_ingot', count: 8 };
        slots[16] = { name: 'purpur_block', count: 16 };
        slots[11] = { name: 'enchanted_book', count: 1 };
        slots[15] = { name: 'knowledge_book', count: 1 };
        chunk.tiles.set(base | y, { type: 'chest', slots });
      }
    }
  }
};

// ---- Portals ---------------------------------------------------------------
// Nether: obsidian frame (4x5 / up to 5x6) + flint & steel.  End: same frame + Eye of Ender.
// Stand inside the lit portal for ~1.5 s to travel; portals inside the other dimensions lead home.
const Portals = {
  timer: 0,
  empty(id) { return id === AIR || id === B.fire; },
  light(t, portal) {
    if (!t || world.getBlock(t.x, t.y, t.z) !== B.obsidian) return false;
    const n = DIRS[t.face], x = t.x + n[0], y = t.y + n[1], z = t.z + n[2];
    if (!this.empty(world.getBlock(x, y, z))) return false;
    for (const axis of [0, 1]) {
      const dx = axis === 0 ? 1 : 0, dz = axis === 0 ? 0 : 1, at = (i, j) => world.getBlock(x - dx * 0 + dx * i, j, z + dz * i);
      let by = y; while (by > y - 5 && this.empty(at(0, by - 1))) by--;
      let l = 0; while (l < 5 && this.empty(at(-(l + 1), by))) l++;
      let r = 0; while (r < 5 && this.empty(at(r + 1, by))) r++;
      const w = l + r + 1; if (w < 2 || w > 5) continue;
      let h = 0; while (h < 6 && this.empty(at(-l, by + h))) h++;
      if (h < 3 || h > 5) continue;
      let ok = true;
      for (let i = -l - 1; i <= r + 1 && ok; i++) for (let j = by - 1; j <= by + h && ok; j++) {
        const rim = i === -l - 1 || i === r + 1, cap = j === by - 1 || j === by + h;
        if (rim && cap) continue;
        const id = at(i, j);
        ok = rim || cap ? id === B.obsidian : this.empty(id);
      }
      if (!ok) continue;
      for (let i = -l; i <= r; i++) for (let j = by; j < by + h; j++) world.setBlock(x + dx * i, j, z + dz * i, B[portal], 0);
      return true;
    }
    return false;
  },
  update(p, dt) {
    const probe = (y) => world.getBlock(floor(p.x), floor(y), floor(p.z));
    const id = probe(p.y + 0.2) === B.nether_portal || probe(p.y + 1.2) === B.nether_portal ? B.nether_portal
      : probe(p.y + 0.2) === B.end_portal || probe(p.y + 1.2) === B.end_portal ? B.end_portal : 0;
    if (!id) { this.timer = 0; return; }
    this.timer += dt;
    if (this.timer < 1.5) return;
    this.timer = 0;
    const target = id === B.nether_portal ? 'nether' : 'end';
    Dimensions.enter(Dimensions.current === 'overworld' ? target : 'overworld');
  }
};
(() => {
  const flint = Items.get('flint_and_steel'), flintOrig = flint.onUse;
  flint.onUse = (t, held) => {
    if (Portals.light(t, 'nether_portal')) { Inventory.damageHeldTool(); HUD.message('The Nether portal hums to life'); return true; }
    return flintOrig ? flintOrig(t, held) : false;
  };
  const eye = Items.get('ender_eye');
  eye.onUse = (t) => {
    if (Portals.light(t, 'end_portal')) { if (!Player.isCreative()) Inventory.consumeHeld(); HUD.message('The End portal opens'); return true; }
    HUD.message('Right-click an obsidian frame (4x5) with the Eye of Ender'); return true;
  };
  const note = (name, text) => { Items.get(name).onUse = () => { HUD.message(text); return true; }; };
  note('writable_book', 'Book and Quill — writing screen is not built yet');
  note('written_book', 'Written Book — reading screen is not built yet');
  note('enchanted_book', 'Enchanted Book — enchanting is not built yet');
  note('knowledge_book', 'Knowledge Book — recipes are always unlocked here');
})();
