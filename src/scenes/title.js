// src/scenes/title.js — Tela Inicial 3D com diorama da Snorlax, Pitorro e Zumbi

Scenes.register('title', (() => {
  let scene, camera, particles
  let snorlax, pitorro, zombie, clouds = []
  let t = 0, letterIdx = 0, letterAcc = 0

  const BTN_PLAY = { x: CFG.W / 2 - 115, y: 542, w: 230, h: 54, label: Copy.title.play }
  const BTN_RESUME = { x: CFG.W / 2 - 245, y: 542, w: 230, h: 54, label: Copy.title.resume }
  const BTN_RESTART = { x: CFG.W / 2 + 15, y: 542, w: 230, h: 54, label: Copy.title.restart }
  let confirmRestart = 0
  const BTN_MUTE = { x: CFG.W - 96, y: 18, w: 36, h: 36, label: '' }
  const BTN_FULL = { x: CFG.W - 52, y: 18, w: 36, h: 36, label: '' }

  function enter() {
    t = 0; letterIdx = 0; letterAcc = 0; confirmRestart = 0
    UI.clearToasts()
    Sound.music('title')

    scene = new THREE.Scene()
    scene.background = Tex.sky([[0, '#ffdce9'], [0.55, '#f2d9f8'], [1, '#e4cdf5']])
    scene.fog = new THREE.Fog('#ebd4f6', 18, 46)

    camera = new THREE.PerspectiveCamera(40, CFG.W / CFG.H, 0.1, 100)
    camera.position.set(0, 2.5, 9.6)
    camera.lookAt(0, 0.7, 0)

    scene.add(new THREE.HemisphereLight(0xfff4fa, 0xc996c2, 1.15))
    const sun = new THREE.DirectionalLight(0xfff3e0, 1.15)
    sun.position.set(6, 10, 8)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 30
    sun.shadow.camera.left = -8; sun.shadow.camera.right = 8
    sun.shadow.camera.top = 8; sun.shadow.camera.bottom = -8
    scene.add(sun)

    // Pedestal 3D rosa pastel
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.55, 0.55, 36),
      Models.std(0xff9bb8, { roughness: 0.45 })
    )
    base.position.set(0, -0.3, 0)
    base.receiveShadow = true
    scene.add(base)

    const topDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.05, 3.1, 0.12, 36),
      Models.std(0xffd2e2, { roughness: 0.55 })
    )
    topDisc.position.set(0, 0.02, 0)
    topDisc.receiveShadow = true
    scene.add(topDisc)

    // Colinas suaves ao fundo
    const hillMat = Models.std(0xf2bdd8, { roughness: 0.9 })
    for (const [hx, hy, hz, hr] of [[-7, -4.5, -9, 6], [6, -5, -10, 7], [0, -6.5, -13, 9]]) {
      const h = new THREE.Mesh(new THREE.SphereGeometry(hr, 24, 16), hillMat)
      h.position.set(hx, hy, hz)
      scene.add(h)
    }

    // Nuvens fofas 3D
    clouds = []
    const mCloud = Models.std(0xffffff, { roughness: 0.95 })
    for (const [cx, cy, cz, s] of [[-5.5, 3.8, -5, 0.9], [5.8, 4.1, -6, 1.0], [-2.5, 4.8, -9, 1.2], [3.2, 3.4, -7, 0.75]]) {
      const cg = new THREE.Group()
      for (const [ox, oy, r] of [[0, 0, 0.7], [-0.6, -0.1, 0.52], [0.6, -0.08, 0.55]]) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mCloud)
        b.position.set(ox, oy, 0); cg.add(b)
      }
      cg.position.set(cx, cy, cz); cg.scale.setScalar(s)
      cg.userData = { baseX: cx, phase: Math.random() * 6.28 }
      scene.add(cg)
      clouds.push(cg)
    }

    // Personagens no palco 3D
    snorlax = Models.createLuke({ santa: false })
    snorlax.position.set(0, 0.08, 0.25)
    snorlax.scale.setScalar(1.22)
    scene.add(snorlax)

    pitorro = Models.createPitorro({ photoIndex: 0, special: true, golden: true })
    pitorro.position.set(1.95, 1.05, 0.1)
    scene.add(pitorro)

    zombie = NPCs.createZombie(0)
    zombie.position.set(-1.95, 0.08, 0.15)
    zombie.rotation.y = 0.55
    scene.add(zombie)

    particles = new ParticleSystem(scene, 140)
    particles.setScale(Gfx.pxPerUnit(camera))
  }

  function startGame() {
    Sound.unlock()
    Sound.sfx('ui')
    Store.reset()
    Scenes.go('platformer')
  }

  function resume() {
    Sound.unlock()
    Sound.sfx('ui')
    const p2 = Store.data.phase2
    if (p2.finished) Scenes.go('finale2')
    else if (p2.sledDone) Scenes.go('village')
    else if (p2.started) Scenes.go('sled')
    else Scenes.go('finale1')
  }

  function update(dt) {
    t += dt
    confirmRestart = Math.max(0, confirmRestart - dt)
    if (letterIdx < Copy.title.letter.length) {
      letterAcc += dt
      while (letterAcc >= 0.032 && letterIdx < Copy.title.letter.length) {
        letterAcc -= 0.032
        letterIdx++
      }
    }

    Models.animateLuke(snorlax, t, { speed: 1.5 })
    snorlax.rotation.y = Math.sin(t * 0.7) * 0.22

    pitorro.position.y = 1.05 + Math.sin(t * 2.4) * 0.15
    pitorro.userData.orbit.rotation.z = t * 1.4
    pitorro.userData.coin.rotation.y = Math.sin(t * 1.1) * 0.28

    NPCs.animate(zombie, t)

    clouds.forEach(c => {
      c.position.x = c.userData.baseX + Math.sin(t * 0.35 + c.userData.phase) * 0.5
    })

    camera.position.x = Math.sin(t * 0.28) * 0.45
    camera.lookAt(0, 0.65, 0)

    if (Math.random() < dt * 2.2) {
      particles.burst({
        x: Util.rand(-4, 4), y: 0.2, z: Util.rand(-1, 1.5),
        count: 1, type: Math.random() < 0.6 ? 'heart' : 'spark',
        colors: ['#ff8fb1', '#ffd45e', '#ffffff'],
        speed: [0.3, 0.8], up: 0.9, gravity: 0.15, size: [0.22, 0.34], life: [1.8, 2.8]
      })
    }
    particles.update(dt)

    if (Input.hit('action')) Store.hasProgress() ? resume() : startGame()
    if (Input.hit('mute')) { Sound.unlock(); Sound.toggleMute() }
  }

  function render() {
    Gfx.render(scene, camera, {
      bloom: { strength: 0.16, radius: 0.4, threshold: 0.94 },
      grade: { vignette: 0.45, sat: 1.16, contrast: 1.1, grain: 0.01, exposure: 0.88 }
    })
  }

  function click(x, y) {
    const p = { x, y }
    if (!Store.hasProgress()) {
      if (UI.inBox(p, BTN_PLAY)) { startGame(); return }
    } else {
      if (UI.inBox(p, BTN_RESUME)) { resume(); return }
      if (UI.inBox(p, BTN_RESTART)) {
        if (confirmRestart > 0) startGame()
        else { confirmRestart = 3; Sound.sfx('ui') }
        return
      }
    }
    if (UI.inBox(p, BTN_MUTE)) { Sound.unlock(); Sound.toggleMute(); return }
    if (UI.inBox(p, BTN_FULL)) {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {})
      else document.exitFullscreen?.().catch(() => {})
    }
  }

  function ui(ctx) {
    // Título limpo no topo
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `700 62px ${CFG.FONT_DISPLAY}`
    ctx.fillStyle = 'rgba(130, 20, 70, 0.18)'
    ctx.fillText(Copy.title.name, CFG.W / 2 + 3, 86)
    ctx.shadowBlur = 20
    ctx.shadowColor = 'rgba(255, 143, 177, 0.65)'
    ctx.fillStyle = '#c2185b'
    ctx.fillText(Copy.title.name, CFG.W / 2, 82)
    ctx.shadowBlur = 0

    ctx.font = `600 19px ${CFG.FONT_TEXT}`
    ctx.fillStyle = '#6c2d4e'
    ctx.fillText(Copy.title.tagline, CFG.W / 2, 134)
    ctx.restore()

    // Bilhetinho elegante na parte inferior (abaixo do diorama 3D)
    const nx = CFG.W / 2 - 330, ny = 426, nw = 660, nh = 96
    UI.pill(ctx, nx, ny, nw, nh, { bg: 'rgba(255, 250, 252, 0.92)', border: 'rgba(255, 143, 177, 0.7)', r: 16 })
    ctx.save()
    ctx.fillStyle = '#ff8fb1'
    UI.rrect(ctx, nx, ny, nw, 6, 6); ctx.fill()
    ctx.font = `600 italic 16px ${CFG.FONT_TEXT}`
    ctx.fillStyle = '#5c2644'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    UI.drawWrapped(ctx, Copy.title.letter.slice(0, letterIdx), CFG.W / 2, ny + 30, nw - 52, 24)
    ctx.restore()

    // Botão único "Jogar" (entra na Fase 1)
    if (Store.hasProgress()) {
      UI.button(ctx, BTN_RESUME, { primary: true, size: 22 })
      UI.button(ctx, { ...BTN_RESTART, label: confirmRestart > 0 ? 'Apagar progresso?' : Copy.title.restart }, { primary: false, size: confirmRestart > 0 ? 18 : 22 })
    } else UI.button(ctx, BTN_PLAY, { primary: true, size: 22 })

    // Dica discreta de controles
    ctx.save()
    ctx.font = `600 13px ${CFG.FONT_TEXT}`
    ctx.fillStyle = 'rgba(92, 38, 68, 0.78)'
    ctx.textAlign = 'center'
    ctx.fillText(Copy.title.controls, CFG.W / 2, 626)
    ctx.restore()

    // Botões de som e tela cheia no canto superior direito
    UI.pill(ctx, BTN_MUTE.x, BTN_MUTE.y, BTN_MUTE.w, BTN_MUTE.h, { r: 12 })
    UI.pill(ctx, BTN_FULL.x, BTN_FULL.y, BTN_FULL.w, BTN_FULL.h, { r: 12 })
    ctx.save()
    ctx.font = '18px Arial'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillStyle = '#c2185b'
    ctx.fillText(Sound.muted ? '🔇' : '🔊', BTN_MUTE.x + 18, BTN_MUTE.y + 19)
    ctx.fillText('⛶', BTN_FULL.x + 18, BTN_FULL.y + 19)
    ctx.restore()
  }

  return { enter, update, render, ui, click }
})())
