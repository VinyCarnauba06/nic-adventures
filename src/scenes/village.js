// src/scenes/village.js — Fase 2 (Parte 2): Labirinto de Natal de Chicago em 3D

Scenes.register('village', (() => {
  const COLS = 32, ROWS = 18
  const CELL = 2.0  // 1 célula = 2x2 unidades 3D

  // 0 = neve/caminho, 1 = sebe nevada 3D, 2 = Rio Chicago congelado, 3 = ponte
  const MAP = [
    '11111111111111111111111111111111',
    '11111111111111111111111111111111',
    '11111111111111111111111111111111',
    '10000100010000010000010000000001',
    '10000101010111010111010111000001',
    '10000001000100000100000100000001',
    '11101111110101111101111101111011',
    '10001000000100000001000001000001',
    '10111011110110000111011101011101',
    '10000010000000000000020000010001',
    '11101110111100000111020111110111',
    '10000010100000100001020000010001',
    '10111010101110101101030111010101',
    '10100000100010100101020100000101',
    '10101111111010110100020101111101',
    '10001000000010000111020001000001',
    '11111111111111111111121111111111',
    '11111111111111111111121111111111'
  ]

  // Converte célula (col, row) em coordenadas 3D centradas
  const cellX = c => (c - COLS / 2 + 0.5) * CELL
  const cellZ = r => (r - ROWS / 2 + 0.5) * CELL
  const worldToCol = x => Math.floor(x / CELL + COLS / 2)
  const worldToRow = z => Math.floor(z / CELL + ROWS / 2)
  const tileAt = (c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS) ? '1' : MAP[r][c]
  const isSolid = ch => ch === '1' || ch === '2'

  const TREE_POS = { x: cellX(15), z: cellZ(9) }
  const SLED_POS = { x: cellX(2),  z: cellZ(4) }
  const BEAN_POS = { x: cellX(27), z: cellZ(4) }

  let scene, camera, particles, snow
  let snorlax, treeMesh, treeLight, ferrisWheel, trainGroup
  let ornMeshes = [], npcMeshes = [], candyMeshes = [], npcMarks = []
  let ornaments = [], npcs = [], candies = []

  let px = 0, pz = 0, facing = 0, t = 0
  let introNotice = false, dialog = null, emote = null, lightingAnim = null
  let lightingStep = 0

  const BTN_INTRO = { x: CFG.W / 2 - 110, y: 452, w: 220, h: 46, label: Copy.village.introButton }
  const BTN_MENU  = { x: CFG.W - 142, y: 14, w: 126, h: 42, label: 'Início' }

  function syncTreeVisuals() {
    if (!treeMesh) return
    const u = treeMesh.userData
    u.ornamentGroups.bean.visible  = ornaments[0].found
    u.ornamentGroups.pier.visible  = ornaments[1].found
    u.ornamentGroups.windy.visible = ornaments[2].found
    const cCount = candies.filter(c => c.found).length
    u.ornamentGroups.candies.forEach((m, i) => { m.visible = i < cCount })
    const ready = missionCount() >= 3
    u.starMesh.visible = ready || (lightingAnim && lightingAnim.t >= 2.2)
  }

  function missionCount() {
    let n = 0
    if (Store.data.phase2.sledDone) n++
    if (ornaments.every(o => o.found)) n++
    if (npcs.every(p => p.talked)) n++
    return n
  }

  function enter(params = {}) {
    t = 0; dialog = null; emote = null; lightingAnim = null; lightingStep = 0
    introNotice = !!params.fromSled
    UI.clearToasts()
    Sound.music('maze')

    // Restaura progresso salvo (ou cria novo) — coordenadas inteiras = centro exato da célula
    const p2 = Store.data.phase2
    ornaments = [
      { x: cellX(28), z: cellZ(4),  kind: 'star', label: Copy.village.ornaments[0], found: !!p2.ornaments[0] },
      { x: cellX(29), z: cellZ(15), kind: 'bell', label: Copy.village.ornaments[1], found: !!p2.ornaments[1] },
      { x: cellX(1),  z: cellZ(15), kind: 'bow',  label: Copy.village.ornaments[2], found: !!p2.ornaments[2] }
    ]
    npcs = [
      { x: cellX(25), z: cellZ(5),  talked: !!p2.npcs[0], ...Copy.village.npcs[0] },
      { x: cellX(24), z: cellZ(11), talked: !!p2.npcs[1], ...Copy.village.npcs[1] },
      { x: cellX(5),  z: cellZ(11), talked: !!p2.npcs[2], ...Copy.village.npcs[2] },
      { x: cellX(12), z: cellZ(3),  talked: !!p2.npcs[3], ...Copy.village.npcs[3] }
    ]
    candies = [
      [8, 5], [19, 3], [26, 9], [26, 13], [6, 13], [2, 9]
    ].map(([c, r], i) => ({ x: cellX(c), z: cellZ(r), found: !!p2.candies[i] }))

    // Posição inicial: chegando do trenó (noroeste) ou praça sul
    px = params.fromSled ? cellX(3) : cellX(15)
    pz = params.fromSled ? cellZ(4) : cellZ(15)
    facing = 0

    Input.setTouchLayout([
      { act: 'left',   label: '◀', x: 24,  y: CFG.H - 110, w: 56, h: 56 },
      { act: 'right',  label: '▶', x: 144, y: CFG.H - 110, w: 56, h: 56 },
      { act: 'up',     label: '▲', x: 84,  y: CFG.H - 166, w: 56, h: 56 },
      { act: 'down',   label: '▼', x: 84,  y: CFG.H - 64,  w: 56, h: 56 },
      { act: 'action', label: '★', x: CFG.W - 104, y: CFG.H - 104, w: 74, h: 74 }
    ])

    scene = new THREE.Scene()
    scene.background = Tex.sky([[0, '#141136'], [0.5, '#2e1f54'], [1, '#6d3566']])
    scene.fog = new THREE.Fog('#281c4a', 48, 120)

    camera = new THREE.PerspectiveCamera(42, CFG.W / CFG.H, 0.1, 180)
    camera.position.set(px, 20.5, pz + 14.5)
    camera.lookAt(px, 0, pz - 1.0)

    scene.add(new THREE.HemisphereLight(0xffd8ea, 0x2a1a42, 0.66))
    const moon = new THREE.DirectionalLight(0xffeef6, 0.95)
    moon.position.set(16, 28, 18)
    moon.castShadow = true
    moon.shadow.mapSize.set(1024, 1024)
    moon.shadow.camera.left = -36; moon.shadow.camera.right = 36
    moon.shadow.camera.top = 24; moon.shadow.camera.bottom = -24
    scene.add(moon)

    // Chão nevado em tom azul-inverno para alto contraste com os muros
    const snowTex = Tex.snow('#7f9dbf')
    snowTex.repeat.set(8, 5)
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(COLS * CELL + 20, ROWS * CELL + 20),
      new THREE.MeshStandardMaterial({ map: snowTex, roughness: 0.86 })
    )
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    scene.add(ground)

    // Muros 3D de sebe nevada, Rio Chicago e Ponte
    const mHedge = Models.std(0x16533e, { roughness: 0.85 })
    const mSnowTop = Models.std(0xc3d6ea, { roughness: 0.8 })
    const mRiver = new THREE.MeshStandardMaterial({ color: 0x4fa2d8, roughness: 0.18, metalness: 0.35, emissive: 0x1a4b73, emissiveIntensity: 0.3 })
    const mBridge = Models.std(0x7c4838, { roughness: 0.75 })
    const mRail = Models.std(0xe8457f, { roughness: 0.4, emissive: 0xc2185b, emissiveIntensity: 0.25 })
    const lightCols = [0xff6fa5, 0xffd45e, 0xff9ec4]

    const maze = new THREE.Group()
    for (let r = 2; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = MAP[r][c]
        const x = cellX(c), z = cellZ(r)
        if (ch === '1') {
          const hedge = new THREE.Mesh(new THREE.BoxGeometry(CELL, 1.38, CELL), mHedge)
          hedge.position.set(x, 0.69, z)
          hedge.castShadow = true; hedge.receiveShadow = true
          maze.add(hedge)
          const cap = new THREE.Mesh(new THREE.BoxGeometry(CELL * 0.82, 0.22, CELL * 0.82), mSnowTop)
          cap.position.set(x, 1.46, z)
          cap.receiveShadow = true
          maze.add(cap)
          if ((r + c) % 4 === 0 && r > 2 && r < ROWS - 1) {
            const lc = lightCols[(r + c) % 3]
            const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), Models.std(lc, { emissive: lc, emissiveIntensity: 1.4 }))
            bulb.position.set(x, 1.15, z + CELL * 0.52)
            maze.add(bulb)
          }
        } else if (ch === '2') {
          const water = new THREE.Mesh(new THREE.PlaneGeometry(CELL, CELL), mRiver)
          water.rotation.x = -Math.PI / 2
          water.position.set(x, 0.03, z)
          maze.add(water)
        } else if (ch === '3') {
          const br = new THREE.Mesh(new THREE.BoxGeometry(CELL, 0.24, CELL), mBridge)
          br.position.set(x, 0.12, z); br.receiveShadow = true
          maze.add(br)
          for (const s of [-1, 1]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(CELL, 0.35, 0.14), mRail)
            rail.position.set(x, 0.36, z + s * (CELL * 0.45))
            maze.add(rail)
          }
        }
      }
    }
    scene.add(maze)
    Gfx.bake(maze)

    // Skyline 3D de Chicago ao norte do labirinto
    buildChicagoSkyline()

    // Postes vitorianos com luz quente
    const lampSpots = [[4, 4], [13.5, 8], [16.5, 8], [26, 4], [21.5, 12], [6.5, 12.5]]
    const mPost = Models.std(0x232538, { roughness: 0.5, metalness: 0.4 })
    const mLamp = Models.std(0xffe082, { emissive: 0xffd266, emissiveIntensity: 1.6 })
    lampSpots.forEach(([c, r], idx) => {
      const lx = cellX(c), lz = cellZ(r)
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.6, 8), mPost)
      post.position.set(lx, 1.3, lz); scene.add(post)
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mLamp)
      globe.position.set(lx, 2.7, lz); scene.add(globe)
      if (idx < 4) {
        const pl = new THREE.PointLight(idx % 2 === 0 ? 0xff9ec4 : 0xffd782, 1.35, 12)
        pl.position.set(lx, 2.8, lz); scene.add(pl)
      }
    })

    // The Bean (Cloud Gate) cromado
    const bean = Models.createTheBean()
    bean.position.set(BEAN_POS.x, 0, BEAN_POS.z)
    scene.add(bean)

    // Árvore de Natal do Millennium Park
    treeMesh = Models.createPineTree({ scale: 1.25, bigChristmasTree: true })
    treeMesh.position.set(TREE_POS.x, 0, TREE_POS.z)
    scene.add(treeMesh)
    treeLight = new THREE.PointLight(0xffd45e, 0.6, 16)
    treeLight.position.set(TREE_POS.x, 3.2, TREE_POS.z)
    scene.add(treeLight)
    syncTreeVisuals()

    // Enfeites 3D grandes e reconhecíveis com plaquinha (Estrela, Sino, Laço)
    ornMeshes = ornaments.map(o => {
      const m = Models.createOrnament3D(o.kind, o.label)
      m.position.set(o.x, 1.05, o.z)
      m.visible = !o.found
      scene.add(m)
      return m
    })

    // Balas embrulhadas 3D maiores
    candyMeshes = candies.map(c => {
      const m = Models.createCandy3D()
      m.scale.setScalar(1.35)
      m.position.set(c.x, 0.72, c.z)
      m.visible = !c.found
      scene.add(m)
      return m
    })

    // Personagens de The Walking Dead (Rick, Michonne, Glenn, Daryl)
    npcMeshes = npcs.map(n => {
      const m = Models.createTWDChar(n.id, n.name)
      m.position.set(n.x, 0, n.z)
      scene.add(m)
      return m
    })

    const markTex = Tex.make(128, 128, ctx => {
      ctx.fillStyle = '#ff4d8d'
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 9
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(64, 112)
      ctx.bezierCurveTo(-18, 56, 20, -6, 64, 36)
      ctx.bezierCurveTo(108, -6, 146, 56, 64, 112)
      ctx.fill()
      ctx.stroke()
    })
    npcMarks = npcs.map(() => {
      const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex, transparent: true, depthTest: false, depthWrite: false, fog: false }))
      mark.renderOrder = 10
      scene.add(mark)
      return mark
    })

    // Snorlax de Papai Noel
    snorlax = Models.createCapivara({ santa: true })
    snorlax.position.set(px, 0, pz)
    snorlax.scale.setScalar(0.86)
    scene.add(snorlax)

    particles = new ParticleSystem(scene, 500)
    particles.setScale(Gfx.pxPerUnit(camera))
    snow = new Snow(scene, { count: 480, box: [46, 18, 36], fall: 1.5, wind: 0.45, size: 0.11 })
  }

  function buildChicagoSkyline() {
    const zLine = cellZ(0.2) - 4.2
    const specs = [
      { x: -16, w: 3.4, h: 9,  seed: 1 },
      { x: -11, w: 4.0, h: 12, seed: 2 },
      { x: -5,  w: 4.6, h: 17, seed: 3, willis: true },   // Willis Tower
      { x: 1,   w: 3.6, h: 10, seed: 4 },
      { x: 7,   w: 4.0, h: 14, seed: 5, hancock: true },  // John Hancock
      { x: 13,  w: 4.2, h: 11, seed: 6 },
      { x: 19,  w: 3.6, h: 9,  seed: 7 }
    ]
    specs.forEach(b => {
      const mat = new THREE.MeshStandardMaterial({ map: Tex.facade(b.seed), roughness: 0.7, emissive: 0x222645, emissiveIntensity: 0.4 })
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, 3.2), mat)
      mesh.position.set(b.x, b.h / 2, zLine)
      scene.add(mesh)
      if (b.willis || b.hancock) {
        const mAnt = Models.std(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.6 })
        for (const s of [-1, 1]) {
          const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 6), mAnt)
          ant.position.set(b.x + s * 0.9, b.h + 1.6, zLine)
          scene.add(ant)
        }
      }
    })

    // Letreiro neon rosa "ANGEL" (referência Victoria's Secret) no skyline de Chicago
    const angelLb = Tex.label('★ ANGEL ★', { size: 42, color: '#ff9ec8', stroke: 'rgba(194, 24, 91, 0.95)' })
    const angelSign = new THREE.Sprite(new THREE.SpriteMaterial({ map: angelLb.tex, transparent: true, depthWrite: false }))
    angelSign.scale.set(1.5 * angelLb.aspect, 1.5, 1)
    angelSign.position.set(1, 11.4, zLine + 1.8)
    scene.add(angelSign)

    // Roda-Gigante do Navy Pier (direita do skyline)
    ferrisWheel = new THREE.Group()
    ferrisWheel.position.set(25, 7.2, zLine + 1.2)
    const rim = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.14, 10, 28), Models.std(0xffd45e, { emissive: 0xffc400, emissiveIntensity: 0.9 }))
    ferrisWheel.add(rim)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.08, 0.08), Models.std(0xffe599))
      spoke.rotation.z = a
      ferrisWheel.add(spoke)
      const pod = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), Models.std(i % 2 ? 0xff6fa5 : 0x7ce8ff, { emissive: i % 2 ? 0xff6fa5 : 0x7ce8ff, emissiveIntensity: 1.2 }))
      pod.position.set(Math.cos(a) * 4.2, Math.sin(a) * 4.2, 0)
      ferrisWheel.add(pod)
    }
    scene.add(ferrisWheel)

    // Trem elevado ("L" Train) cruzando o horizonte
    const rail = new THREE.Mesh(new THREE.BoxGeometry(74, 0.25, 0.6), Models.std(0x1f2544))
    rail.position.set(0, 3.4, zLine + 2.8)
    scene.add(rail)

    trainGroup = new THREE.Group()
    trainGroup.position.set(-34, 4.05, zLine + 2.8)
    const mCar = Models.std(0xe8457f, { roughness: 0.4, emissive: 0x880e4f, emissiveIntensity: 0.3 })
    const mWin = Models.std(0xffe082, { emissive: 0xffd266, emissiveIntensity: 1.4 })
    for (let i = 0; i < 3; i++) {
      const car = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 0.95), mCar)
      car.position.x = i * 3.6
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.36, 1.0), mWin)
      win.position.set(i * 3.6, 0.12, 0)
      trainGroup.add(car, win)
    }
    scene.add(trainGroup)
  }

  function canMove(nx, nz) {
    const r = 0.58
    for (const [ox, oz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
      if (isSolid(tileAt(worldToCol(nx + ox), worldToRow(nz + oz)))) return false
    }
    if (Math.hypot(nx - TREE_POS.x, nz - TREE_POS.z) < 1.45) return false
    return true
  }

  function triggerEmote(n) {
    const icons = { 1: '💗', 2: '🎵', 3: '⭐' }
    if (!icons[n]) return
    emote = { icon: icons[n], timer: 2.0 }
    Sound.sfx('emote')
    particles.burst({ x: px, y: 2.0, z: pz, count: 10, type: n === 3 ? 'star' : 'heart', colors: ['#ff8fb1', '#ffd45e'] })
  }

  function interact() {
    if (introNotice) { introNotice = false; Sound.sfx('ui'); return }
    if (lightingAnim) return

    // 1. Voltar pro trenó (opcional)
    if (Math.hypot(px - SLED_POS.x, pz - SLED_POS.z) < 2.8) {
      Sound.sfx('ui')
      Scenes.go('sled', {}, { color: '#101838' })
      return
    }

    // 2. Falar com personagens de TWD (Rick, Michonne, Glenn)
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i]
      if (Math.hypot(px - n.x, pz - n.z) < 3.2) {
        const was = n.talked
        n.talked = true
        Store.data.phase2.npcs[i] = true
        Store.save()
        dialog = { speaker: n.name, text: n.line, timer: 4.2 }
        Sound.sfx('coin')
        particles.burst({ x: n.x, y: 1.6, z: n.z, count: 10, type: 'heart', colors: ['#ff8fb1', '#ffd45e'] })
        if (!was && npcs.every(p => p.talked)) UI.toast(Copy.village.alliesDone, '#e8457f', 2.6)
        syncTreeVisuals()
        return
      }
    }

    // 3. Árvore de Natal do Millennium Park
    if (Math.hypot(px - TREE_POS.x, pz - TREE_POS.z) < 4.0) {
      if (missionCount() >= 3) {
        dialog = null
        lightingAnim = { t: 0 }
        lightingStep = 0
        Sound.sfx('ui')
      } else {
        dialog = { speaker: 'Árvore de Natal', text: Copy.village.treeLocked(3 - missionCount()), timer: 3.0 }
      }
    }
  }

  function drawAllyArrows(ctx) {
    const point = new THREE.Vector3()
    npcs.forEach(n => {
      if (n.talked) return
      point.set(n.x, 2.0, n.z).project(camera)
      if (Math.abs(point.x) < 0.95 && Math.abs(point.y) < 0.9) return
      const dx = point.x * CFG.W / 2, dy = -point.y * CFG.H / 2
      const k = Math.min((CFG.W / 2 - 54) / (Math.abs(dx) || 1), (CFG.H / 2 - 150) / (Math.abs(dy) || 1))
      const x = CFG.W / 2 + dx * k, y = CFG.H / 2 + dy * k
      const angle = Math.atan2(dy, dx)
      ctx.save()
      ctx.translate(x, y)
      ctx.fillStyle = '#ff4d8d'
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(0, 0, 18, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.rotate(angle)
      ctx.beginPath()
      ctx.moveTo(32, 0)
      ctx.lineTo(21, -9)
      ctx.lineTo(21, 9)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()
      ctx.save()
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = `700 17px ${CFG.FONT_DISPLAY}`
      ctx.fillStyle = '#ffffff'
      ctx.fillText(n.name.charAt(0), x, y + 1)
      ctx.restore()
    })
  }

  function update(dt) {
    t += dt
    ferrisWheel.rotation.z = t * 0.35
    trainGroup.position.x = ((t * 5.2) % 74) - 37
    snow.update(t, new THREE.Vector3(px, 6, pz), Gfx.pxPerUnit(camera))
    particles.update(dt)

    if (Input.hit('mute')) { Sound.unlock(); Sound.toggleMute() }
    if (Input.hit('e1')) triggerEmote(1)
    if (Input.hit('e2')) triggerEmote(2)
    if (Input.hit('e3')) triggerEmote(3)
    if (Input.hit('action')) interact()

    if (introNotice) return

    if (dialog) { dialog.timer -= dt; if (dialog.timer <= 0) dialog = null }
    if (emote)  { emote.timer  -= dt; if (emote.timer  <= 0) emote  = null }

    // Animação cinematográfica da árvore acendendo de baixo para cima!
    if (lightingAnim) {
      lightingAnim.t += dt
      const lt = lightingAnim.t
      const bulbs = treeMesh.userData.lightMeshes
      const notes = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6']
      bulbs.forEach(b => {
        const onAt = b.userData.frac * 2.1
        b.material.emissiveIntensity = lt >= onAt ? 1.8 : 0.0
      })
      const targetStep = Math.min(notes.length, Math.floor(lt / 0.36) + 1)
      if (targetStep > lightingStep) {
        lightingStep = targetStep
        Sound.sfx('note', { note: notes[lightingStep - 1] })
        particles.burst({ x: TREE_POS.x, y: 1.0 + lightingStep * 0.55, z: TREE_POS.z, count: 14, type: 'star', colors: ['#ffd45e', '#ffffff'] })
      }
      if (lt >= 2.2) {
        treeMesh.userData.starMesh.visible = true
        treeMesh.userData.starMesh.material.emissiveIntensity = 2.4
        treeMesh.userData.starMesh.rotation.y = t * 3.5
      }
      treeLight.intensity = Util.lerp(0.6, 3.8, Util.clamp(lt / 2.4, 0, 1))

      // Câmera dá zoom suave na árvore acendendo
      camera.position.x = Util.damp(camera.position.x, TREE_POS.x, 3, dt)
      camera.position.y = Util.damp(camera.position.y, 6.8, 3, dt)
      camera.position.z = Util.damp(camera.position.z, TREE_POS.z + 10.5, 3, dt)
      camera.lookAt(TREE_POS.x, 2.2, TREE_POS.z)

      if (lt >= 3.4) {
        lightingAnim = null
        Scenes.go('finale2', {}, { color: '#0d1438', dur: 0.45 })
      }
      return
    }

    // Movimento 4 direções da Snorlax no labirinto
    let ix = Input.axisX(), iz = Input.axisY()
    if (ix !== 0 && iz !== 0) { ix *= 0.7071; iz *= 0.7071 }
    const speed = 7.4
    if (ix !== 0 && canMove(px + ix * speed * dt, pz)) px += ix * speed * dt
    if (iz !== 0 && canMove(px, pz + iz * speed * dt)) pz += iz * speed * dt

    const moving = ix !== 0 || iz !== 0
    if (moving) facing = Math.atan2(ix, iz)
    snorlax.position.set(px, 0, pz)
    // Interpolação angular curta
    const diff = Math.atan2(Math.sin(facing - snorlax.rotation.y), Math.cos(facing - snorlax.rotation.y))
    snorlax.rotation.y += diff * Math.min(1, 12 * dt)
    Models.animateCapivara(snorlax, t, { speed: moving ? 6 : 0 })

    // Coletar enfeites perdidos
    ornaments.forEach((o, i) => {
      const m = ornMeshes[i]
      if (o.found) { m.visible = false; return }
      m.rotation.y = t * 2.2 + i
      m.position.y = 0.85 + Math.sin(t * 3 + i) * 0.14
      if (Math.hypot(px - o.x, pz - o.z) < 1.35) {
        o.found = true; m.visible = false
        Store.data.phase2.ornaments[i] = true
        Store.save()
        Sound.sfx('star')
        UI.toast(o.label, '#1f5a43', 2.2)
        particles.burst({ x: o.x, y: 1.0, z: o.z, count: 18, type: 'star', colors: ['#ffd45e', '#ff8fb1'] })
        if (ornaments.every(x => x.found)) UI.toast(Copy.village.ornamentsDone, '#e8457f', 2.6)
        syncTreeVisuals()
      }
    })

    // Coletar docinhos
    candies.forEach((c, i) => {
      const m = candyMeshes[i]
      if (c.found) { m.visible = false; return }
      m.position.y = 0.62 + Math.sin(t * 3.5 + i) * 0.1
      m.rotation.y = t * 1.8 + i
      if (Math.hypot(px - c.x, pz - c.z) < 1.2) {
        c.found = true; m.visible = false
        Store.data.phase2.candies[i] = true
        Store.save()
        Sound.sfx('candy')
        particles.burst({ x: c.x, y: 0.8, z: c.z, count: 8, type: 'heart', colors: ['#ff8fb1', '#ffffff'] })
        syncTreeVisuals()
      }
    })

    if (typeof Characters !== 'undefined') Characters.update(dt)

    // Animação sutil dos personagens de TWD
    npcMeshes.forEach((m, i) => {
      const n = npcs[i]
      const near = Math.hypot(px - n.x, pz - n.z) < 5
      const talking = !!dialog && dialog.speaker === n.name
      const mark = npcMarks[i]
      mark.visible = !n.talked
      mark.position.set(n.x, 3.5 + Math.sin(t * 4 + i) * 0.18, n.z)
      mark.scale.setScalar(0.95 + Math.sin(t * 6 + i) * 0.08)
      const yaw = near || talking ? Math.atan2(px - n.x, pz - n.z) : Math.sin(t * 0.8 + i) * 0.28
      const turn = Math.atan2(Math.sin(yaw - m.rotation.y), Math.cos(yaw - m.rotation.y))
      m.rotation.y += turn * Math.min(1, 6 * dt)
      m.position.y = talking ? Math.abs(Math.sin(t * 7)) * 0.16 : Math.sin(t * 2.2 + i) * 0.06
      m.rotation.z = talking ? Math.sin(t * 7) * 0.05 : Math.sin(t * 1.3 + i) * 0.025
      const squash = talking ? Math.sin(t * 14) * 0.05 : Math.sin(t * 2.4 + i) * 0.015
      m.scale.set(1 - squash * 0.5, 1 + squash, 1 - squash * 0.5)
    })

    // Câmera segue suavemente a Snorlax com ângulo alto e claro do labirinto
    const camTargetX = Util.clamp(px, -16, 16)
    const camTargetZ = Util.clamp(pz, -9, 11)
    camera.position.x = Util.damp(camera.position.x, camTargetX, 5.5, dt)
    camera.position.y = Util.damp(camera.position.y, 20.5, 4, dt)
    camera.position.z = Util.damp(camera.position.z, camTargetZ + 14.5, 5.5, dt)
    camera.lookAt(camera.position.x, 0.2, camera.position.z - 14.8)
  }

  function render() {
    Gfx.render(scene, camera, {
      bloom: { strength: 0.24, radius: 0.45, threshold: 0.9 },
      grade: { vignette: 0.52, sat: 1.14, contrast: 1.1, grain: 0.012, exposure: 0.84 }
    })
  }

  function click(x, y) {
    const p = { x, y }
    if (introNotice) { introNotice = false; Sound.sfx('ui'); return }
    if (UI.inBox(p, BTN_MENU)) { Sound.sfx('ui'); Scenes.go('title'); return }
    interact()
  }

  function ui(ctx) {
    // Checklist das 3 missões no canto superior esquerdo
    const mCount = missionCount()
    const ornC = ornaments.filter(o => o.found).length
    const npcC = npcs.filter(n => n.talked).length
    if (!introNotice && !lightingAnim) drawAllyArrows(ctx)
    const canC = candies.filter(c => c.found).length

    UI.pill(ctx, 16, 14, 370, 74, { r: 16, border: '#ff8fb1' })
    ctx.save()
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.font = `700 15px ${CFG.FONT_DISPLAY}`; ctx.fillStyle = '#c2185b'
    ctx.fillText(`Chicago (${mCount}/3)`, 30, 34)
    ctx.font = `700 13px ${CFG.FONT_TEXT}`
    const sledOk = Store.data.phase2.sledDone
    ctx.fillStyle = sledOk ? '#1f5a43' : '#665a70'
    ctx.fillText(`${sledOk ? '✔' : '○'} ${Copy.village.missions.sled}`, 30, 56)
    ctx.fillStyle = ornC === 3 ? '#1f5a43' : '#665a70'
    ctx.fillText(`${ornC === 3 ? '✔' : '○'} ${Copy.village.missions.ornaments} ${ornC}/3`, 112, 56)
    ctx.fillStyle = npcC === npcs.length ? '#1f5a43' : '#665a70'
    ctx.fillText(`${npcC === npcs.length ? '✔' : '○'} ${Copy.village.missions.allies} ${npcC}/${npcs.length}`, 238, 56)
    ctx.font = `600 11px ${CFG.FONT_TEXT}`; ctx.fillStyle = '#8b4a6b'
    ctx.fillText(`Doces ${canC}/6   ·   1 2 3 emotes`, 30, 76)
    ctx.restore()

    // Botão voltar ao início
    UI.button(ctx, BTN_MENU, { primary: false, size: 15 })

    // Dica contextual na parte inferior quando perto de algo interativo
    if (!introNotice && !dialog && !lightingAnim) {
      let prompt = ''
      if (Math.hypot(px - SLED_POS.x, pz - SLED_POS.z) < 2.8) prompt = 'Espaço: dirigir o Mobi Dick de novo'
      else if (npcs.some(n => Math.hypot(px - n.x, pz - n.z) < 3.2)) prompt = 'Espaço: conversar'
      else if (Math.hypot(px - TREE_POS.x, pz - TREE_POS.z) < 4.0) prompt = mCount >= 3 ? 'Espaço: acender a árvore de Natal' : Copy.village.treeLocked(3 - mCount)
      if (prompt) {
        ctx.save()
        ctx.font = `700 15px ${CFG.FONT_TEXT}`
        const w = ctx.measureText(prompt).width + 36
        UI.pill(ctx, CFG.W / 2 - w / 2, CFG.H - 64, w, 38, { bg: 'rgba(31, 90, 67, 0.94)', border: '#ffd45e', r: 19 })
        ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.fillText(prompt, CFG.W / 2, CFG.H - 45)
        ctx.restore()
      }
    }

    // Emote ativo no canto superior central
    if (emote) {
      UI.pill(ctx, CFG.W / 2 - 36, 18, 72, 46, { r: 22, border: '#e8457f' })
      ctx.save()
      ctx.font = '24px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(emote.icon, CFG.W / 2, 42)
      ctx.restore()
    }

    // Balão de diálogo com largura dinâmica (nunca corta texto)
    if (dialog) {
      ctx.save()
      ctx.font = `600 16px ${CFG.FONT_TEXT}`
      const dlgW = Math.min(CFG.W - 80, Math.max(540, ctx.measureText(dialog.text).width + 72))
      const dlgX = CFG.W / 2 - dlgW / 2
      UI.pill(ctx, dlgX, CFG.H - 114, dlgW, 84, { bg: 'rgba(255, 252, 254, 0.96)', border: '#1f5a43', borderWidth: 2.5, r: 20 })
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.font = `700 15px ${CFG.FONT_DISPLAY}`; ctx.fillStyle = '#1f5a43'
      ctx.fillText(dialog.speaker, dlgX + 26, CFG.H - 86)
      ctx.font = `600 16px ${CFG.FONT_TEXT}`; ctx.fillStyle = '#2a1a33'
      ctx.fillText(dialog.text, dlgX + 26, CFG.H - 56)
      ctx.restore()
    }

    // Card inicial centralizado do Pitorro Harry ao chegar em Chicago
    if (introNotice) {
      ctx.fillStyle = 'rgba(10, 16, 42, 0.68)'; ctx.fillRect(0, 0, CFG.W, CFG.H)
      const bw = 600, bh = 270, bx = CFG.W / 2 - bw / 2, by = CFG.H / 2 - bh / 2
      UI.pill(ctx, bx, by, bw, bh, { bg: '#fffdf9', border: '#ffd45e', borderWidth: 3, r: 24 })
      ctx.save()
      // Foto do Pitorro Harry no topo do card
      const img = Tex.photos[0]
      if (img) {
        ctx.save()
        ctx.beginPath(); ctx.arc(CFG.W / 2, by + 56, 36, 0, Math.PI * 2); ctx.clip()
        ctx.drawImage(img, CFG.W / 2 - 36, by + 20, 72, 72)
        ctx.restore()
        ctx.strokeStyle = '#ffd45e'; ctx.lineWidth = 3
        ctx.beginPath(); ctx.arc(CFG.W / 2, by + 56, 36, 0, Math.PI * 2); ctx.stroke()
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = `700 20px ${CFG.FONT_DISPLAY}`; ctx.fillStyle = '#1f5a43'
      ctx.fillText(Copy.village.introName, CFG.W / 2, by + 114)
      ctx.font = `600 17px ${CFG.FONT_TEXT}`; ctx.fillStyle = '#2a1a33'
      UI.drawWrapped(ctx, Copy.village.intro, CFG.W / 2, by + 150, bw - 80, 26)
      ctx.restore()
      UI.button(ctx, BTN_INTRO, { bg: '#e8457f', fg: '#ffffff', size: 17 })
    }
  }

  return { enter, update, render, ui, click }
})())
