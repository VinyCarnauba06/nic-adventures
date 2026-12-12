// src/scenes/finale1.js — Vitória da Fase 1: Gift Card Sephora 3D + transição automática para Fase 2

Scenes.register('finale1', (() => {
  let scene, camera, card, particles
  let t = 0, l1 = 0, l2 = 0, phase = 'card' // 'card' | 'interlude'
  let interludeT = 0

  function enter() {
    t = 0; l1 = 0; l2 = 0; phase = 'card'; interludeT = 0
    UI.clearToasts()
    Store.data.phase1Done = true
    Store.save()
    Sound.sfx('win')

    scene = new THREE.Scene()
    scene.background = Tex.sky([[0, '#3a0a24'], [0.55, '#68103e'], [1, '#220515']])

    camera = new THREE.PerspectiveCamera(40, CFG.W / CFG.H, 0.1, 100)
    camera.position.set(0, 0.6, 8.8)
    camera.lookAt(0, 0.2, 0)

    scene.add(new THREE.HemisphereLight(0xffe0ef, 0x2c071b, 0.9))
    const key = new THREE.DirectionalLight(0xfff2d6, 1.5)
    key.position.set(4, 6, 7); scene.add(key)
    const rim = new THREE.PointLight(0xff6fa5, 1.6, 16)
    rim.position.set(-4, 2, 4); scene.add(rim)

    card = Models.createSephoraCard()
    card.position.set(0, 5.5, 0)
    scene.add(card)

    particles = new ParticleSystem(scene, 260)
    particles.setScale(Gfx.pxPerUnit(camera))
  }

  function update(dt) {
    t += dt

    if (phase === 'card') {
      // Cartão desce suavemente e flutua girando levemente em 3D
      const targetY = 0.85 + Math.sin(t * 2.1) * 0.14
      card.position.y = Util.damp(card.position.y, targetY, 4.2, dt)
      card.rotation.y = Math.sin(t * 1.15) * 0.34
      card.rotation.x = Math.cos(t * 0.9) * 0.08

      if (t > 0.7 && l1 < Copy.finale1.line1.length) {
        l1 = Math.min(Copy.finale1.line1.length, l1 + dt * 36)
      }
      if (l1 >= Copy.finale1.line1.length && t > 2.9 && l2 < Copy.finale1.line2.length) {
        l2 = Math.min(Copy.finale1.line2.length, l2 + dt * 34)
      }

      if (Math.random() < dt * 7) {
        particles.burst({
          x: Util.rand(-5.5, 5.5), y: 4.5, z: Util.rand(-2, 1.5),
          count: 1, type: Math.random() < 0.5 ? 'heart' : 'star',
          colors: ['#ffd45e', '#ff8fb1', '#ffffff'],
          speed: [0.3, 0.9], up: -1.4, gravity: -0.4, size: [0.22, 0.36], life: [2.2, 3.4]
        })
      }

      // Assim que termina a mensagem + 2.0s de leitura, passa para o interlúdio e vai direto pra Fase 2
      const doneAt = 2.9 + Copy.finale1.line2.length / 34
      if (l2 >= Copy.finale1.line2.length && t >= doneAt + 2.0) {
        phase = 'interlude'
        interludeT = 0
        Sound.stopMusic(0.8)
      }
    } else {
      interludeT += dt
      card.position.y = Util.damp(card.position.y, 7, 3, dt)
      if (interludeT >= 2.2) {
        Store.data.phase2 = {
          started: true,
          sledDone: false,
          sledBest: 0,
          ornaments: [false, false, false],
          npcs: [false, false, false, false],
          candies: [false, false, false, false, false, false],
          finished: false
        }
        Store.save()
        Scenes.go('sled', { fromStory: true }, { color: '#0d1530', dur: 0.4 })
      }
    }

    particles.update(dt)
  }

  function render() {
    Gfx.render(scene, camera, {
      bloom: { strength: 0.55, radius: 0.65, threshold: 0.78 },
      grade: { vignette: 0.75, sat: 1.1, contrast: 1.06, grain: 0.018 }
    })
  }

  function ui(ctx) {
    if (phase === 'interlude') {
      const a = Math.min(1, interludeT * 1.8)
      ctx.save()
      ctx.fillStyle = `rgba(13, 21, 48, ${Math.min(0.95, interludeT * 1.4)})`
      ctx.fillRect(0, 0, CFG.W, CFG.H)
      ctx.globalAlpha = a
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = `700 44px ${CFG.FONT_DISPLAY}`
      ctx.fillStyle = '#ffffff'
      ctx.fillText(Copy.interlude.big, CFG.W / 2, CFG.H / 2 - 22)
      ctx.font = `600 20px ${CFG.FONT_TEXT}`
      ctx.fillStyle = '#bcd8f5'
      ctx.fillText(Copy.interlude.small, CFG.W / 2, CFG.H / 2 + 28)
      ctx.restore()
      return
    }

    ctx.save()
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.shadowBlur = 12; ctx.shadowColor = 'rgba(0,0,0,0.55)'
    ctx.font = `700 24px ${CFG.FONT_DISPLAY}`
    ctx.fillStyle = '#ffffff'
    ctx.fillText(Copy.finale1.line1.slice(0, Math.floor(l1)), CFG.W / 2, 488)

    ctx.font = `600 21px ${CFG.FONT_TEXT}`
    ctx.fillStyle = '#ffd3e2'
    ctx.fillText(Copy.finale1.line2.slice(0, Math.floor(l2)), CFG.W / 2, 532)
    ctx.shadowBlur = 0

    // Barra discreta de transição automática quando terminar de digitar
    const doneAt = 2.9 + Copy.finale1.line2.length / 34
    if (l2 >= Copy.finale1.line2.length) {
      const p = Util.clamp((t - doneAt) / 2.0, 0, 1)
      ctx.font = `600 italic 14px ${CFG.FONT_TEXT}`
      ctx.fillStyle = 'rgba(255,255,255,0.78)'
      ctx.fillText(Copy.finale1.next + '...', CFG.W / 2, 586)
      ctx.fillStyle = 'rgba(255,255,255,0.2)'
      UI.rrect(ctx, CFG.W / 2 - 110, 604, 220, 6, 3); ctx.fill()
      ctx.fillStyle = '#ffd45e'
      UI.rrect(ctx, CFG.W / 2 - 110, 604, 220 * p, 6, 3); ctx.fill()
    }
    ctx.restore()
  }

  return { enter, update, render, ui }
})())
