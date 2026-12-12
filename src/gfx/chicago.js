const ChicagoArt = (() => {
  const noise = (x, z) => Math.sin(x * 5.1 + z * 1.7) * Math.sin(z * 4.3 - x * 2.2) * 0.6 + Math.sin(x * 11.7 + z * 9.1) * 0.4
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25 }

  function hedges(map, cell) {
    const rows = map.length, cols = map[0].length, first = 2, N = 8, H = 1.42, R = 0.55
    const open = (c, r) => r < first || r >= rows || c < 0 || c >= cols || map[r][c] !== '1'

    function depth(i, j) {
      const cs = i % N === 0 ? [i / N - 1, i / N] : [Math.floor(i / N)]
      const rs = j % N === 0 ? [j / N - 1 + first, j / N + first] : [Math.floor(j / N) + first]
      if (cs.some(c => rs.some(r => open(c, r)))) return 0
      const c = Math.floor(i / N), r = Math.min(rows - 1, Math.floor(j / N) + first)
      const cc = Math.min(cols - 1, c)
      const u = (i / N - cc) * cell, v = (j / N - (r - first)) * cell
      const L = open(cc - 1, r), Rt = open(cc + 1, r), U = open(cc, r - 1), D = open(cc, r + 1)
      let d = 9
      const add = e => { d = smin(d, e, 0.7) }
      if (L) add(u)
      if (Rt) add(cell - u)
      if (U) add(v)
      if (D) add(cell - v)
      if (!L && !U && open(cc - 1, r - 1)) add(Math.hypot(u, v))
      if (!Rt && !U && open(cc + 1, r - 1)) add(Math.hypot(cell - u, v))
      if (!L && !D && open(cc - 1, r + 1)) add(Math.hypot(u, cell - v))
      if (!Rt && !D && open(cc + 1, r + 1)) add(Math.hypot(cell - u, cell - v))
      return Math.max(0, d)
    }

    const nx = cols * N + 1, nz = (rows - first) * N + 1
    const pos = [], col = [], idx = [], deep = []
    const leafA = new THREE.Color(0x14503a), leafB = new THREE.Color(0x2a7a52), white = new THREE.Color(0xeef5ff), blue = new THREE.Color(0xb9d0ea)
    const tmp = new THREE.Color()
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const x = (i / N - cols / 2) * cell, z = (j / N + first - rows / 2) * cell
        const d = depth(i, j)
        deep.push(d)
        const k = Math.min(1, d / R)
        const n = noise(x, z)
        const h = d > 0 ? H * Math.sqrt(1 - (1 - k) * (1 - k)) + n * 0.09 : -0.03
        const wob = d > 0 && d < R ? 0.05 : 0
        pos.push(x + noise(z * 1.3, x) * wob, h, z + noise(x, z * 1.3) * wob)
        if (h > H - 0.1 + noise(x * 0.6, z * 0.6) * 0.09) tmp.copy(blue).lerp(white, Util.clamp(0.6 + noise(x * 0.35, z * 0.35), 0, 1))
        else tmp.copy(leafA).lerp(leafB, Util.clamp(0.5 + noise(x * 2.3, z * 2.3 + h * 4), 0, 1))
        col.push(tmp.r, tmp.g, tmp.b)
      }
    }
    for (let j = 0; j < nz - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const a = j * nx + i, b = a + 1, c = a + nx, e = c + 1
        if (deep[a] + deep[b] + deep[c] + deep[e] <= 0) continue
        idx.push(a, c, b, b, c, e)
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }))
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
  }

  function paving() {
    const tex = Tex.make(256, 256, ctx => {
      ctx.fillStyle = '#8ea9c9'
      ctx.fillRect(0, 0, 256, 256)
      const tones = ['#7d97ba', '#869fc1', '#7590b4', '#93abca']
      for (let row = 0; row < 8; row++) {
        for (let i = -1; i < 6; i++) {
          const x = i * 48 + (row % 2) * 24, y = row * 32
          ctx.fillStyle = tones[(row * 3 + i + 8) % 4]
          UI.rrect(ctx, x + 3, y + 3, 42, 26, 10)
          ctx.fill()
        }
      }
      for (let i = 0; i < 70; i++) {
        const x = (i * 97) % 256, y = (i * 57 + i * i * 13) % 256
        ctx.fillStyle = `rgba(238, 245, 255, ${0.12 + (i % 5) * 0.05})`
        ctx.beginPath()
        ctx.ellipse(x, y, 6 + (i % 7) * 2, 4 + (i % 4) * 2, i, 0, Math.PI * 2)
        ctx.fill()
      }
    })
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.anisotropy = 4
    return tex
  }

  function place(group, geo, mat, x, y, z, ry = 0) {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.rotation.y = ry
    group.add(m)
    return m
  }

  function decor(map, cell) {
    const rows = map.length, cols = map[0].length
    const g = new THREE.Group()
    const X = c => (c - cols / 2 + 0.5) * cell, Z = r => (r - rows / 2 + 0.5) * cell
    const glow = c => Models.std(c, { emissive: c, emissiveIntensity: 1.3 })
    const bulbs = [glow(0xff5d8f), glow(0xffd45e), glow(0x7ce8ff), glow(0x8dff9a)]
    const mWire = Models.std(0x0d2a1f)
    const mPine = Models.std(0x1f6b4b, { roughness: 0.9 })
    const mSnow = Models.std(0xeef5ff, { roughness: 0.85 })
    const mTrunk = Models.std(0x5a3a28)
    const mStar = glow(0xffe17a)
    const bulbGeo = new THREE.SphereGeometry(0.085, 8, 6)
    const wireGeo = new THREE.BoxGeometry(0.52, 0.025, 0.025)
    const cone = (r, h) => new THREE.ConeGeometry(r, h, 10)
    const trunkGeo = new THREE.CylinderGeometry(0.1, 0.13, 0.35, 8)
    const starGeo = new THREE.OctahedronGeometry(0.13)

    function pine(x, y, z, s, star) {
      const t = new THREE.Group()
      t.position.set(x, y, z)
      t.scale.setScalar(s)
      place(t, trunkGeo, mTrunk, 0, 0.17, 0)
      ;[[0.62, 0.8, 0.65], [0.5, 0.7, 1.05], [0.36, 0.6, 1.45]].forEach(([r, h, py]) => {
        place(t, cone(r, h), mPine, 0, py, 0)
        place(t, cone(r * 0.55, h * 0.42), mSnow, 0, py + h * 0.3, 0)
      })
      if (star) place(t, starGeo, mStar, 0, 1.86, 0)
      g.add(t)
    }

    for (let r = 2; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (map[r][c] !== '1') continue
        const x = X(c), z = Z(r)
        const south = r + 1 < rows && map[r + 1][c] !== '1' && map[r + 1][c] !== '2'
        if (south) {
          for (let i = 0; i < 4; i++) {
            const bx = x - cell / 2 + (i + 0.5) * cell / 4
            const sag = Math.sin(((i + 0.5) / 4) * Math.PI) * 0.16
            place(g, bulbGeo, bulbs[(c * 4 + i + r) % 4], bx, 0.98 - sag, z + cell / 2 + 0.01)
            place(g, wireGeo, mWire, bx, 1.06 - sag, z + cell / 2 - 0.02)
          }
        }
        if ((r * 7 + c * 5) % 17 === 0) pine(x, 1.25, z, 0.55, (r + c) % 2 === 0)
      }
    }

    const halfW = cols * cell / 2, halfH = rows * cell / 2
    for (let i = 0; i < 16; i++) {
      const z = -halfH + 6 + i * 2.1
      for (const s of [-1, 1]) {
        pine(s * (halfW + 1.8 + (i % 3)), 0, z, 1.2 + ((i * 3) % 4) * 0.22, i % 4 === 0)
        pine(s * (halfW + 5 + ((i + 1) % 3)), 0, z + 1, 1.5 + (i % 3) * 0.3, false)
      }
    }
    for (let i = 0; i < 30; i++) {
      const x = -halfW + i * (cols * cell / 29)
      if (Math.abs(x - X(22)) > 4) pine(x, 0, halfH + 2.2 + (i % 3), 1.1 + (i % 4) * 0.2, i % 5 === 0)
    }

    const mIce = Models.std(0xd4ecff, { roughness: 0.25, metalness: 0.2 })
    const ice = new THREE.CylinderGeometry(0.42, 0.46, 0.06, 7)
    for (let r = 2; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (map[r][c] === '2') place(g, ice, mIce, X(c) + noise(c, r) * 0.45, 0.06, Z(r) + noise(r, c) * 0.45, c + r)
      }
    }

    g.traverse(m => { if (m.isMesh) { m.castShadow = m.material === mPine; m.receiveShadow = false } })
    Gfx.bake(g)
    return g
  }

  function tower(spec, z) {
    const { x, w, h, seed, willis, hancock } = spec
    const g = new THREE.Group()
    const mat = new THREE.MeshStandardMaterial({ map: Tex.facade(seed), roughness: 0.6, emissive: 0x222645, emissiveIntensity: 0.4 })
    const mSnow = Models.std(0xdbe8f8, { roughness: 0.85 })
    const mTrim = Models.std(0xffd45e, { emissive: 0xffb300, emissiveIntensity: 0.8 })
    const slab = (bw, bd, bh, y, ox = 0) => {
      place(g, new THREE.BoxGeometry(bw, bh, bd), mat, x + ox, y + bh / 2, z)
      place(g, new THREE.BoxGeometry(bw + 0.22, 0.22, bd + 0.22), mSnow, x + ox, y + bh + 0.08, z)
      place(g, new THREE.BoxGeometry(bw + 0.1, 0.09, bd + 0.1), mTrim, x + ox, y + bh - 0.12, z)
    }
    if (hancock) {
      const body = new THREE.CylinderGeometry(w * 0.45, w * 0.74, h, 4, 1)
      body.rotateY(Math.PI / 4)
      place(g, body, mat, x, h / 2, z)
      place(g, new THREE.BoxGeometry(w * 0.68, 0.25, w * 0.68), mSnow, x, h + 0.1, z)
    } else if (willis) {
      slab(w, 3.2, h * 0.55, 0)
      slab(w * 0.72, 2.6, h * 0.27, h * 0.55, -w * 0.08)
      slab(w * 0.44, 2.0, h * 0.18, h * 0.82, -w * 0.14)
    } else {
      slab(w, 3.2, h * 0.76, 0)
      slab(w * 0.66, 2.4, h * 0.24, h * 0.76)
      place(g, new THREE.ConeGeometry(0.16, 1.3, 8), mTrim, x, h + 0.8, z)
    }
    Gfx.bake(g)
    return g
  }

  return { hedges, paving, decor, tower }
})()
