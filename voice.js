const VoiceRoom = {
  socket: null, context: null, stream: null, capture: null, source: null, sink: null,
  code: '', slot: null, micEpoch: 0, pendingMic: false, players: [], playback: new Map(),
  init() {
    $('gg-join').addEventListener('submit', (event) => { event.preventDefault(); this.join($('gg-room').value.trim().toUpperCase()); });
    $('gg-create').addEventListener('click', () => {
      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
      const code = Array.from(crypto.getRandomValues(new Uint8Array(10)), (value) => alphabet[value & 31]).join('');
      this.join(code);
    });
    $('gg-leave').addEventListener('click', () => this.leave('You left the voice room.'));
    $('gg-toggle-mic').addEventListener('click', () => this.toggleMic());
    $('gg-copy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(this.code); this.status('Room code copied. Send it to a friend.'); }
      catch { this.status(`Share this room code: ${this.code}`); }
    });
    window.addEventListener('pagehide', () => this.leave());
    document.addEventListener('pointerdown', () => { if (this.context?.state === 'suspended') this.context.resume().catch(() => {}); });
  },
  status(text) { $('gg-voice-status').textContent = text; },
  render() {
    const joined = this.slot !== null;
    for (const button of $('gg-join').querySelectorAll('button')) button.disabled = !!this.socket;
    $('gg-join').classList.toggle('hidden', joined);
    $('gg-connected').classList.toggle('hidden', !joined);
    $('gg-code').textContent = this.code;
    $('gg-player-count').textContent = Math.max(1, this.players.length);
    const live = !!this.stream;
    $('gg-mic').textContent = live ? 'الميكروفون: يعمل' : 'الميكروفون: مطفأ';
    $('gg-mic').setAttribute('aria-pressed', String(live));
    $('gg-toggle-mic').setAttribute('aria-pressed', String(live));
    $('gg-toggle-mic').textContent = this.pendingMic ? 'Cancel microphone request' : live ? 'Mute microphone' : 'Enable microphone';
    $('gg-roster').replaceChildren(...this.players.map((person) => {
      const item = document.createElement('li'), badge = document.createElement('span');
      item.textContent = person.name + (person.slot === this.slot ? ' (you)' : '');
      badge.textContent = person.mic ? 'Mic on' : 'Muted';
      badge.classList.toggle('is-live', person.mic);
      item.append(badge);
      return item;
    }));
  },
  join(code) {
    if (this.socket) return;
    if (!/^[A-Z2-9]{10}$/.test(code)) { this.status('Enter the 10-character room code your friend shared.'); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!window.isSecureContext || !Audio) { this.status('Live voice needs HTTPS and a browser with Web Audio support.'); return; }
    try {
      this.context = new Audio({ latencyHint: 'interactive' });
      this.context.resume().catch(() => {});
      const endpoint = new URL('/api/voice', location.href);
      endpoint.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const connection = this.socket = new WebSocket(endpoint);
      this.code = code;
      $('gg-room').value = code;
      connection.binaryType = 'arraybuffer';
      const timeout = setTimeout(() => { if (connection === this.socket && this.slot === null) this.leave('Voice room timed out. Try again.'); }, 12000);
      this.status('Connecting to the voice room…'); this.render();
      connection.onopen = () => connection.send(JSON.stringify({ type: 'join', room: code, name: $('gg-name').value }));
      connection.onmessage = (event) => {
        if (connection !== this.socket) return;
        if (event.data instanceof ArrayBuffer) { this.play(event.data); return; }
        const message = JSON.parse(event.data);
        if (message.type === 'joined') {
          clearTimeout(timeout);
          this.slot = message.slot;
          this.status('Connected. Enable your microphone whenever you’re ready.');
          this.render();
        } else if (message.type === 'players') {
          this.players = message.players;
          this.render();
        } else if (message.type === 'error') this.leave(message.message);
      };
      connection.onclose = () => {
        clearTimeout(timeout);
        if (connection === this.socket) this.leave(this.slot === null ? 'Could not connect to voice. Try again.' : 'Voice disconnected. Join again to reconnect.');
      };
    } catch { this.leave('Voice is unavailable in this browser.'); }
  },
  signalMic(enabled) {
    if (this.socket?.readyState === WebSocket.OPEN && this.slot !== null) this.socket.send(JSON.stringify({ type: 'mic', enabled }));
  },
  mute() {
    this.micEpoch++;
    this.pendingMic = false;
    this.source?.disconnect(); this.capture?.disconnect(); this.sink?.disconnect();
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = this.source = this.capture = this.sink = null;
    this.signalMic(false);
    this.render();
  },
  async toggleMic() {
    if (this.slot === null) { GameHud.openPanel('voice'); return; }
    if (this.stream || this.pendingMic) { this.mute(); this.status('Microphone muted. You can still hear the room.'); return; }
    if (!navigator.mediaDevices?.getUserMedia || !this.context?.audioWorklet || !window.AudioWorkletNode) { this.status('This browser can listen but does not support voice capture.'); return; }
    const epoch = ++this.micEpoch, context = this.context;
    let microphone;
    this.pendingMic = true; this.status('Waiting for microphone permission…'); this.render();
    try {
      await context.resume();
      microphone = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
      if (epoch !== this.micEpoch) { microphone.getTracks().forEach((track) => track.stop()); return; }
      this.stream = microphone;
      if (!this.moduleReady) {
        this.moduleReady = context.audioWorklet.addModule('/voice-capture.js').catch((error) => { this.moduleReady = null; throw error; });
      }
      await this.moduleReady;
      if (epoch !== this.micEpoch) return;
      this.capture = new AudioWorkletNode(context, 'voice-capture', { channelCount: 1, channelCountMode: 'explicit' });
      this.source = context.createMediaStreamSource(microphone);
      this.sink = context.createGain(); this.sink.gain.value = 0;
      this.capture.port.onmessage = (event) => {
        if (this.stream === microphone && this.socket?.readyState === WebSocket.OPEN && this.socket.bufferedAmount < 8192) this.socket.send(event.data);
      };
      this.source.connect(this.capture).connect(this.sink).connect(context.destination);
      microphone.getAudioTracks()[0]?.addEventListener('ended', () => { if (this.stream === microphone) { this.mute(); this.status('Microphone disconnected.'); } });
      this.pendingMic = false; this.signalMic(true); this.status('Microphone on. Everyone in this room can hear you.'); this.render();
    } catch (error) {
      if (epoch !== this.micEpoch) return;
      this.mute();
      this.status(error.name === 'NotAllowedError' ? 'Microphone permission was denied. You can still listen.' : 'Could not start the microphone. Check your device and try again.');
    }
  },
  play(frame) {
    if (frame.byteLength !== 641 || this.context?.state !== 'running') return;
    const packet = new DataView(frame), slot = packet.getUint8(0);
    if (!this.players.some((person) => person.slot === slot && person.mic)) return;
    const now = this.context.currentTime;
    let start = this.playback.get(slot) || 0;
    if (start < now) start = now + 0.07;
    if (start > now + 0.22) return;
    const buffer = this.context.createBuffer(1, 320, 16000), samples = buffer.getChannelData(0);
    for (let index = 0; index < samples.length; index++) samples[index] = packet.getInt16(1 + index * 2, true) / 32768;
    const source = this.context.createBufferSource();
    source.buffer = buffer; source.connect(this.context.destination); source.start(start);
    this.playback.set(slot, start + buffer.duration);
  },
  leave(status = 'Your microphone starts muted.') {
    this.mute();
    const connection = this.socket;
    this.socket = null; this.slot = null; this.code = ''; this.players = []; this.playback.clear();
    if (connection && connection.readyState < WebSocket.CLOSING) connection.close();
    if (this.context && this.context.state !== 'closed') this.context.close().catch(() => {});
    this.context = this.moduleReady = null;
    this.status(status); this.render();
  }
};
