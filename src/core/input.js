// src/core/input.js — teclado, mouse e toque unificados em "ações"

const Input = (() => {
  // Cada ação pode ser disparada por várias teclas
  const MAP = {
    left:   ['ArrowLeft', 'KeyA'],
    right:  ['ArrowRight', 'KeyD'],
    up:     ['ArrowUp', 'KeyW'],
    down:   ['ArrowDown', 'KeyS'],
    jump:   ['Space', 'ArrowUp', 'KeyW'],
    action: ['Space', 'Enter', 'KeyE'],
    pause:  ['Escape', 'KeyP'],
    mute:   ['KeyM'],
    full:   ['KeyF'],
    e1:     ['Digit1', 'Numpad1'],
    e2:     ['Digit2', 'Numpad2'],
    e3:     ['Digit3', 'Numpad3']
  }
  const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

  const down = new Set()
  const hits = new Set()
  const vHeld = new Map()        // pointerId -> ação virtual (botões de toque)
  const vHits = new Set()
  let layout = []
  let canvas = null
  let clicks = []
  const pointer = { x: -1000, y: -1000, inside: false }
  let touchMode = false

  function toLogical(e) {
    const r = canvas.getBoundingClientRect()
    return { x: (e.clientX - r.left) * CFG.W / r.width, y: (e.clientY - r.top) * CFG.H / r.height }
  }

  function buttonAt(p) {
    for (const b of layout) {
      const pad = 12
      if (p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad) return b
    }
    return null
  }

  function init(c) {
    canvas = c
    touchMode = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches)

    window.addEventListener('keydown', e => {
      if (PREVENT.has(e.code)) e.preventDefault()
      if (!down.has(e.code)) hits.add(e.code)
      down.add(e.code)
    })
    window.addEventListener('keyup', e => down.delete(e.code))
    window.addEventListener('blur', () => { down.clear(); vHeld.clear() })

    canvas.addEventListener('pointerdown', e => {
      const p = toLogical(e)
      pointer.x = p.x; pointer.y = p.y; pointer.inside = true
      if (e.pointerType === 'touch') touchMode = true
      const b = layout.length ? buttonAt(p) : null
      if (b) {
        canvas.setPointerCapture?.(e.pointerId)
        vHeld.set(e.pointerId, b.act)
        vHits.add(b.act)
      } else {
        clicks.push(p)
      }
      e.preventDefault()
    })
    canvas.addEventListener('pointermove', e => {
      const p = toLogical(e)
      pointer.x = p.x; pointer.y = p.y; pointer.inside = true
      if (vHeld.has(e.pointerId)) {
        const b = buttonAt(p)
        if (b) vHeld.set(e.pointerId, b.act)
        else vHeld.delete(e.pointerId)
      }
    })
    const release = e => { vHeld.delete(e.pointerId) }
    canvas.addEventListener('pointerup', release)
    canvas.addEventListener('pointercancel', release)
    canvas.addEventListener('pointerleave', e => { release(e); pointer.inside = false })
    canvas.addEventListener('contextmenu', e => e.preventDefault())
  }

  function anyHeldVirtual(action) {
    for (const a of vHeld.values()) if (a === action) return true
    return false
  }

  return {
    init,
    pointer,
    get touchMode() { return touchMode },
    get layout() { return layout },
    setTouchLayout(l) { layout = l || []; vHeld.clear() },
    held: action => (MAP[action] || []).some(c => down.has(c)) || anyHeldVirtual(action),
    hit: action => (MAP[action] || []).some(c => hits.has(c)) || vHits.has(action),
    rawHit: code => hits.has(code),
    axisX() { return (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0) },
    axisY() { return (this.held('down') ? 1 : 0) - (this.held('up') ? 1 : 0) },
    takeClicks() { const c = clicks; clicks = []; return c },
    endFrame() { hits.clear(); vHits.clear() },
    clearAll() { down.clear(); hits.clear(); vHeld.clear(); vHits.clear(); clicks = [] }
  }
})()
