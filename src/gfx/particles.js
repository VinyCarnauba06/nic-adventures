// src/gfx/particles.js — partículas (corações, estrelas, confete, brilhos) e neve

const PARTICLE_TYPES = { heart: 0, star: 1, dot: 2, spark: 3, confetti: 4 }

class ParticleSystem {
  constructor(scene, max = 800) {
    this.max = max
    this.n = 0
    this.pos = new Float32Array(max * 3)
    this.col = new Float32Array(max * 3)
    this.prm = new Float32Array(max * 4)     // tamanho, alpha, rotação, tipo
    this.vel = new Float32Array(max * 3)
    this.life = new Float32Array(max)
    this.maxLife = new Float32Array(max)
    this.size0 = new Float32Array(max)
    this.grow = new Float32Array(max)
    this.spin = new Float32Array(max)
    this.grav = new Float32Array(max)
    this.drag = new Float32Array(max)

    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('aP', new THREE.BufferAttribute(this.prm, 4).setUsage(THREE.DynamicDrawUsage))
    g.setDrawRange(0, 0)
    this.geo = g

    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uScale: { value: 600 }, uAtlas: { value: Tex.atlas() } },
      vertexShader: `
        attribute vec3 aColor; attribute vec4 aP;
        uniform float uScale;
        varying vec3 vCol; varying float vA; varying float vRot; varying float vType;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = max(1.0, aP.x * uScale / -mv.z);
          vCol = aColor; vA = aP.y; vRot = aP.z; vType = aP.w;
        }`,
      fragmentShader: `
        uniform sampler2D uAtlas;
        varying vec3 vCol; varying float vA; varying float vRot; varying float vType;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float c = cos(vRot), s = sin(vRot);
          p = mat2(c, -s, s, c) * p;
          vec2 uv = p + 0.5;
          if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
          uv.y = 1.0 - uv.y;
          vec4 t = texture2D(uAtlas, vec2((floor(vType + 0.5) + uv.x) / 5.0, uv.y));
          gl_FragColor = vec4(vCol, t.a * vA);
          if (gl_FragColor.a < 0.01) discard;
        }`
    })
    this.points = new THREE.Points(g, this.mat)
    this.points.frustumCulled = false
    this.points.renderOrder = 10
    scene.add(this.points)
  }

  setScale(px) { this.mat.uniforms.uScale.value = px }

  // opts: x,y,z, count, type, colors[], speed[min,max], up, size[min,max], life[min,max], gravity, spread, drag, spin, grow, dir (radianos), cone
  burst(o) {
    const count = o.count ?? 10
    const colors = (o.colors || ['#ffffff']).map(c => new THREE.Color(c))
    const type = PARTICLE_TYPES[o.type || 'dot']
    for (let i = 0; i < count; i++) {
      if (this.n >= this.max) return
      const k = this.n++
      const a = o.dir !== undefined ? o.dir + (Math.random() - 0.5) * (o.cone ?? Math.PI * 2) : Math.random() * Math.PI * 2
      const sp = Util.rand(...(o.speed || [1, 4]))
      const flat = o.flat ?? 0.35  // quanto vai para o eixo Z
      this.pos[k * 3] = (o.x ?? 0) + (Math.random() - 0.5) * (o.spread ?? 0)
      this.pos[k * 3 + 1] = (o.y ?? 0) + (Math.random() - 0.5) * (o.spread ?? 0)
      this.pos[k * 3 + 2] = (o.z ?? 0) + (Math.random() - 0.5) * (o.spread ?? 0)
      this.vel[k * 3] = Math.cos(a) * sp
      this.vel[k * 3 + 1] = Math.sin(a) * sp + (o.up ?? 0)
      this.vel[k * 3 + 2] = (Math.random() - 0.5) * sp * flat
      const c = colors[Math.floor(Math.random() * colors.length)]
      this.col[k * 3] = c.r; this.col[k * 3 + 1] = c.g; this.col[k * 3 + 2] = c.b
      const l = Util.rand(...(o.life || [0.7, 1.3]))
      this.life[k] = l; this.maxLife[k] = l
      this.size0[k] = Util.rand(...(o.size || [0.3, 0.5]))
      this.grow[k] = o.grow ?? -0.4
      this.spin[k] = (o.spin ?? 3) * (Math.random() - 0.5) * 2
      this.grav[k] = o.gravity ?? -6
      this.drag[k] = o.drag ?? 0.6
      this.prm[k * 4] = this.size0[k]
      this.prm[k * 4 + 1] = 1
      this.prm[k * 4 + 2] = Math.random() * 6.28
      this.prm[k * 4 + 3] = type
    }
  }

  update(dt) {
    for (let i = this.n - 1; i >= 0; i--) {
      this.life[i] -= dt
      if (this.life[i] <= 0) { this._remove(i); continue }
      const d = Math.exp(-this.drag[i] * dt)
      this.vel[i * 3] *= d
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d + this.grav[i] * dt
      this.vel[i * 3 + 2] *= d
      this.pos[i * 3] += this.vel[i * 3] * dt
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt
      const t = 1 - this.life[i] / this.maxLife[i]
      this.prm[i * 4] = Math.max(0.01, this.size0[i] * (1 + this.grow[i] * t))
      this.prm[i * 4 + 1] = Math.min(1, this.life[i] / (this.maxLife[i] * 0.45))
      this.prm[i * 4 + 2] += this.spin[i] * dt
    }
    this.geo.setDrawRange(0, this.n)
    this.geo.attributes.position.needsUpdate = true
    this.geo.attributes.aColor.needsUpdate = true
    this.geo.attributes.aP.needsUpdate = true
  }

  _remove(i) {
    const last = --this.n
    if (i === last) return
    const cp = (arr, s) => { for (let j = 0; j < s; j++) arr[i * s + j] = arr[last * s + j] }
    cp(this.pos, 3); cp(this.col, 3); cp(this.prm, 4); cp(this.vel, 3)
    for (const a of [this.life, this.maxLife, this.size0, this.grow, this.spin, this.grav, this.drag]) a[i] = a[last]
  }

  clear() { this.n = 0; this.geo.setDrawRange(0, 0) }
}

