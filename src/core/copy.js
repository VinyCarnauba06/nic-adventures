// src/core/copy.js — todos os textos do jogo num lugar só.

const Copy = {
  title: {
    name: 'Nic Adventure',
    tagline: 'Resgata os 5 do 1D, derruba os zumbis e vê o que tem no final.',
    letter: 'Meu amor, fiz esse joguinho para você. Tentei juntar tudo o que mais lhe apetece: pitorros, 1D, zumbis, e no final, uma surpresinha. Eu te amo!',
    play: 'Jogar',
    resume: 'Continuar',
    restart: 'Recomeçar',
    controls: 'Setas ou A D  andar   ·   Espaço  pular   ·   P  pausa   ·   M  som'
  },

  platformer: {
    pitorroIntro: 'Au! Resgate os 5 meninos do 1D e derrube todos os zumbis pela fase!',
    checkpoint: 'Checkpoint',
    fell: 'Quase. Voltando pro checkpoint.',
    lifeUp: '+1 vida',
    onlyZombies: n => (n === 1 ? 'Os 5 do 1D estão salvos! Falta só 1 zumbi.' : `Os 5 do 1D estão salvos! Faltam ${n} zumbis.`),
    onlyPitorros: n => (n === 1 ? 'Zumbis limpos! Falta resgatar 1 membro do 1D.' : `Zumbis limpos! Falta resgatar ${n} do 1D.`),
    stomp: ['Pof!', 'Splat!', 'Boa!', 'Na cabeça!'],
    gameOver: {
      title: 'Calma vida!',
      sub: 'Calma vida, o jogo não acabou, volte do último checkpoint mi amor',
      button: 'Tentar de novo'
    },
    pause: { title: 'Pausado', resume: 'Continuar', sound: on => (on ? 'Som: ligado' : 'Som: desligado'), menu: 'Voltar ao início' },
    // Os 5 pitorros especiais (membros do 1D) com trecho da música
    specials: [
      { name: 'Harry Styles',    lyric: '"I\'d walk through fire for you / Just let me adore you..."',                                           track: '— Adore You, Harry Styles' },
      { name: 'Zayn Malik',      lyric: '"I\'ll hold you when things go wrong / I\'ll be with you from dusk till dawn..."',                     track: '— Dusk Till Dawn, Zayn Malik' },
      { name: 'Niall Horan',     lyric: '"And if the whole world\'s watching I\'d still dance with you / Drive highways and byways to be there with you..."', track: '— This Town, Niall Horan' },
      { name: 'Louis Tomlinson', lyric: '"Nothing can come between you and I..."',                                                              track: '— You & I, One Direction' },
      { name: 'Liam Payne',      lyric: '"Forever in our hearts."',                                                                             track: '— Liam Payne, 1993–2024' }
    ]
  },

  finale1: {
    line1: 'Mapa limpo, pitorros resgatados, seu presente é um GIFT CARD',
    line2: 'em um valor deveras apetecível para você fazer a feira na SEPHORA!!!',
    next: 'continuando'
  },

  interlude: {
    big: 'Seis meses depois',
    small: 'Dezembro. Chicago. Neve.'
  },

  sled: {
    goal: n => `Pega pelo menos ${n} estrelas no Mobi Dick até Chicago.`,
    winTitle: 'Vitória!',
    winBody: () => 'Você é demais pin, bem-vinda de volta a Chicago "Hot Wheels" kkkkk',
    failTitle: 'Não foi dessa vez',
    failBody: (n, goal) => `${n} de ${goal} estrelas. O Mobi Dick aguenta mais, tenta de novo.`,
    again: 'Dirigir de novo',
    next: 'Entrar em Chicago',
    help: 'Setas ou A D desviam  ·  Espaço pula'
  },

  village: {
    introName: 'Pitorro',
    intro: 'Au! Tem enfeites perdidos espalhados pelo labirinto e o grupo de TWD tá por aí. Acha tudo pra gente acender a árvore de Natal de Chicago!',
    introButton: 'Bora',
    missions: { sled: 'Mobi Dick', ornaments: 'Enfeites', allies: 'Grupo TWD' },
    help: 'Setas ou WASD  andar   ·   Espaço  falar / interagir   ·   1 2 3  emotes',
    ornaments: ['Estrela do Bean', 'Sino do Navy Pier', 'Laço da Windy City'],
    npcs: [
      {
        id: 'rick',
        name: 'Rick Grimes',
        line: 'Sobrevivemos aos zumbis e chegamos até o Bean congelado. Agora falta iluminar Chicago.'
      },
      {
        id: 'michonne',
        name: 'Michonne',
        line: 'O rio Chicago congelou, mas a ponte tá segura. Minha katana dá conta se aparecer algum zumbi.'
      },
      {
        id: 'glenn',
        name: 'Glenn',
        line: 'Sempre acho a saída de qualquer labirinto. Bora acender essa árvore no Millennium Park!'
      },
      {
        id: 'daryl',
        name: 'Daryl Dixon',
        line: 'Vim de moto na neve com a besta carregada. Nenhum zumbi chega perto dessa árvore hoje.'
      }
    ],
    treeLocked: n => (n === 1 ? 'A árvore ainda tá apagada. Falta 1 missão.' : `A árvore ainda tá apagada. Faltam ${n} missões.`),
    treeReady: 'Tudo pronto. Chega perto da árvore e aperta Espaço.',
    candy: 'doce',
    ornamentsDone: 'Enfeites completos.',
    alliesDone: 'Grupo reunido em Chicago.',
    sledDone: 'Mobi Dick concluído.'
  },

  finale2: {
    line1: 'A árvore acendeu. Chicago tá oficialmente natalina.',
    line2: 'Seu presente de Natal tá no meu armário.',
    line3: 'Vem buscar. Feliz Natal, Nic.',
    back: 'Voltar pro labirinto',
    menu: 'Início'
  }
}
