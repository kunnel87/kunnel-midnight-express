export class TrainAudio {
  constructor() {
    this.enabled = false;
    this.layers = [];
  }

  noise() {
    if (!this.noiseBuffer) {
      const frames = this.context.sampleRate * 2;
      this.noiseBuffer = this.context.createBuffer(1, frames, this.context.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
    }
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    return source;
  }

  start() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context || this.enabled) return;
    try {
      this.context ||= new Context();
      this.context.resume().catch(() => this.stop());
      this.enabled = true;
      this.master ||= this.context.createGain();
      this.master.gain.value = .25;
      this.master.connect(this.context.destination);
      // Filtered noise supplies wind, rain and the low rolling track bed.
      for (const [type, frequency, volume, pan] of [
        ['lowpass', 135, .37, 0], ['bandpass', 520, .12, -.46], ['highpass', 4200, .036, .58]
      ]) {
        const source = this.noise();
        const filter = this.context.createBiquadFilter();
        const gain = this.context.createGain();
        const balance = this.context.createStereoPanner();
        source.loop = true;
        filter.type = type;
        filter.frequency.value = frequency;
        gain.gain.value = volume;
        balance.pan.value = pan;
        source.connect(filter).connect(gain).connect(balance).connect(this.master);
        source.start();
        this.layers.push([source, gain, filter, balance]);
      }
      let tick = 0;
      this.timer = setInterval(() => {
        if (document.hidden) return;
        this.cue('rail', tick % 2 ? .50 : -.50);
        if (++tick % 23 === 0) this.cue('steam', -.65);
      }, 360);
    } catch { this.stop(); }
  }

  stop() {
    this.enabled = false;
    clearInterval(this.timer);
    for (const [source, ...nodes] of this.layers) {
      source.stop();
      source.disconnect();
      nodes.forEach(node => node.disconnect());
    }
    this.layers = [];
    this.master?.disconnect();
  }

  cue(name, pan = 0, volume = 1) {
    if (!this.enabled || document.hidden || !volume) return;
    const presets = {
      rail: [105, .11, .38], door: [320, .47, .55], step: [145, .14, .44],
      paper: [1600, .17, .24], write: [2200, .095, .10], card: [2600, .23, .28], luggage: [460, .31, .23], clock: [1750, .12, .13], telegram: [1200, .24, .18], steam: [780, .82, .17]
    };
    const [frequency, duration, gainLevel] = presets[name];
    const start = this.context.currentTime;
    const source = this.noise();
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = name === 'door' ? 3.2 : .8;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(.001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(.001, gainLevel * volume), start + .022);
    gain.gain.exponentialRampToValueAtTime(.001, start + duration);
    const balance = this.context.createStereoPanner();
    balance.pan.value = pan;
    source.connect(filter).connect(gain).connect(balance).connect(this.master);
    source.onended = () => [source, filter, gain, balance].forEach(node => node.disconnect());
    source.start(start, Math.random() * .6);
    source.stop(start + duration);
  }
}