// Neve que cai em volta da câmera (animada inteira na GPU)
class Snow {
  constructor(scene, { count = 600, box = [34, 20, 30], size = 0.1, fall = 1.6, wind = 0.5, color = '#ffffff', opacity = 0.9 } = {}) {
    const base = new Float32Array(count * 3)
    const rnd = new Float32Array(count)
    const r = Util.rng(11)
    for (let i = 0; i < count; i++) {
      base[i * 3] = r() * box[0]; base[i * 3 + 1] = r() * box[1]; base[i * 3 + 2] = r() * box[2]
      rnd[i] = r()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(base, 3))
    g.setAttribute('aR', new THREE.BufferAttribute(rnd, 1))
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 }, uScale: { value: 600 }, uSize: { value: size },
        uBox: { value: new THREE.Vector3(...box) }, uCenter: { value: new THREE.Vector3() },
        uFall: { value: fall }, uWind: { value: wind }, uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }
      },
      vertexShader: `
        attribute float aR;
        uniform float uTime, uScale, uSize, uFall, uWind; uniform vec3 uBox, uCenter;
        varying float vA;
        void main() {
          vec3 p = position;
          p.y = mod(p.y - uTime * uFall * (0.55 + aR * 0.9), uBox.y);
          p.x = mod(p.x + uTime * uWind * (0.4 + aR) + sin(uTime * 0.8 + aR * 40.0) * 0.6, uBox.x);
          p = p - uBox * 0.5 + uCenter;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = max(1.0, uSize * (0.5 + aR) * uScale / -mv.z);
          vA = smoothstep(0.0, 2.0, position.y) ;
        }`,
      fragmentShader: `
        uniform vec3 uColor; uniform float uOpacity;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.15, d);
          gl_FragColor = vec4(uColor, a * uOpacity);
          if (gl_FragColor.a < 0.01) discard;
        }`
    })
    this.points = new THREE.Points(g, this.mat)
    this.points.frustumCulled = false
    this.points.renderOrder = 11
    scene.add(this.points)
  }

  update(time, center, scale) {
    this.mat.uniforms.uTime.value = time
    this.mat.uniforms.uCenter.value.copy(center)
    this.mat.uniforms.uScale.value = scale
  }
}
