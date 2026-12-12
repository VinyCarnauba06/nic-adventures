// src/ui/ui.js — helpers de interface 2D limpa sobre o canvas WebGL (HUD, botões, cards, toasts, toque)

const UI = (() => {
  const toasts = []
  let hoverAny = false

  function rrect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2)
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + w - r, y)
    ctx.quadraticCurveTo(x + w, y, x + w, y + r)
    ctx.lineTo(x + w, y + h - r)
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    ctx.lineTo(x + r, y + h)
    ctx.quadraticCurveTo(x, y + h, x, y + h - r)
    ctx.lineTo(x, y + r)
    ctx.quadraticCurveTo(x, y, x + r, y)
    ctx.closePath()
  }

  function inBox(p, b) {
    return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h
  }

  function pill(ctx, x, y, w, h, opts = {}) {
    ctx.save()
    ctx.shadowBlur = opts.shadow ?? 18
    ctx.shadowColor = opts.shadowColor || 'rgba(20, 6, 24, 0.25)'
    ctx.fillStyle = opts.bg || 'rgba(255, 252, 254, 0.88)'
    rrect(ctx, x, y, w, h, opts.r ?? 18)
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.strokeStyle = opts.border || 'rgba(255, 190, 212, 0.8)'
    ctx.lineWidth = opts.borderWidth ?? 1.5
    rrect(ctx, x, y, w, h, opts.r ?? 18)
    ctx.stroke()
    ctx.restore()
  }

  function button(ctx, b, opts = {}) {
    const hovered = Input.pointer.inside && inBox(Input.pointer, b)
    if (hovered) hoverAny = true
    const primary = opts.primary !== false
    const bg = opts.bg || (primary ? '#e8457f' : 'rgba(255, 255, 255, 0.92)')
    const fg = opts.fg || (primary ? '#ffffff' : '#c2185b')
    const scale = hovered ? 1.03 : 1.0

    ctx.save()
    ctx.translate(b.x + b.w / 2, b.y + b.h / 2)
    ctx.scale(scale, scale)
    ctx.shadowBlur = hovered ? 22 : 14
    ctx.shadowColor = primary ? 'rgba(232, 69, 127, 0.45)' : 'rgba(20, 6, 24, 0.22)'
    ctx.fillStyle = bg
    rrect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, b.h / 2)
    ctx.fill()
    ctx.shadowBlur = 0
    if (opts.border || !primary) {
      ctx.strokeStyle = opts.border || 'rgba(232, 69, 127, 0.6)'
      ctx.lineWidth = 2
      rrect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, b.h / 2)
      ctx.stroke()
    }
    ctx.font = `700 ${opts.size || 18}px ${CFG.FONT_DISPLAY}`
    ctx.fillStyle = fg
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(b.label, 0, 1)
    ctx.restore()
  }

  function heart(ctx, x, y, size, filled) {
    ctx.save()
    ctx.translate(x, y)
    ctx.fillStyle = filled ? '#e8457f' : 'rgba(130, 90, 110, 0.35)'
    ctx.beginPath()
    ctx.moveTo(0, size * 0.35)
    ctx.bezierCurveTo(-size * 0.65, -size * 0.2, -size * 1.05, size * 0.28, 0, size * 0.95)
    ctx.bezierCurveTo( size * 1.05, size * 0.28,  size * 0.65, -size * 0.2, 0, size * 0.35)
    ctx.fill()
    ctx.restore()
  }

  function toast(text, color = '#e8457f', dur = 2.6) {
    toasts.push({ text, color, timer: dur, max: dur })
    if (toasts.length > 3) toasts.shift()
  }

  function update(dt) {
    for (let i = toasts.length - 1; i >= 0; i--) {
      toasts[i].timer -= dt
      if (toasts[i].timer <= 0) toasts.splice(i, 1)
    }
  }

  function drawToasts(ctx) {
    toasts.forEach((t, i) => {
      const alpha = Math.min(1, t.timer / 0.4, (t.max - t.timer) / 0.15)
      const y = 92 + i * 44
      ctx.save()
      ctx.globalAlpha = Math.max(0, alpha)
      ctx.font = `700 16px ${CFG.FONT_TEXT}`
      const tw = ctx.measureText(t.text).width
      ctx.shadowBlur = 14
      ctx.shadowColor = 'rgba(20, 6, 24, 0.28)'
      ctx.fillStyle = t.color
      rrect(ctx, CFG.W / 2 - tw / 2 - 20, y - 18, tw + 40, 36, 18)
      ctx.fill()
      ctx.shadowBlur = 0
      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(t.text, CFG.W / 2, y)
      ctx.restore()
    })
  }

  function drawTouch(ctx) {
    if (!Input.touchMode || !Input.layout.length) return
    ctx.save()
    for (const b of Input.layout) {
      const active = Input.held(b.act)
      ctx.fillStyle = active ? 'rgba(232, 69, 127, 0.65)' : 'rgba(255, 255, 255, 0.42)'
      rrect(ctx, b.x, b.y, b.w, b.h, 18)
      ctx.fill()
      ctx.strokeStyle = 'rgba(194, 24, 91, 0.55)'
      ctx.lineWidth = 2
      rrect(ctx, b.x, b.y, b.w, b.h, 18)
      ctx.stroke()
      ctx.font = `700 24px ${CFG.FONT_DISPLAY}`
      ctx.fillStyle = active ? '#ffffff' : '#c2185b'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1)
    }
    ctx.restore()
  }

  function drawWrapped(ctx, text, cx, y, maxW, lineH) {
    const words = text.split(' ')
    let line = '', cy = y
    for (const w of words) {
      const test = line ? line + ' ' + w : w
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, cx, cy)
        line = w
        cy += lineH
      } else {
        line = test
      }
    }
    if (line) ctx.fillText(line, cx, cy)
    return cy
  }

  function beginFrame() { hoverAny = false }
  function endFrame(uiCanvas) {
    uiCanvas.classList.toggle('pointer', hoverAny)
  }

  return { rrect, inBox, pill, button, heart, toast, update, drawToasts, drawTouch, drawWrapped, beginFrame, endFrame, clearToasts: () => { toasts.length = 0 } }
})()
