// src/gfx/gfx.js — renderizador WebGL (Three.js) com pós-processamento: bloom + color grading + vinheta

THREE.ColorManagement.legacyMode = false   // fluxo de cor linear correto

const Gfx = (() => {
  let renderer = null, composer = null, renderPass = null, bloomPass = null, gradePass = null
  let canvas = null
  let quality = 2                  // 2 = alto, 1 = médio, 0 = baixo
  const frames = []
  let lastW = 0, lastH = 0
  let time = 0

  const GradeShader = {
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uVignette: { value: 0.9 },
      uSat: { value: 1.08 },
      uContrast: { value: 1.04 },
      uGrain: { value: 0.022 },
      uExposure: { value: 1.0 },
      uTint: { value: new THREE.Vector3(1, 1, 1) },
      uRes: { value: new THREE.Vector2(1280, 720) }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uTime, uVignette, uSat, uContrast, uGrain, uExposure;
      uniform vec3 uTint;
      uniform vec2 uRes;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec3 c = texture2D(tDiffuse, vUv).rgb * uExposure * uTint;
        // tone map suave (preserva pastéis, segura os brilhos)
        c = c * (1.0 + c / 6.0) / (1.0 + c);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, uSat);
        c = (c - 0.5) * uContrast + 0.5;
        vec2 d = vUv - 0.5;
        d.x *= uRes.x / uRes.y;
        c *= 1.0 - dot(d, d) * uVignette;
        c = pow(max(c, 0.0), vec3(1.0 / 2.2));
        c += (hash(vUv * uRes + fract(uTime)) - 0.5) * uGrain;
        gl_FragColor = vec4(c, 1.0);
      }
    `
  }

  function init(c) {
    canvas = c
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.setClearColor(0x120610, 1)

    const gl = renderer.getContext()
    const hdr = renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'))
    const rt = new THREE.WebGLRenderTarget(1280, 720, {
      type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
      format: THREE.RGBAFormat,
      samples: renderer.capabilities.isWebGL2 ? 4 : 0
    })
    composer = new THREE.EffectComposer(renderer, rt)
    renderPass = new THREE.RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera())
    bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(1280, 720), 0.5, 0.6, 0.85)
    gradePass = new THREE.ShaderPass(GradeShader)
    composer.addPass(renderPass)
    composer.addPass(bloomPass)
    composer.addPass(gradePass)
    resize()
  }

  function pixelRatio() {
    const dpr = window.devicePixelRatio || 1
    return Math.min(dpr, quality >= 2 ? 1.75 : quality === 1 ? 1.25 : 1)
  }

  function resize() {
    const w = Math.max(2, canvas.clientWidth), h = Math.max(2, canvas.clientHeight)
    const pr = pixelRatio()
    renderer.setPixelRatio(pr)
    renderer.setSize(w, h, false)
    composer.setPixelRatio(pr)
    composer.setSize(w, h)
    gradePass.uniforms.uRes.value.set(w * pr, h * pr)
    lastW = w; lastH = h
  }

  // opts: { bloom: {strength, radius, threshold}, grade: { vignette, sat, contrast, grain, exposure, tint:[r,g,b] } }
  function render(scene, camera, opts = {}) {
    if (canvas.clientWidth !== lastW || canvas.clientHeight !== lastH) resize()
    const b = opts.bloom || {}
    const g = opts.grade || {}
    renderPass.scene = scene
    renderPass.camera = camera
    bloomPass.enabled = quality >= 1 && (b.strength ?? 0.14) > 0
    bloomPass.strength = b.strength ?? 0.14
    bloomPass.radius = b.radius ?? 0.35
    bloomPass.threshold = b.threshold ?? 0.94
    const u = gradePass.uniforms
    u.uVignette.value = g.vignette ?? 0.45
    u.uSat.value = g.sat ?? 1.03
    u.uContrast.value = g.contrast ?? 1.06
    u.uGrain.value = g.grain ?? 0.012
    u.uExposure.value = g.exposure ?? 0.96
    const tint = g.tint || [1, 1, 1]
    u.uTint.value.set(tint[0], tint[1], tint[2])
    u.uTime.value = time
    renderer.shadowMap.enabled = quality >= 1
    composer.render()
  }

  // Ajusta a qualidade sozinho se o computador estiver sofrendo
  function noteFrame(ms, dt) {
    time += dt
    frames.push(ms)
    if (frames.length < 120) return
    const avg = frames.reduce((a, b) => a + b, 0) / frames.length
    frames.length = 0
    if (avg > 26 && quality > 0) {
      quality--
      resize()
      console.info('[gfx] qualidade reduzida para', quality, 'média', avg.toFixed(1), 'ms')
    }
  }

  function bake(root, exclude = []) {
    root.updateMatrixWorld(true)
    const inverse = root.matrixWorld.clone().invert()
    const skip = new Set(exclude)
    const found = []
    const walk = node => {
      for (const child of node.children) {
        if (skip.has(child) || !child.visible) continue
        if (child.isMesh && !child.isInstancedMesh && !Array.isArray(child.material)) found.push(child)
        walk(child)
      }
    }
    walk(root)
    const buckets = new Map()
    for (const mesh of found) {
      const m = mesh.material
      const key = [m.type, m.color?.getHex(), m.roughness, m.metalness, m.emissive?.getHex(), m.emissiveIntensity,
        m.map?.uuid, m.side, m.transparent, m.opacity, mesh.castShadow, mesh.receiveShadow].join('|')
      if (!buckets.has(key)) buckets.set(key, { mesh, position: [], normal: [], uv: [] })
      const bucket = buckets.get(key)
      const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
      geo.applyMatrix4(inverse.clone().multiply(mesh.matrixWorld))
      const count = geo.attributes.position.count
      const uv = geo.attributes.uv
      for (let i = 0; i < count; i++) {
        bucket.position.push(geo.attributes.position.getX(i), geo.attributes.position.getY(i), geo.attributes.position.getZ(i))
        bucket.normal.push(geo.attributes.normal.getX(i), geo.attributes.normal.getY(i), geo.attributes.normal.getZ(i))
        bucket.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0)
      }
      geo.dispose()
    }
    found.forEach(mesh => mesh.removeFromParent())
    for (const { mesh, position, normal, uv } of buckets.values()) {
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      const merged = new THREE.Mesh(geo, mesh.material)
      merged.castShadow = mesh.castShadow
      merged.receiveShadow = mesh.receiveShadow
      root.add(merged)
    }
    return root
  }

  // Pixels por unidade 3D no plano z=0 (para dimensionar partículas)
  function pxPerUnit(camera) {
    const h = renderer.domElement.height
    return h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))
  }

  return {
    init, render, resize, bake, noteFrame, pxPerUnit,
    get renderer() { return renderer },
    get quality() { return quality },
    set quality(q) { quality = q; resize() }
  }
})()
