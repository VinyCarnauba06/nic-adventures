// src/core/store.js — progresso salvo no navegador (localStorage)

const Store = (() => {
  const KEY = 'nicAdventure_v2'

  const defaults = () => ({
    muted: false,
    phase1Done: false,
    phase2: {
      started: false,
      sledDone: false,
      sledBest: 0,
      ornaments: [false, false, false],
      npcs: [false, false, false, false],
      candies: [false, false, false, false, false, false],
      finished: false
    }
  })

  let data = defaults()

  function load() {
    try {
      const raw = localStorage.getItem(KEY)
      if (!raw) return
      const parsed = JSON.parse(raw)
      const base = defaults()
      data = { ...base, ...parsed, phase2: { ...base.phase2, ...(parsed.phase2 || {}) } }
      while (data.phase2.npcs.length < base.phase2.npcs.length) data.phase2.npcs.push(false)
    } catch (e) {
      data = defaults()
    }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)) } catch (e) { /* storage indisponível: segue o jogo */ }
  }

  function reset() {
    const muted = data.muted
    data = defaults()
    data.muted = muted
    save()
  }

  load()

  return {
    get data() { return data },
    save,
    reset,
    hasProgress: () => !data.phase2.finished && (data.phase1Done || data.phase2.started)
  }
})()
