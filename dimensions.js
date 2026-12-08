const Dimensions = {
  current: 'overworld', worlds: {}, visits: {},
  info: {
    overworld: { name: 'Overworld' },
    nether: { name: 'Nether', spawn: [0.5, 39, 0.5], yaw: 0 },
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
      if (this.current === 'nether') this.netherColumn(x, z, put, terrain, random);
      else this.endColumn(x, z, put, terrain, chunk, base);
    }
    chunk.recomputeHeights();
    chunk.state = CH_GENERATED;
  },
  netherColumn(x, z, put, terrain, random) {
    const hills = terrain.nDetail.noise2(x * 0.045, z * 0.045);
    const ridge = terrain.nDetail.noise2(x * 0.013 + 71, z * 0.013);
    const landing = Math.abs(x) <= 6 && Math.abs(z) <= 6;
    const surface = landing ? 38 : floor(29 + hills * 12 + ridge * 21);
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
        chunk.tiles.set(base | y, { type: 'chest', slots });
      }
    }
  }
};
