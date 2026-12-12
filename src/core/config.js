// src/core/config.js — constantes globais do jogo

const CFG = {
  W: 1280,               // largura lógica da interface (UI)
  H: 720,                // altura lógica da interface (UI)
  UNIT: 40,              // 1 unidade 3D = 40 px do mapa 2D original
  FONT_DISPLAY: "'Fredoka', 'Trebuchet MS', 'Segoe UI', sans-serif",
  FONT_TEXT: "'Nunito', 'Segoe UI', Arial, sans-serif",

  // Paleta usada em todo o jogo (mantém identidade visual coesa)
  C: {
    pink:      '#ff8fb1',
    pinkDeep:  '#e8457f',
    pinkSoft:  '#ffd3e2',
    rose:      '#c2185b',
    lilac:     '#c9b1e8',
    mint:      '#b5ead7',
    cream:     '#fff4ec',
    gold:      '#ffd45e',
    plum:      '#3a1230',
    ink:       '#2a1a33',
    pine:      '#1f5a43',
    pineDeep:  '#12392c',
    snow:      '#eef6fc',
    night:     '#141a3c',
    zombie:    '#8fcb5a'
  }
}

// Dev/QA: parâmetros de URL (?scene=village&fast=1). Inofensivo para o uso normal.
const QS = new URLSearchParams(location.search)
