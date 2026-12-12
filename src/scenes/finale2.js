// src/scenes/finale2.js — Final Surpresa 3D: Árvore iluminada, caixa de presente abrindo e revelação do armário

Scenes.register('finale2', (() => {
  let scene, camera, tree, giftBox, luke, particles, snow
  let band = []
  let t = 0, l1 = 0, l2 = 0, l3 = 0, showBtns = false

  const BTN_BACK = { x: CFG.W / 2 - 225, y: 604, w: 210, h: 48, label: Copy.finale2.back }
  const BTN_MENU = { x: CFG.W / 2 + 15,  y: 604, w: 210, h: 48, label: Copy.finale2.menu }

  function enter() {
    t = 0; l1 = 0; l2 = 0; l3 = 0; showBtns = false
    UI.clearToasts()
    Store.data.phase2.finished = true
    Store.save()
    Sound.music('finale')

    scene = new THREE.Scene()
    scene.background = Tex.sky([[0, '#161138'], [0.5, '#3b1d54'], [1, '#752458']])

    camera = new THREE.PerspectiveCamera(42, CFG.W / CFG.H, 0.1, 100)
    camera.position.set(0, 3.2, 10.6)
    camera.lookAt(0, 1.1, 0)

    scene.add(new THREE.HemisphereLight(0xffd8ea, 0x3b1a40, 0.95))
    const key = new THREE.DirectionalLight(0xfff0cc, 1.2)
    key.position.set(4, 9, 7); key.castShadow = true; scene.add(key)

    const boxLight = new THREE.PointLight(0xffd45e, 2.2, 10)
    boxLight.position.set(0, 1.6, 2.1)
    scene.add(boxLight)

    // Base nevada
    const ground = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 6.0, 0.5, 36),
      Models.std(0xb9cfe6, { roughness: 0.85 })
    )
    ground.position.y = -0.25
    ground.receiveShadow = true
    scene.add(ground)

    // Árvore de Natal gigante toda acesa
    tree = Models.createPineTree({ scale: 1.28, bigChristmasTree: true })
    tree.position.set(0, 0, -1.6)
    const u = tree.userData
    u.ornamentGroups.bean.visible = true
    u.ornamentGroups.pier.visible = true
    u.ornamentGroups.windy.visible = true
    u.ornamentGroups.candies.forEach(c => { c.visible = true })
    u.starMesh.visible = true
    u.starMesh.material.emissiveIntensity = 1.6
    u.lightMeshes.forEach(b => { b.material.emissiveIntensity = 1.4 })
    scene.add(tree)

    // Caixa de presente 3D na frente
    giftBox = Models.createGiftBox()
    giftBox.position.set(0, 0, 1.8)
    scene.add(giftBox)

    const spots = [[-3.7, 0.1], [-2.45, 0.9], [-1.6, 1.3], [2.55, 0.7], [3.75, 0.1]]
    band = spots.map(([x, z], i) => {
      const member = i === 1 ? NPCs.createZayn('') : NPCs.createMember(i)
      member.children.filter(c => c.isSprite).forEach(c => member.remove(c))
      member.position.set(x, 0, z)
      member.rotation.y = -x * 0.08
      scene.add(member)
      return member
    })

    luke = Models.createLuke({ santa: true })
    luke.position.set(1.35, 0, 2.1)
    luke.rotation.y = -0.2
    luke.scale.setScalar(0.85)
    scene.add(luke)

    particles = new ParticleSystem(scene, 400)
    particles.setScale(Gfx.pxPerUnit(camera))
    particles.burst({ x: 0, y: 2.2, z: 1.8, count: 40, type: 'star', colors: ['#ffd45e', '#ff8fb1', '#ffffff'], speed: [2, 5], up: 3 })
    snow = new Snow(scene, { count: 420, box: [22, 14, 22], fall: 1.2, wind: 0.35, size: 0.1, color: '#fff6d8' })
  }

  function update(dt) {
    t += dt
    snow.update(t, new THREE.Vector3(0, 4, 0), Gfx.pxPerUnit(camera))

    // Tampa da caixa de presente abrindo suavemente
    const openAngle = Util.easeOutBack(Util.clamp((t - 0.5) / 1.2, 0, 1)) * -1.35
    giftBox.userData.lidPivot.rotation.x = openAngle
    giftBox.rotation.y = Math.sin(t * 0.7) * 0.25
    const shake = t < 0.6 ? Math.sin(t * 40) * 0.08 * (t / 0.6) : 0
    const pop = t > 0.5 && t < 1.1 ? Math.sin(((t - 0.5) / 0.6) * Math.PI) : 0
    giftBox.rotation.z = shake
    giftBox.scale.set(1 - pop * 0.08, 1 + pop * 0.2, 1 - pop * 0.08)
    tree.userData.starMesh.rotation.y = t * 1.4
    band.forEach((member, i) => {
      NPCs.animate(member, t, { dance: true })
      member.position.y = Math.max(0, Math.sin(t * 4.2 - i * 0.75)) * 0.26
      if (member.userData.orbit) member.userData.orbit.rotation.y = t * 1.8
    })

    const hop = Math.max(0, Math.sin(t * 4.2))
    luke.position.y = hop * 0.22
    Models.animateLuke(luke, t, { air: hop > 0.5 })

    if (t > 0.6 && l1 < Copy.finale2.line1.length) l1 = Math.min(Copy.finale2.line1.length, l1 + dt * 32)
    if (l1 >= Copy.finale2.line1.length && t > 2.5 && l2 < Copy.finale2.line2.length) l2 = Math.min(Copy.finale2.line2.length, l2 + dt * 28)
    if (l2 >= Copy.finale2.line2.length && t > 4.6 && l3 < Copy.finale2.line3.length) l3 = Math.min(Copy.finale2.line3.length, l3 + dt * 28)
    if (l3 >= Copy.finale2.line3.length && t > 5.8) showBtns = true

    if (Math.random() < dt * 8) {
      particles.burst({
        x: Util.rand(-0.6, 0.6), y: 1.3, z: 1.8,
        count: 1, type: Math.random() < 0.5 ? 'star' : 'heart',
        colors: ['#ffd45e', '#ff8fb1', '#ffffff'], speed: [0.4, 1.2], up: 2.0, gravity: -0.4, size: [0.22, 0.34], life: [1.6, 2.6]
      })
    }
    particles.update(dt)

    camera.position.x = Math.sin(t * 0.3) * 0.75
    camera.lookAt(0, 1.1, 0)
  }

  function render() {
    Gfx.render(scene, camera, {
      bloom: { strength: 0.3, radius: 0.5, threshold: 0.9 },
      grade: { vignette: 0.65, sat: 1.14, contrast: 1.08, grain: 0.012, exposure: 0.86 }
    })
  }

  function click(x, y) {
    if (!showBtns) return
    const p = { x, y }
    if (UI.inBox(p, BTN_BACK)) { Sound.sfx('ui'); Scenes.go('village', { fromFinale: true }, { color: '#101838' }); return }
    if (UI.inBox(p, BTN_MENU)) { Sound.sfx('ui'); Scenes.go('title') }
  }

  function ui(ctx) {
    UI.pill(ctx, CFG.W / 2 - 420, 466, 840, 120, {
      bg: 'rgba(14, 18, 44, 0.78)', border: 'rgba(255, 212, 94, 0.55)', r: 22
    })
    ctx.save()
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.font = `700 21px ${CFG.FONT_DISPLAY}`; ctx.fillStyle = '#ffffff'
    ctx.fillText(Copy.finale2.line1.slice(0, Math.floor(l1)), CFG.W / 2, 496)
    ctx.font = `700 24px ${CFG.FONT_DISPLAY}`; ctx.fillStyle = '#ffd45e'
    ctx.fillText(Copy.finale2.line2.slice(0, Math.floor(l2)), CFG.W / 2, 532)
    ctx.font = `600 17px ${CFG.FONT_TEXT}`; ctx.fillStyle = '#ffd3e2'
    ctx.fillText(Copy.finale2.line3.slice(0, Math.floor(l3)), CFG.W / 2, 564)
    ctx.restore()

    if (showBtns) {
      UI.button(ctx, BTN_BACK, { bg: '#1f5a43', fg: '#ffffff', size: 16 })
      UI.button(ctx, BTN_MENU, { primary: true, size: 16 })
    }
  }

  return { enter, update, render, ui, click }
})())
