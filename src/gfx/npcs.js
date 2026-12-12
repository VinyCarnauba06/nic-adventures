const NPCs = (() => {
  const std = (color, opts) => Models.std(color, opts)
  const faceCache = {}
  const R = 0.40
  const HEAD_Y = 0.36
  const INK = '#24121f'

  let outlineMat = null

  function mesh(geo, mat, parent, pos, scale, rot) {
    const m = new THREE.Mesh(geo, mat)
    if (pos) m.position.set(...pos)
    if (scale) m.scale.set(...scale)
    if (rot) m.rotation.set(...rot)
    parent.add(m)
    return m
  }

  const ball = (r, mat, parent, pos, scale, rot) => mesh(new THREE.SphereGeometry(r, 20, 16), mat, parent, pos, scale, rot)
  const capsule = (r, len, mat, parent, pos, rot) => mesh(new THREE.CapsuleGeometry(r, len, 6, 16), mat, parent, pos, null, rot)
  const box = (w, h, d, mat, parent, pos, rot) => mesh(new THREE.BoxGeometry(w, h, d), mat, parent, pos, null, rot)
  const ring = (r, tube, mat, parent, pos, rot, arc) => mesh(new THREE.TorusGeometry(r, tube, 10, 32, arc ?? Math.PI * 2), mat, parent, pos, null, rot)

  function group(parent, pos) {
    const g = new THREE.Group()
    if (pos) g.position.set(...pos)
    parent.add(g)
    return g
  }

  function outline(target, width = 0.016) {
    outlineMat = outlineMat || new THREE.MeshBasicMaterial({ color: 0x2a1028, side: THREE.BackSide })
    const geo = target.geometry.clone()
    const p = geo.attributes.position
    const n = geo.attributes.normal
    const s = target.scale
    for (let i = 0; i < p.count; i++) {
      p.setXYZ(i, p.getX(i) + n.getX(i) * width / s.x, p.getY(i) + n.getY(i) * width / s.y, p.getZ(i) + n.getZ(i) * width / s.z)
    }
    const o = new THREE.Mesh(geo, outlineMat)
    o.userData.outline = true
    target.add(o)
    return target
  }

  function bakeRig(root) {
    const u = root.userData.npc
    const bones = [u.body, u.torso, u.head, ...u.arms, ...(u.elbows || []), ...u.legs, ...(u.hands || [])]
    const orbit = root.userData.orbit
    bones.forEach(bone => Gfx.bake(bone, [...bones.filter(other => other !== bone), ...(orbit ? [orbit] : [])]))
  }

  function finishShadows(root) {
    root.traverse(c => {
      if (c.isMesh) {
        c.castShadow = !c.userData.outline
        c.receiveShadow = false
      }
    })
  }

  function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2)
    ctx.fill()
  }

  function curve(ctx, x0, y0, cx, cy, x1, y1, color, width) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.quadraticCurveTo(cx, cy, x1, y1)
    ctx.stroke()
  }

  function softSpot(ctx, x, y, r, rgb, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, `rgba(${rgb},${alpha})`)
    g.addColorStop(1, `rgba(${rgb},0)`)
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }

  function paintBeard(ctx, style, color) {
    const cx = 512
    const full = style === 'full'
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(cx - 118, 300)
    ctx.bezierCurveTo(cx - 116, 385, cx - 62, 430, cx, 432)
    ctx.bezierCurveTo(cx + 62, 430, cx + 116, 385, cx + 118, 300)
    ctx.bezierCurveTo(cx + 78, 352, cx + 44, 326, cx, 324)
    ctx.bezierCurveTo(cx - 44, 326, cx - 78, 352, cx - 118, 300)
    ctx.closePath()
    ctx.globalAlpha = full ? 0.96 : 0.24
    ctx.fillStyle = color
    ctx.fill()
    ctx.clip()
    const rnd = Util.rng(17)
    ctx.globalAlpha = full ? 0.55 : 0.45
    for (let i = 0; i < (full ? 520 : 420); i++) {
      const x = cx - 120 + rnd() * 240, y = 300 + rnd() * 135
      curve(ctx, x, y, x + 1, y + 3, x + (rnd() - 0.5) * 4, y + 6, full ? (rnd() > 0.5 ? '#7a5638' : '#2e1d12') : color, 1.8)
    }
    ctx.restore()
    ctx.globalAlpha = 1
  }

  function paintMouth(ctx, kind) {
    const cx = 512, y = 350
    if (kind === 'talk') {
      ellipse(ctx, cx, y + 6, 24, 21, '#4a1420')
      ellipse(ctx, cx, y + 17, 15, 8, '#e0687a')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(cx - 15, y - 13, 30, 8)
    } else if (kind === 'grin') {
      ctx.fillStyle = '#4a1420'
      ctx.beginPath()
      ctx.moveTo(cx - 36, y - 6)
      ctx.quadraticCurveTo(cx, y + 2, cx + 36, y - 6)
      ctx.quadraticCurveTo(cx + 24, y + 30, cx, y + 30)
      ctx.quadraticCurveTo(cx - 24, y + 30, cx - 36, y - 6)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.moveTo(cx - 31, y - 4)
      ctx.quadraticCurveTo(cx, y + 3, cx + 31, y - 4)
      ctx.quadraticCurveTo(cx, y + 18, cx - 31, y - 4)
      ctx.fill()
    } else {
      curve(ctx, cx - 30, y, cx, y + 26, cx + 30, y, '#7a2f36', 8)
      curve(ctx, cx - 34, y - 3, cx - 31, y, cx - 28, y + 1, '#7a2f36', 5)
      curve(ctx, cx + 34, y - 3, cx + 31, y, cx + 28, y + 1, '#7a2f36', 5)
    }
  }

  function paintEye(ctx, x, side, look, closed) {
    const y = 264
    if (closed) {
      curve(ctx, x - 29, y + 4, x, y + 24, x + 29, y + 4, INK, 9)
    } else {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(look.eyeW ?? 1, look.eyeH ?? 1)
      ctx.translate(-x, -y)
      ellipse(ctx, x, y, 29, 35, '#ffffff')
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(x, y, 29, 35, 0, 0, Math.PI * 2)
      ctx.clip()
      const g = ctx.createLinearGradient(0, y - 26, 0, y + 30)
      g.addColorStop(0, '#140a0a')
      g.addColorStop(1, look.eyes)
      ellipse(ctx, x - side * 3, y + 3, 22, 28, g)
      ellipse(ctx, x - side * 3, y + 3, 10, 13, '#10080a')
      ellipse(ctx, x - side * 3 - 8, y - 10, 9, 10, '#ffffff')
      ellipse(ctx, x - side * 3 + 9, y + 15, 4, 4, 'rgba(255,255,255,0.85)')
      ctx.restore()
      curve(ctx, x - 31, y - 12, x, y - 50, x + 31, y - 12, INK, 10)
      if (look.lashes) {
        curve(ctx, x + side * 27, y - 20, x + side * 37, y - 24, x + side * 41, y - 33, INK, 6)
      }
      ctx.restore()
    }
    curve(ctx, x - side * 30, 214 + (look.stern ? 16 : 3), x, 196, x + side * 34, 214 - (look.stern ? 2 : 0), look.brow, look.browWidth ?? 12)
  }

  function paintFace(look, mouth, closed) {
    return Tex.make(1024, 512, (ctx, w, h) => {
      ctx.fillStyle = look.skin
      ctx.fillRect(0, 0, w, h)
      const shade = ctx.createLinearGradient(0, 300, 0, h)
      shade.addColorStop(0, 'rgba(120,55,35,0)')
      shade.addColorStop(1, 'rgba(120,55,35,0.28)')
      ctx.fillStyle = shade
      ctx.fillRect(0, 300, w, h - 300)
      for (const s of [-1, 1]) softSpot(ctx, 512 + s * 106, 320, 46, '236,80,96', look.blush ?? 0.34)
      if (look.beard) paintBeard(ctx, look.beard, look.beardColor)
      for (const s of [-1, 1]) paintEye(ctx, 512 + s * 60, s, look, closed)
      paintMouth(ctx, mouth)
      if (look.braces && mouth === 'grin') {
        curve(ctx, 484, 354, 512, 361, 540, 354, '#8d99a8', 3)
        ctx.fillStyle = '#8d99a8'
        for (let x = 488; x <= 536; x += 12) ctx.fillRect(x - 2, 354, 5, 6)
      }
      if (look.mustache) {
        curve(ctx, 476, 336, 494, 320, 512, 327, look.beardColor, look.beard === 'full' ? 14 : 5)
        curve(ctx, 548, 336, 530, 320, 512, 327, look.beardColor, look.beard === 'full' ? 14 : 5)
      }
      if (look.dimples) {
        for (const s of [-1, 1]) curve(ctx, 512 + s * 50, 346, 512 + s * 57, 354, 512 + s * 52, 364, 'rgba(150,70,60,0.55)', 4)
      }
    })
  }

  function faces(id, look) {
    return faceCache[id] || (faceCache[id] = {
      open: paintFace(look, look.mouth || 'smile', false),
      blink: paintFace(look, look.mouth || 'smile', true),
      talk: paintFace(look, 'talk', false)
    })
  }

  function hairCap(parent, mat, { front = 0.55, side = 0.08, back = -0.5, puff = 1.07, part = 0, quiff = 0 } = {}) {
    const radius = R * puff
    const geo = new THREE.SphereGeometry(radius, 56, 40)
    const p = geo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      const a = Math.abs(Math.atan2(x, z))
      let limit
      if (a < 0.7) limit = front + part * (x / radius)
      else if (a < 1.5) limit = Util.lerp(front + part * (x / radius), side, Util.smoothstep(0.7, 1.5, a))
      else limit = Util.lerp(side, back, Util.smoothstep(1.5, 2.6, a))
      if (y / radius < limit) {
        const h = Math.hypot(x, z) || 1
        const k = Math.sqrt(1 - limit * limit) * R * 1.004 / h
        p.setXYZ(i, x * k, limit * R * 1.004, z * k)
      } else if (quiff) {
        const w = Util.smoothstep(limit, 0.96, y / radius) * Util.smoothstep(-0.45, 0.75, z / radius)
        p.setXYZ(i, x * (1 - w * 0.12), y + quiff * w, z + quiff * 0.45 * w)
      }
    }
    geo.computeVertexNormals()
    return mesh(geo, mat, parent)
  }

  function lock(parent, mat, pos, scale, rot) {
    return ball(1, mat, parent, pos, scale, rot)
  }

  function strand(parent, mat, points, radius) {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)))
    mesh(new THREE.TubeGeometry(path, 14, radius, 8, false), mat, parent)
    ball(radius * 1.05, mat, parent, points[points.length - 1])
  }

  function torsoGeo(scale = 1, phiStart = 0, phiLength = Math.PI * 2) {
    const profile = [[0.001, 0.50], [0.19, 0.515], [0.232, 0.60], [0.215, 0.73], [0.248, 0.89], [0.262, 0.99], [0.215, 1.08], [0.10, 1.135], [0.001, 1.15]]
    return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r * scale, y)), 32, phiStart, phiLength)
  }

  function buildHumanoid(id, look) {
    const root = new THREE.Group()
    const body = group(root)
    const mSkin = std(look.skin, { roughness: 0.62 })
    const mShirt = std(look.shirt, { roughness: 0.75 })
    const mSleeve = look.jacket ? std(look.jacket, { roughness: look.leather ? 0.34 : 0.78, metalness: look.leather ? 0.2 : 0.03 }) : mShirt
    const mFore = look.bareArms ? (look.foreTexture ? new THREE.MeshStandardMaterial({ map: look.foreTexture, roughness: 0.62 }) : mSkin) : mSleeve
    const mPants = std(look.pants, { roughness: 0.85 })
    const mShoe = std(look.shoes, { roughness: 0.4, metalness: 0.1 })
    const mSole = std(look.sole ?? 0xece6e0, { roughness: 0.7 })

    const legs = []
    for (const s of [-1, 1]) {
      const leg = group(body, [s * 0.125, 0.58, 0])
      outline(capsule(0.098, 0.30, mPants, leg, [0, -0.22, 0]), 0.013)
      outline(ball(1, mShoe, leg, [0, -0.485, 0.05], [0.118, 0.085, 0.17]), 0.013)
      ball(1, mSole, leg, [0, -0.54, 0.052], [0.124, 0.036, 0.176])
      legs.push(leg)
    }

    const torso = group(body)
    const trunk = mesh(torsoGeo(), mShirt, torso, null, [1, 1, 0.76])
    outline(trunk)
    ball(1, mPants, torso, [0, 0.575, 0], [0.228, 0.085, 0.172])
    ring(0.215, 0.022, std(0x241a1c, { roughness: 0.5 }), torso, [0, 0.625, 0], [Math.PI / 2, 0, 0]).scale.set(1.04, 0.77, 1)

    if (look.jacket) {
      const mJacket = mSleeve.clone()
      mJacket.side = THREE.DoubleSide
      mesh(torsoGeo(1.09, 0.42, Math.PI * 2 - 0.84), mJacket, torso, null, [1, 1, 0.8])
      for (const s of [-1, 1]) {
        box(0.085, 0.2, 0.025, mSleeve, torso, [s * 0.14, 0.98, 0.205], [-0.14, s * 0.28, -s * 0.42])
        if (look.leather) box(0.014, 0.34, 0.012, std(0xcfd6de, { metalness: 0.85, roughness: 0.2 }), torso, [s * 0.108, 0.80, 0.19], [0, s * 0.42, 0])
      }
    } else {
      ring(0.105, 0.024, std(look.collar ?? look.shirt, { roughness: 0.8 }), torso, [0, 1.11, 0.008], [Math.PI / 2 + 0.12, 0, 0])
    }

    const arms = []
    const elbows = []
    const hands = []
    for (const s of [-1, 1]) {
      const arm = group(torso, [s * 0.285, 1.0, 0])
      outline(capsule(0.08, 0.15, mSleeve, arm, [0, -0.10, 0]), 0.012)
      const elbow = group(arm, [0, -0.22, 0])
      outline(capsule(0.068, 0.13, mFore, elbow, [0, -0.085, 0]), 0.012)
      if (look.bareArms) ring(0.072, 0.02, mSleeve, elbow, [0, -0.005, 0], [Math.PI / 2, 0, 0])
      const hand = group(elbow, [0, -0.225, 0])
      outline(ball(1, mSkin, hand, [0, 0, 0], [0.076, 0.088, 0.07]), 0.011)
      ball(0.032, mSkin, hand, [-s * 0.058, 0.02, 0.035])
      arms.push(arm)
      elbows.push(elbow)
      hands.push(hand)
    }

    mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.11, 18), mSkin, torso, [0, 1.15, 0])

    const head = group(torso, [0, 1.16, 0])
    const skull = group(head, [0, HEAD_Y, 0])
    skull.scale.set(...(look.shape || [1.03, 0.97, 0.96]))
    const textures = faces(id, look)
    const faceMat = new THREE.MeshStandardMaterial({ map: textures.open, roughness: 0.64, metalness: 0 })
    const face = mesh(new THREE.SphereGeometry(R, 48, 36, -Math.PI / 2), faceMat, skull)
    outline(face, 0.018)
    ball(0.033, mSkin, skull, [0, -0.085, R - 0.006], [1.05, 0.9, 0.9])
    for (const s of [-1, 1]) {
      outline(ball(1, mSkin, skull, [s * (R - 0.004), -0.045, -0.01], [0.04, 0.085, 0.062]), 0.01)
      ball(1, std(0xc06a5c, { roughness: 0.8 }), skull, [s * (R + 0.03), -0.045, 0], [0.014, 0.043, 0.028])
    }

    root.userData = {
      npc: { kind: 'human', body, torso, head, arms, elbows, legs, hands, faceMat, textures, pose: look.pose || 'idle' }
    }
    return { root, body, torso, head, skull, arms, elbows, hands }
  }

  function tattooTexture() {
    return faceCache.tattoo || (faceCache.tattoo = Tex.make(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#d29a74'
      ctx.fillRect(0, 0, w, h)
      const rnd = Util.rng(31)
      ctx.strokeStyle = 'rgba(28,36,52,0.7)'
      ctx.lineWidth = 4
      for (let i = 0; i < 26; i++) {
        const x = rnd() * w, y = 60 + rnd() * 140
        ctx.beginPath()
        ctx.arc(x, y, 6 + rnd() * 16, rnd() * 6, rnd() * 6 + 3)
        ctx.stroke()
        curve(ctx, x, y, x + 18, y - 14, x + 30, y + rnd() * 20, 'rgba(28,36,52,0.55)', 3)
      }
    }))
  }

  const BAND = {
    harry: {
      skin: '#f6cba9', eyes: '#3f8f55', brow: '#3d2414', mouth: 'grin', dimples: true, eyeH: 0.95,
      shape: [1.04, 0.99, 0.96], shirt: 0x1f1f2a, pants: 0x191a22, shoes: 0x8a5a34, sole: 0x3a2418, hair: 0x56331d
    },
    zayn: {
      skin: '#cf9670', eyes: '#6b3d1c', brow: '#100c0d', browWidth: 18, lashes: true, mouth: 'smile', blush: 0.14,
      eyeH: 0.88, shape: [0.99, 1.02, 0.96], beard: 'stubble', beardColor: '#241816', mustache: true,
      shirt: 0xf4f4f6, jacket: 0x1d1d24, leather: true, bareArms: true, pants: 0x191a22, shoes: 0x141418, sole: 0x2c2e36, hair: 0x141116
    },
    niall: {
      skin: '#f9d6ba', eyes: '#3d8ad6', brow: '#8a6128', browWidth: 10, mouth: 'grin', blush: 0.55, braces: true,
      shape: [1.06, 0.95, 0.97], shirt: 0x2e7d5b, collar: 0xf4f4f0, pants: 0xb9a37a, shoes: 0xf2f2f2, hair: 0xecc766
    },
    louis: {
      skin: '#f4c6a4', eyes: '#4a9ad0', brow: '#4a2e1a', mouth: 'grin', eyeW: 0.95, eyeH: 0.9,
      shape: [1.0, 0.97, 0.96], beard: 'stubble', beardColor: '#7a5a44',
      shirt: 0x2f4f86, collar: 0xffffff, pants: 0xb5543f, shoes: 0xffffff, hair: 0x6a452a
    },
    liam: {
      skin: '#eebb97', eyes: '#6a4020', brow: '#33200f', browWidth: 14, mouth: 'smile', eyeH: 0.84,
      shape: [1.02, 0.98, 0.96], beard: 'stubble', beardColor: '#3c2618',
      shirt: 0xf1ead9, jacket: 0x8a2f36, pants: 0x23232e, shoes: 0xb8863b, sole: 0xf0e2c0, hair: 0x452c1a
    }
  }

  const BAND_IDS = ['harry', 'zayn', 'niall', 'louis', 'liam']

  function microphone(hand) {
    const g = group(hand, [0, -0.005, 0.055])
    g.rotation.x = Math.PI / 2 - 0.15
    mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.22, 12), std(0x1c1a22, { roughness: 0.35, metalness: 0.4 }), g, [0, 0.02, 0])
    ball(0.058, std(0xc9d2dc, { metalness: 0.75, roughness: 0.3 }), g, [0, 0.16, 0])
    ring(0.05, 0.01, std(0xe8457f), g, [0, 0.135, 0], [Math.PI / 2, 0, 0])
  }

  function styleHarry(n, mHair) {
    hairCap(n.skull, mHair, { front: 0.60, side: -0.4, back: -0.7, puff: 1.08 })
    const rnd = Util.rng(5)
    const curls = 190
    const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.082, 10, 8), mHair, curls)
    const d = new THREE.Object3D()
    let used = 0
    for (let i = 0; i < curls * 3 && used < curls; i++) {
      const y = 1 - (i / (curls * 3 - 1)) * 2
      const rr = Math.sqrt(1 - y * y)
      const th = i * 2.39996
      const x = Math.cos(th) * rr, z = Math.sin(th) * rr
      const front = z > 0.45
      const limit = front ? 0.64 : (z > -0.2 ? -0.46 : -0.74)
      if (y < limit) continue
      d.position.set(x * R * 1.10, y * R * 1.12 + 0.015, z * R * 1.10)
      d.scale.setScalar(0.75 + rnd() * 0.45)
      d.updateMatrix()
      inst.setMatrixAt(used++, d.matrix)
    }
    inst.count = used
    n.skull.add(inst)
    const mBoa = std(0xff5f9e, { roughness: 0.9, emissive: 0xff4d94, emissiveIntensity: 0.22 })
    const boa = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.07, 0), mBoa, 90)
    for (let i = 0; i < 90; i++) {
      const t = i / 90
      const a = t * Math.PI * 2
      const front = Math.max(0, Math.cos(a))
      d.position.set(
        Math.sin(a) * (0.255 + rnd() * 0.035),
        1.09 - front * front * 0.17 + (rnd() - 0.5) * 0.06,
        Math.cos(a) * (0.205 + rnd() * 0.035)
      )
      d.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6)
      d.scale.setScalar(0.8 + rnd() * 0.5)
      d.updateMatrix()
      boa.setMatrixAt(i, d.matrix)
    }
    n.torso.add(boa)
    for (let i = 0; i < 14; i++) {
      const y = 1.0 - i * 0.032
      ball(0.058 - i * 0.0012, mBoa, n.torso, [0.16 + Math.sin(i * 1.7) * 0.018, y, 0.215 + Math.sin(i * 0.9) * 0.012])
    }
    microphone(n.hands[1])
  }

  function styleZayn(n, mHair) {
    hairCap(n.skull, mHair, { front: 0.6, side: 0.1, back: -0.45, puff: 1.05, quiff: 0.1 })
    for (let i = 0; i < 6; i++) {
      const x = -0.2 + i * 0.075
      strand(n.skull, mHair, [[x - 0.03, 0.30, 0.31], [x, 0.46 - Math.abs(x) * 0.25, 0.30], [x + 0.06, 0.50 - Math.abs(x) * 0.35, 0.12], [x + 0.08, 0.42 - Math.abs(x) * 0.3, -0.1]], 0.045)
    }
    strand(n.skull, std(0xd9b36a, { roughness: 0.6 }), [[-0.085, 0.36, 0.345], [-0.05, 0.49, 0.33], [0.01, 0.52, 0.24]], 0.018)
    const mSilver = std(0xd8e0e8, { roughness: 0.18, metalness: 0.88 })
    for (const s of [-1, 1]) ring(0.028, 0.008, mSilver, n.skull, [s * (R + 0.015), -0.13, 0], [0, Math.PI / 2, 0])
    microphone(n.hands[1])
  }

  function styleNiall(n, mHair) {
    hairCap(n.skull, std(0x8a6230, { roughness: 0.75 }), { front: 0.62, side: 0.05, back: -0.48, puff: 1.045 })
    const spikes = [[-0.18, 0.37, 0.19, 0.35], [-0.07, 0.42, 0.23, 0.15], [0.05, 0.43, 0.23, -0.1], [0.17, 0.38, 0.19, -0.35], [0.0, 0.47, 0.06, -0.05], [-0.13, 0.44, 0.03, 0.25], [0.13, 0.44, 0.03, -0.25]]
    for (const [x, y, z, rz] of spikes) lock(n.skull, mHair, [x, y, z], [0.085, 0.14, 0.095], [-0.35, 0, rz])
    lock(n.skull, mHair, [0.0, 0.36, 0.02], [0.3, 0.13, 0.3], [0, 0, 0])
    const mWood = std(0xc98a45, { roughness: 0.42 })
    const mDark = std(0x3a2416, { roughness: 0.6 })
    const guitar = group(n.torso, [-0.02, 0.70, 0.29])
    guitar.rotation.z = -1.12
    guitar.scale.setScalar(0.88)
    for (const [y, r] of [[-0.09, 0.22], [0.16, 0.165]]) {
      outline(mesh(new THREE.CylinderGeometry(r, r, 0.11, 28), mWood, guitar, [0, y, 0], null, [Math.PI / 2, 0, 0]), 0.012)
    }
    mesh(new THREE.CircleGeometry(0.07, 20), mDark, guitar, [0, -0.02, 0.058])
    box(0.008, 0.72, 0.006, std(0xf4efe4), guitar, [0, 0.35, 0.064])
    box(0.075, 0.6, 0.05, mDark, guitar, [0, 0.55, 0])
    box(0.12, 0.15, 0.055, mWood, guitar, [0, 0.9, 0])
    box(0.05, 0.6, 0.02, std(0x2a1a14, { roughness: 0.8 }), n.torso, [0, 0.89, 0.205], [0, 0, 0.62])
  }

  function styleLouis(n, mHair) {
    hairCap(n.skull, mHair, { front: 0.64, side: 0.05, back: -0.46, puff: 1.055, part: -0.16, quiff: 0.07 })
    const fringe = [[-0.19, 0.27, 0.31, 0.75], [-0.09, 0.30, 0.34, 0.62], [0.02, 0.33, 0.33, 0.5], [0.13, 0.33, 0.30, 0.4], [0.23, 0.30, 0.22, 0.3]]
    for (const [x, y, z, rz] of fringe) lock(n.skull, mHair, [x, y, z], [0.14, 0.062, 0.085], [-0.35, x * 1.2, rz * 0.6])
    const mWhite = std(0xffffff, { roughness: 0.8 })
    for (const y of [0.70, 0.81, 0.92]) {
      const r = y < 0.75 ? 0.217 : (y < 0.85 ? 0.233 : 0.254)
      ring(r, 0.016, mWhite, n.torso, [0, y, 0], [Math.PI / 2, 0, 0]).scale.set(1.01, 0.77, 1)
    }
    const mRed = std(0xd33a3a, { roughness: 0.6 })
    for (const s of [-1, 1]) box(0.045, 0.42, 0.018, mRed, n.torso, [s * 0.13, 0.85, 0.2], [-0.08, s * 0.4, 0])
    microphone(n.hands[1])
  }

  function styleLiam(n, mHair) {
    hairCap(n.skull, mHair, { front: 0.6, side: 0.14, back: -0.45, puff: 1.035, quiff: 0.07 })
    const mGold = std(0xffd45e, { metalness: 0.8, roughness: 0.22, emissive: 0xffb300, emissiveIntensity: 0.35 })
    ring(0.14, 0.012, mGold, n.torso, [0, 1.07, 0.085], [Math.PI / 2 + 0.55, 0, 0])
    ball(0.032, mGold, n.torso, [0, 0.985, 0.2], [1, 1.2, 0.45])
    ball(0.022, std(0x8a5038, { roughness: 0.8 }), n.torso, [0.075, 1.17, 0.058], [1.2, 0.8, 0.5])
    microphone(n.hands[1])
  }

  const BAND_STYLES = { harry: styleHarry, zayn: styleZayn, niall: styleNiall, louis: styleLouis, liam: styleLiam }

  function nameTag(root, text, color, y) {
    const lb = Tex.label(text, { size: 40, color })
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: lb.tex, transparent: true, depthWrite: false }))
    sp.scale.set(0.46 * lb.aspect, 0.46, 1)
    sp.position.y = y
    root.add(sp)
  }

  function member(id, label) {
    const look = { ...BAND[id], pose: id === 'niall' ? 'strum' : 'sing' }
    if (id === 'zayn') look.foreTexture = tattooTexture()
    const n = buildHumanoid(id, look)
    BAND_STYLES[id](n, std(look.hair, { roughness: 0.72, metalness: 0.04 }))
    finishShadows(n.root)
    bakeRig(n.root)

    const golden = id === 'liam'
    if (golden) {
      const orbit = group(n.root)
      const mStar = std(0xffd45e, { emissive: 0xffc400, emissiveIntensity: 1.0, roughness: 0.2 })
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2
        ball(0.001, mStar, orbit)
        mesh(new THREE.OctahedronGeometry(0.085), mStar, orbit, [Math.cos(a) * 0.82, 1.15 + Math.sin(a) * 0.62, -0.2])
      }
      n.root.userData.orbit = orbit
    }

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: Tex.glow(golden ? '#ffd45e' : '#ff8fb1'),
      transparent: true, opacity: golden ? 0.5 : 0.3, blending: THREE.AdditiveBlending, depthWrite: false
    }))
    halo.scale.set(2.5, 2.7, 1)
    halo.position.set(0, 1.1, -0.5)
    n.root.add(halo)

    if (label) nameTag(n.root, label, golden ? '#ffe899' : '#ffffff', 2.4)
    return n.root
  }

  function createZayn(label = 'Zayn Malik') {
    return member('zayn', label)
  }

  function createMember(idx = 0, label = '') {
    const id = BAND_IDS[idx % BAND_IDS.length]
    if (id === 'zayn') {
      const fallback = createZayn('')
      const holder = Characters.loadGLB('zayn', { targetHeight: 2.05, label, fallback })
      holder.userData.fallbackMesh = fallback
      return holder
    }
    return member(id, label)
  }

  const ZOMBIES = [
    { skin: '#9cc46a', shirt: 0x6a4f86, pants: 0x3f5a70, hair: 0x2f3b22, tuft: 3 },
    { skin: '#8fbf8a', shirt: 0x9a5a4a, pants: 0x4a4438, hair: 0x4a2f2a, tuft: 7 },
    { skin: '#b3c765', shirt: 0x3f7a78, pants: 0x3a3a52, hair: 0x26242c, tuft: 11 }
  ]

  function paintZombie(look, closed, biting) {
    return Tex.make(1024, 512, (ctx, w, h) => {
      ctx.fillStyle = look.skin
      ctx.fillRect(0, 0, w, h)
      const rnd = Util.rng(look.tuft * 13)
      for (let i = 0; i < 46; i++) ellipse(ctx, rnd() * w, 60 + rnd() * 420, 6 + rnd() * 22, 5 + rnd() * 15, 'rgba(66,102,40,0.28)')
      for (const s of [-1, 1]) {
        const x = 512 + s * 66
        softSpot(ctx, x, 268, 62, '52,40,70', 0.75)
        const r = s < 0 ? 37 : 28
        if (closed) {
          curve(ctx, x - 28, 270, x, 284, x + 28, 270, INK, 9)
        } else {
          ellipse(ctx, x, 266, r, r, '#fff6c4')
          ctx.strokeStyle = '#3a4a1e'
          ctx.lineWidth = 6
          ctx.beginPath()
          ctx.arc(x, 266, r, 0, Math.PI * 2)
          ctx.stroke()
          ellipse(ctx, x + s * -5, 270 + (s < 0 ? 0 : -5), s < 0 ? 13 : 8, s < 0 ? 13 : 8, '#c5232b')
          ellipse(ctx, x - 12, 256, 6, 6, '#ffffff')
        }
        curve(ctx, x - s * 36, 228, x, 208, x + s * 36, 206 + (s < 0 ? -6 : 10), '#3f5c24', 11)
      }
      const open = biting ? 30 : 16
      ctx.fillStyle = '#43142a'
      ctx.beginPath()
      ctx.moveTo(452, 344)
      ctx.quadraticCurveTo(512, 326, 576, 350)
      ctx.quadraticCurveTo(540, 344 + open * 2, 506, 340 + open * 2)
      ctx.quadraticCurveTo(470, 344 + open, 452, 344)
      ctx.fill()
      ctx.fillStyle = '#f4f0cf'
      for (const [x, y, d] of [[476, 338, 16], [498, 334, 10], [542, 340, 17], [510, 340 + open * 1.5, -14], [532, 340 + open * 1.4, -10]]) {
        ctx.beginPath()
        ctx.moveTo(x - 8, y)
        ctx.lineTo(x + 8, y + 1)
        ctx.lineTo(x, y + d)
        ctx.fill()
      }
      curve(ctx, 350, 214, 390, 240, 428, 226, '#4d6b30', 6)
      for (const x of [366, 386, 408]) curve(ctx, x, 214, x + 3, 228, x + 5, 244, '#4d6b30', 4)
      for (const s of [-1, 1]) softSpot(ctx, 512 + s * 128, 330, 40, '94,60,100', 0.4)
    })
  }

  function createZombie(variant = 0) {
    const k = variant % ZOMBIES.length
    const look = ZOMBIES[k]
    const root = new THREE.Group()
    const body = group(root)
    const mSkin = std(look.skin, { roughness: 0.75 })
    const mShirt = std(look.shirt, { roughness: 0.9 })
    const mPants = std(look.pants, { roughness: 0.9 })

    const legs = []
    for (const s of [-1, 1]) {
      const leg = group(body, [s * 0.115, 0.30, 0])
      outline(capsule(0.078, 0.12, mPants, leg, [0, -0.11, 0]), 0.013)
      outline(ball(1, s < 0 ? std(0x4a3628, { roughness: 0.7 }) : mSkin, leg, [0, -0.245, 0.05], [0.1, 0.064, 0.145]), 0.013)
      legs.push(leg)
    }

    const torso = group(body, [0, 0.27, 0])
    const trunk = mesh(new THREE.LatheGeometry([[0.001, 0], [0.17, 0.02], [0.21, 0.1], [0.19, 0.22], [0.215, 0.33], [0.14, 0.41], [0.001, 0.43]].map(([r, y]) => new THREE.Vector2(r, y)), 28), mShirt, torso, null, [1, 1, 0.82])
    outline(trunk)
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2
      mesh(new THREE.ConeGeometry(0.042, 0.09, 4), mShirt, torso, [Math.sin(a) * 0.175, -0.005, Math.cos(a) * 0.145], null, [Math.PI, a, 0])
    }
    box(0.09, 0.09, 0.02, mSkin, torso, [-0.08, 0.2, 0.162], [0, -0.3, 0.7])
    for (const y of [0.18, 0.22]) box(0.11, 0.012, 0.014, std(0xeee8d0), torso, [-0.082, y, 0.172], [0, -0.3, -0.15])
    box(0.1, 0.085, 0.02, mPants, torso, [0.1, 0.12, 0.162], [0, 0.4, -0.2])

    const arms = []
    for (const s of [-1, 1]) {
      const arm = group(torso, [s * 0.215, 0.32, 0.01])
      outline(capsule(0.064, 0.09, mShirt, arm, [0, -0.06, 0]), 0.012)
      outline(capsule(0.052, 0.14, mSkin, arm, [0, -0.19, 0]), 0.012)
      const hand = group(arm, [0, -0.32, 0])
      outline(ball(1, mSkin, hand, [0, 0, 0], [0.07, 0.072, 0.052]), 0.01)
      for (const f of [-1, 0, 1]) capsule(0.017, 0.045, mSkin, hand, [f * 0.036, -0.07, 0.008], [0.35, 0, f * 0.25])
      arms.push(arm)
    }

    const head = group(torso, [0, 0.38, 0.02])
    const skull = group(head, [0, 0.29, 0])
    skull.scale.set(1.07, 0.95, 0.96)
    const textures = faceCache['zombie' + k] || (faceCache['zombie' + k] = {
      open: paintZombie(look, false, false),
      blink: paintZombie(look, true, false),
      talk: paintZombie(look, false, true)
    })
    const faceMat = new THREE.MeshStandardMaterial({ map: textures.open, roughness: 0.72, emissive: 0xffffff, emissiveMap: textures.open, emissiveIntensity: 0.08 })
    const zr = 0.34
    outline(mesh(new THREE.SphereGeometry(zr, 40, 30, -Math.PI / 2), faceMat, skull), 0.018)
    ball(0.032, mSkin, skull, [0.008, -0.085, zr - 0.006])
    for (const s of [-1, 1]) outline(ball(1, mSkin, skull, [s * zr, -0.03 - (s > 0 ? 0.035 : 0), -0.01], [0.038, s < 0 ? 0.085 : 0.06, 0.055], [0, 0, s * 0.3]), 0.01)

    const mHair = std(look.hair, { roughness: 0.9 })
    const rnd = Util.rng(look.tuft)
    for (let i = 0; i < 13; i++) {
      const a = rnd() * Math.PI * 2
      const tilt = 0.15 + rnd() * 0.55
      const x = Math.sin(a) * Math.sin(tilt), y = Math.cos(tilt), z = Math.cos(a) * Math.sin(tilt) - 0.18
      mesh(new THREE.ConeGeometry(0.045, 0.14 + rnd() * 0.08, 6), mHair, skull, [x * zr * 1.03, y * zr * 1.02, z * zr], null, [z * 1.1, 0, -x * 1.1])
    }
    ball(1, std(0xf6a8b8, { roughness: 0.5 }), skull, [0.13, 0.305, -0.04], [0.1, 0.055, 0.1], [0, 0, -0.4])
    for (const [x, z] of [[0.1, -0.02], [0.16, -0.06], [0.13, -0.09]]) ball(0.035, std(0xee8fa4, { roughness: 0.45 }), skull, [x, 0.345, z])

    finishShadows(root)
    root.userData = { npc: { kind: 'zombie', body, torso, head, arms, legs, faceMat, textures } }
    bakeRig(root)
    return root
  }

  function setFace(u, key) {
    if (u.faceMat.map === u.textures[key]) return
    u.faceMat.map = u.textures[key]
    if (u.faceMat.emissiveMap) u.faceMat.emissiveMap = u.textures[key]
  }

  function blinking(t) {
    return (t % 3.4) > 3.27
  }

  function squashZombie(target, progress, base = 1) {
    const u = target.userData.npc
    const flat = Util.smoothstep(0, 0.35, progress)
    const gone = 1 - Util.smoothstep(0.6, 1, progress)
    const wobble = Math.sin(progress * Math.PI * 5) * 0.12 * (1 - progress)
    target.scale.set(base * (1 + flat * 0.35 + wobble) * gone, base * (1 - flat * 0.78 - wobble) * gone, base * (1 + flat * 0.35 + wobble) * gone)
    if (u) setFace(u, 'blink')
  }

  function animateZombie(u, t, walking) {
    const s = Math.sin(t * 6)
    const gait = walking ? 1 : 0.25
    u.legs[0].rotation.x = s * 0.6 * gait
    u.legs[1].rotation.x = -s * 0.6 * gait
    u.body.position.y = Math.abs(Math.cos(t * 6)) * 0.045 * gait
    u.body.rotation.z = Math.sin(t * 3) * 0.09
    u.torso.rotation.x = 0.16 + Math.sin(t * 6) * 0.04
    u.head.rotation.z = 0.14 + Math.sin(t * 2.3) * 0.12
    u.head.rotation.x = -0.14 + Math.sin(t * 3.1) * 0.06
    u.arms[0].rotation.set(-1.42 + Math.sin(t * 3 + 0.6) * 0.18, 0, -0.1)
    u.arms[1].rotation.set(-1.2 - Math.sin(t * 3) * 0.2, 0, 0.14)
    setFace(u, blinking(t + 1.3) ? 'blink' : ((t % 2.2) > 1.75 ? 'talk' : 'open'))
  }

  function animateHuman(u, t, { talking = false, wave = false, dance = false, lookUp = 0 }) {
    const breath = Math.sin(t * 2.2)
    u.torso.scale.set(1 + breath * 0.008, 1 + breath * 0.012, 1 + breath * 0.012)
    u.body.rotation.z = Math.sin(t * 1.1) * 0.022
    u.body.position.y = 0
    u.legs[0].rotation.set(0, 0, 0)
    u.legs[1].rotation.set(0, 0, 0)
    u.head.rotation.y = Math.sin(t * 0.85) * 0.16
    u.head.rotation.z = Math.cos(t * 1.3) * 0.045
    u.head.rotation.x = -lookUp + Math.sin(t * 1.6) * 0.025 + (talking ? Math.sin(t * 9) * 0.045 : 0)

    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1
      u.arms[i].rotation.set(Math.sin(t * 1.4 + i * 3.14) * 0.05, 0, s * (0.19 + breath * 0.02))
      u.elbows[i].rotation.set(-0.12, 0, 0)
    }

    if (u.pose === 'strum') {
      u.arms[0].rotation.set(-0.55, 0, 0.12)
      u.elbows[0].rotation.set(-1.15, 0, 0.75 + Math.sin(t * 8) * 0.14)
      u.arms[1].rotation.set(-0.6, 0, 0.35)
      u.elbows[1].rotation.set(-0.9, 0, -0.2)
      u.head.rotation.z += Math.sin(t * 4) * 0.05
    }
    if (wave) {
      u.arms[0].rotation.set(0, 0, -2.25)
      u.elbows[0].rotation.set(0, 0, -0.35 + Math.sin(t * 9) * 0.45)
    }
    if (u.pose === 'sing') {
      u.arms[1].rotation.set(-0.45 + Math.sin(t * 2.4) * 0.07, 0, 0.16)
      u.elbows[1].rotation.set(-1.55, 0, -0.35)
      u.head.rotation.z += Math.sin(t * 2.4) * 0.05
    }
    if (talking && u.pose !== 'sing') {
      u.arms[1].rotation.set(-0.5 + Math.sin(t * 4.5) * 0.16, 0, 0.3)
      u.elbows[1].rotation.set(-1.0 + Math.sin(t * 4.5 + 1) * 0.22, 0, 0)
    }

    if (dance) {
      const beat = t * 6.2
      const side = Math.sin(beat / 2)
      u.body.position.y = Math.abs(Math.sin(beat)) * 0.075
      u.body.rotation.z = side * 0.11
      u.head.rotation.z -= side * 0.14
      u.head.rotation.x += Math.sin(beat) * 0.06
      u.legs[0].rotation.set(Math.max(0, side) * -0.45, 0, -side * 0.06)
      u.legs[1].rotation.set(Math.max(0, -side) * -0.45, 0, -side * 0.06)
      if (u.pose !== 'strum') {
        const both = Math.floor(t / 2.6) % 2 === 0
        u.arms[0].rotation.set(0, 0, both ? -2.35 + side * 0.4 : -1.5 - Math.sin(beat) * 0.9)
        u.elbows[0].rotation.set(0, 0, -0.35 + Math.sin(beat) * 0.3)
        if (u.pose !== 'sing') {
          u.arms[1].rotation.set(0, 0, both ? 2.35 + side * 0.4 : 1.5 - Math.sin(beat) * 0.9)
          u.elbows[1].rotation.set(0, 0, 0.35 - Math.sin(beat) * 0.3)
        }
      }
    }

    const mouthOpen = (talking || (dance && u.pose === 'sing')) && Math.sin(t * 13) > 0
    setFace(u, blinking(t) ? 'blink' : (mouthOpen ? 'talk' : 'open'))
  }

  function animate(target, t, opts = {}) {
    const u = target && target.userData && target.userData.npc
    if (!u) return
    if (u.kind === 'zombie') animateZombie(u, t, opts.walking !== false)
    else animateHuman(u, t, opts)
  }

  return { createZombie, createMember, createZayn, animate, squashZombie }
})()
