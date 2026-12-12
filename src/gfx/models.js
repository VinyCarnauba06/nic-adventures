// src/gfx/models.js — modelos 3D procedurais para todos os personagens e cenários

const Models = (() => {
  // Materiais reutilizáveis com shading suave
  function std(color, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness ?? 0.55,
      metalness: opts.metalness ?? 0.05,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      transparent: !!opts.transparent,
      opacity: opts.opacity ?? 1
    })
  }

  function addShadow(obj, cast = true, recv = true) {
    obj.traverse(c => {
      if (c.isMesh) { c.castShadow = cast; c.receiveShadow = recv }
    })
    return obj
  }

  function fluffGeo(r, depth, freq) {
    const geo = new THREE.SphereGeometry(r, 48, 36)
    const pos = geo.attributes.position
    const v = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      const n = v.clone().normalize()
      const k = Math.sin(n.x * freq + n.y * 7) * Math.sin(n.y * freq + n.z * 5) * Math.sin(n.z * freq + n.x * 3)
      v.multiplyScalar(1 + depth * Math.abs(k))
      pos.setXYZ(i, v.x, v.y, v.z)
    }
    geo.computeVertexNormals()
    return geo
  }

  function createLuke({ santa = false } = {}) {
    const root = new THREE.Group()
    const body = new THREE.Group()
    const tail = new THREE.Group()
    root.add(body)

    const fur = color => std(color, { roughness: 0.95, emissive: color, emissiveIntensity: 0.12 })
    const mFur    = fur(0xf4eee2)
    const mCream  = fur(0xeccb9c)
    const mTan    = fur(0xdcab74)
    const mMuzzle = fur(0xfffaf0)
    const mInner  = std(0xf0b9ab, { roughness: 0.8 })
    const mNose   = std(0x553532, { roughness: 0.4 })
    const mDark   = std(0x150e0f, { roughness: 0.12 })
    const mWhite  = std(0xffffff, { roughness: 0.4 })
    const mTongue = std(0xd9546a, { roughness: 0.45 })
    const mRed    = std(0xd92626, { roughness: 0.45 })
    const mGold   = std(0xffd45e, { roughness: 0.3, metalness: 0.6 })

    const outlineMat = new THREE.MeshBasicMaterial({ color: 0x8a6a52, side: THREE.BackSide })
    const add = (parent, geo, mat, pos, scale, rot) => {
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.set(...pos)
      if (scale) mesh.scale.set(...scale)
      if (rot) mesh.rotation.set(...rot)
      parent.add(mesh)
      return mesh
    }
    const ball = (parent, r, mat, pos, scale, rot) => add(parent, new THREE.SphereGeometry(r, 24, 18), mat, pos, scale, rot)
    const fluff = (parent, r, mat, pos, scale, depth = 0.09, freq = 17, line = true) => {
      const mesh = add(parent, fluffGeo(r, depth, freq), mat, pos, scale)
      if (line) {
        const o = new THREE.Mesh(mesh.geometry, outlineMat)
        o.scale.set(...mesh.scale.toArray().map(k => 1 + 0.018 / (r * k)))
        mesh.add(o)
      }
      return mesh
    }

    fluff(body, 0.47, mFur, [0, 0.6, -0.07], [1.04, 0.94, 1.02])
    fluff(body, 0.36, mMuzzle, [0, 0.74, 0.19], [1.18, 1.0, 0.8], 0.2, 15, false)
    fluff(body, 0.46, mFur, [0, 1.3, 0.02], [1.08, 0.96, 0.94], 0.09, 19)
    for (const s of [-1, 1]) {
      fluff(body, 0.25, mFur, [s * 0.25, 1.14, 0.05], [1.08, 0.86, 0.9], 0.2, 15, false)
      fluff(body, 0.23, mCream, [s * 0.265, 1.5, 0.02], [1.0, 0.95, 1.1], 0.08, 19, false)
    }

    fluff(body, 0.19, mMuzzle, [0, 1.16, 0.41], [1.18, 0.86, 1.0], 0.04, 23, false)
    ball(body, 0.088, mNose, [0, 1.235, 0.605], [1.3, 0.88, 0.75])
    ball(body, 0.02, mWhite, [-0.035, 1.268, 0.668], [1.5, 0.7, 0.4])
    for (const s of [-1, 1]) {
      ball(body, 0.022, mDark, [s * 0.05, 1.222, 0.668], [1, 1.2, 0.5])
      add(body, new THREE.TorusGeometry(0.05, 0.01, 8, 16, Math.PI), mNose, [s * 0.048, 1.13, 0.6], null, [0, 0, Math.PI])
    }
    ball(body, 0.08, mTongue, [0, 1.045, 0.545], [0.92, 1.2, 0.4], [0.25, 0, 0])
    add(body, new THREE.BoxGeometry(0.008, 0.1, 0.008), mNose, [0, 1.055, 0.58], null, [0.25, 0, 0])

    for (const s of [-1, 1]) {
      ball(body, 0.082, mDark, [s * 0.19, 1.37, 0.43], [1.08, 0.95, 0.65])
      ball(body, 0.025, mWhite, [s * 0.19 - 0.024, 1.395, 0.485])
      ball(body, 0.011, mWhite, [s * 0.19 + 0.022, 1.35, 0.487])
      add(body, new THREE.ConeGeometry(0.18, 0.34, 20), mTan, [s * 0.31, 1.78, -0.01], [1, 1, 0.6], [0, 0, -s * 0.36])
      add(body, new THREE.ConeGeometry(0.1, 0.22, 16), mInner, [s * 0.307, 1.76, 0.075], [1, 1, 0.3], [0, 0, -s * 0.36])
      fluff(body, 0.07, mCream, [s * 0.265, 1.67, 0.05], [1.4, 0.8, 0.8], 0.25, 13, false)
    }

    const armL = fluff(body, 0.14, mFur, [-0.3, 0.46, 0.36], [0.8, 1.45, 0.85], 0.07, 17)
    armL.rotation.z = 0.12
    const armR = armL.clone()
    armR.position.x = 0.3
    armR.rotation.z = -0.12
    body.add(armR)

    const makeFoot = side => fluff(body, 0.16, mMuzzle, [side * 0.27, 0.11, 0.2], [0.95, 0.6, 1.3], 0.05, 15)
    const footL = makeFoot(-1)
    const footR = makeFoot(1)

    tail.position.set(0, 0.68, -0.46)
    fluff(tail, 0.17, mFur, [0, 0.08, -0.08], [0.95, 1.1, 0.95], 0.18, 13)
    fluff(tail, 0.22, mFur, [0, 0.32, -0.14], [0.95, 1.05, 0.95], 0.2, 13)
    fluff(tail, 0.2, mCream, [0, 0.55, -0.04], [0.92, 0.95, 1.05], 0.2, 13)
    body.add(tail)

    const flat = [Math.PI / 2, 0, 0]
    add(body, new THREE.TorusGeometry(0.4, santa ? 0.085 : 0.04, 12, 32), mRed, [0, 0.95, 0.04], [1, 1.02, 1], flat)
    if (santa) {
      add(body, new THREE.BoxGeometry(0.16, 0.34, 0.07), mRed, [0.2, 0.75, 0.5], null, [-0.2, 0, 0.18])
      add(body, new THREE.TorusGeometry(0.23, 0.065, 10, 26), mWhite, [0, 1.73, -0.02], null, flat)
      add(body, new THREE.ConeGeometry(0.21, 0.48, 20), mRed, [0.06, 1.97, -0.03], null, [0, 0, -0.34])
      ball(body, 0.085, mWhite, [0.2, 2.18, -0.03])
    } else {
      ball(body, 0.062, mGold, [0, 0.9, 0.5], [1, 1, 0.45])
    }

    addShadow(root, true, true)
    root.traverse(c => { if (c.isMesh && c.material === outlineMat) { c.castShadow = false; c.receiveShadow = false } })
    Gfx.bake(tail)
    Gfx.bake(body, [armL, armR, footL, footR, tail])
    root.userData = { body, armL, armR, footL, footR, tail }
    return root
  }

  function animateLuke(mesh, t, { speed = 0, air = false, squashX = 1, squashY = 1 } = {}) {
    const u = mesh.userData
    if (!u || !u.body) return
    const run = Math.min(1, speed / 6)
    const swing = air ? 0.45 : Math.sin(t * 13) * 0.55 * run
    u.footL.position.y = 0.11 + Math.max(0, swing) * 0.15
    u.footR.position.y = 0.11 + Math.max(0, -swing) * 0.15
    u.footL.position.z = 0.2 + swing * 0.14
    u.footR.position.z = 0.2 - swing * 0.14
    const hello = !air && run < 0.1 && (t % 6) > 5 ? Math.abs(Math.sin(t * 12)) * 0.5 : 0
    u.armL.rotation.x = air ? -0.7 : -swing * 0.7
    u.armR.rotation.x = air ? -0.7 : swing * 0.7 - hello
    u.tail.rotation.z = Math.sin(t * (air ? 22 : 9 + run * 6)) * 0.28
    u.tail.rotation.x = air ? -0.3 : 0
    u.body.position.y = air ? 0 : Math.abs(Math.sin(t * 6.5)) * 0.06 * (0.25 + run) + Math.abs(Math.sin(t * 13)) * 0.04 * run
    u.body.rotation.z = air ? 0 : Math.sin(t * 13) * 0.11 * run + Math.sin(t * 1.6) * 0.025 * (1 - run)
    u.body.rotation.x = air ? -0.08 : run * 0.12
    const breath = Math.sin(t * 2.4) * 0.018 * (1 - run)
    u.body.scale.set(squashX * (1 - breath * 0.5), squashY * (1 + breath), squashX * (1 - breath * 0.5))
  }

  function createMakeup(variant = 0) {
    const g = new THREE.Group()
    const item = new THREE.Group()
    g.add(item)
    const gloss = (color, extra = {}) => std(color, { roughness: 0.22, metalness: 0.25, emissive: color, emissiveIntensity: 0.22, ...extra })
    const mGold = gloss(0xffd45e, { metalness: 0.7 })
    const mBlack = std(0x2a1830, { roughness: 0.25, metalness: 0.35 })
    const add = (geo, mat, pos, rot, scale) => {
      const m = new THREE.Mesh(geo, mat)
      m.position.set(...pos)
      if (rot) m.rotation.set(...rot)
      if (scale) m.scale.set(...scale)
      item.add(m)
      return m
    }
    const cyl = (top, bottom, h, mat, y) => add(new THREE.CylinderGeometry(top, bottom, h, 24), mat, [0, y, 0])
    const kind = variant % 4

    if (kind === 0) {
      cyl(0.17, 0.17, 0.34, mBlack, -0.22)
      cyl(0.175, 0.175, 0.05, mGold, -0.03)
      cyl(0.13, 0.13, 0.16, mGold, 0.07)
      const tip = new THREE.CylinderGeometry(0.11, 0.11, 0.3, 24)
      const pos = tip.attributes.position
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) > 0) pos.setY(i, 0.15 + pos.getX(i) * 0.75)
      }
      tip.computeVertexNormals()
      add(tip, gloss(0xe0115f), [0, 0.3, 0])
    } else if (kind === 1) {
      const mCase = gloss(0x8e3ccf)
      const flat = [Math.PI / 2, 0, 0]
      add(new THREE.CylinderGeometry(0.31, 0.31, 0.1, 32), mCase, [0, -0.2, 0])
      add(new THREE.CylinderGeometry(0.25, 0.25, 0.04, 32), gloss(0xff8fab, { roughness: 0.8, metalness: 0 }), [0, -0.14, 0])
      add(new THREE.CylinderGeometry(0.31, 0.31, 0.07, 32), mCase, [0, 0.13, -0.3], flat)
      add(new THREE.CircleGeometry(0.25, 32), gloss(0xdff4ff, { metalness: 0.85, roughness: 0.08 }), [0, 0.13, -0.26])
      add(new THREE.TorusGeometry(0.255, 0.022, 10, 32), mGold, [0, 0.13, -0.255])
    } else if (kind === 2) {
      cyl(0.045, 0.065, 0.46, mBlack, -0.2)
      cyl(0.085, 0.065, 0.14, mGold, 0.09)
      add(new THREE.SphereGeometry(0.17, 20, 16), gloss(0xf6c1a8, { roughness: 0.9, metalness: 0 }), [0, 0.3, 0], null, [1, 1.25, 0.8])
      add(new THREE.SphereGeometry(0.11, 16, 12), gloss(0xff6fa5, { roughness: 0.9, metalness: 0 }), [0, 0.43, 0], null, [1, 0.95, 0.8])
      item.rotation.z = -0.5
    } else {
      add(new THREE.SphereGeometry(0.22, 24, 18), gloss(0x2fc4c0, { roughness: 0.08 }), [0, -0.12, 0], null, [1, 0.95, 0.8])
      cyl(0.07, 0.07, 0.08, mGold, 0.11)
      cyl(0.09, 0.11, 0.26, mBlack, 0.27)
    }

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow('#ffffff'), transparent: true, opacity: 0.35, depthWrite: false }))
    halo.scale.set(1.55, 1.55, 1)
    halo.position.z = -0.35
    g.add(halo)
    item.scale.setScalar(1.45)
    item.traverse(c => { if (c.isMesh) c.castShadow = true })
    return g
  }

  // ─── PITORRO 3D (medalhão com a foto real + gorro de Natal opcional) ──────
  function createPitorro({ photoIndex = 0, special = false, golden = false, santaHat = false, label = '' } = {}) {
    const root = new THREE.Group()
    const ring = golden ? '#ffd45e' : (special ? '#ff6fa5' : '#ff9bb8')
    const ring2 = golden ? '#fff4b8' : '#ffdce8'
    const radius = special ? 0.66 : 0.48

    const tex = Tex.medallion(photoIndex, { ring, ring2 })
    const coinGeo = new THREE.CylinderGeometry(radius, radius, 0.14, 28)
    const sideMat = std(golden ? 0xffd45e : 0xff7fa8, {
      roughness: 0.28, metalness: 0.5,
      emissive: golden ? 0xffaa00 : 0xff4488, emissiveIntensity: 0.28
    })
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex, roughness: 0.35, metalness: 0.08,
      emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.18
    })
    const coinPivot = new THREE.Group()
    const rim = new THREE.Mesh(coinGeo, sideMat)
    rim.rotation.x = Math.PI / 2
    const front = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.99, 28), faceMat)
    front.position.z = 0.072
    const back = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.99, 28), faceMat)
    back.position.z = -0.072
    back.rotation.y = Math.PI
    coinPivot.add(rim, front, back)
    root.add(coinPivot)

    // Halo brilhante atrás
    const haloMat = new THREE.SpriteMaterial({
      map: Tex.glow(ring),
      transparent: true,
      opacity: golden ? 0.65 : 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
    const halo = new THREE.Sprite(haloMat)
    halo.scale.set(radius * 3.2, radius * 3.2, 1)
    root.add(halo)

    // Estrelinhas orbitando se for dourado (Liam)
    const orbit = new THREE.Group()
    if (golden) {
      const mStar = std(0xffd45e, { emissive: 0xffc400, emissiveIntensity: 0.9, roughness: 0.2 })
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2
        const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.10), mStar)
        s.position.set(Math.cos(a) * (radius + 0.35), Math.sin(a) * (radius + 0.35), 0)
        orbit.add(s)
      }
      root.add(orbit)
    }

    if (santaHat) {
      const mRed = std(0xd92626, { roughness: 0.45 })
      const mW = std(0xffffff, { roughness: 0.8 })
      const brim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.55, 0.08, 8, 16), mW)
      brim.rotation.x = Math.PI / 2
      brim.position.y = radius * 0.92
      const cone = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.5, radius * 0.95, 14), mRed)
      cone.position.set(0.08, radius * 1.38, 0)
      cone.rotation.z = -0.25
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mW)
      pom.position.set(0.22, radius * 1.82, 0)
      root.add(brim, cone, pom)
    }

    if (label) {
      const lb = Tex.label(label, { size: 38, color: golden ? '#ffe899' : '#ffffff' })
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: lb.tex, transparent: true, depthWrite: false }))
      const h = 0.50
      sp.scale.set(h * lb.aspect, h, 1)
      sp.position.y = radius + (santaHat ? 1.55 : 0.52)
      root.add(sp)
    }

    addShadow(coinPivot, true, false)
    root.userData = { coin: coinPivot, orbit, halo }
    return root
  }

  // ─── PERSONAGENS DE THE WALKING DEAD 3D (Rick, Michonne, Glenn, Daryl) ────
  function createTWDChar(who = 'rick', label = '') {
    const root = new THREE.Group()
    const skinCol = who === 'michonne' ? 0x6b4228 : (who === 'glenn' ? 0xf0c7a4 : (who === 'daryl' ? 0xe8b998 : 0xf2c2a2))
    const mSkin = std(skinCol, { roughness: 0.6 })
    const mDark = std(0x1e1816, { roughness: 0.5 })
    const mPants = std(who === 'daryl' ? 0x242830 : 0x2d3442, { roughness: 0.8 })

    // Pernas
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.10, 0.55, 10), mPants)
      leg.position.set(s * 0.15, 0.28, 0)
      root.add(leg)
    }

    // Tronco / roupa característica
    const coatCol = who === 'rick' ? 0x6b472a : (who === 'michonne' ? 0x5c2640 : (who === 'daryl' ? 0x222022 : 0x355c8a))
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.36), std(coatCol, { roughness: who === 'daryl' ? 0.55 : 0.72 }))
    torso.position.y = 0.88
    root.add(torso)

    // Braços (Daryl usa colete de couro sem manga, mostrando os braços)
    const armMat = who === 'daryl' ? mSkin : std(coatCol, { roughness: 0.72 })
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.56, 8), armMat)
      arm.position.set(s * 0.40, 0.88, 0)
      arm.rotation.z = s * 0.14
      root.add(arm)
    }

    // Cabeça
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), mSkin)
    head.position.y = 1.48
    root.add(head)

    // Olhos
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), mDark)
      eye.position.set(s * 0.11, 1.50, 0.28)
      root.add(eye)
    }

    if (who === 'rick') {
      // Barba, gola de lã creme, distintivo de xerife e chapéu icônico do Rick
      const beard = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), std(0x4a3525, { roughness: 0.9 }))
      beard.scale.set(1.05, 0.65, 0.85)
      beard.position.set(0, 1.32, 0.10)
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 8, 16), std(0xf2eadf, { roughness: 0.9 }))
      collar.rotation.x = Math.PI / 2; collar.position.y = 1.22
      const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), std(0xffd45e, { metalness: 0.8, roughness: 0.2, emissive: 0xffb300, emissiveIntensity: 0.4 }))
      badge.position.set(0.18, 1.02, 0.20)
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.06, 18), std(0x5a3e28, { roughness: 0.8 }))
      brim.position.y = 1.74
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.34, 16), std(0x6b4c32, { roughness: 0.8 }))
      crown.position.y = 1.92
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 8, 16), std(0x2a1c12))
      band.rotation.x = Math.PI / 2; band.position.y = 1.79
      root.add(beard, collar, badge, brim, crown, band)
    } else if (who === 'michonne') {
      // Bandana roxa/vinho, dreadlocks 3D e Katana prateada nas costas
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.05, 8, 18), std(0x9b2c68, { roughness: 0.5 }))
      band.rotation.x = Math.PI / 2; band.position.y = 1.62
      root.add(band)
      const mHair = std(0x1b1518, { roughness: 0.9 })
      for (let i = 0; i < 8; i++) {
        const a = Math.PI * 0.25 + (i / 7) * Math.PI * 1.5
        const dread = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.58, 6), mHair)
        dread.position.set(Math.cos(a) * 0.29, 1.38, Math.sin(a) * 0.28 - 0.05)
        root.add(dread)
      }
      // Katana nas costas
      const katana = new THREE.Group()
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.45, 0.03), std(0xe2ecf5, { metalness: 0.9, roughness: 0.15, emissive: 0x6a89a8, emissiveIntensity: 0.3 }))
      blade.position.y = 0.2
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 8), std(0xffffff))
      hilt.position.y = 1.05
      const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 10), std(0xffd45e, { metalness: 0.7 }))
      guard.position.y = 0.88
      katana.add(blade, hilt, guard)
      katana.position.set(0.05, 0.85, -0.25)
      katana.rotation.z = -0.52
      root.add(katana)
    } else if (who === 'daryl') {
      // Daryl Dixon: cabelo comprido bagunçado, barba rala, asas de anjo no colete de couro e besta nas costas
      const mHair = std(0x3a2618, { roughness: 0.9 })
      const topHair = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), mHair)
      topHair.scale.set(1.04, 0.78, 1.08)
      topHair.position.set(0, 1.56, -0.05)
      root.add(topHair)
      for (const s of [-1, 1]) {
        const strand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.24), mHair)
        strand.position.set(s * 0.27, 1.38, -0.02)
        strand.rotation.z = s * -0.14
        root.add(strand)
      }
      const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.18), mHair)
      backHair.position.set(0, 1.36, -0.24)
      const stubble = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), std(0x4b3526, { roughness: 0.95 }))
      stubble.scale.set(1.0, 0.52, 0.78)
      stubble.position.set(0, 1.33, 0.11)
      // Asas de anjo brancas icônicas nas costas do colete
      const mWing = std(0xeae6df, { roughness: 0.75 })
      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.04), mWing)
        wing.position.set(s * 0.13, 0.92, -0.19)
        wing.rotation.z = s * 0.22
        root.add(wing)
      }
      // Besta (crossbow) nas costas
      const bow = new THREE.Group()
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.78, 0.08), std(0x4e3622, { roughness: 0.75 }))
      const limb = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.06), std(0x2c3038, { metalness: 0.6, roughness: 0.35 }))
      limb.position.y = 0.26
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.48, 6), std(0xd0d8e0, { metalness: 0.8 }))
      bolt.position.set(0, 0.14, 0.05)
      bow.add(stock, limb, bolt)
      bow.position.set(-0.04, 0.92, -0.26)
      bow.rotation.z = 0.48
      root.add(backHair, stubble, bow)
    } else {
      // Glenn: boné clássico com aba + mochila de suprimentos
      const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.33, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), std(0x2c4a6e, { roughness: 0.75 }))
      capTop.position.y = 1.54
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.28), std(0x1f3552, { roughness: 0.75 }))
      visor.position.set(0, 1.62, 0.28)
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.52, 0.24), std(0x5b6b4c, { roughness: 0.85 }))
      pack.position.set(0, 0.92, -0.26)
      root.add(capTop, visor, pack)
    }

    addShadow(root, true, true)
    Gfx.bake(root)
    if (typeof Characters !== 'undefined' && Characters.loadGLB) {
      return Characters.loadGLB(who, { targetHeight: 2.0, label, fallback: root })
    }
    if (label) {
      const lb = Tex.label(label, { size: 36, color: '#ffe8a3' })
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: lb.tex, transparent: true, depthWrite: false }))
      sp.scale.set(0.46 * lb.aspect, 0.46, 1)
      sp.position.y = 2.48
      root.add(sp)
    }
    return root
  }

  // ─── PINHEIRO / ÁRVORE DE NATAL 3D ────────────────────────────────────────
  function createPineTree({ scale = 1, lights = false, bigChristmasTree = false } = {}) {
    const root = new THREE.Group()
    const mTrunk = std(0x6d4c3d, { roughness: 0.9 })
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.30, 0.9, 10), mTrunk)
    trunk.position.y = 0.45
    root.add(trunk)

    const tiers = [
      { y: 1.35, r: 1.25, h: 1.5, c: 0x1d5b42 },
      { y: 2.25, r: 0.98, h: 1.35, c: 0x246e50 },
      { y: 3.05, r: 0.68, h: 1.15, c: 0x2d8461 }
    ]
    tiers.forEach(t => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 14), std(t.c, { roughness: 0.8 }))
      cone.position.y = t.y
      root.add(cone)
    })

    const lightMeshes = []
    if (lights || bigChristmasTree) {
      const palette = [0xffd45e, 0xff6fa5, 0x7ce8ff, 0xfff4b8]
      const count = bigChristmasTree ? 24 : 8
      for (let i = 0; i < count; i++) {
        const frac = i / count
        const y = 0.95 + frac * 2.45
        const r = 1.15 * (1 - frac * 0.72)
        const a = i * 2.35
        const col = palette[i % palette.length]
        const mat = std(col, { emissive: col, emissiveIntensity: bigChristmasTree ? 0.0 : 1.1, roughness: 0.25 })
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), mat)
        bulb.position.set(Math.cos(a) * r, y, Math.sin(a) * r)
        bulb.userData = { frac, baseColor: col }
        root.add(bulb)
        lightMeshes.push(bulb)
      }
    }

    const ornamentGroups = { bean: new THREE.Group(), pier: new THREE.Group(), windy: new THREE.Group(), candies: [] }
    let starMesh = null
    if (bigChristmasTree) {
      // Enfeites que aparecem conforme a jogadora acha no labirinto
      const addBalls = (grp, col, pts) => {
        const mat = std(col, { roughness: 0.2, metalness: 0.6, emissive: col, emissiveIntensity: 0.3 })
        pts.forEach(([x, y, z]) => {
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), mat)
          b.position.set(x, y, z); grp.add(b)
        })
        grp.visible = false
        root.add(grp)
      }
      addBalls(ornamentGroups.bean,  0xffd45e, [[0.85, 1.25, 0.5], [-0.8, 1.35, 0.55], [0.1, 2.3, 0.72]])
      addBalls(ornamentGroups.pier,  0xe53935, [[-0.65, 1.85, 0.62], [0.62, 1.9, 0.62], [0, 2.85, 0.45]])
      addBalls(ornamentGroups.windy, 0xff5c9a, [[0.92, 1.05, -0.35], [-0.92, 1.1, -0.35], [0.4, 2.55, 0.45]])

      const candyPts = [[0.6, 1.1, 0.85], [-0.6, 1.1, 0.85], [0.45, 1.75, 0.72], [-0.45, 1.75, 0.72], [0.25, 2.45, 0.58], [-0.25, 2.45, 0.58]]
      const mCandy = std(0xff7eb6, { emissive: 0xff4d94, emissiveIntensity: 0.35, roughness: 0.3 })
      candyPts.forEach(([x, y, z]) => {
        const c = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 8), mCandy)
        c.position.set(x, y, z); c.visible = false
        root.add(c)
        ornamentGroups.candies.push(c)
      })

      // Estrela do topo
      const mStar = std(0xffd45e, { emissive: 0xffc400, emissiveIntensity: 0.15, roughness: 0.2, metalness: 0.7 })
      starMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.36), mStar)
      starMesh.position.y = 3.85
      starMesh.visible = false
      root.add(starMesh)
    }

    root.scale.setScalar(scale)
    addShadow(root, true, true)
    root.userData = { lightMeshes, ornamentGroups, starMesh }
    if (!bigChristmasTree) Gfx.bake(root)
    return root
  }

  // ─── THE BEAN (CLOUD GATE) 3D COM ARCO INFERIOR E REFLEXO DE CHICAGO ──────
  function createTheBean() {
    const g = new THREE.Group()

    // Base da AT&T Plaza (círculo de pedra polida sob o Bean)
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 2.25, 0.08, 32),
      std(0xc8d4e0, { roughness: 0.65 })
    )
    plaza.position.y = 0.04
    plaza.receiveShadow = true
    g.add(plaza)

    // Geometria esculpida no formato real de feijão (com arco côncavo embaixo no centro!)
    const geo = new THREE.SphereGeometry(1.15, 48, 32)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i)
      let y = pos.getY(i)
      let z = pos.getZ(i)
      // Alongamento horizontal (forma de feijão)
      x *= 1.58
      z *= 0.92
      y *= 0.86
      // Curvatura clássica do Cloud Gate: centro sobe formando o arco/túnel embaixo, pontas descem
      const arch = Math.exp(-x * x * 0.65)
      if (y < 0.15) {
        y += arch * 0.62
      } else {
        y += arch * 0.12
      }
      // Leve achatamento na parte superior
      pos.setXYZ(i, x, y, z)
    }
    geo.computeVertexNormals()

    // Textura espelhada refletindo o skyline noturno de Chicago + céu rosa-inverno
    const refTex = Tex.make(512, 256, (ctx, w, h) => {
      const sky = ctx.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#eef6ff')
      sky.addColorStop(0.28, '#9ab4d4')
      sky.addColorStop(0.48, '#f0b6d6')
      sky.addColorStop(0.55, '#252b54')
      sky.addColorStop(0.82, '#5c7394')
      sky.addColorStop(1, '#dce8f5')
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, w, h)
      // Silhueta refletida de prédios de Chicago no horizonte do cromo
      ctx.fillStyle = 'rgba(18, 22, 48, 0.85)'
      for (let bx = 0; bx < w; bx += 26) {
        const bh = 22 + ((bx * 37) % 44)
        ctx.fillRect(bx, h * 0.54 - bh, 18, bh)
        ctx.fillStyle = 'rgba(255, 224, 130, 0.85)'
        for (let wy = h * 0.54 - bh + 5; wy < h * 0.52; wy += 8) {
          ctx.fillRect(bx + 4, wy, 4, 4)
          ctx.fillRect(bx + 11, wy, 4, 4)
        }
        ctx.fillStyle = 'rgba(18, 22, 48, 0.85)'
      }
      // Faixa especular metálica brilhante
      const shine = ctx.createLinearGradient(0, h * 0.12, 0, h * 0.30)
      shine.addColorStop(0, 'rgba(255,255,255,0)')
      shine.addColorStop(0.5, 'rgba(255,255,255,0.85)')
      shine.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = shine
      ctx.fillRect(0, h * 0.12, w, h * 0.18)
    })

    const mat = new THREE.MeshStandardMaterial({
      map: refTex,
      color: 0xeaf4ff,
      metalness: 0.85,
      roughness: 0.08,
      emissive: 0x384b70,
      emissiveMap: refTex,
      emissiveIntensity: 0.35
    })
    const bean = new THREE.Mesh(geo, mat)
    bean.position.y = 0.86
    g.add(bean)

    const lb = Tex.label('The Bean', { size: 32, color: '#ffffff' })
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: lb.tex, transparent: true, depthWrite: false }))
    sp.scale.set(0.42 * lb.aspect, 0.42, 1)
    sp.position.y = 2.25
    g.add(sp)

    addShadow(g, true, true)
    return g
  }

  // ─── FIAT MOBI 3D PRATA COM TETO PRETO ("MOBI DICK") ──────────────────────
  function roundedBox(w, h, d, r) {
    const hw = w / 2 - r, hh = h / 2 - r
    const shape = new THREE.Shape()
    shape.moveTo(-hw, -hh)
    shape.lineTo(hw, -hh)
    shape.lineTo(hw, hh)
    shape.lineTo(-hw, hh)
    shape.closePath()
    const geo = new THREE.ExtrudeGeometry(shape, { depth: d - r * 2, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 4 })
    geo.center()
    return geo
  }

  function createMobiDick() {
    const g = new THREE.Group()
    const chassis = new THREE.Group()
    g.add(chassis)
    const mGrey   = std(0xc9d3de, { roughness: 0.22, metalness: 0.6 })
    const mBlack  = std(0x14161b, { roughness: 0.25, metalness: 0.35 })
    const mGlass  = std(0x3a5378, { roughness: 0.06, metalness: 0.85, emissive: 0x16284a, emissiveIntensity: 0.5 })
    const mBumper = std(0x2b2f38, { roughness: 0.75 })
    const mTail   = std(0xe53935, { emissive: 0xff1744, emissiveIntensity: 1.5, roughness: 0.2 })
    const mHead   = std(0xfff8dc, { emissive: 0xffe8a3, emissiveIntensity: 1.6, roughness: 0.2 })
    const mTire   = std(0x1a1c20, { roughness: 0.9 })
    const mRim    = std(0xdfe6ee, { roughness: 0.25, metalness: 0.75 })
    const mRed    = std(0xd92f4f, { roughness: 0.5 })
    const mGold   = std(0xffd45e, { roughness: 0.3, metalness: 0.6, emissive: 0xffb300, emissiveIntensity: 0.5 })
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat)
      m.position.set(x, y, z)
      m.rotation.set(rx, ry, rz)
      chassis.add(m)
      return m
    }

    add(roundedBox(1.78, 0.66, 2.7, 0.2), mGrey, 0, 0.6, 0)
    add(roundedBox(1.6, 0.68, 1.75, 0.24), mGrey, 0, 1.16, 0.24)
    add(roundedBox(1.56, 0.14, 1.66, 0.065), mBlack, 0, 1.52, 0.26)
    add(roundedBox(1.84, 0.26, 0.24, 0.1), mBumper, 0, 0.36, 1.33)
    add(roundedBox(1.84, 0.26, 0.24, 0.1), mBumper, 0, 0.36, -1.33)
    add(roundedBox(1.36, 0.44, 0.07, 0.03), mGlass, 0, 1.22, 1.1)
    add(roundedBox(1.36, 0.42, 0.07, 0.03), mGlass, 0, 1.22, -0.62, 0.2)
    for (const s of [-1, 1]) {
      add(roundedBox(0.07, 0.36, 0.62, 0.03), mGlass, s * 0.8, 1.22, -0.14)
      add(roundedBox(0.07, 0.36, 0.62, 0.03), mGlass, s * 0.8, 1.22, 0.6)
      add(roundedBox(0.22, 0.15, 0.14, 0.055), mBlack, s * 0.96, 1.02, -0.5)
      add(roundedBox(0.07, 0.07, 1.3, 0.025), mBlack, s * 0.6, 1.63, 0.26)
      add(roundedBox(0.3, 0.24, 0.09, 0.04), mTail, s * 0.66, 0.78, 1.34)
      add(new THREE.SphereGeometry(0.15, 16, 12), mHead, s * 0.6, 0.7, -1.33).scale.set(1.2, 0.85, 0.45)
      for (const z of [-0.84, 0.86]) {
        add(new THREE.TorusGeometry(0.36, 0.07, 8, 20, Math.PI), mBumper, s * 0.89, 0.32, z, 0, Math.PI / 2)
      }
    }
    add(new THREE.TorusGeometry(0.16, 0.055, 10, 20), std(0x2e7d46, { roughness: 0.8 }), 0, 1.02, 1.38)
    add(new THREE.SphereGeometry(0.055, 10, 8), mRed, 0.1, 0.9, 1.43)
    add(new THREE.SphereGeometry(0.045, 10, 8), mGold, -0.1, 1.14, 1.43)

    // Placa traseira Mercosul escrita "MOBI DICK"
    const plateTex = Tex.make(256, 88, (ctx, w, h) => {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#0038a8'; ctx.fillRect(0, 0, w, 20)
      ctx.strokeStyle = '#222222'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, w - 4, h - 4)
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px Arial'; ctx.textAlign = 'center'
      ctx.fillText('BRASIL', w / 2, 14)
      ctx.fillStyle = '#111111'; ctx.font = `800 38px ${CFG.FONT_DISPLAY}`; ctx.textBaseline = 'middle'
      ctx.fillText('MOBI DICK', w / 2, 56)
    })
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.26),
      new THREE.MeshBasicMaterial({ map: plateTex })
    )
    plate.position.set(0, 0.56, 1.35)
