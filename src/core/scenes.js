// src/core/scenes.js — gerenciador de cenas com transição suave

const Scenes = (() => {
  const registry = {}
  let cur = null
  let curName = null
  // Transição: out (escurece) -> troca a cena -> in (clareia)
  let tr = null            // { phase:'out'|'in', t, dur, color, name, params }
  let overlay = 0
  let overlayColor = '#1a0816'

  function register(name, scene) { registry[name] = scene }

  function swap(name, params) {
    if (cur && cur.exit) cur.exit()
    cur = registry[name]
    curName = name
    Input.setTouchLayout(null)
    Input.clearAll()
    if (!cur) throw new Error('Cena desconhecida: ' + name)
    if (cur.enter) cur.enter(params || {})
  }

  function go(name, params, opts = {}) {
    if (tr) return
    if (!cur) { swap(name, params); return }
    tr = { phase: 'out', t: 0, dur: opts.dur ?? 0.3, color: opts.color || '#1a0816', name, params, hold: opts.hold ?? 0 }
    overlayColor = tr.color
  }

  function jump(name, params) { tr = null; overlay = 0; swap(name, params) }

  function update(dt) {
    if (tr) {
      tr.t += dt
      if (tr.phase === 'out') {
        overlay = Math.min(1, tr.t / tr.dur)
        if (tr.t >= tr.dur + tr.hold) {
          swap(tr.name, tr.params)
          tr.phase = 'in'
          tr.t = 0
        }
      } else {
        overlay = Math.max(0, 1 - tr.t / (tr.dur * 1.2))
        if (overlay <= 0) tr = null
      }
    }
    if (cur && cur.update && !(tr && tr.phase === 'out')) cur.update(dt)
  }

  function render() { if (cur && cur.render) cur.render() }

  function drawUI(ctx) {
    if (cur && cur.ui) cur.ui(ctx)
    if (overlay > 0.001) {
      ctx.save()
      ctx.globalAlpha = overlay
      ctx.fillStyle = overlayColor
      ctx.fillRect(0, 0, CFG.W, CFG.H)
      ctx.restore()
    }
  }

  function click(x, y) {
    if (tr && tr.phase === 'out') return
    if (cur && cur.click) cur.click(x, y)
  }

  return {
    register, go, jump, update, render, drawUI, click,
    get current() { return cur },
    get name() { return curName },
    get busy() { return !!tr }
  }
})()
