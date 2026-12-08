class VoiceCapture extends AudioWorkletProcessor {
  phase = 0;
  sum = 0;
  samples = 0;
  offset = 0;
  frame = new DataView(new ArrayBuffer(640));

  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;
    for (const sample of input) {
      this.sum += sample;
      this.samples++;
      this.phase += 16000;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      const value = Math.max(-1, Math.min(1, this.sum / this.samples));
      this.frame.setInt16(this.offset, value * 32767, true);
      this.sum = 0;
      this.samples = 0;
      this.offset += 2;
      if (this.offset === this.frame.byteLength) {
        this.port.postMessage(this.frame.buffer, [this.frame.buffer]);
        this.offset = 0;
        this.frame = new DataView(new ArrayBuffer(640));
      }
    }
    return true;
  }
}

registerProcessor('voice-capture', VoiceCapture);