chassis.add(plate)

    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    const beams = [-1, 1].map(s => {
      const geo = new THREE.ConeGeometry(0.75, 4.2, 18, 1, true)
      geo.translate(0, -2.1, 0)
      const beam = new THREE.Mesh(geo, beamMat)
      beam.position.set(s * 0.6, 0.7, -1.4)
      beam.rotation.x = Math.PI / 2 - 0.05
      return beam
    })

    const wheels = []
    const wheelPos = [[-0.86, 0.3, -0.84], [0.86, 0.3, -0.84], [-0.86, 0.3, 0.86], [0.86, 0.3, 0.86]]
    wheelPos.forEach(([wx, wy, wz]) => {
      const wg = new THREE.Group()
      wg.rotation.order = 'YXZ'
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.24, 24), mTire)
      tire.rotation.z = Math.PI / 2
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 18), mRim)
      rim.rotation.z = Math.PI / 2
      wg.add(tire, rim)
      for (let i = 0; i < 3; i++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.3), mBlack)
        spoke.rotation.x = i * Math.PI / 3
        wg.add(spoke)
      }
      wg.position.set(wx, wy, wz)
      g.add(wg)
      wheels.push(wg)
    })

    addShadow(g, true, true)
    Gfx.bake(chassis)
    wheels.forEach(w => Gfx.bake(w))
    beams.forEach(b => chassis.add(b))
    g.userData = { wheels, chassis }
    return g
  }

  // ─── TRENÓ 3D ─────────────────────────────────────────────────────────────
  function createSled() {
    const g = new THREE.Group()
    const mWood = std(0x8d4a2d, { roughness: 0.65 })
    const mGold = std(0xffd45e, { roughness: 0.3, metalness: 0.7 })
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 2.2), mWood)
    deck.position.y = 0.26
    g.add(deck)
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 2.45), mGold)
      rail.position.set(s * 0.62, 0.08, 0)
      g.add(rail)
    }
    addShadow(g, true, true)
    return g
  }

  // ─── ESTRELA 3D DE 5 PONTAS COLECIONÁVEL ──────────────────────────────────
  function createStar3D(size = 0.5) {
    const g = createOrnament3D('star')
    g.scale.setScalar(size / 0.52)
    return g
  }

  // ─── ENFEITES DE NATAL 3D RECONHECÍVEIS (Estrela, Sino, Laço) ─────────────
  function createOrnament3D(kind = 'star', label = '') {
    const g = new THREE.Group()
    if (kind === 'bell') {
      // Sino de Natal 3D dourado + laço vermelho no topo
      const mGold = std(0xffd45e, { roughness: 0.20, metalness: 0.78, emissive: 0xffaa00, emissiveIntensity: 0.45 })
      const mRed  = std(0xe53935, { roughness: 0.35, emissive: 0xc62828, emissiveIntensity: 0.35 })
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.54, 0.72, 18), mGold)
      cup.position.y = 0.12
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.09, 10, 20), mGold)
      rim.rotation.x = Math.PI / 2; rim.position.y = -0.22
      const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), mGold)
      clapper.position.y = -0.32
      const bowL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), mRed)
      bowL.scale.set(1.35, 0.75, 0.65); bowL.position.set(-0.20, 0.56, 0)
      const bowR = bowL.clone(); bowR.position.x = 0.20
      g.add(cup, rim, clapper, bowL, bowR)
    } else if (kind === 'bow') {
      // Laço de Natal 3D rosa com nó dourado e fitas penduradas
      const mPink = std(0xff4d94, { roughness: 0.28, emissive: 0xe8457f, emissiveIntensity: 0.5 })
      const mGold = std(0xffd45e, { roughness: 0.22, metalness: 0.7, emissive: 0xffb300, emissiveIntensity: 0.45 })
      for (const s of [-1, 1]) {
        const loop = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), mPink)
        loop.scale.set(1.3, 0.88, 0.55)
        loop.position.set(s * 0.38, 0.16, 0)
        loop.rotation.z = s * 0.22
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.58, 0.10), mPink)
        tail.position.set(s * 0.20, -0.28, 0)
        tail.rotation.z = s * 0.28
        g.add(loop, tail)
      }
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), mGold)
      knot.position.y = 0.12
      g.add(knot)
    } else {
      // Estrela 3D de 5 pontas bem grande e brilhante
      const shape = new THREE.Shape()
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 0.62 : 0.27
        const a = (i / 10) * Math.PI * 2 + Math.PI / 2
        if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r)
        else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      }
      shape.closePath()
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.20, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 })
      geo.center()
      const mStar = std(0xffd45e, { roughness: 0.20, metalness: 0.7, emissive: 0xffb300, emissiveIntensity: 0.75 })
      g.add(new THREE.Mesh(geo, mStar))
    }

    if (label) {
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: Tex.glow(kind === 'bow' ? '#ff6fa5' : '#ffd45e'),
        transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false
      }))
      halo.scale.set(2.4, 2.4, 1)
      g.add(halo)

      const lb = Tex.label(label, { size: 34, color: '#ffffff' })
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: lb.tex, transparent: true, depthWrite: false }))
      sp.scale.set(0.44 * lb.aspect, 0.44, 1)
      sp.position.y = 1.05
      g.add(sp)
    }
    addShadow(g, true, false)
    return g
  }

  // ─── BALA / DOCE EMBRULHADO 3D (Mundo Gaturro) ────────────────────────────
  function createCandy3D() {
    const g = new THREE.Group()
    const mBody = std(0xff4d94, { roughness: 0.32, emissive: 0xe8457f, emissiveIntensity: 0.35 })
    const mWrap = std(0xffffff, { roughness: 0.4, emissive: 0xffd3e2, emissiveIntensity: 0.25 })
    const mStripe = std(0xfff5f8, { roughness: 0.35 })

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), mBody)
    body.scale.set(1.25, 0.92, 0.92)
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 16), mStripe)
    band.rotation.y = Math.PI / 2
    g.add(body, band)

    // Pontinhas do papelzinho torcido dos dois lados
    for (const s of [-1, 1]) {
      const twist = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 10), mWrap)
      twist.rotation.z = s * Math.PI / 2
      twist.position.x = s * 0.34
      g.add(twist)
    }
    g.rotation.z = 0.28
    addShadow(g, true, false)
    return g
  }

  // ─── GIFT CARD SEPHORA 3D ─────────────────────────────────────────────────
  function createSephoraCard() {
    const g = new THREE.Group()
    const faceTex = Tex.make(768, 440, (ctx, w, h) => {
      const bg = ctx.createLinearGradient(0, 0, w, h)
      bg.addColorStop(0, '#1e1e26'); bg.addColorStop(0.5, '#101014'); bg.addColorStop(1, '#261824')
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h)
      // Listras sutis à esquerda
      ctx.fillStyle = 'rgba(255,255,255,0.045)'
      for (let i = 0; i < 4; i++) ctx.fillRect(36 + i * 28, 0, 14, h)
      // Fita rosa só no canto superior direito
      ctx.fillStyle = '#e8457f'
      ctx.beginPath()
      ctx.moveTo(w - 190, 0); ctx.lineTo(w - 110, 0); ctx.lineTo(w, 110); ctx.lineTo(w, 190); ctx.closePath()
      ctx.fill()
      // Borda interna dourada
      ctx.strokeStyle = 'rgba(255,212,94,0.45)'; ctx.lineWidth = 4
      ctx.strokeRect(18, 18, w - 36, h - 36)
      // Texto central limpo
      ctx.textAlign = 'center'
      ctx.font = `700 66px ${CFG.FONT_DISPLAY}`
      ctx.fillStyle = '#ffffff'
      ctx.fillText('S E P H O R A', w / 2, h * 0.47)
      const lg = ctx.createLinearGradient(w * 0.25, 0, w * 0.75, 0)
      lg.addColorStop(0, 'rgba(255,212,94,0)'); lg.addColorStop(0.5, '#ffd45e'); lg.addColorStop(1, 'rgba(255,212,94,0)')
      ctx.fillStyle = lg; ctx.fillRect(w * 0.25, h * 0.56, w * 0.5, 3)
      ctx.font = `700 24px ${CFG.FONT_TEXT}`
      ctx.fillStyle = '#ffd45e'
      ctx.fillText('G I F T   C A R D', w / 2, h * 0.68)
      ctx.textAlign = 'left'
      ctx.font = `600 italic 22px ${CFG.FONT_TEXT}`
      ctx.fillStyle = '#ffd3e2'
      ctx.fillText('Para: Nic', 44, h - 40)
    })

    const mGold = std(0xffd45e, { roughness: 0.22, metalness: 0.8 })
    const mFace = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.3, metalness: 0.25 })
    const mBack = std(0x16141c, { roughness: 0.4, metalness: 0.3 })
    const card = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.55, 0.14), [mGold, mGold, mGold, mGold, mFace, mBack])
    g.add(card)
    addShadow(g, true, false)
    return g
  }

  // ─── CAIXA DE PRESENTE 3D COM TAMPA ARTICULADA ────────────────────────────
  function createGiftBox() {
    const g = new THREE.Group()
    const mBox = std(0xe8457f, { roughness: 0.42 })
    const mRib = std(0xffd45e, { roughness: 0.25, metalness: 0.6 })

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.15, 1.5), mBox)
    base.position.y = 0.575
    g.add(base)

    const r1 = new THREE.Mesh(new THREE.BoxGeometry(1.54, 1.16, 0.28), mRib)
    r1.position.y = 0.575
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.16, 1.54), mRib)
    r2.position.y = 0.575
    g.add(r1, r2)

    const lidPivot = new THREE.Group()
    lidPivot.position.set(0, 1.18, -0.75)
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.28, 1.66), mBox)
    lid.position.set(0, 0.14, 0.75)
    const lr1 = new THREE.Mesh(new THREE.BoxGeometry(1.69, 0.30, 0.28), mRib)
    lr1.position.set(0, 0.14, 0.75)
    const lr2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.30, 1.69), mRib)
    lr2.position.set(0, 0.14, 0.75)
    lidPivot.add(lid, lr1, lr2)
    g.add(lidPivot)

    addShadow(g, true, true)
    g.userData = { lidPivot }
    return g
  }

  return {
    std, addShadow,
    createLuke, animateLuke,
    createPitorro, createMakeup, createTWDChar,
    createPineTree, createTheBean, createMobiDick, createSled, createStar3D,
    createOrnament3D, createCandy3D,
    createSephoraCard, createGiftBox
  }
})()
