// src/scenes/sled.js — Fase 2 (Parte 1): Corrida de Trenó em 3D descendo a encosta até Chicago

Scenes.register('sled', (() => {
  const DURATION = 24
  const GOAL = 10
  const TRACK_HALF = 5.6

  let scene, camera, particles, snow
  let sledGroup, snorlax, sideTrees = [], items = [], finishMesh, proto
  let landing = 0
  let t = 0, timeLeft = DURATION, score = 0
  let sx = 0, svx = 0, sz = 0, svz = 0, hitT = 0, spawnT = 0, scroll = 0
  let result = null // null | { won: boolean }

  const BTN_AGAIN = { x: CFG.W / 2 - 220, y: 410, w: 205, h: 48, label: Copy.sled.again }
  const BTN_NEXT  = { x: CFG.W / 2 + 15,  y: 410, w: 205, h: 48, label: Copy.sled.next }

  function enter() {
    t = 0; timeLeft = DURATION; score = 0
    sx = 0; svx = 0; sz = 0; svz = 0; hitT = 0; spawnT = 0.4; scroll = 0
    result = null; items = []; sideTrees = []
    UI.clearToasts()
    Sound.music('sled')

    Input.setTouchLayout([
      { act: 'left',  label: '◀', x: 26, y: CFG.H - 96, w: 72, h: 72 },
      { act: 'right', label: '▶', x: 114, y: CFG.H - 96, w: 72, h: 72 },
      { act: 'jump',  label: '▲', x: CFG.W - 104, y: CFG.H - 96, w: 76, h: 76 }
    ])

    scene = new THREE.Scene()
    scene.background = Tex.sky([[0, '#16133a'], [0.48, '#3b245c'], [0.82, '#8e4578'], [1, '#d888b2']])
    scene.fog = new THREE.Fog('#5d346b', 28, 78)

    camera = new THREE.PerspectiveCamera(50, CFG.W / CFG.H, 0.1, 140)
    camera.position.set(0, 5.2, 8.8)
    camera.lookAt(0, 1.2, -10)

    scene.add(new THREE.HemisphereLight(0xffdced, 0x4b2f5c, 0.85))
    const moon = new THREE.DirectionalLight(0xfff5dc, 1.15)
    moon.position.set(8, 16, 10)
    moon.castShadow = true
    moon.shadow.mapSize.set(1024, 1024)
    scene.add(moon)

    // Pista de neve longa
    const snowTex = Tex.snow('#a9c4e4')
    snowTex.repeat.set(3, 18)
    const track = new THREE.Mesh(
      new THREE.PlaneGeometry(TRACK_HALF * 2.2, 160),
      new THREE.MeshStandardMaterial({ map: snowTex, roughness: 0.78 })
    )
    track.rotation.x = -Math.PI / 2
    track.position.z = -55
    track.receiveShadow = true
    scene.add(track)

    // Margens laterais elevadas com reflexo rosa-neve
    const bankMat = Models.std(0xb7a6cc, { roughness: 0.88 })
    for (const s of [-1, 1]) {
      const bank = new THREE.Mesh(new THREE.BoxGeometry(16, 1.4, 160), bankMat)
      bank.position.set(s * (TRACK_HALF + 8.5), 0.3, -55)
      bank.receiveShadow = true
      scene.add(bank)
    }

    // Pinheiros decorativos nas laterais
    for (let i = 0; i < 24; i++) {
      const z = -i * 5.2
      for (const s of [-1, 1]) {
        const tree = Models.createPineTree({ scale: 0.95 + (i % 3) * 0.15, lights: i % 2 === 0 })
        tree.position.set(s * (TRACK_HALF + 2.4 + (i % 2) * 1.4), 0.9, z)
        scene.add(tree)
        sideTrees.push(tree)
      }
    }

    // Arco da linha de chegada (aparece no final)
    finishMesh = new THREE.Group()
    const mRed = Models.std(0xe8457f), mGold = Models.std(0xffd45e, { emissive: 0xffb300, emissiveIntensity: 0.4 })
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 5.2, 12), mRed)
      p.position.set(s * (TRACK_HALF + 0.3), 2.6, 0)
      finishMesh.add(p)
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(TRACK_HALF * 2 + 1.2, 0.65, 0.45), mGold)
    bar.position.y = 5.1
    finishMesh.add(bar)
    finishMesh.visible = false
    scene.add(finishMesh)

    // Carro Mobi Dick (Fiat Mobi cinza com teto preto) + Snorlax de Papai Noel no teto solar
    sledGroup = new THREE.Group()
    const car = Models.createMobiDick()
    snorlax = Models.createCapivara({ santa: true })
    snorlax.position.set(0, 1.28, 0.2)
    snorlax.rotation.y = Math.PI
    snorlax.scale.setScalar(0.56)
    sledGroup.add(car, snorlax)
    sledGroup.userData = { car }
    scene.add(sledGroup)

    proto = {
      star: Models.createStar3D(0.52),
      tree: Models.createPineTree({ scale: 0.72, lights: true }),
      rock: new THREE.Mesh(new THREE.DodecahedronGeometry(0.75), Models.std(0x8a9ab0, { roughness: 0.9 }))
    }
    landing = 0

    const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow('#fff1cf'), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
    moonGlow.position.set(-22, 17, -70)
    moonGlow.scale.set(16, 16, 1)
    scene.add(moonGlow)
    const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32), new THREE.MeshBasicMaterial({ color: 0xfff6dd, fog: false }))
    moonDisc.position.set(-22, 17, -71)
    scene.add(moonDisc)
    const rnd = Util.rng(5)
    const stars = []
    for (let i = 0; i < 160; i++) stars.push((rnd() - 0.5) * 130, 10 + rnd() * 40, -78)
    const starGeo = new THREE.BufferGeometry()
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3))
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0.8, fog: false })))

    particles = new ParticleSystem(scene, 400)
    particles.setScale(Gfx.pxPerUnit(camera))
    snow = new Snow(scene, { count: 480, box: [26, 16, 40], fall: 2.2, wind: 0.6, size: 0.11 })

    UI.toast(Copy.sled.goal(GOAL), '#1f5a43', 2.8)
  }

  function spawnRow() {
    const roll = Math.random()
    if (roll < 0.56) {
      // Fileira de 3 estrelas 3D em linha/diagonal suave
      const baseX = Util.rand(-TRACK_HALF + 1.8, TRACK_HALF - 1.8)
      const stepX = (Math.random() < 0.5 ? -1 : 1) * 0.65
      for (let i = 0; i < 3; i++) {
        const mesh = proto.star.clone()
        const x = Util.clamp(baseX + stepX * i, -TRACK_HALF + 0.9, TRACK_HALF - 0.9)
        const z = -64 - i * 4.5
        mesh.position.set(x, 0.95, z)
        scene.add(mesh)
        items.push({ type: 'star', x, z, mesh, hit: false })
      }
    } else {
      const isTree = roll < 0.78
      const x = Util.rand(-TRACK_HALF + 1.0, TRACK_HALF - 1.0)
      const z = -66
      const mesh = (isTree ? proto.tree : proto.rock).clone()
      mesh.position.set(x, isTree ? 0 : 0.45, z)
      scene.add(mesh)
      items.push({ type: isTree ? 'tree' : 'rock', x, z, mesh, hit: false })
    }
  }

  function update(dt) {
    t += dt
    snow.update(t, new THREE.Vector3(0, 4, -10), Gfx.pxPerUnit(camera))
    particles.update(dt)

    if (Input.hit('mute')) { Sound.unlock(); Sound.toggleMute() }

    if (result) {
      if (Input.hit('action')) {
        if (result.won) Scenes.go('village', { fromSled: true }, { color: '#101838' })
        else Scenes.go('sled', {}, { color: '#101838' })
      }
      return
    }

    const speed = (hitT > 0 ? 15 : 24)
    timeLeft -= dt
    scroll += speed * dt
    if (hitT > 0) hitT = Math.max(0, hitT - dt)

    // Movimento lateral responsivo
    const ax = Input.axisX()
    svx += ax * 48 * dt
    svx *= Math.pow(0.84, dt * 60)
    svx = Util.clamp(svx, -11.5, 11.5)
    sx = Util.clamp(sx + svx * dt, -TRACK_HALF + 0.9, TRACK_HALF - 0.9)

    // Pulo
    if (Input.hit('jump') && sz === 0) {
      svz = 11.5
      Sound.sfx('jump')
    }
    if (sz > 0 || svz > 0) {
      sz += svz * dt
      svz -= 30 * dt
      if (sz <= 0) {
        sz = 0; svz = 0; landing = 0.3; Sound.sfx('land')
        particles.burst({ x: sx, y: 0.2, z: 0.6, count: 18, type: 'dot', colors: ['#ffffff', '#cfe8ff'], speed: [1.5, 3.5], up: 0.8, gravity: -4, size: [0.3, 0.55], life: [0.35, 0.7] })
      }
    }

    sledGroup.position.set(sx, sz, 0)
    sledGroup.rotation.z = -svx * 0.025
    sledGroup.rotation.y = -svx * 0.022
    sledGroup.visible = !(hitT > 0 && Math.floor(hitT * 14) % 2 === 0)
    landing = Math.max(0, landing - dt)
    const car = sledGroup.userData.car
    const squash = landing > 0 ? Math.sin((landing / 0.3) * Math.PI) * 0.14 : 0
    const bump = sz === 0 ? Math.abs(Math.sin(t * 17)) * 0.035 + Math.max(0, Math.sin(t * 5.3)) * 0.03 : 0
    const chassis = car.userData.chassis
    chassis.position.y = bump - squash * 0.5
    chassis.rotation.z = svx * 0.012 + (hitT > 0 ? Math.sin(hitT * 34) * 0.16 * hitT : 0)
    chassis.rotation.x = Util.clamp(svz * 0.014, -0.14, 0.16)
    chassis.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.4)
    car.userData.wheels.forEach((w, i) => {
      w.rotation.x -= speed * dt * 1.4
      w.rotation.y = i < 2 ? -svx * 0.04 : 0
    })
    snorlax.position.y = 1.3 + bump * 2 - squash + Math.abs(Math.sin(t * 6)) * 0.04
    snorlax.rotation.z = -svx * 0.028
    Models.animateCapivara(snorlax, t, { air: sz > 0.3 })
    if (Math.random() < dt * 14) {
      particles.burst({ x: sx + 0.5, y: 0.35 + sz, z: 1.55, count: 1, type: 'dot', colors: ['#d8cfe8', '#ffffff'], speed: [0.2, 0.6], up: 0.5, gravity: 0.6, size: [0.25, 0.45], life: [0.3, 0.55] })
    }
    const fov = hitT > 0 ? 47 : 52
    camera.fov = Util.damp(camera.fov, fov, 4, dt)
    camera.updateProjectionMatrix()
    camera.position.y = 5.2 + (hitT > 0 ? Math.sin(hitT * 60) * 0.18 * hitT : 0)

    // Poeira de neve atrás do trenó
    if (sz === 0 && Math.random() < dt * 24) {
      particles.burst({
        x: sx + Util.rand(-0.5, 0.5), y: 0.15, z: 1.1,
        count: 1, type: 'dot', colors: ['#ffffff', '#cfe8ff'],
        speed: [0.5, 1.4], up: 0.7, gravity: -3, size: [0.22, 0.38], life: [0.35, 0.6]
      })
    }

    // Árvores laterais correndo
    sideTrees.forEach(tr => {
      tr.position.z += speed * dt
      if (tr.position.z > 10) tr.position.z -= 24 * 5.2
    })

    // Linha de chegada nos últimos 2.4s
    if (timeLeft <= 2.4) {
      finishMesh.visible = true
      finishMesh.position.z = -Math.max(0, timeLeft) * speed
    }

    // Spawn de estrelas e obstáculos
    spawnT -= dt
    if (spawnT <= 0 && timeLeft > 1.8) {
      spawnT = 0.44 + Math.random() * 0.22
      spawnRow()
    }

    // Atualiza itens e colisões
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i]
      it.z += speed * dt
      it.mesh.position.z = it.z
      if (it.type === 'star') {
        it.mesh.rotation.y = t * 3.5
        it.mesh.position.y = 0.95 + Math.sin(t * 4 + i) * 0.15
      }
      if (!it.hit && Math.abs(it.z) < 1.35 && Math.abs(it.x - sx) < (it.type === 'star' ? 1.55 : 1.05)) {
        if (it.type === 'star') {
          it.hit = true; score++
          it.mesh.visible = false
          Sound.sfx('star')
          particles.burst({ x: it.x, y: 1.0, z: 0, count: 14, type: 'star', colors: ['#ffd45e', '#ffffff'] })
        } else if (sz < 1.1) {
          it.hit = true; hitT = 0.8
          Sound.sfx('bump')
          particles.burst({ x: it.x, y: 0.8, z: 0, count: 12, type: 'dot', colors: ['#ffffff', '#9cb4cc'] })
        }
      }
      if (it.z > 10) { scene.remove(it.mesh); items.splice(i, 1) }
    }

    // Câmera segue suavemente o trenó
    camera.position.x = Util.damp(camera.position.x, sx * 0.45, 6, dt)
    camera.lookAt(sx * 0.2, 1.1, -12)

    if (timeLeft <= 0) {
      const won = score >= GOAL
      result = { won }
      if (won) {
        Store.data.phase2.sledDone = true
        Store.data.phase2.sledBest = Math.max(Store.data.phase2.sledBest, score)
        Store.save()
        Sound.sfx('win')
        particles.burst({ x: sx, y: 1.4, z: 0, count: 32, type: 'confetti', colors: ['#ffd45e', '#ff8fb1', '#7ce8ff'] })
      } else {
        Sound.sfx('hurt')
      }
    }
  }

  function render() {
    Gfx.render(scene, camera, {
      bloom: { strength: 0.22, radius: 0.45, threshold: 0.92 },
      grade: { vignette: 0.55, sat: 1.14, contrast: 1.1, grain: 0.012, exposure: 0.84 }
    })
  }

  function click(x, y) {
    if (!result) return
    const p = { x, y }
    if (UI.inBox(p, BTN_AGAIN)) { Sound.sfx('ui'); Scenes.go('sled', {}, { color: '#101838' }); return }
    if (result.won && UI.inBox(p, BTN_NEXT)) {
      Sound.sfx('ui')
      Scenes.go('village', { fromSled: true }, { color: '#101838' })
    }
  }

  function ui(ctx) {
    // Meta de estrelas
    const met = score >= GOAL
    UI.pill(ctx, 16, 14, 210, 48, { r: 16, border: met ? '#2e7d5b' : '#e8457f' })
    ctx.save()
    ctx.font = `700 17px ${CFG.FONT_DISPLAY}`
    ctx.fillStyle = met ? '#1f5a43' : '#c2185b'
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText(`★ Estrelas  ${score} / ${GOAL}`, 32, 39)
    ctx.restore()

    // Barra de progresso da descida
    UI.pill(ctx, CFG.W / 2 - 225, 14, 450, 52, { r: 16 })
    ctx.save()
    ctx.font = `700 13px ${CFG.FONT_TEXT}`
    ctx.fillStyle = '#1b2650'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(`Chegada em ${Math.ceil(Math.max(0, timeLeft))}s   ·   ${Copy.sled.help}`, CFG.W / 2, 32)
    const prog = Util.clamp(1 - timeLeft / DURATION, 0, 1)
    ctx.fillStyle = '#d4e6f5'
    UI.rrect(ctx, CFG.W / 2 - 150, 48, 300, 7, 3.5); ctx.fill()
    ctx.fillStyle = '#e8457f'
    UI.rrect(ctx, CFG.W / 2 - 150, 48, Math.max(8, 300 * prog), 7, 3.5); ctx.fill()
    ctx.restore()

    // Overlay de resultado
    if (result) {
      ctx.fillStyle = 'rgba(12, 18, 44, 0.70)'; ctx.fillRect(0, 0, CFG.W, CFG.H)
      UI.pill(ctx, CFG.W / 2 - 255, 220, 510, 265, {
        r: 24, border: result.won ? '#1f5a43' : '#e8457f', borderWidth: 3
      })
      ctx.save()
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = `700 32px ${CFG.FONT_DISPLAY}`
      ctx.fillStyle = result.won ? '#1f5a43' : '#c2185b'
      ctx.fillText(result.won ? Copy.sled.winTitle : Copy.sled.failTitle, CFG.W / 2, 282)
      ctx.font = `600 18px ${CFG.FONT_TEXT}`
      ctx.fillStyle = '#2a1a33'
      UI.drawWrapped(
        ctx,
        result.won ? Copy.sled.winBody(score) : Copy.sled.failBody(score, GOAL),
        CFG.W / 2, 334, 450, 26
      )
      ctx.restore()

      if (result.won) {
        UI.button(ctx, BTN_AGAIN, { primary: false, size: 16 })
        UI.button(ctx, BTN_NEXT,  { bg: '#1f5a43', fg: '#ffffff', size: 16 })
      } else {
        UI.button(ctx, { ...BTN_AGAIN, x: CFG.W / 2 - 110, w: 220 }, { primary: true, size: 17 })
      }
    }
  }

  return { enter, update, render, ui, click }
})())
