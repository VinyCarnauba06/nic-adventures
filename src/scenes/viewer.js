// src/scenes/viewer.js — Câmera de Inspeção 360° (OrbitControls + iluminação de estúdio neutra + loader GLB)

Scenes.register('viewer', (() => {
  let scene, camera, controls, subject, t = 0

  const CAST = [
    { id: 'harry', name: 'Harry Styles', make: () => NPCs.createMember(0) },
    { id: 'zayn', name: 'Zayn Malik', make: () => NPCs.createMember(1) },
    { id: 'niall', name: 'Niall Horan', make: () => NPCs.createMember(2) },
    { id: 'louis', name: 'Louis Tomlinson', make: () => NPCs.createMember(3) },
    { id: 'liam', name: 'Liam Payne', make: () => NPCs.createMember(4) },
    { id: 'rick', name: 'Rick Grimes', make: () => Models.createTWDChar('rick') },
    { id: 'michonne', name: 'Michonne', make: () => Models.createTWDChar('michonne') },
    { id: 'glenn', name: 'Glenn', make: () => Models.createTWDChar('glenn') },
    { id: 'zumbi', name: 'Zumbi', make: () => NPCs.createZombie(0) }
  ]
  let current = 0

  function show(index) {
    current = (index + CAST.length) % CAST.length
    if (subject) scene.remove(subject)
    subject = CAST[current].make()
    scene.add(subject)
  }

  const PRESETS = [
    { label: 'Próximo', x: 500, y: CFG.H - 64, w: 110, h: 40, next: true },
    { label: 'Rosto',   x: 20,  y: CFG.H - 64, w: 110, h: 40, pos: [0.0, 1.62, 2.3], target: [0, 1.52, 0] },
    { label: 'Perfil',  x: 140, y: CFG.H - 64, w: 110, h: 40, pos: [2.3, 1.60, 0.5], target: [0, 1.50, 0] },
    { label: 'Corpo',   x: 260, y: CFG.H - 64, w: 110, h: 40, pos: [0.0, 1.35, 4.3], target: [0, 1.05, 0] },
    { label: 'Costas',  x: 380, y: CFG.H - 64, w: 110, h: 40, pos: [0.0, 1.35, -4.0], target: [0, 1.05, 0] },
    { label: 'Voltar',  x: CFG.W - 134, y: 16, w: 114, h: 40, back: true }
  ]

  function setPreset(p) {
    camera.position.set(...p.pos)
    controls.target.set(...p.target)
    controls.update()
  }

  function enter() {
    t = 0
    Characters.clearMixers()
    UI.clearToasts()

    scene = new THREE.Scene()
    // Fundo neutro de estúdio para avaliação fiel de cor, pele e detalhes
    scene.background = Tex.sky([[0, '#2a2e38'], [0.65, '#1e2129'], [1, '#14161c']])

    camera = new THREE.PerspectiveCamera(35, CFG.W / CFG.H, 0.05, 80)
    camera.position.set(0, 1.35, 4.3)

    // Iluminação de estúdio 3 pontos equilibrada (zero lavagem rosa/branca)
    scene.add(new THREE.HemisphereLight(0xf4f6fb, 0x3b3f4a, 0.72))
    const key = new THREE.DirectionalLight(0xfff6ea, 1.25)
    key.position.set(2.5, 4.2, 3.8)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    scene.add(key)

    const fill = new THREE.DirectionalLight(0xcfdff5, 0.45)
    fill.position.set(-3.2, 2.2, 2.0)
    scene.add(fill)

    const rim = new THREE.DirectionalLight(0xffe9d2, 0.55)
    rim.position.set(0.5, 3.0, -3.5)
    scene.add(rim)

    // Plataforma neutra de estúdio
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.4, 0.14, 36),
      Models.std(0x2d313b, { roughness: 0.75, metalness: 0.1 })
    )
    floor.position.y = -0.07
    floor.receiveShadow = true
    scene.add(floor)

    subject = null
    const wanted = CAST.findIndex(c => c.id === QS.get('npc'))
    show(wanted < 0 ? 0 : wanted)

    // OrbitControls no canvas de UI para arrastar 360° e dar zoom com o scroll
    const uiCanvas = document.getElementById('ui')
    controls = new THREE.OrbitControls(camera, uiCanvas)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.minDistance = 0.75
    controls.maxDistance = 7.5
    controls.target.set(0, 1.05, 0)
    controls.update()
  }

  function exit() {
    if (controls) { controls.dispose(); controls = null }
  }

  function update(dt) {
    t += dt
    if (controls) controls.update()
    Characters.update(dt)
    if (subject && !subject.userData.glbLoaded) NPCs.animate(subject.userData.fallbackMesh || subject, t)
  }

  function render() {
    // Bloom quase zero e contraste neutro para nitidez máxima na inspeção
    Gfx.render(scene, camera, {
      bloom: { strength: 0.06, radius: 0.25, threshold: 0.96 },
      grade: { vignette: 0.22, sat: 1.0, contrast: 1.05, grain: 0.008, exposure: 0.98 }
    })
  }

  function click(x, y) {
    const pt = { x, y }
    for (const p of PRESETS) {
      if (UI.inBox(pt, p)) {
        if (p.back) Scenes.go('title')
        else if (p.next) show(current + 1)
        else setPreset(p)
        return
      }
    }
  }

  function ui(ctx) {
    UI.pill(ctx, 18, 16, 460, 58, { bg: 'rgba(20, 22, 28, 0.82)', border: '#ffd45e', r: 14 })
    ctx.save()
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.font = `700 17px ${CFG.FONT_DISPLAY}`; ctx.fillStyle = '#ffffff'
    ctx.fillText(`${CAST[current].name}  (${current + 1}/${CAST.length})`, 34, 36)
    ctx.font = `600 12px ${CFG.FONT_TEXT}`
    ctx.fillStyle = '#ffe082'
    ctx.fillText('Arraste para girar · Scroll para zoom · Próximo para trocar', 34, 57)
    ctx.restore()

    for (const p of PRESETS) {
      UI.button(ctx, p, {
        bg: p.back ? '#e8457f' : 'rgba(34, 38, 48, 0.9)',
        fg: '#ffffff',
        border: p.back ? null : 'rgba(255,255,255,0.25)',
        size: 14
      })
    }
  }

  return { enter, exit, update, render, ui, click }
})())
