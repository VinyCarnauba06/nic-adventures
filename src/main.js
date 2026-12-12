// src/main.js — inicialização do motor 3D (WebGL) + UI 2D e loop principal

(async function boot() {
  const glCanvas = document.getElementById('gl')
  const uiCanvas = document.getElementById('ui')
  const uiCtx    = uiCanvas.getContext('2d')
  const bootEl   = document.getElementById('boot')

  function resizeUI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    uiCanvas.width  = Math.round(CFG.W * dpr)
    uiCanvas.height = Math.round(CFG.H * dpr)
    uiCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  resizeUI()
  window.addEventListener('resize', () => { resizeUI(); Gfx.resize() })

  // Inicializa WebGL, entrada e pré-carrega fotos do Pitorro + fontes
  Gfx.init(glCanvas)
  Input.init(uiCanvas)
  await Promise.all([
    Tex.preload(),
    document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve()
  ])

  // Libera Web Audio no primeiro toque/tecla
  const unlockOnce = () => Sound.unlock()
  window.addEventListener('pointerdown', unlockOnce, { passive: true })
  window.addEventListener('keydown', unlockOnce, { passive: true })

  // Cena inicial (aceita ?scene=platformer|sled|village|finale1|finale2|viewer para QA)
  const initialScene = QS.get('scene') || 'title'
  const initParams = initialScene === 'village' ? { fromSled: QS.get('intro') === '1' } : {}
  Scenes.jump(initialScene, initParams)

  if (bootEl) bootEl.classList.add('done')

  let last = performance.now()
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    const t0 = performance.now()

    for (const c of Input.takeClicks()) Scenes.click(c.x, c.y)
    UI.update(dt)
    Scenes.update(dt)
    Scenes.render()

    uiCtx.clearRect(0, 0, CFG.W, CFG.H)
    UI.beginFrame()
    Scenes.drawUI(uiCtx)
    UI.drawToasts(uiCtx)
    UI.drawTouch(uiCtx)
    UI.endFrame(uiCanvas)

    Input.endFrame()
    Gfx.noteFrame(performance.now() - t0, dt)
    requestAnimationFrame(frame)
  }

  requestAnimationFrame(ts => { last = ts; requestAnimationFrame(frame) })
})()
