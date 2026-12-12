// src/scenes/platformer.js — Fase 1 em 3D (2.5D): plataformas, 10 zumbis 3D e 5 pitorros especiais

Scenes.register('platformer', (() => {
  const WORLD_W = 5500
  const GRAVITY = 1800
  const ACCEL   = 4200
  const FRIC    = 0.87
  const AIR_RES = 0.94
  const MAX_VX  = 460
  const JUMP_VY = -640
  const COYOTE  = 0.11
  const JBUF    = 0.11
  const CHECKPOINTS = [1800, 3600]

  let scene, camera, particles
  let playerMesh, sunLight
  let platMeshes = [], enemyMeshes = [], colMeshes = [], cpMeshes = []
  let platforms = [], enemies = [], collectables = [], activatedCP = new Set()

  let player = null, lastCP = { x: 80, y: 580 }
  let camX = 0, t = 0, shakeT = 0, shakeP = 0
  let specialCount = 0, normalCount = 0
  let paused = false, gameOver = false
  let collectCard = null // { name, lyric, track, photo, idx, isLiam, timer }
  let pitorroTip = null  // { text, timer } — Pitorro aparece como guia dando dicas!
  let jumpWasHeld = false

  const BTN_MUTE = { x: CFG.W - 96, y: 16, w: 36, h: 36, label: '' }
  const BTN_FULL = { x: CFG.W - 52, y: 16, w: 36, h: 36, label: '' }
  const BTN_RETRY = { x: CFG.W / 2 - 115, y: 404, w: 230, h: 50, label: Copy.platformer.gameOver.button }
  const BTN_RESUME = { x: CFG.W / 2 - 110, y: 318, w: 220, h: 46, label: Copy.platformer.pause.resume }
  const BTN_MENU   = { x: CFG.W / 2 - 110, y: 378, w: 220, h: 46, label: Copy.platformer.pause.menu }

  function buildData() {
    platforms = [
      { x: 0, y: 660, w: 5500, h: 60, color: 0xff8fa8, ground: true },
      // Zona 1
      { x: 160,  y: 580, w: 140, h: 20, color: 0xffb6c1 },
      { x: 320,  y: 530, w: 120, h: 20, color: 0xc9b1e8 },
      { x: 480,  y: 570, w: 150, h: 20, color: 0xb5ead7 },
      { x: 660,  y: 500, w: 130, h: 20, color: 0xffb6c1 },
      { x: 820,  y: 545, w: 140, h: 20, color: 0xc9b1e8 },
      { x: 980,  y: 480, w: 120, h: 20, color: 0xb5ead7 },
      // Zona 2
      { x: 1100, y: 530, w: 150, h: 20, color: 0xffb6c1 },
      { x: 1270, y: 460, w: 140, h: 20, color: 0xc9b1e8 },
      { x: 1430, y: 510, w: 130, h: 20, color: 0xb5ead7 },
      { x: 1600, y: 440, w: 150, h: 20, color: 0xffb6c1 },
      { x: 1770, y: 490, w: 120, h: 20, color: 0xc9b1e8, baseX: 1770, moveRange: 55, moveSpeed: 1.4, phase: 0, dx: 0 },
      { x: 1930, y: 420, w: 140, h: 20, color: 0xb5ead7 },
      { x: 2080, y: 470, w: 130, h: 20, color: 0xffb6c1 },
      // Zona 3
      { x: 2200, y: 510, w: 140, h: 20, color: 0xc9b1e8 },
      { x: 2370, y: 440, w: 150, h: 20, color: 0xb5ead7 },
      { x: 2540, y: 490, w: 120, h: 20, color: 0xff5c93, bounce: true, bounceAnim: 0 },
      { x: 2700, y: 400, w: 140, h: 20, color: 0xc9b1e8 },
      { x: 2870, y: 450, w: 130, h: 20, color: 0xb5ead7 },
      { x: 3030, y: 380, w: 150, h: 20, color: 0xffb6c1 },
      { x: 3190, y: 430, w: 120, h: 20, color: 0xc9b1e8 },
      // Zona 4
      { x: 3320, y: 470, w: 140, h: 20, color: 0xb5ead7 },
      { x: 3480, y: 400, w: 130, h: 20, color: 0xffb6c1, baseX: 3480, moveRange: 60, moveSpeed: 1.5, phase: 1.2, dx: 0 },
      { x: 3640, y: 450, w: 150, h: 20, color: 0xc9b1e8 },
      { x: 3810, y: 370, w: 140, h: 20, color: 0xb5ead7 },
      { x: 3970, y: 420, w: 120, h: 20, color: 0xffb6c1 },
      { x: 4130, y: 350, w: 140, h: 20, color: 0xc9b1e8 },
      { x: 4290, y: 400, w: 130, h: 20, color: 0xb5ead7 },
      // Zona 5
      { x: 4420, y: 440, w: 140, h: 20, color: 0xffb6c1 },
      { x: 4580, y: 370, w: 130, h: 20, color: 0xc9b1e8 },
      { x: 4740, y: 410, w: 150, h: 20, color: 0xff5c93, bounce: true, bounceAnim: 0 },
      { x: 4900, y: 340, w: 140, h: 20, color: 0xffb6c1 },
      { x: 5060, y: 380, w: 120, h: 20, color: 0xc9b1e8 },
      { x: 5200, y: 300, w: 140, h: 20, color: 0xb5ead7 },
      { x: 5360, y: 260, w: 110, h: 20, color: 0xffd45e }
    ]

    // 10 zumbis — todos em cima das plataformas
    enemies = [
      { x: 360,  y: 498, w: 32, h: 32, vx:  70, l: 326,  r: 402,  alive: true, squash: 0 },
      { x: 1155, y: 498, w: 32, h: 32, vx: -75, l: 1108, r: 1210, alive: true, squash: 0 },
      { x: 1655, y: 408, w: 32, h: 32, vx:  75, l: 1608, r: 1710, alive: true, squash: 0 },
      { x: 2125, y: 438, w: 32, h: 32, vx: -70, l: 2088, r: 2170, alive: true, squash: 0 },
      { x: 2425, y: 408, w: 32, h: 32, vx:  75, l: 2378, r: 2480, alive: true, squash: 0 },
      { x: 2750, y: 368, w: 32, h: 32, vx: -75, l: 2708, r: 2800, alive: true, squash: 0 },
      { x: 3085, y: 348, w: 32, h: 32, vx:  75, l: 3038, r: 3140, alive: true, squash: 0 },
      { x: 3860, y: 338, w: 32, h: 32, vx: -75, l: 3818, r: 3910, alive: true, squash: 0 },
      { x: 4470, y: 408, w: 32, h: 32, vx:  75, l: 4428, r: 4520, alive: true, squash: 0 },
      { x: 4950, y: 308, w: 32, h: 32, vx: -75, l: 4908, r: 5000, alive: true, squash: 0 }
    ]

    const sp = Copy.platformer.specials
    collectables = [
      // 15 pitorros normais bem espaçados
      { x: 230,  y: 540, special: false }, { x: 725,  y: 460, special: false },
      { x: 890,  y: 505, special: false }, { x: 1040, y: 440, special: false },
      { x: 1340, y: 420, special: false }, { x: 1830, y: 450, special: false },
      { x: 2000, y: 380, special: false }, { x: 2270, y: 470, special: false },
      { x: 2935, y: 410, special: false }, { x: 3250, y: 390, special: false },
      { x: 3545, y: 360, special: false }, { x: 3715, y: 410, special: false },
      { x: 4200, y: 310, special: false }, { x: 4645, y: 330, special: false },
      { x: 5120, y: 340, special: false },
      // 5 pitorros especiais (1D)
      { x: 555,  y: 530, special: true, idx: 0, ...sp[0] },
      { x: 1495, y: 470, special: true, idx: 1, ...sp[1] },
      { x: 2600, y: 450, special: true, idx: 2, ...sp[2] },
      { x: 3880, y: 330, special: true, idx: 3, ...sp[3] },
      { x: 5415, y: 215, special: true, idx: 4, isLiam: true, ...sp[4] }
    ].map((c, i) => ({ ...c, collected: false, photo: i % 3 }))
  }

  function enter() {
    buildData()
    t = 0; shakeT = 0; shakeP = 0
    specialCount = 0; normalCount = 0
    paused = false; gameOver = false; collectCard = null; jumpWasHeld = false
    pitorroTip = { text: Copy.platformer.pitorroIntro, timer: 5.5 }
    activatedCP = new Set()
    lastCP = { x: 80, y: 580 }
    player = {
      x: 80, y: 580, w: 48, h: 56, vx: 0, vy: 0,
      onGround: false, facing: 1, inv: 0, coyote: 0, jbuf: 0,
      hp: 3, sqX: 1, sqY: 1, stand: null
    }
    camX = 0
    UI.clearToasts()
    Sound.music('play')

    // Controles touch (só aparecem em celular/tablet)
    Input.setTouchLayout([
      { act: 'left',  label: '◀', x: 26, y: CFG.H - 96, w: 68, h: 68 },
      { act: 'right', label: '▶', x: 110, y: CFG.H - 96, w: 68, h: 68 },
      { act: 'jump',  label: '▲', x: CFG.W - 104, y: CFG.H - 96, w: 76, h: 76 }
    ])

    Characters.clearMixers()
    scene = new THREE.Scene()
    scene.background = Tex.sky([[0, '#ffb8d4'], [0.45, '#f6c8ec'], [0.85, '#ffe0ec'], [1, '#ffeef5']])
    scene.fog = new THREE.Fog('#f4d2e8', 58, 135)

    camera = new THREE.PerspectiveCamera(42, CFG.W / CFG.H, 0.1, 160)
    camera.position.set(16, 8.8, 22)

    // Iluminação neutra-equilibrada para preservar nitidez e cores naturais dos personagens
    scene.add(new THREE.HemisphereLight(0xf6f6fa, 0x8b7e96, 0.92))
    sunLight = new THREE.DirectionalLight(0xfff7ec, 1.15)
    sunLight.castShadow = true
    sunLight.shadow.mapSize.set(1024, 1024)
    sunLight.shadow.camera.near = 2; sunLight.shadow.camera.far = 50
    sunLight.shadow.camera.left = -22; sunLight.shadow.camera.right = 22
    sunLight.shadow.camera.top = 18; sunLight.shadow.camera.bottom = -10
    scene.add(sunLight)
    scene.add(sunLight.target)

    // Fundo 3D: colinas, árvores pastel e nuvens fofas no céu ao longo da fase
    const rnd = Util.rng(42)
    const hillMat1 = Models.std(0xe8a8ce, { roughness: 0.92 })
    const hillMat2 = Models.std(0xf4bfe0, { roughness: 0.92 })
    for (let hx = 0; hx < 155; hx += 16) {
      const h1 = new THREE.Mesh(new THREE.SphereGeometry(9 + rnd() * 5, 18, 12), hillMat1)
      h1.position.set(hx, -4.5, -14 - rnd() * 6)
      scene.add(h1)
      const h2 = new THREE.Mesh(new THREE.SphereGeometry(7 + rnd() * 4, 16, 12), hillMat2)
      h2.position.set(hx + 7, -3.5, -8 - rnd() * 3)
      scene.add(h2)
    }
    const mCloud = Models.std(0xffffff, { roughness: 0.95 })
    for (let cx = 2; cx < 146; cx += 11) {
      const cg = new THREE.Group()
      for (const [ox, oy, r] of [[0, 0, 0.85], [-0.7, -0.1, 0.6], [0.7, -0.08, 0.62]]) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mCloud)
        b.position.set(ox, oy, 0); cg.add(b)
      }
      cg.position.set(cx, 12.2 + rnd() * 4.2, -9 - rnd() * 8)
      cg.scale.setScalar(0.85 + rnd() * 0.55)
      scene.add(cg)
    }
    const trunkMat = Models.std(0xc88eb2, { roughness: 0.85 })
    const crownMat = Models.std(0xffc0d8, { roughness: 0.78 })
    for (let tx = 4; tx < 142; tx += 9) {
      const g = new THREE.Group()
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.8, 8), trunkMat)
      tr.position.y = 0.9
      const cr = new THREE.Mesh(new THREE.SphereGeometry(1.1 + rnd() * 0.4, 12, 10), crownMat)
      cr.position.y = 2.3
      g.add(tr, cr)
      g.position.set(tx, 1.5, -4.2 - rnd() * 2.5)
      scene.add(g)
    }

    // Plataformas 3D estilo Mario 3D World (base + camada superior clara + mola nos trampolins)
    const mTopCream = Models.std(0xfff6fa, { roughness: 0.5 })
    const mSpring   = Models.std(0xffd45e, { roughness: 0.25, metalness: 0.6, emissive: 0xffb300, emissiveIntensity: 0.45 })
    platMeshes = platforms.map(p => {
      const g = new THREE.Group()
      const w = Util.px2u(p.w), h = Util.px2u(p.h), d = p.ground ? 6.0 : 2.15
      const mat = Models.std(p.color, {
        roughness: p.bounce ? 0.32 : 0.55,
        emissive: p.bounce ? 0xe8457f : 0x000000,
        emissiveIntensity: p.bounce ? 0.28 : 0
      })
      const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
      base.receiveShadow = true
      base.castShadow = !p.ground
      g.add(base)

      if (!p.ground) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08), p.bounce ? mSpring : mTopCream)
        cap.position.y = h / 2 + 0.04
        cap.receiveShadow = true
        g.add(cap)
        if (p.bounce) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 8, 18), mSpring)
          ring.rotation.x = Math.PI / 2
          ring.position.y = h / 2 + 0.16
          g.add(ring)
        }
      }

      g.position.set(Util.px2u(p.x + p.w / 2), Util.py2u(p.y + p.h / 2), 0)
      scene.add(g)
      return g
    })

    // Arco dourado iluminado no pedestal final (Liam Payne em x = 5360)
    const altarGroup = new THREE.Group()
    const mAltar = Models.std(0xffd45e, { roughness: 0.22, metalness: 0.72, emissive: 0xffb300, emissiveIntensity: 0.4 })
    for (const s of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.2, 12), mAltar)
      col.position.set(s * 1.35, 1.6, -0.45)
      altarGroup.add(col)
    }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.14, 10, 24, Math.PI), mAltar)
    arch.position.set(0, 3.2, -0.45)
    altarGroup.add(arch)
    const altarLight = new THREE.PointLight(0xffd45e, 2.2, 12)
    altarLight.position.set(0, 2.5, 0.6)
    altarGroup.add(altarLight)
    altarGroup.position.set(Util.px2u(5415), Util.py2u(260), 0)
    scene.add(altarGroup)

    // Checkpoints 3D
    cpMeshes = CHECKPOINTS.map(cpX => {
      const g = new THREE.Group()
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 8), Models.std(0xffffff))
      pole.position.y = 1.4
      const flagMat = Models.std(0xc8a4ba, { emissive: 0x000000, emissiveIntensity: 0 })
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.08), flagMat)
      flag.position.set(0.45, 2.4, 0)
      g.add(pole, flag)
      g.position.set(Util.px2u(cpX), Util.py2u(660), -0.9)
      g.userData = { flagMat }
      scene.add(g)
      return g
    })

    // Zumbis 3D
    enemyMeshes = enemies.map((e, i) => {
      const m = NPCs.createZombie(i)
      m.scale.setScalar(1.2)
      m.position.set(Util.px2u(e.x + e.w / 2), Util.py2u(e.y + e.h), 0)
      scene.add(m)
      return m
    })

    // 5 membros do 1D em 3D para resgatar + 15 maquiagens 3D
    colMeshes = collectables.map((c, i) => {
      const m = c.special
        ? NPCs.createMember(c.idx, c.name)
        : Models.createMakeup(i)
      const baseY = c.special ? Util.py2u(c.y + 38) : Util.py2u(c.y)
      m.position.set(Util.px2u(c.x), baseY, 0)
      m.userData.baseY = baseY
      if (c.special) m.scale.setScalar(1.2)
      scene.add(m)
      return m
    })

    // Jogadora (Snorlax 3D)
    playerMesh = Models.createCapivara({ santa: false })
    playerMesh.position.set(Util.px2u(player.x + player.w / 2), Util.py2u(player.y + player.h), 0)
    scene.add(playerMesh)

    particles = new ParticleSystem(scene, 500)
    particles.setScale(Gfx.pxPerUnit(camera))
  }

  function respawn(fullHeal) {
    player.x = lastCP.x; player.y = lastCP.y
    player.vx = 0; player.vy = 0
    player.hp = fullHeal ? 3 : Math.max(1, player.hp)
    player.inv = 1.5; player.stand = null
    gameOver = false
    particles.burst({
      x: Util.px2u(player.x + 24), y: Util.py2u(player.y + 28), z: 0,
      count: 14, type: 'heart', colors: ['#ff8fb1', '#ffd45e']
    })
  }

  function resolveX() {
    for (const p of platforms) {
      if (!Util.aabb(player, p)) continue
      if (player.x + player.w / 2 < p.x + p.w / 2) player.x = p.x - player.w
      else player.x = p.x + p.w
      player.vx = 0
    }
  }

  function resolveY() {
    for (const p of platforms) {
      if (!Util.aabb(player, p)) continue
      const overTop = (player.y + player.h) - p.y
      const overBot = (p.y + p.h) - player.y
      if (overTop <= overBot && player.vy >= 0) {
        player.y = p.y - player.h
        if (p.bounce) {
          player.vy = -850; player.onGround = false; player.stand = null
          player.sqX = 0.78; player.sqY = 1.26; p.bounceAnim = 0.25
          Sound.sfx('bounce')
          particles.burst({ x: Util.px2u(player.x + 24), y: Util.py2u(p.y), count: 10, type: 'star', colors: ['#ffd45e', '#ff8fb1'] })
        } else {
          player.vy = 0; player.onGround = true; player.stand = p; player.coyote = COYOTE
        }
      } else if (overBot < overTop && player.vy < 0) {
        player.y = p.y + p.h; player.vy = 0
      }
    }
  }

  function update(dt) {
    t += dt
    if (shakeT > 0) { shakeT = Math.max(0, shakeT - dt); if (!shakeT) shakeP = 0 }

    if (Input.hit('mute')) { Sound.unlock(); Sound.toggleMute() }
    if (Input.hit('full')) {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {})
      else document.exitFullscreen?.().catch(() => {})
    }

    if (gameOver) {
      if (Input.hit('action')) respawn(true)
      Characters.update(dt)
    particles.update(dt)
      return
    }

    if (collectCard) {
      collectCard.timer += dt
      if (collectCard.timer >= 3.2 || Input.hit('action') || Input.hit('pause')) {
        collectCard = null
      }
      Characters.update(dt)
    particles.update(dt)
      return
    }

    if (Input.hit('pause')) { paused = !paused; Sound.sfx('ui'); return }
    if (paused) return
    if (pitorroTip) { pitorroTip.timer -= dt; if (pitorroTip.timer <= 0) pitorroTip = null }

    // Plataformas móveis e animação de trampolim
    platforms.forEach((p, i) => {
      if (p.moveRange) {
        const prev = p.x
        p.phase += p.moveSpeed * dt
        p.x = p.baseX + Math.sin(p.phase) * p.moveRange
        p.dx = p.x - prev
      } else p.dx = 0
      if (p.bounceAnim > 0) p.bounceAnim = Math.max(0, p.bounceAnim - dt)
      const bo = p.bounceAnim ? Math.sin((p.bounceAnim / 0.25) * Math.PI) * 0.16 : 0
      platMeshes[i].position.x = Util.px2u(p.x + p.w / 2)
      platMeshes[i].position.y = Util.py2u(p.y + p.h / 2) - bo
    })

    // Física da Snorlax
    player.inv = Math.max(0, player.inv - dt)
    player.coyote = Math.max(0, player.coyote - dt)
    player.jbuf = Math.max(0, player.jbuf - dt)
    player.sqX = Util.damp(player.sqX, 1, 14, dt)
    player.sqY = Util.damp(player.sqY, 1, 14, dt)

    const jHeld = Input.held('jump')
    if (jHeld && !jumpWasHeld) player.jbuf = JBUF
    if (!jHeld && jumpWasHeld && player.vy < -220) player.vy *= 0.55
    jumpWasHeld = jHeld

    const prevGround = player.onGround, prevVy = player.vy
    const ax = Input.axisX()
    if (ax !== 0) { player.vx += ax * ACCEL * dt; player.facing = ax > 0 ? 1 : -1 }
    player.vx = Util.clamp(player.vx, -MAX_VX, MAX_VX)
    player.vx *= Math.pow(player.onGround ? FRIC : AIR_RES, dt * 60)
    if (player.onGround && player.stand && player.stand.dx) player.x += player.stand.dx

    if (player.jbuf > 0 && (player.onGround || player.coyote > 0)) {
      player.vy = JUMP_VY; player.jbuf = 0; player.coyote = 0; player.stand = null
      player.sqX = 0.80; player.sqY = 1.24
      Sound.sfx('jump')
    }

    player.vy += GRAVITY * dt
    player.onGround = false; player.stand = null
    player.x += player.vx * dt; resolveX()
    player.y += player.vy * dt; resolveY()

    if (!prevGround && player.onGround && prevVy > 220) {
      player.sqX = 1.24; player.sqY = 0.78
      Sound.sfx('land')
      particles.burst({ x: Util.px2u(player.x + 24), y: Util.py2u(player.y + player.h), count: 5, type: 'heart', colors: ['#ffd3e2', '#ff8fb1'], size: [0.18, 0.28], speed: [0.8, 2.2] })
    }
    if (prevGround && !player.onGround && player.vy > 0) player.coyote = COYOTE

    player.x = Util.clamp(player.x, 0, WORLD_W - player.w)
    if (player.y > CFG.H + 100) { respawn(false); UI.toast(Copy.platformer.fell, '#c2185b', 2.0) }

    // Checkpoints
    CHECKPOINTS.forEach((cpX, i) => {
      if (player.x >= cpX && !activatedCP.has(cpX)) {
        activatedCP.add(cpX)
        lastCP = { x: cpX, y: Math.min(player.y, 560) }
        const fm = cpMeshes[i].userData.flagMat
        fm.color.setHex(0xe8457f); fm.emissive.setHex(0xe8457f); fm.emissiveIntensity = 0.5
        Sound.sfx('check')
        UI.toast(Copy.platformer.checkpoint, '#e8457f', 1.8)
        particles.burst({ x: Util.px2u(cpX), y: Util.py2u(580), count: 16, type: 'star', colors: ['#ffd45e', '#ff8fb1'] })
      }
    })

    // Zumbis
    enemies.forEach((e, i) => {
      const m = enemyMeshes[i]
      if (e.squash > 0) {
        e.squash = Math.max(0, e.squash - dt)
        NPCs.squashZombie(m, 1 - e.squash / 0.35, 1.2)
        if (e.squash === 0) m.visible = false
        return
      }
      if (!e.alive) return
      e.x += e.vx * dt
      if (e.x <= e.l) { e.x = e.l; e.vx = Math.abs(e.vx) }
      else if (e.x >= e.r) { e.x = e.r; e.vx = -Math.abs(e.vx) }
      m.position.set(Util.px2u(e.x + e.w / 2), Util.py2u(e.y + e.h), 0)
      m.rotation.y = Util.damp(m.rotation.y, e.vx > 0 ? Math.PI * 0.3 : -Math.PI * 0.3, 10, dt)
      NPCs.animate(m, t + i * 0.9)

      const stomped = player.vy >= -40 && (player.y + player.h) < (e.y + e.h * 0.72)
      if (stomped && Util.aabb(player, e)) {
        e.alive = false; e.squash = 0.35
        player.vy = jHeld ? -480 : -360
        player.sqX = 1.22; player.sqY = 0.80
        shakeT = 0.14; shakeP = 0.18
        Sound.sfx('stomp')
        particles.burst({ x: Util.px2u(e.x + 16), y: Util.py2u(e.y + 16), count: 14, type: 'star', colors: ['#ffd45e', '#8fcb5a'] })
        const rem = enemies.filter(en => en.alive).length
        if (rem === 0 && specialCount < 5) UI.toast(Copy.platformer.onlyPitorros(5 - specialCount), '#e8457f', 3.0)
      } else if (Util.aabb(player, e) && player.inv === 0) {
        player.hp--
        player.inv = 1.1
        player.vx = player.x < e.x ? -310 : 310
        player.vy = -240
        shakeT = 0.22; shakeP = 0.32
        Sound.sfx('hurt')
        if (player.hp <= 0) gameOver = true
      }
    })

    // 5 membros do 1D + 15 maquiagens
    collectables.forEach((c, i) => {
      const m = colMeshes[i]
      if (c.collected) {
        if (!m.visible) return
        c.pop = (c.pop || 0) + dt
        const k = Util.clamp(c.pop / (c.special ? 0.7 : 0.3), 0, 1)
        const base = c.special ? 1.2 : 1
        m.scale.setScalar(base * (1 + Math.sin(k * Math.PI) * 0.45) * (1 - Util.smoothstep(0.6, 1, k)))
        m.position.y = m.userData.baseY + Util.easeOutCubic(k) * (c.special ? 1.4 : 0.8)
        m.rotation.y += dt * 16
        if (k === 1) m.visible = false
        return
      }
      if (c.special) {
        const gap = player.x + player.w / 2 - c.x
        const near = Math.abs(gap) < 300
        if (!m.userData.glbLoaded) NPCs.animate(m.userData.fallbackMesh || m, t + i * 0.7, { dance: near, lookUp: 0.04 })
        m.position.y = m.userData.baseY + (near ? 0 : Math.sin(t * 2.2 + i) * 0.08)
        m.rotation.y = Util.damp(m.rotation.y, near ? Util.clamp(gap / 220, -0.7, 0.7) : Math.sin(t * 1.1 + i) * 0.3, 6, dt)
        if (m.userData.orbit) m.userData.orbit.rotation.y = t * 1.8
      } else {
        m.position.y = m.userData.baseY + Math.sin(t * 3.0 + i) * 0.14
        m.rotation.y = Math.sin(t * 2.2 + i) * 0.7
      }

      if (Util.aabb(player, { x: c.x - 28, y: c.y - 28, w: 56, h: 56 })) {
        c.collected = true
        particles.burst({
          x: Util.px2u(c.x), y: Util.py2u(c.y), count: c.special ? 28 : 10,
          type: c.isLiam ? 'star' : 'heart', colors: c.isLiam ? ['#ffd45e', '#ffffff'] : ['#ff8fb1', '#ffd45e']
        })
        if (c.special) {
          specialCount++
          Sound.sfx('special')
          collectCard = { name: c.name, lyric: c.lyric, track: c.track, photo: c.photo, idx: specialCount, isLiam: !!c.isLiam, timer: 0 }
          const remZ = enemies.filter(en => en.alive).length
          if (specialCount === 5 && remZ > 0) pitorroTip = { text: Copy.platformer.onlyZombies(remZ), timer: 4.5 }
        } else {
          normalCount++
          Sound.sfx('coin')
          if (normalCount % 5 === 0 && player.hp < 3) {
            player.hp++
            Sound.sfx('life')
            UI.toast(Copy.platformer.lifeUp, '#e8457f', 1.8)
          }
        }
      }
    })

    // Sincroniza Snorlax 3D e câmera
    playerMesh.position.set(Util.px2u(player.x + player.w / 2), Util.py2u(player.y + player.h), 0)
    playerMesh.visible = !(player.inv > 0 && Math.floor(player.inv * 12) % 2 === 0)
    const targetRot = player.facing > 0 ? Math.PI * 0.44 : -Math.PI * 0.44
    playerMesh.rotation.y = Util.damp(playerMesh.rotation.y, targetRot, 14, dt)
    Models.animateCapivara(playerMesh, t, { speed: Math.abs(player.vx) / 40, air: !player.onGround, squashX: player.sqX, squashY: player.sqY })

    const targetCam = Util.clamp(player.x - 420, 0, WORLD_W - CFG.W)
    camX = Util.damp(camX, targetCam, 7.5, dt)
    const cx = Util.px2u(camX + CFG.W / 2)
    const sx = shakeT > 0 ? (Math.random() - 0.5) * shakeP : 0
    const sy = shakeT > 0 ? (Math.random() - 0.5) * shakeP : 0
    camera.position.set(cx + sx, 9.2 + sy, 22.8)
    camera.lookAt(cx, 7.8, 0)

    sunLight.position.set(cx + 10, 22, 14)
    sunLight.target.position.set(cx, 4, 0)

    Characters.update(dt)
    particles.update(dt)

    // Condição de vitória
    if (specialCount === 5 && enemies.every(e => !e.alive) && !collectCard) {
      Scenes.go('finale1', {}, { color: '#260516', dur: 0.4 })
    }
  }

  function render() {
    Gfx.render(scene, camera, {
      bloom: { strength: 0.12, radius: 0.35, threshold: 0.94 },
      grade: { vignette: 0.35, sat: 1.04, contrast: 1.06, grain: 0.01, exposure: 0.95 }
    })
  }

  function click(x, y) {
    const p = { x, y }
    if (collectCard) { collectCard = null; return }
    if (gameOver) {
      if (UI.inBox(p, BTN_RETRY)) respawn(true)
      return
    }
    if (paused) {
      if (UI.inBox(p, BTN_RESUME)) { paused = false; Sound.sfx('ui'); return }
      if (UI.inBox(p, BTN_MENU)) { Scenes.go('title'); return }
    }
    if (UI.inBox(p, BTN_MUTE)) { Sound.unlock(); Sound.toggleMute(); return }
    if (UI.inBox(p, BTN_FULL)) {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {})
      else document.exitFullscreen?.().catch(() => {})
    }
  }

  function ui(ctx) {
    // Card esquerdo: Pitorros especiais, normais e zumbis
    UI.pill(ctx, 16, 14, 275, 62, { r: 16 })
    ctx.save()
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.font = `700 14px ${CFG.FONT_DISPLAY}`
    ctx.fillStyle = '#c2185b'
    ctx.fillText(`★ ${specialCount}/5`, 28, 34)
    const specials = collectables.filter(c => c.special)
    for (let i = 0; i < 5; i++) {
      ctx.beginPath()
      ctx.arc(90 + i * 20, 33, 6.5, 0, Math.PI * 2)
      ctx.fillStyle = specials[i].collected ? (specials[i].isLiam ? '#ffd45e' : '#e8457f') : '#e6d3de'
      ctx.fill()
    }
    const def = enemies.filter(e => !e.alive).length
    ctx.font = `700 13px ${CFG.FONT_TEXT}`
    ctx.fillStyle = '#6c2d4e'
    ctx.fillText(`Makes ${normalCount}/15`, 28, 57)
    ctx.fillStyle = '#4b7426'
    ctx.fillText(`Zumbis ${def}/${enemies.length}`, 142, 57)
    ctx.restore()

    // Balão do Pitorro Guia (com foto real) dando dicas durante a Fase 1
    if (pitorroTip && !collectCard && !paused && !gameOver) {
      ctx.save()
      ctx.font = `600 15px ${CFG.FONT_TEXT}`
      const tw = Math.min(CFG.W - 120, Math.max(460, ctx.measureText(pitorroTip.text).width + 110))
      const bx = CFG.W / 2 - tw / 2, by = CFG.H - 96
      UI.pill(ctx, bx, by, tw, 72, { bg: 'rgba(255, 252, 254, 0.95)', border: '#ff8fb1', borderWidth: 2, r: 20 })
      const img = Tex.photos[0]
      if (img) {
        ctx.save()
        ctx.beginPath(); ctx.arc(bx + 38, by + 36, 26, 0, Math.PI * 2); ctx.clip()
        ctx.drawImage(img, bx + 12, by + 10, 52, 52)
        ctx.restore()
        ctx.strokeStyle = '#e8457f'; ctx.lineWidth = 2.5
        ctx.beginPath(); ctx.arc(bx + 38, by + 36, 26, 0, Math.PI * 2); ctx.stroke()
      }
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.font = `700 13px ${CFG.FONT_DISPLAY}`; ctx.fillStyle = '#e8457f'
      ctx.fillText('Pitorro', bx + 76, by + 22)
      ctx.font = `600 15px ${CFG.FONT_TEXT}`; ctx.fillStyle = '#3a1a2e'
      ctx.fillText(pitorroTip.text, bx + 76, by + 46)
      ctx.restore()
    }

    // Card central: Vidas + progresso do mapa
    UI.pill(ctx, CFG.W / 2 - 115, 14, 230, 62, { r: 16 })
    for (let i = 0; i < 3; i++) UI.heart(ctx, CFG.W / 2 - 40 + i * 40, 26, 11, player.hp > i)
    const prog = Util.clamp(player.x / 5390, 0, 1)
    ctx.fillStyle = '#f2d4e2'
    UI.rrect(ctx, CFG.W / 2 - 86, 56, 172, 7, 3.5); ctx.fill()
    if (prog > 0) {
      ctx.fillStyle = '#e8457f'
      UI.rrect(ctx, CFG.W / 2 - 86, 56, Math.max(8, 172 * prog), 7, 3.5); ctx.fill()
    }

    // Canto direito: som + tela cheia
    UI.pill(ctx, BTN_MUTE.x, BTN_MUTE.y, BTN_MUTE.w, BTN_MUTE.h, { r: 12 })
    UI.pill(ctx, BTN_FULL.x, BTN_FULL.y, BTN_FULL.w, BTN_FULL.h, { r: 12 })
    ctx.save()
    ctx.font = '18px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#c2185b'
    ctx.fillText(Sound.muted ? '🔇' : '🔊', BTN_MUTE.x + 18, BTN_MUTE.y + 19)
    ctx.fillText('⛶', BTN_FULL.x + 18, BTN_FULL.y + 19)
    ctx.restore()

    // Card de coleta de Pitorro especial (1D) com trecho da música
    if (collectCard) {
      ctx.save()
      ctx.fillStyle = collectCard.isLiam ? 'rgba(20, 14, 6, 0.76)' : 'rgba(60, 10, 36, 0.68)'
      ctx.fillRect(0, 0, CFG.W, CFG.H)
      const cx = CFG.W / 2, cy = CFG.H / 2
      UI.pill(ctx, cx - 280, cy - 160, 560, 320, {
        bg: collectCard.isLiam ? '#1e1710' : '#fff8fa',
        border: collectCard.isLiam ? '#ffd45e' : '#e8457f', borderWidth: 3, r: 24
      })

      // Foto real do Pitorro no topo do card
      const img = Tex.photos[collectCard.photo % Math.max(1, Tex.photos.length)]
      if (img) {
        ctx.save()
        ctx.beginPath(); ctx.arc(cx, cy - 102, 36, 0, Math.PI * 2); ctx.clip()
        ctx.drawImage(img, cx - 36, cy - 138, 72, 72)
        ctx.restore()
        ctx.strokeStyle = collectCard.isLiam ? '#ffd45e' : '#e8457f'
        ctx.lineWidth = 3
        ctx.beginPath(); ctx.arc(cx, cy - 102, 36, 0, Math.PI * 2); ctx.stroke()
      }

      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = `700 30px ${CFG.FONT_DISPLAY}`
      ctx.fillStyle = collectCard.isLiam ? '#ffd45e' : '#c2185b'
      ctx.fillText(collectCard.name, cx, cy - 42)

      ctx.font = `600 italic 17px ${CFG.FONT_TEXT}`
      ctx.fillStyle = collectCard.isLiam ? '#ffe8b0' : '#5c2644'
      UI.drawWrapped(ctx, collectCard.lyric || '', cx, cy + 4, 490, 24)

      ctx.font = `600 14px ${CFG.FONT_TEXT}`
      ctx.fillStyle = collectCard.isLiam ? 'rgba(255, 224, 150, 0.8)' : 'rgba(108, 45, 78, 0.78)'
      ctx.fillText(collectCard.track || '', cx, cy + 54)

      ctx.font = `700 15px ${CFG.FONT_TEXT}`
      ctx.fillStyle = collectCard.isLiam ? '#ffffff' : '#e8457f'
      ctx.fillText(`${collectCard.idx} / 5`, cx, cy + 94)

      ctx.font = `600 12px ${CFG.FONT_TEXT}`
      ctx.fillStyle = collectCard.isLiam ? 'rgba(255,255,255,0.55)' : 'rgba(108,45,78,0.6)'
      ctx.fillText('Clique ou aperte Espaço para continuar', cx, cy + 128)
      ctx.restore()
    }

    // Pausa manual
    if (paused) {
      ctx.fillStyle = 'rgba(20, 6, 18, 0.58)'; ctx.fillRect(0, 0, CFG.W, CFG.H)
      UI.pill(ctx, CFG.W / 2 - 190, 235, 380, 220, { r: 22 })
      ctx.save()
      ctx.textAlign = 'center'; ctx.font = `700 30px ${CFG.FONT_DISPLAY}`; ctx.fillStyle = '#c2185b'
      ctx.fillText(Copy.platformer.pause.title, CFG.W / 2, 282)
      ctx.restore()
      UI.button(ctx, BTN_RESUME, { primary: true, size: 17 })
      UI.button(ctx, BTN_MENU, { primary: false, size: 16 })
    }

    // Game Over
    if (gameOver) {
      ctx.fillStyle = 'rgba(20, 6, 18, 0.68)'; ctx.fillRect(0, 0, CFG.W, CFG.H)
      UI.pill(ctx, CFG.W / 2 - 230, 240, 460, 240, { r: 24, border: '#e8457f', borderWidth: 3 })
      ctx.save()
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = `700 32px ${CFG.FONT_DISPLAY}`; ctx.fillStyle = '#c2185b'
      ctx.fillText(Copy.platformer.gameOver.title, CFG.W / 2, 305)
      ctx.font = `600 17px ${CFG.FONT_TEXT}`; ctx.fillStyle = '#6c2d4e'
      UI.drawWrapped(ctx, Copy.platformer.gameOver.sub, CFG.W / 2, 344, 410, 24)
      ctx.restore()
      UI.button(ctx, BTN_RETRY, { primary: true, size: 18 })
    }
  }

  return { enter, update, render, ui, click }
})())
