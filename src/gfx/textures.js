// src/gfx/textures.js — texturas geradas por código (sem arquivos de imagem, exceto as fotos do Pitorro)

const Tex = (() => {
  const cache = {}
  const photos = []        // HTMLImageElement das fotos do Pitorro

  function make(w, h, draw, opts = {}) {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const ctx = c.getContext('2d')
    draw(ctx, w, h)
    const t = new THREE.CanvasTexture(c)
    t.encoding = opts.linear ? THREE.LinearEncoding : THREE.sRGBEncoding
    t.anisotropy = 4
    if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping }
    t.needsUpdate = true
    return t
  }

  function loadImage(src) {
    return new Promise(res => {
      const im = new Image()
      im.onload = () => res(im)
      im.onerror = () => res(null)
      im.src = src
    })
  }

  async function preload() {
    const imgs = await Promise.all(['a', 'b', 'c'].map(k => loadImage(`assets/img/pitorro_${k}.jpg`)))
    imgs.forEach(i => { if (i) photos.push(i) })
  }

  // Brilho circular suave (halos, luzes)
  function glow(color = '#ffffff') {
    const k = 'glow' + color
    return cache[k] || (cache[k] = make(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
      g.addColorStop(0, color)
      g.addColorStop(0.25, color)
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.globalAlpha = 1
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
    }))
  }

  // Gradiente vertical para o céu (scene.background)
  function sky(stops) {
    return make(4, 512, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h)
      stops.forEach(([p, c]) => g.addColorStop(p, c))
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
    })
  }

  // Atlas das partículas: coração, estrela, ponto, brilho, confete
  function atlas() {
    if (cache.atlas) return cache.atlas
    const S = 64
    cache.atlas = make(S * 5, S, (ctx) => {
      ctx.fillStyle = '#fff'
      // 0: coração
      ctx.save(); ctx.translate(S * 0.5, S * 0.52); ctx.scale(1.0, 1.0)
      ctx.beginPath()
      ctx.moveTo(0, 18)
      ctx.bezierCurveTo(-34, -4, -18, -26, 0, -10)
      ctx.bezierCurveTo(18, -26, 34, -4, 0, 18)
      ctx.fill(); ctx.restore()
      // 1: estrela
      ctx.save(); ctx.translate(S * 1.5, S * 0.52)
      ctx.beginPath()
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 11 : 26, a = (i / 10) * Math.PI * 2 - Math.PI / 2
        ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r)
      }
      ctx.closePath(); ctx.fill(); ctx.restore()
      // 2: ponto macio
      const g = ctx.createRadialGradient(S * 2.5, S / 2, 0, S * 2.5, S / 2, 28)
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g; ctx.fillRect(S * 2, 0, S, S)
      // 3: brilho de 4 pontas
      ctx.fillStyle = '#fff'
      ctx.save(); ctx.translate(S * 3.5, S / 2)
      ctx.beginPath()
      ctx.moveTo(0, -29); ctx.quadraticCurveTo(3, -3, 29, 0); ctx.quadraticCurveTo(3, 3, 0, 29)
      ctx.quadraticCurveTo(-3, 3, -29, 0); ctx.quadraticCurveTo(-3, -3, 0, -29)
      ctx.fill(); ctx.restore()
      // 4: confete
      ctx.fillStyle = '#fff'
      ctx.fillRect(S * 4 + 18, 24, 28, 16)
    }, { linear: true })
    return cache.atlas
  }

  // Neve tileável (chão)
  function snow(tint = '#eaf3fb') {
    const k = 'snow' + tint
    return cache[k] || (cache[k] = make(512, 512, (ctx, w, h) => {
      const rnd = Util.rng(7)
      ctx.fillStyle = tint
      ctx.fillRect(0, 0, w, h)
      const blob = (x, y, r, col, a) => {
        for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
          const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r)
          g.addColorStop(0, col); g.addColorStop(1, 'rgba(255,255,255,0)')
          ctx.globalAlpha = a
          ctx.fillStyle = g
          ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2)
        }
      }
      for (let i = 0; i < 70; i++) blob(rnd() * w, rnd() * h, 30 + rnd() * 70, '#bcd3ea', 0.33)
      for (let i = 0; i < 60; i++) blob(rnd() * w, rnd() * h, 25 + rnd() * 60, '#ffffff', 0.45)
      ctx.globalAlpha = 1
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.5 + rnd() * 0.5})`
        ctx.beginPath(); ctx.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 1.4, 0, Math.PI * 2); ctx.fill()
      }
    }, { repeat: true }))
  }

  // Fachada de prédio com janelas acesas
  function facade(seed = 1, cols = 8, rows = 22, base = '#101635') {
    return make(256, 640, (ctx, w, h) => {
      const rnd = Util.rng(seed)
      ctx.fillStyle = base
      ctx.fillRect(0, 0, w, h)
      const cw = w / cols, ch = h / rows
      const cols2 = ['#ffe29a', '#fff2c9', '#ffd27a', '#cfe8ff', '#ffc4a0']
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (rnd() < 0.42) {
            ctx.fillStyle = cols2[Math.floor(rnd() * cols2.length)]
            ctx.globalAlpha = 0.65 + rnd() * 0.35
            ctx.fillRect(c * cw + cw * 0.22, r * ch + ch * 0.2, cw * 0.56, ch * 0.58)
          }
        }
      }
      ctx.globalAlpha = 1
    })
  }

  // Etiqueta de texto para sprites 3D
  function label(text, { size = 44, color = '#fff', weight = 700, stroke = 'rgba(40,10,40,0.85)', font = CFG.FONT_DISPLAY } = {}) {
    const c = document.createElement('canvas')
    const ctx = c.getContext('2d')
    ctx.font = `${weight} ${size}px ${font}`
    const tw = Math.ceil(ctx.measureText(text).width) + 28
    c.width = tw; c.height = size + 28
    const x = c.getContext('2d')
    x.font = `${weight} ${size}px ${font}`
    x.textAlign = 'center'; x.textBaseline = 'middle'
    x.lineJoin = 'round'
    x.lineWidth = 8; x.strokeStyle = stroke
    x.strokeText(text, tw / 2, c.height / 2 + 2)
    x.fillStyle = color
    x.fillText(text, tw / 2, c.height / 2 + 2)
    const t = new THREE.CanvasTexture(c)
    t.encoding = THREE.sRGBEncoding
    return { tex: t, aspect: c.width / c.height }
  }

  // Medalhão com a foto do Pitorro
  function medallion(index = 0, { ring = '#ff8fb1', ring2 = '#ffd3e2', size = 256 } = {}) {
    const k = `med${index}${ring}`
    if (cache[k]) return cache[k]
    const img = photos.length ? photos[index % photos.length] : null
    return (cache[k] = make(size, size, (ctx, w) => {
      const c = w / 2, R = w * 0.4
      const halo = ctx.createRadialGradient(c, c, R, c, c, c)
      halo.addColorStop(0, ring + 'aa'); halo.addColorStop(1, ring + '00')
      ctx.fillStyle = halo; ctx.fillRect(0, 0, w, w)
      const rg = ctx.createLinearGradient(0, c - R, 0, c + R)
      rg.addColorStop(0, ring2); rg.addColorStop(1, ring)
      ctx.fillStyle = rg
      ctx.beginPath(); ctx.arc(c, c, R + w * 0.045, 0, Math.PI * 2); ctx.fill()
      ctx.save()
      ctx.beginPath(); ctx.arc(c, c, R, 0, Math.PI * 2); ctx.clip()
      if (img) ctx.drawImage(img, c - R, c - R, R * 2, R * 2)
      else { ctx.fillStyle = '#f4e3cf'; ctx.fillRect(0, 0, w, w) }
      const sh = ctx.createRadialGradient(c, c, R * 0.7, c, c, R)
      sh.addColorStop(0, 'rgba(60,20,40,0)'); sh.addColorStop(1, 'rgba(60,20,40,0.28)')
      ctx.fillStyle = sh; ctx.fillRect(0, 0, w, w)
      ctx.restore()
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'
      ctx.lineWidth = w * 0.014
      ctx.beginPath(); ctx.arc(c, c, R + w * 0.03, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke()
    }))
  }

  return { make, preload, glow, sky, atlas, snow, facade, label, medallion, loadImage, get photos() { return photos } }
})()
