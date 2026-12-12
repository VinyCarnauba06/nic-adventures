// src/gfx/characters.js — carregador local de personagens 3D em GLB/glTF (Three.js r147, 100% offline)

const Characters = (() => {
  const loader = typeof THREE.GLTFLoader === 'function' ? new THREE.GLTFLoader() : null
  const mixers = []

  // Carrega um arquivo local em assets/models/<name>.glb dentro de um container já posicionado.
  // Se o .glb existir, substitui o fallback mantendo exatamente a altura-alvo, sombras PBR e animações.
  function loadGLB(name, { targetHeight = 2.05, label = '', fallback = null } = {}) {
    const container = new THREE.Group()
    if (fallback) {
      fallback.name = '__fallback'
      container.add(fallback)
    }

    if (label) {
      const lb = Tex.label(label, { size: 36, color: '#ffffff' })
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: lb.tex, transparent: true, depthWrite: false }))
      sp.scale.set(0.44 * lb.aspect, 0.44, 1)
      sp.position.y = targetHeight + 0.35
      container.add(sp)
    }

    if (!loader) return container

    const url = `assets/models/${name}.glb`
    loader.load(
      url,
      gltf => {
        const model = gltf.scene
        // Normaliza escala e apoia os pés em y = 0 para preservar colisões e plataformas
        const box = new THREE.Box3().setFromObject(model)
        const size = new THREE.Vector3()
        const center = new THREE.Vector3()
        box.getSize(size)
        box.getCenter(center)

        const scale = size.y > 0.001 ? targetHeight / size.y : 1
        model.scale.setScalar(scale)
        model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale)

        model.traverse(c => {
          if (c.isMesh) {
            c.castShadow = true
            c.receiveShadow = true
            if (c.material) {
              c.material.envMapIntensity = 0.85
              c.material.needsUpdate = true
            }
          }
        })

        // Remove fallback assim que o GLB real carrega
        const fb = container.getObjectByName('__fallback')
        if (fb) container.remove(fb)
        container.add(model)
        container.userData.glbLoaded = true
        container.userData.glbModel = model

        if (gltf.animations && gltf.animations.length > 0) {
          const mixer = new THREE.AnimationMixer(model)
          mixer.clipAction(gltf.animations[0]).play()
          mixers.push(mixer)
          container.userData.mixer = mixer
        }
        console.info('[characters] GLB carregado:', url)
      },
      undefined,
      () => {
        // Arquivo ainda não presente em assets/models/<name>.glb — mantém fallback silenciosamente
        container.userData.glbLoaded = false
      }
    )

    return container
  }

  function update(dt) {
    for (const m of mixers) m.update(dt)
  }

  function clearMixers() {
    mixers.length = 0
  }

  return { loadGLB, update, clearMixers }
})()
