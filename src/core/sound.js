// src/core/sound.js — música e efeitos 100% sintetizados (Web Audio), sem arquivos de áudio

const Sound = (() => {
  let ctx = null, master = null, comp = null, musicBus = null, sfxBus = null, reverbIn = null
  let noiseBuf = null
  let muted = !!Store.data.muted
  let pending = null            // música pedida antes do navegador liberar o áudio
  let current = null            // { name, gain, timer, ... }

  // ─── Notas ────────────────────────────────────────────────────────────────
  const BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
  const midi = s => {
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(s)
    return BASE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (parseInt(m[3], 10) + 1) * 12
  }
  const hz = m => 440 * Math.pow(2, (m - 69) / 12)
  const N = s => hz(typeof s === 'number' ? s : midi(s))

  // ─── Infra ────────────────────────────────────────────────────────────────
  function build() {
    const AC = window.AudioContext || window.webkitAudioContext
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = muted ? 0 : 0.9
    comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = 0.01; comp.release.value = 0.2
    master.connect(comp); comp.connect(ctx.destination)

    musicBus = ctx.createGain(); musicBus.gain.value = 0.55; musicBus.connect(master)
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master)

    // Reverb gerado (ruído com decaimento) — dá "ar" e profundidade
    const len = Math.floor(ctx.sampleRate * 2.4)
    const ir = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6)
    }
    const conv = ctx.createConvolver(); conv.buffer = ir
    reverbIn = ctx.createGain(); reverbIn.gain.value = 0.32
    const wet = ctx.createGain(); wet.gain.value = 0.5
    reverbIn.connect(conv); conv.connect(wet); wet.connect(master)

    const nl = ctx.sampleRate
    noiseBuf = ctx.createBuffer(1, nl, ctx.sampleRate)
    const nd = noiseBuf.getChannelData(0)
    for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1
  }

  function startPending() {
    if (pending && ctx && ctx.state === 'running' && !(current && current.name === pending)) startTrack(pending)
  }

  function unlock() {
    if (!ctx) build()
    if (ctx.state === 'running') startPending()
    else ctx.resume().then(startPending).catch(() => {})
  }

  // ─── Vozes ────────────────────────────────────────────────────────────────
  function env(g, t, a, peak, d, end = 0.0001) {
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(peak, t + a)
    g.gain.exponentialRampToValueAtTime(end, t + a + d)
  }

  function osc(type, f, t, dur, out, peak, a = 0.005, glideTo = null) {
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur)
    env(g, t, a, peak, dur - a)
    o.connect(g); g.connect(out)
    o.start(t); o.stop(t + dur + 0.05)
    return g
  }

  function send(node, amount) {
    const s = ctx.createGain(); s.gain.value = amount
    node.connect(s); s.connect(reverbIn)
  }

  const V = {
    bell(f, t, dur, vel, out) {
      const g = ctx.createGain(); g.gain.value = 1; g.connect(out); send(g, 0.6)
      osc('sine', f, t, dur, g, 0.22 * vel)
      osc('sine', f * 2.76, t, dur * 0.45, g, 0.07 * vel)
      osc('sine', f * 5.4, t, dur * 0.2, g, 0.025 * vel)
    },
    pluck(f, t, dur, vel, out) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'
      lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(500, t + dur)
      lp.connect(out); send(lp, 0.3)
      osc('triangle', f, t, dur, lp, 0.2 * vel)
      osc('square', f, t, dur * 0.6, lp, 0.035 * vel)
    },
    pad(freqs, t, dur, vel, out) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100
      lp.connect(out); send(lp, 0.5)
      for (const f of freqs) {
        for (const det of [-6, 6]) {
          const o = ctx.createOscillator(), g = ctx.createGain()
          o.type = 'triangle'; o.frequency.value = f; o.detune.value = det
          g.gain.setValueAtTime(0.0001, t)
          g.gain.linearRampToValueAtTime(0.05 * vel, t + Math.min(0.5, dur * 0.4))
          g.gain.setValueAtTime(0.05 * vel, t + dur * 0.7)
          g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.25)
          o.connect(g); g.connect(lp)
          o.start(t); o.stop(t + dur + 0.3)
        }
      }
    },
    bass(f, t, dur, vel, out) {
      osc('sine', f, t, dur, out, 0.34 * vel, 0.01)
      osc('triangle', f, t, dur * 0.7, out, 0.08 * vel, 0.01)
    },
    noise(t, dur, vel, out, type, freq, q = 1) {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q
      const g = ctx.createGain()
      env(g, t, 0.002, vel, dur)
      s.connect(f); f.connect(g); g.connect(out)
      s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05)
    },
    hat(t, vel, out) { V.noise(t, 0.05, 0.06 * vel, out, 'highpass', 7500) },
    shaker(t, vel, out) { V.noise(t, 0.09, 0.07 * vel, out, 'bandpass', 5200, 1.2) },
    jingle(t, vel, out) {
      for (const f of [3520, 4186, 5274]) osc('sine', f * (0.98 + Math.random() * 0.04), t, 0.16, out, 0.018 * vel, 0.002)
      V.noise(t, 0.1, 0.03 * vel, out, 'highpass', 6000)
    },
    kick(t, vel, out) { osc('sine', 130, t, 0.22, out, 0.5 * vel, 0.003, 42) },
    clap(t, vel, out) { V.noise(t, 0.12, 0.09 * vel, out, 'bandpass', 1900, 0.9) }
  }

  // ─── Músicas ──────────────────────────────────────────────────────────────
  // Cada faixa devolve { spb (segundos por "beat"), len (beats do loop), events:[{b, fn(t,out,spb)}] }
  const chordHz = (root, kind) => {
    const r = midi(root)
    const iv = kind === 'm' ? [0, 3, 7] : kind === '7' ? [0, 4, 7, 10] : [0, 4, 7]
    return iv.map(i => hz(r + i))
  }

  function trackPlay() {
    // Fase 1 — F maior, 108 bpm, 8 compassos
    const spb = 60 / 108, ev = []
    const chords = [['F3', ''], ['D3', 'm'], ['A#2', ''], ['C3', ''], ['F3', ''], ['A2', 'm'], ['A#2', ''], ['C3', '']]
    const bassRoots = ['F2', 'D2', 'A#1', 'C2', 'F2', 'A2', 'A#1', 'C2']
    const mel = [
      ['C5', 'A4', 'C5', 'F5', 'E5', 'C5', 'A4', null],
      ['D5', 'F5', 'A5', 'F5', 'D5', 'A4', 'F4', null],
      ['D5', 'A#4', 'D5', 'F5', 'D5', 'A#4', 'F4', null],
      ['E5', 'G5', 'C6', 'G5', 'E5', 'D5', 'C5', null],
      ['A4', 'C5', 'F5', 'A5', 'G5', 'F5', 'C5', null],
      ['C5', 'E5', 'A5', 'E5', 'C5', 'E5', 'A4', null],
      ['D5', 'F5', 'A#5', 'F5', 'D5', 'C5', 'A#4', null],
      ['E5', 'D5', 'C5', 'E5', 'G5', 'F5', 'E5', 'D5']
    ]
    for (let bar = 0; bar < 8; bar++) {
      const b0 = bar * 4
      const [root, kind] = chords[bar]
      const fr = chordHz(root, kind)
      ev.push({ b: b0, fn: (t, o) => V.pad(fr, t, spb * 3.9, 0.7, o) })
      for (const [i, beat] of [[0, 0], [1, 1.5], [2, 2], [3, 3.5]]) {
        const f = N(bassRoots[bar]) * (i === 1 || i === 3 ? 2 : 1)
        ev.push({ b: b0 + beat, fn: (t, o) => V.bass(f, t, spb * (i % 2 ? 0.5 : 1.2), i % 2 ? 0.7 : 1, o) })
      }
      ev.push({ b: b0, fn: (t, o) => V.kick(t, 0.6, o) })
      ev.push({ b: b0 + 2, fn: (t, o) => V.kick(t, 0.5, o) })
      for (let e = 0; e < 8; e++) {
        const nb = mel[bar][e]
        if (nb) ev.push({ b: b0 + e * 0.5, fn: (t, o) => { V.bell(N(nb), t, spb * 0.9, 0.9, o); V.pluck(N(nb), t, spb * 0.55, 0.45, o) } })
        if (e % 2 === 1) ev.push({ b: b0 + e * 0.5, fn: (t, o) => V.hat(t, 0.9, o) })
      }
    }
    return { spb, len: 32, events: ev }
  }

  function trackTitle() {
    // Menu — caixinha de música devagar
    const spb = 60 / 78, ev = []
    const prog = [['F3', ''], ['D3', 'm'], ['A#2', ''], ['C3', '']]
    const arp = [0, 1, 2, 1, 2, 1, 0, 1]
    prog.forEach(([root, kind], bar) => {
      const b0 = bar * 4
      const fr = chordHz(root, kind)
      ev.push({ b: b0, fn: (t, o) => V.pad(fr, t, spb * 3.9, 0.55, o) })
      ev.push({ b: b0, fn: (t, o) => V.bass(N(root) / 2, t, spb * 2.4, 0.7, o) })
      for (let e = 0; e < 8; e++) {
        const f = fr[arp[e] % fr.length] * 2
        ev.push({ b: b0 + e * 0.5, fn: (t, o) => V.bell(f * (e === 7 ? 2 : 1), t, spb * 1.5, 0.55, o) })
      }
    })
    const top = ['C6', null, 'A5', null, 'F5', 'G5', 'A5', null]
    top.forEach((n, i) => { if (n) ev.push({ b: 8 + i * 0.5 * 2 + 0, fn: (t, o) => V.bell(N(n), t, spb * 2, 0.5, o) }) })
    return { spb, len: 16, events: ev }
  }

  function trackSled() {
    // Trenó — ostinato de sinos em Sol menor, 148 bpm
    const spb = 60 / 148, ev = []
    const roots = ['G4', 'G4', 'A#4', 'A#4', 'D#5', 'D#5', 'D5', 'D5']
    const chords = [['G3', 'm'], ['G3', 'm'], ['A#2', ''], ['A#2', ''], ['D#3', ''], ['D#3', ''], ['D3', '7'], ['D3', '7']]
    const bassN = ['G2', 'G2', 'A#1', 'A#1', 'D#2', 'D#2', 'D2', 'D2']
    for (let bar = 0; bar < 8; bar++) {
      const b0 = bar * 4
      const r = midi(roots[bar])
      const motif = [0, -2, 0, -5]
      for (let i = 0; i < 8; i++) {
        const f = hz(r + motif[i % 4])
        ev.push({ b: b0 + i * 0.5, fn: (t, o) => { V.bell(f, t, spb * 0.8, i % 4 === 0 ? 1 : 0.75, o); V.pluck(f, t, spb * 0.4, 0.3, o) } })
      }
      const fr = chordHz(chords[bar][0], chords[bar][1])
      ev.push({ b: b0, fn: (t, o) => V.pad(fr, t, spb * 3.9, 0.7, o) })
      for (let i = 0; i < 4; i++) ev.push({ b: b0 + i, fn: (t, o) => V.bass(N(bassN[bar]), t, spb * 0.7, i % 2 ? 0.6 : 1, o) })
      ev.push({ b: b0, fn: (t, o) => V.kick(t, 0.8, o) })
      ev.push({ b: b0 + 2, fn: (t, o) => V.kick(t, 0.7, o) })
      ev.push({ b: b0 + 1, fn: (t, o) => V.clap(t, 0.8, o) })
      ev.push({ b: b0 + 3, fn: (t, o) => V.clap(t, 0.8, o) })
      for (let i = 0; i < 8; i++) ev.push({ b: b0 + i * 0.5, fn: (t, o) => V.jingle(t, i % 2 ? 0.5 : 0.9, o) })
    }
    return { spb, len: 32, events: ev }
  }

  function trackMaze() {
    // Labirinto — Noite Feliz em caixinha de música (domínio público), 6/8
    const spb = 0.2308, ev = []      // 1 beat = 1 colcheia
    const S = [
      ['G4', 3], ['A4', 1], ['G4', 2], ['E4', 6],
      ['G4', 3], ['A4', 1], ['G4', 2], ['E4', 6],
      ['D5', 4], ['D5', 2], ['B4', 6],
      ['C5', 4], ['C5', 2], ['G4', 6],
      ['A4', 4], ['A4', 2], ['C5', 3], ['B4', 1], ['A4', 2],
      ['G4', 3], ['A4', 1], ['G4', 2], ['E4', 6],
      ['A4', 4], ['A4', 2], ['C5', 3], ['B4', 1], ['A4', 2],
      ['G4', 3], ['A4', 1], ['G4', 2], ['E4', 6],
      ['D5', 4], ['D5', 2], ['F5', 3], ['D5', 1], ['B4', 2],
      ['C5', 6], ['E5', 6],
      ['C5', 3], ['G4', 2], ['E4', 1], ['G4', 3], ['F4', 1], ['D4', 2],
      ['C4', 6]
    ]
    let b = 0
    for (const [n, d] of S) {
      const f = N(n), dur = d
      ev.push({ b, fn: (t, o) => V.bell(f, t, spb * Math.max(2, dur) * 1.1, 0.85, o) })
      b += d
    }
    const barChords = [
      ['C3', ''], ['C3', ''], ['C3', ''], ['C3', ''], ['G3', ''], ['G3', ''], ['C3', ''], ['C3', ''],
      ['F3', ''], ['F3', ''], ['C3', ''], ['C3', ''], ['F3', ''], ['F3', ''], ['C3', ''], ['C3', ''],
      ['G3', ''], ['G3', ''], ['C3', ''], ['C3', ''], ['F3', ''], ['G3', ''], ['C3', ''], ['C3', '']
    ]
    barChords.forEach(([root, kind], i) => {
      const bb = i * 6
      const fr = chordHz(root, kind)
      ev.push({ b: bb, fn: (t, o) => { V.pad(fr, t, spb * 5.8, 0.55, o); V.bass(N(root) / 2, t, spb * 5, 0.55, o) } })
      ev.push({ b: bb + 3, fn: (t, o) => V.bell(fr[1] * 2, t, spb * 2, 0.22, o) })
    })
    return { spb, len: 24 * 6, events: ev }
  }

  function trackFinale() {
    // Final — Jingle Bells (domínio público), mais calmo
    const spb = 60 / 120, ev = []
    const q = (n, d) => [n, d]
    const bars = [
      [q('E5', 1), q('E5', 1), q('E5', 2)],
      [q('E5', 1), q('E5', 1), q('E5', 2)],
      [q('E5', 1), q('G5', 1), q('C5', 1.5), q('D5', 0.5)],
      [q('E5', 4)],
      [q('F5', 1), q('F5', 1), q('F5', 1.5), q('F5', 0.5)],
      [q('F5', 1), q('E5', 1), q('E5', 1), q('E5', 0.5), q('E5', 0.5)],
      [q('E5', 1), q('D5', 1), q('D5', 1), q('E5', 1)],
      [q('D5', 2), q('G5', 2)],
      [q('E5', 1), q('E5', 1), q('E5', 2)],
      [q('E5', 1), q('E5', 1), q('E5', 2)],
      [q('E5', 1), q('G5', 1), q('C5', 1.5), q('D5', 0.5)],
      [q('E5', 4)],
      [q('F5', 1), q('F5', 1), q('F5', 1.5), q('F5', 0.5)],
      [q('F5', 1), q('E5', 1), q('E5', 1), q('E5', 0.5), q('E5', 0.5)],
      [q('G5', 1), q('G5', 1), q('F5', 1), q('D5', 1)],
      [q('C5', 4)]
    ]
    const ch = ['C3', 'C3', 'C3', 'C3', 'F3', 'C3', 'G3', 'G3', 'C3', 'C3', 'C3', 'C3', 'F3', 'C3', 'G3', 'C3']
    bars.forEach((bar, i) => {
      let b = i * 4
      for (const [n, d] of bar) {
        const f = N(n)
        ev.push({ b, fn: (t, o) => { V.bell(f, t, spb * Math.max(1, d) * 1.1, 0.9, o); V.pluck(f, t, spb * 0.5, 0.35, o) } })
        b += d
      }
      const kind = ch[i] === 'G3' ? '7' : ''
      const fr = chordHz(ch[i], kind)
      ev.push({ b: i * 4, fn: (t, o) => V.pad(fr, t, spb * 3.9, 0.6, o) })
      ev.push({ b: i * 4, fn: (t, o) => V.bass(N(ch[i]) / 2, t, spb * 1.4, 0.9, o) })
      ev.push({ b: i * 4 + 2, fn: (t, o) => V.bass(N(ch[i]) / 2 * 1.5, t, spb * 1.2, 0.7, o) })
      for (let e = 0; e < 8; e++) ev.push({ b: i * 4 + e * 0.5, fn: (t, o) => V.jingle(t, e % 2 ? 0.4 : 0.7, o) })
    })
    return { spb, len: 64, events: ev }
  }

  const TRACKS = { play: trackPlay, title: trackTitle, sled: trackSled, maze: trackMaze, finale: trackFinale }
  const cache = {}

  function music(name) {
    pending = name
    if (!ctx || ctx.state !== 'running') return      // começa assim que o navegador liberar o áudio
    if (current && current.name === name) return
    startTrack(name)
  }

  function startTrack(name) {
    stopMusic(0.7, true)
    const def = cache[name] || (cache[name] = TRACKS[name]())
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.8)
    gain.connect(musicBus)
    const sorted = def.events.slice().sort((a, b) => a.b - b.b)
    const st = { name, gain, def, sorted, idx: 0, loop: 0, start: ctx.currentTime + 0.12, timer: null }
    st.timer = setInterval(() => tick(st), 40)
    current = st
    tick(st)
  }

  function tick(st) {
    if (!ctx) return
    const ahead = ctx.currentTime + 0.25
    let guard = 0
    while (guard++ < 400) {
      const e = st.sorted[st.idx]
      const t = st.start + (st.loop * st.def.len + e.b) * st.def.spb
      if (t > ahead) break
      if (t >= ctx.currentTime - 0.05) e.fn(t, st.gain, st.def.spb)
      st.idx++
      if (st.idx >= st.sorted.length) { st.idx = 0; st.loop++ }
    }
  }

  function stopMusic(fade = 0.5, keepPending = false) {
    if (!keepPending) pending = null
    if (!current) return
    const st = current
    current = null
    clearInterval(st.timer)
    try {
      st.gain.gain.cancelScheduledValues(ctx.currentTime)
      st.gain.gain.setValueAtTime(Math.max(st.gain.gain.value, 0.0001), ctx.currentTime)
      st.gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + fade)
    } catch (e) { /* ignore */ }
    setTimeout(() => { try { st.gain.disconnect() } catch (e) { /* ignore */ } }, (fade + 3) * 1000)
  }

  // ─── Efeitos ──────────────────────────────────────────────────────────────
  const SFX = {
    jump:   (t, o) => osc('sine', 320, t, 0.16, o, 0.22, 0.004, 760),
    land:   (t, o) => osc('sine', 150, t, 0.1, o, 0.25, 0.003, 70),
    coin:   (t, o) => { V.bell(N('E6'), t, 0.25, 0.8, o); V.bell(N('B6'), t + 0.07, 0.35, 0.7, o) },
    star:   (t, o) => { V.bell(N('G5'), t, 0.2, 0.7, o); V.bell(N('C6'), t + 0.05, 0.2, 0.7, o); V.bell(N('E6'), t + 0.1, 0.35, 0.8, o) },
    special:(t, o) => { ['C5', 'E5', 'G5', 'C6', 'E6'].forEach((n, i) => V.bell(N(n), t + i * 0.08, 0.6, 0.9, o)); V.noise(t, 0.5, 0.05, o, 'highpass', 6000) },
    stomp:  (t, o) => { osc('triangle', 240, t, 0.12, o, 0.4, 0.002, 80); V.noise(t, 0.05, 0.12, o, 'bandpass', 1500) },
    hurt:   (t, o) => { const g = osc('sawtooth', 340, t, 0.32, o, 0.18, 0.004, 90); return g },
    bounce: (t, o) => osc('square', 170, t, 0.22, o, 0.1, 0.005, 560),
    check:  (t, o) => ['G5', 'B5', 'D6'].forEach((n, i) => V.bell(N(n), t + i * 0.09, 0.5, 0.7, o)),
    life:   (t, o) => ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => V.bell(N(n), t + i * 0.07, 0.4, 0.8, o)),
    win:    (t, o) => { ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => V.bell(N(n), t + i * 0.14, 1.2, 1, o)); V.pad(chordHz('C4', ''), t, 1.6, 1, o) },
    ui:     (t, o) => osc('sine', 700, t, 0.07, o, 0.18, 0.002, 520),
    emote:  (t, o) => { osc('sine', 520, t, 0.1, o, 0.2, 0.003, 980); V.bell(N('A6'), t + 0.05, 0.25, 0.5, o) },
    candy:  (t, o) => { V.bell(N('G6'), t, 0.25, 0.7, o); V.bell(N('C7'), t + 0.06, 0.3, 0.6, o) },
    bump:   (t, o) => { V.noise(t, 0.18, 0.28, o, 'lowpass', 600); osc('sine', 110, t, 0.15, o, 0.35, 0.003, 55) },
    whoosh: (t, o) => V.noise(t, 0.35, 0.1, o, 'bandpass', 900, 0.6),
    page:   (t, o) => V.noise(t, 0.1, 0.07, o, 'highpass', 3500)
  }

  function sfx(name, opts = {}) {
    if (!ctx || ctx.state !== 'running' || muted) return
    const t = ctx.currentTime + 0.005
    if (opts.note) {
      // Nota avulsa (ex.: luzes da árvore acendendo em escala)
      V.bell(N(opts.note), t, 0.6, 0.8, sfxBus)
      return
    }
    const fn = SFX[name]
    if (fn) fn(t, sfxBus)
  }

  function toggleMute() {
    muted = !muted
    Store.data.muted = muted
    Store.save()
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.05)
    return muted
  }

  return {
    unlock, music, stopMusic, sfx, toggleMute,
    get muted() { return muted },
    get ready() { return !!ctx && ctx.state === 'running' }
  }
})()
