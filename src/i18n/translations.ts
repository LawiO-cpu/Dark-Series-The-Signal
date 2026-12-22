export type SupportedLocale = 'en' | 'es' | 'pt-BR' | 'de' | 'fr' | 'ja' | 'ko';

export interface LocaleOption {
  code: SupportedLocale;
  shortCode: string;
  nativeLabel: string;
  englishLabel: string;
  isCanonical?: boolean;
}

export const LOCALE_OPTIONS: LocaleOption[] = [
  { code: 'en', shortCode: 'EN', nativeLabel: 'English', englishLabel: 'English', isCanonical: true },
  { code: 'es', shortCode: 'ES', nativeLabel: 'Español', englishLabel: 'Spanish' },
  { code: 'pt-BR', shortCode: 'PT', nativeLabel: 'Português (BR)', englishLabel: 'Portuguese (BR)' },
  { code: 'de', shortCode: 'DE', nativeLabel: 'Deutsch', englishLabel: 'German' },
  { code: 'fr', shortCode: 'FR', nativeLabel: 'Français', englishLabel: 'French' },
  { code: 'ja', shortCode: 'JA', nativeLabel: '日本語', englishLabel: 'Japanese' },
  { code: 'ko', shortCode: 'KO', nativeLabel: '한국어', englishLabel: 'Korean' },
];

export interface TranslationDict {
  lang: {
    buttonLabel: string;
    menuTitle: string;
    canonicalBadge: string;
    cipherNote: string;
  };
  landing: {
    utilityMeta: string;
    globalNetwork: string;
    globalNetworkShort: string;
    settings: string;
    tuneRadio: string;
    stopRadio: string;
    eyebrow: string;
    heroLine1: string;
    heroLine2: string;
    heroSub: string;
    welcomeBack: string;
    routeLabel: string;
    caseLabel: string;
    badgesLabel: string;
    continueBtn: string;
    newGameBtn: string;
    secondCycleBtn: string;
    startEp1Btn: string;
    customizeBtn: string;
    freeNote: string;
    signalRunnerEyebrow: string;
    signalRunnerDesc: string;
    playBtn: string;
    breakModeDesc: string;
    playThreeBtn: string;
    chapterSelect: string;
    endingGallery: string;
    credits: string;
    offlineAutosave: string;
  };
  arcade: {
    roundLabel: string;
    scoreLabel: string;
    leftSuffix: string;
    skipBtn: string;
    actionBtn: string;
    skipToGameBtn: string;
    breakEyebrow: string;
    breakTitle: string;
    breakSub: string;
    startBreakBtn: string;
    shuffleBtn: string;
    roundComplete: string;
    nextUp: string;
    nextCabinetBtn: string;
    breakCompleteHeader: string;
    carrierLocked: string;
    totalLabel: string;
    continueMainBtn: string;
    enterMainBtn: string;
    postBestBtn: string;
    postingBtn: string;
    sharePngBtn: string;
    shareLinkBtn: string;
    hideLinksBtn: string;
    sampleMoreBtn: string;
    fullArcadeBtn: string;
    freePlayHint: string;
    shareBtn: string;
    runnerShareText: string;
    breakShareText: string;
  };
  share: {
    copyLink: string;
    copied: string;
    copyBlocked: string;
    nativeShare: string;
    sharedOk: string;
    sharePrefix: string;
    pngCard: string;
    urlAria: string;
    cardInitials: string;
    cardFinalScore: string;
    cardGrade: string;
    cardChallenge: string;
    cardPersonalBest: string;
  };
}

export const TRANSLATIONS: Record<SupportedLocale, TranslationDict> = {
  en: {
    lang: {
      buttonLabel: 'Language',
      menuTitle: 'Interface Language',
      canonicalBadge: 'Canonical',
      cipherNote: 'UI, arcade & share cards translate. Story puzzles & word ciphers stay English.',
    },
    landing: {
      utilityMeta: '15 EPISODES · 15 PUZZLES · 9 ARCADE · 6 ENDINGS',
      globalNetwork: 'Global Signal Network',
      globalNetworkShort: 'Signal Network',
      settings: 'Settings',
      tuneRadio: 'Tune 86.6 FM',
      stopRadio: 'Stop 86.6 FM',
      eyebrow: 'ORIGINAL TEMPORAL MYSTERY',
      heroLine1: 'Every signal',
      heroLine2: 'has already happened.',
      heroSub:
        'Follow an impossible 86.6 FM broadcast across four years. Find Daniel. Decide whether the loop deserves to survive.',
      welcomeBack: 'WELCOME BACK',
      routeLabel: 'ROUTE',
      caseLabel: 'CASE',
      badgesLabel: 'BADGES',
      continueBtn: 'CONTINUE INVESTIGATION',
      newGameBtn: 'NEW GAME',
      secondCycleBtn: 'SECOND CYCLE (NG+)',
      startEp1Btn: 'START EPISODE 1',
      customizeBtn: 'Customize Name & Difficulty',
      freeNote: 'Play free · ~3 min opening · Instant local autosave',
      signalRunnerEyebrow: 'Instant Play · 30s Mini-Game',
      signalRunnerDesc: 'Jump fractures, duck static arcs & grab amber 86.6 fragments',
      playBtn: 'Play',
      breakModeDesc: 'Full arcade games · Shuffle 3 cabinets · Beat the hi-score to enter Signal 1986',
      playThreeBtn: '3-Game Challenge',
      chapterSelect: 'Chapter Select',
      endingGallery: 'Ending Gallery',
      credits: 'Credits',
      offlineAutosave: 'Offline local autosave',
    },
    arcade: {
      roundLabel: 'ROUND',
      scoreLabel: 'SCORE',
      leftSuffix: 'S LEFT',
      skipBtn: 'Skip',
      actionBtn: 'Action',
      skipToGameBtn: 'Skip to Game',
      breakEyebrow: 'ORBIT ARCADE · 1986 · FULL CABINETS',
      breakTitle: 'ORBIT ARCADE',
      breakSub:
        'Play full Orbit Arcade cabinets with a 3-game shuffle. Beat the target hi-score to jump straight into DARK Series: Signal 1986.',
      startBreakBtn: 'Start 3-Game Challenge',
      shuffleBtn: 'Shuffle Trio',
      roundComplete: 'COMPLETE',
      nextUp: 'NEXT UP',
      nextCabinetBtn: 'Next Cabinet',
      breakCompleteHeader: 'BREAK COMPLETE · 86.6 FM LOCKED',
      carrierLocked: '86.6 FM CARRIER LOCKED · SIGNAL READY',
      totalLabel: 'TOTAL',
      continueMainBtn: 'Continue Dark Series: Signal 1986',
      enterMainBtn: 'Enter Dark Series: Signal 1986',
      postBestBtn: 'Post Best',
      postingBtn: 'Posting…',
      sharePngBtn: 'Share PNG',
      shareLinkBtn: 'Share Link',
      hideLinksBtn: 'Hide Links',
      sampleMoreBtn: 'Shuffle 3 More',
      fullArcadeBtn: 'Full Orbit Arcade (9 Cabinets)',
      freePlayHint: 'FULL FREE PLAY · BEAT HI-SCORE → DARK SERIES: SIGNAL 1986',
      shareBtn: 'Share',
      runnerShareText:
        'Click to play the 3-round 1986 CRT Signal Runner mini-game from DARK Series: Signal 1986!',
      breakShareText:
        'Click to play 3 quick 1986 arcade cabinets in DARK Series: Signal 1986!',
    },
    share: {
      copyLink: 'Copy Link',
      copied: 'Copied',
      copyBlocked: 'Copy blocked by browser.',
      nativeShare: 'Share',
      sharedOk: 'Shared!',
      sharePrefix: 'Share:',
      pngCard: 'PNG Card',
      urlAria: 'Click-to-play share URL',
      cardInitials: 'PLAYER INITIALS',
      cardFinalScore: 'FINAL SCORE',
      cardGrade: 'GRADE',
      cardChallenge: 'CAN YOU BEAT THIS SIGNAL?',
      cardPersonalBest: 'PERSONAL BEST',
    },
  },
  es: {
    lang: {
      buttonLabel: 'Idioma',
      menuTitle: 'Idioma de la interfaz',
      canonicalBadge: 'Canónico',
      cipherNote: 'Traduce interfaz, arcade y tarjetas. Los acertijos y cifrados siguen en inglés.',
    },
    landing: {
      utilityMeta: '15 EPISODIOS · 15 ACERTIJOS · 9 ARCADE · 6 FINALES',
      globalNetwork: 'Red Global de Señales',
      globalNetworkShort: 'Red Global',
      settings: 'Ajustes',
      tuneRadio: 'Sintonizar 86.6 FM',
      stopRadio: 'Detener 86.6 FM',
      eyebrow: 'MISTERIO TEMPORAL ORIGINAL',
      heroLine1: 'Cada señal',
      heroLine2: 'ya ha ocurrido.',
      heroSub:
        'Sigue una transmisión imposible en 86.6 FM a través de cuatro épocas. Encuentra a Daniel. Decide si el bucle merece sobrevivir.',
      welcomeBack: 'BIENVENIDO DE NUEVO',
      routeLabel: 'RUTA',
      caseLabel: 'CASO',
      badgesLabel: 'INSIGNIAS',
      continueBtn: 'CONTINUAR INVESTIGACIÓN',
      newGameBtn: 'NUEVA PARTIDA',
      secondCycleBtn: 'SEGUNDO CICLO (NG+)',
      startEp1Btn: 'INICIAR EPISODIO 1',
      customizeBtn: 'Personalizar nombre y dificultad',
      freeNote: 'Gratis · ~3 min de apertura · Autoguardado local',
      signalRunnerEyebrow: 'Juego rápido · Minijuego de 30s',
      signalRunnerDesc: 'Salta fracturas, esquiva arcos estáticos y recoge fragmentos 86.6',
      playBtn: 'Jugar',
      breakModeDesc: 'Prueba otras 3 recreativas (18s c/u) · Avanza a Signal 1986',
      playThreeBtn: 'Jugar ×3',
      chapterSelect: 'Capítulos',
      endingGallery: 'Galería de finales',
      credits: 'Créditos',
      offlineAutosave: 'Autoguardado local sin conexión',
    },
    arcade: {
      roundLabel: 'RONDA',
      scoreLabel: 'PUNTOS',
      leftSuffix: 'S REST.',
      skipBtn: 'Saltar',
      actionBtn: 'Acción',
      skipToGameBtn: 'Ir al juego',
      breakEyebrow: 'ORBIT ARCADE · 1986 · MUESTRA GRATUITA',
      breakTitle: 'MODO DESCANSO',
      breakSub:
        'Prueba otras 3 cabinas de Orbit Arcade durante 18 segundos cada una y pasa directo a DARK Series: Signal 1986.',
      startBreakBtn: 'Iniciar 3 rondas',
      shuffleBtn: 'Cambiar',
      roundComplete: 'COMPLETADA',
      nextUp: 'SIGUIENTE',
      nextCabinetBtn: 'Siguiente cabina',
      breakCompleteHeader: 'DESCANSO COMPLETADO · 86.6 FM FIJADA',
      carrierLocked: 'PORTADORA 86.6 FM FIJADA · SEÑAL LISTA',
      totalLabel: 'TOTAL',
      continueMainBtn: 'Continuar Dark Series: Signal 1986',
      enterMainBtn: 'Entrar en Dark Series: Signal 1986',
      postBestBtn: 'Publicar récord',
      postingBtn: 'Publicando…',
      sharePngBtn: 'Compartir PNG',
      shareLinkBtn: 'Compartir enlace',
      hideLinksBtn: 'Ocultar enlaces',
      sampleMoreBtn: 'Probar otras 3',
      fullArcadeBtn: 'Orbit Arcade completo (9 cabinas)',
      freePlayHint: '25¢ GRATIS · 3 CABINAS → DARK SERIES: SIGNAL 1986',
      shareBtn: 'Compartir',
      runnerShareText:
        '¡Haz clic para jugar Signal Runner CRT de 1986 en DARK Series: Signal 1986!',
      breakShareText:
        '¡Haz clic para probar 3 cabinas arcade de 1986 en DARK Series: Signal 1986!',
    },
    share: {
      copyLink: 'Copiar enlace',
      copied: 'Copiado',
      copyBlocked: 'Copia bloqueada por el navegador.',
      nativeShare: 'Compartir',
      sharedOk: '¡Compartido!',
      sharePrefix: 'Compartir:',
      pngCard: 'Tarjeta PNG',
      urlAria: 'URL directa para jugar',
      cardInitials: 'INICIALES',
      cardFinalScore: 'PUNTUACIÓN FINAL',
      cardGrade: 'RANGO',
      cardChallenge: '¿PUEDES SUPERAR ESTA SEÑAL?',
      cardPersonalBest: 'RÉCORD PERSONAL',
    },
  },
  'pt-BR': {
    lang: {
      buttonLabel: 'Idioma',
      menuTitle: 'Idioma da interface',
      canonicalBadge: 'Canônico',
      cipherNote: 'Traduz interface, arcade e cards. Enigmas e cifras permanecem em inglês.',
    },
    landing: {
      utilityMeta: '15 EPISÓDIOS · 15 ENIGMAS · 9 ARCADE · 6 FINAIS',
      globalNetwork: 'Rede Global de Sinais',
      globalNetworkShort: 'Rede Global',
      settings: 'Ajustes',
      tuneRadio: 'Sintonizar 86.6 FM',
      stopRadio: 'Parar 86.6 FM',
      eyebrow: 'MISTÉRIO TEMPORAL ORIGINAL',
      heroLine1: 'Todo sinal',
      heroLine2: 'já aconteceu.',
      heroSub:
        'Siga uma transmissão impossível em 86.6 FM por quatro épocas. Encontre Daniel. Decida se o ciclo merece sobreviver.',
      welcomeBack: 'BEM-VINDO DE VOLTA',
      routeLabel: 'ROTA',
      caseLabel: 'CASO',
      badgesLabel: 'MEDALHAS',
      continueBtn: 'CONTINUAR INVESTIGAÇÃO',
      newGameBtn: 'NOVO JOGO',
      secondCycleBtn: 'SEGUNDO CICLO (NG+)',
      startEp1Btn: 'INICIAR EPISÓDIO 1',
      customizeBtn: 'Personalizar nome e dificuldade',
      freeNote: 'Grátis · ~3 min de abertura · Salvamento automático local',
      signalRunnerEyebrow: 'Jogo rápido · Minigame de 30s',
      signalRunnerDesc: 'Pule fraturas, desvie de arcos estáticos e colete fragmentos 86.6',
      playBtn: 'Jogar',
      breakModeDesc: 'Teste mais 3 fliperamas (18s cada) · Avance para Signal 1986',
      playThreeBtn: 'Jogar ×3',
      chapterSelect: 'Capítulos',
      endingGallery: 'Galeria de finais',
      credits: 'Créditos',
      offlineAutosave: 'Salvamento local offline',
    },
    arcade: {
      roundLabel: 'RODADA',
      scoreLabel: 'PONTOS',
      leftSuffix: 'S REST.',
      skipBtn: 'Pular',
      actionBtn: 'Ação',
      skipToGameBtn: 'Ir ao jogo',
      breakEyebrow: 'ORBIT ARCADE · 1986 · AMOSTRA GRÁTIS',
      breakTitle: 'MODO INTERVALO',
      breakSub:
        'Teste outros 3 gabinetes do Orbit Arcade por 18 segundos cada e siga direto para DARK Series: Signal 1986.',
      startBreakBtn: 'Iniciar 3 rodadas',
      shuffleBtn: 'Sortear',
      roundComplete: 'CONCLUÍDA',
      nextUp: 'A SEGUIR',
      nextCabinetBtn: 'Próximo gabinete',
      breakCompleteHeader: 'INTERVALO CONCLUÍDO · 86.6 FM TRAVADA',
      carrierLocked: 'PORTADORA 86.6 FM TRAVADA · SINAL PRONTO',
      totalLabel: 'TOTAL',
      continueMainBtn: 'Continuar Dark Series: Signal 1986',
      enterMainBtn: 'Entrar em Dark Series: Signal 1986',
      postBestBtn: 'Enviar recorde',
      postingBtn: 'Enviando…',
      sharePngBtn: 'Compartilhar PNG',
      shareLinkBtn: 'Compartilhar link',
      hideLinksBtn: 'Ocultar links',
      sampleMoreBtn: 'Testar mais 3',
      fullArcadeBtn: 'Orbit Arcade completo (9 gabinetes)',
      freePlayHint: '25¢ GRÁTIS · 3 GABINETES → DARK SERIES: SIGNAL 1986',
      shareBtn: 'Compartilhar',
      runnerShareText:
        'Clique para jogar o minigame CRT Signal Runner em DARK Series: Signal 1986!',
      breakShareText:
        'Clique para testar 3 gabinetes arcade de 1986 em DARK Series: Signal 1986!',
    },
    share: {
      copyLink: 'Copiar link',
      copied: 'Copiado',
      copyBlocked: 'Cópia bloqueada pelo navegador.',
      nativeShare: 'Compartilhar',
      sharedOk: 'Compartilhado!',
      sharePrefix: 'Compartilhar:',
      pngCard: 'Card PNG',
      urlAria: 'Link direto para jogar',
      cardInitials: 'INICIAIS',
      cardFinalScore: 'PONTUAÇÃO FINAL',
      cardGrade: 'NOTA',
      cardChallenge: 'CONSEGUE SUPERAR ESSE SINAL?',
      cardPersonalBest: 'RECORDE PESSOAL',
    },
  },
  de: {
    lang: {
      buttonLabel: 'Sprache',
      menuTitle: 'Oberflächensprache',
      canonicalBadge: 'Original',
      cipherNote: 'UI, Arcade & Share-Karten übersetzt. Story-Rätsel & Chiffren bleiben Englisch.',
    },
    landing: {
      utilityMeta: '15 EPISODEN · 15 RÄTSEL · 9 ARCADE · 6 ENDEN',
      globalNetwork: 'Globales Signalnetz',
      globalNetworkShort: 'Signalnetz',
      settings: 'Einstellungen',
      tuneRadio: '86.6 FM einstellen',
      stopRadio: '86.6 FM stoppen',
      eyebrow: 'ORIGINALES ZEITMYSTERIUM',
      heroLine1: 'Jedes Signal',
      heroLine2: 'ist bereits geschehen.',
      heroSub:
        'Folge einer unmöglichen 86.6-FM-Sendung durch vier Epochen. Finde Daniel. Entscheide, ob die Schleife überleben darf.',
      welcomeBack: 'WILLKOMMEN ZURÜCK',
      routeLabel: 'ROUTE',
      caseLabel: 'FALL',
      badgesLabel: 'ABZEICHEN',
      continueBtn: 'ERMITTLUNG FORTSETZEN',
      newGameBtn: 'NEUES SPIEL',
      secondCycleBtn: 'ZWEITER ZYKLUS (NG+)',
      startEp1Btn: 'EPISODE 1 STARTEN',
      customizeBtn: 'Name & Schwierigkeit wählen',
      freeNote: 'Kostenlos · ~3 Min. Einstieg · Lokales Autosave',
      signalRunnerEyebrow: 'Sofortspiel · 30s Mini-Spiel',
      signalRunnerDesc: 'Springe über Risse, tauche unter Bögen & sammle 86.6-Fragmente',
      playBtn: 'Spielen',
      breakModeDesc: '3 weitere Automaten testen (je 18s) · Direkt zu Signal 1986',
      playThreeBtn: '3× Spielen',
      chapterSelect: 'Kapitelwahl',
      endingGallery: 'Enden-Galerie',
      credits: 'Mitwirkende',
      offlineAutosave: 'Lokales Offline-Autosave',
    },
    arcade: {
      roundLabel: 'RUNDE',
      scoreLabel: 'PUNKTE',
      leftSuffix: 'S ÜBRIG',
      skipBtn: 'Weiter',
      actionBtn: 'Aktion',
      skipToGameBtn: 'Zum Spiel',
      breakEyebrow: 'ORBIT ARCADE · 1986 · KURZPROBE',
      breakTitle: 'PAUSENMODUS',
      breakSub:
        'Teste 3 weitere Orbit-Arcade-Automaten je 18 Sekunden lang und starte danach direkt in DARK Series: Signal 1986.',
      startBreakBtn: '3-Runden-Break starten',
      shuffleBtn: 'Mischen',
      roundComplete: 'BEENDET',
      nextUp: 'ALS NÄCHSTES',
      nextCabinetBtn: 'Nächster Automat',
      breakCompleteHeader: 'BREAK BEENDET · 86.6 FM GESPERRT',
      carrierLocked: '86.6-FM-TRÄGER GESPERRT · SIGNAL BEREIT',
      totalLabel: 'GESAMT',
      continueMainBtn: 'Dark Series: Signal 1986 fortsetzen',
      enterMainBtn: 'Dark Series: Signal 1986 starten',
      postBestBtn: 'Bestwert posten',
      postingBtn: 'Sendet…',
      sharePngBtn: 'PNG teilen',
      shareLinkBtn: 'Link teilen',
      hideLinksBtn: 'Links ausblenden',
      sampleMoreBtn: '3 weitere testen',
      fullArcadeBtn: 'Volle Orbit Arcade (9 Automaten)',
      freePlayHint: '25¢ FREISPIEL · 3 AUTOMATEN → DARK SERIES: SIGNAL 1986',
      shareBtn: 'Teilen',
      runnerShareText:
        'Klicke, um das 1986er CRT-Minispiel Signal Runner in DARK Series: Signal 1986 zu spielen!',
      breakShareText:
        'Klicke, um 3 Retro-Arcade-Automaten in DARK Series: Signal 1986 anzuspielen!',
    },
    share: {
      copyLink: 'Link kopieren',
      copied: 'Kopiert',
      copyBlocked: 'Kopieren vom Browser blockiert.',
      nativeShare: 'Teilen',
      sharedOk: 'Geteilt!',
      sharePrefix: 'Teilen:',
      pngCard: 'PNG-Karte',
      urlAria: 'Direktlink zum Spielen',
      cardInitials: 'INITIALEN',
      cardFinalScore: 'ENDSTAND',
      cardGrade: 'WERTUNG',
      cardChallenge: 'KANNST DU DIESES SIGNAL SCHLAGEN?',
      cardPersonalBest: 'BESTZEIT',
    },
  },
  fr: {
    lang: {
      buttonLabel: 'Langue',
      menuTitle: 'Langue de l’interface',
      canonicalBadge: 'Canonique',
      cipherNote: 'Interface, arcade et cartes traduites. Énigmes et chiffres restent en anglais.',
    },
    landing: {
      utilityMeta: '15 ÉPISODES · 15 ÉNIGMES · 9 ARCADE · 6 FINS',
      globalNetwork: 'Réseau Mondial du Signal',
      globalNetworkShort: 'Réseau Signal',
      settings: 'Paramètres',
      tuneRadio: 'Régler 86.6 FM',
      stopRadio: 'Couper 86.6 FM',
      eyebrow: 'MYSTÈRE TEMPOREL ORIGINAL',
      heroLine1: 'Chaque signal',
      heroLine2: 's’est déjà produit.',
      heroSub:
        'Suivez une émission impossible sur 86.6 FM à travers quatre époques. Retrouvez Daniel. Décidez si la boucle doit survivre.',
      welcomeBack: 'BON RETOUR',
      routeLabel: 'VOIE',
      caseLabel: 'DOSSIER',
      badgesLabel: 'BADGES',
      continueBtn: 'POURSUIVRE L’ENQUÊTE',
      newGameBtn: 'NOUVELLE PARTIE',
      secondCycleBtn: 'SECOND CYCLE (NG+)',
      startEp1Btn: 'LANCER L’ÉPISODE 1',
      customizeBtn: 'Personnaliser nom & difficulté',
      freeNote: 'Gratuit · ~3 min d’intro · Sauvegarde locale auto',
      signalRunnerEyebrow: 'Jeu instantané · Mini-jeu 30s',
      signalRunnerDesc: 'Sautez les failles, esquivez les arcs et captez les éclats 86.6',
      playBtn: 'Jouer',
      breakModeDesc: 'Essayez 3 autres bornes (18s chacune) · Vers Signal 1986',
      playThreeBtn: 'Jouer ×3',
      chapterSelect: 'Chapitres',
      endingGallery: 'Galerie des fins',
      credits: 'Crédits',
      offlineAutosave: 'Sauvegarde locale hors ligne',
    },
    arcade: {
      roundLabel: 'MANCHE',
      scoreLabel: 'SCORE',
      leftSuffix: 'S REST.',
      skipBtn: 'Passer',
      actionBtn: 'Action',
      skipToGameBtn: 'Aller au jeu',
      breakEyebrow: 'ORBIT ARCADE · 1986 · APERÇU GRATUIT',
      breakTitle: 'MODE PAUSE',
      breakSub:
        'Essayez 3 autres bornes Orbit Arcade pendant 18 secondes chacune puis entrez directement dans DARK Series: Signal 1986.',
      startBreakBtn: 'Lancer 3 manches',
      shuffleBtn: 'Mélanger',
      roundComplete: 'TERMINÉE',
      nextUp: 'À SUIVRE',
      nextCabinetBtn: 'Borne suivante',
      breakCompleteHeader: 'PAUSE TERMINÉE · 86.6 FM VERROUILLÉE',
      carrierLocked: 'PORTEUSE 86.6 FM VERROUILLÉE · SIGNAL PRÊT',
      totalLabel: 'TOTAL',
      continueMainBtn: 'Continuer Dark Series: Signal 1986',
      enterMainBtn: 'Entrer dans Dark Series: Signal 1986',
      postBestBtn: 'Publier score',
      postingBtn: 'Envoi…',
      sharePngBtn: 'Partager PNG',
      shareLinkBtn: 'Partager le lien',
      hideLinksBtn: 'Masquer liens',
      sampleMoreBtn: '3 autres bornes',
      fullArcadeBtn: 'Orbit Arcade complet (9 bornes)',
      freePlayHint: '25¢ GRATUIT · 3 BORNES → DARK SERIES: SIGNAL 1986',
      shareBtn: 'Partager',
      runnerShareText:
        'Cliquez pour jouer au mini-jeu CRT Signal Runner dans DARK Series: Signal 1986 !',
      breakShareText:
        'Cliquez pour tester 3 bornes arcade de 1986 dans DARK Series: Signal 1986 !',
    },
    share: {
      copyLink: 'Copier le lien',
      copied: 'Copié',
      copyBlocked: 'Copie bloquée par le navigateur.',
      nativeShare: 'Partager',
      sharedOk: 'Partagé !',
      sharePrefix: 'Partager :',
      pngCard: 'Carte PNG',
      urlAria: 'Lien direct pour jouer',
      cardInitials: 'INITIALES',
      cardFinalScore: 'SCORE FINAL',
      cardGrade: 'RANG',
      cardChallenge: 'POUVEZ-VOUS BATTRE CE SIGNAL ?',
      cardPersonalBest: 'RECORD PERSONNEL',
    },
  },
  ja: {
    lang: {
      buttonLabel: '言語',
      menuTitle: '表示言語',
      canonicalBadge: '原本',
      cipherNote: 'UI・アーケード・共有カードを翻訳します。本編の暗号と謎解きは英語のままです。',
    },
    landing: {
      utilityMeta: '全15話 · 15の謎 · 9種の筐体 · 6つの結末',
      globalNetwork: 'グローバル信号ネットワーク',
      globalNetworkShort: '信号マップ',
      settings: '設定',
      tuneRadio: '86.6 FMに同調',
      stopRadio: '86.6 FMを停止',
      eyebrow: 'オリジナル時間ミステリー',
      heroLine1: 'すべての信号は',
      heroLine2: 'すでに起きている。',
      heroSub:
        '4つの時代を越える不可解な86.6 FM放送を追跡せよ。ダニエルを見つけ、ループを存続させるか決断せよ。',
      welcomeBack: 'おかえりなさい',
      routeLabel: 'ルート',
      caseLabel: '進捗',
      badgesLabel: 'バッジ',
      continueBtn: '捜査を続ける',
      newGameBtn: '最初から',
      secondCycleBtn: '第2サイクル (NG+)',
      startEp1Btn: 'エピソード1開始',
      customizeBtn: '名前と難易度を設定',
      freeNote: '無料 · 導入約3分 · ローカル自動保存',
      signalRunnerEyebrow: 'すぐ遊べる · 30秒ミニゲーム',
      signalRunnerDesc: '亀裂を跳び、静電気をかわし、86.6の欠片を集めよう',
      playBtn: 'プレイ',
      breakModeDesc: '他の3筐体を各18秒お試し · そのまま本編へ',
      playThreeBtn: '3種遊ぶ',
      chapterSelect: 'チャプター選択',
      endingGallery: '結末ギャラリー',
      credits: 'クレジット',
      offlineAutosave: 'オフライン自動保存',
    },
    arcade: {
      roundLabel: 'ROUND',
      scoreLabel: 'SCORE',
      leftSuffix: '秒',
      skipBtn: 'スキップ',
      actionBtn: 'アクション',
      skipToGameBtn: '本編へ進む',
      breakEyebrow: 'ORBIT ARCADE · 1986 · 体験モード',
      breakTitle: 'ブレイクモード',
      breakSub:
        '他のOrbit Arcade筐体を3種類・各18秒ずつ体験して、そのままDARK Series: Signal 1986本編へ進めます。',
      startBreakBtn: '3ラウンド体験開始',
      shuffleBtn: '構成変更',
      roundComplete: 'クリア',
      nextUp: '次の筐体',
      nextCabinetBtn: '次の筐体へ',
      breakCompleteHeader: '体験完了 · 86.6 FM ロック完了',
      carrierLocked: '86.6 FM 搬送波ロック完了 · 信号準備OK',
      totalLabel: '合計',
      continueMainBtn: 'Signal 1986 本編を続ける',
      enterMainBtn: 'Signal 1986 本編を始める',
      postBestBtn: '記録を投稿',
      postingBtn: '送信中…',
      sharePngBtn: 'PNG共有',
      shareLinkBtn: 'リンク共有',
      hideLinksBtn: 'リンクを閉じる',
      sampleMoreBtn: '別の3種を試す',
      fullArcadeBtn: '全9筐体のOrbit Arcadeへ',
      freePlayHint: '25¢ フリープレイ · 3筐体体験 → DARK SERIES: SIGNAL 1986',
      shareBtn: '共有',
      runnerShareText:
        'クリックして1986 CRTミニゲーム「Signal Runner」をプレイ！',
      breakShareText:
        'クリックして3種のレトロアーケード筐体を体験プレイ！',
    },
    share: {
      copyLink: 'リンクコピー',
      copied: 'コピー済',
      copyBlocked: 'コピーがブロックされました。',
      nativeShare: '共有',
      sharedOk: '共有しました！',
      sharePrefix: '共有:',
      pngCard: 'PNGカード',
      urlAria: 'ワンクリック起動共有URL',
      cardInitials: 'イニシャル',
      cardFinalScore: '最終スコア',
      cardGrade: 'ランク',
      cardChallenge: 'この信号を超えられるか？',
      cardPersonalBest: '自己ベスト',
    },
  },
  ko: {
    lang: {
      buttonLabel: '언어',
      menuTitle: '인터페이스 언어',
      canonicalBadge: '원본',
      cipherNote: 'UI·아케이드·공유 카드가 번역됩니다. 본편 퍼즐과 암호는 영어 원문을 유지합니다.',
    },
    landing: {
      utilityMeta: '15개 에피소드 · 15개 퍼즐 · 9종 아케이드 · 6개 엔딩',
      globalNetwork: '글로벌 신호 네트워크',
      globalNetworkShort: '신호 네트워크',
      settings: '설정',
      tuneRadio: '86.6 FM 주파수 맞춤',
      stopRadio: '86.6 FM 중지',
      eyebrow: '오리지널 시간 미스터리',
      heroLine1: '모든 신호는',
      heroLine2: '이미 일어났습니다.',
      heroSub:
        '네 시대를 넘나드는 불가능한 86.6 FM 방송을 추적하세요. 다니엘을 찾고 루프의 운명을 결정하세요.',
      welcomeBack: '다시 오신 것을 환영합니다',
      routeLabel: '루트',
      caseLabel: '진행도',
      badgesLabel: '배지',
      continueBtn: '수사 계속하기',
      newGameBtn: '새 게임',
      secondCycleBtn: '두 번째 사이클 (NG+)',
      startEp1Btn: '에피소드 1 시작',
      customizeBtn: '이름 및 난이도 설정',
      freeNote: '무료 · 약 3분 오프닝 · 로컬 자동 저장',
      signalRunnerEyebrow: '즉시 플레이 · 30초 미니게임',
      signalRunnerDesc: '균열을 뛰어넘고 정전기 아크를 피해 86.6 조각을 모으세요',
      playBtn: '플레이',
      breakModeDesc: '다른 3종 오락기 체험 (각 18초) · Signal 1986 본편 연결',
      playThreeBtn: '3종 체험',
      chapterSelect: '챕터 선택',
      endingGallery: '엔딩 갤러리',
      credits: '크레딧',
      offlineAutosave: '오프라인 로컬 자동 저장',
    },
    arcade: {
      roundLabel: '라운드',
      scoreLabel: '점수',
      leftSuffix: '초 남음',
      skipBtn: '건너뛰기',
      actionBtn: '액션',
      skipToGameBtn: '본편으로 이동',
      breakEyebrow: 'ORBIT ARCADE · 1986 · 무료 체험',
      breakTitle: '브레이크 모드',
      breakSub:
        '다른 Orbit Arcade 게임기 3종을 각 18초씩 체험하고 바로 DARK Series: Signal 1986 본편으로 이어서 플레이하세요.',
      startBreakBtn: '3라운드 체험 시작',
      shuffleBtn: '조합 변경',
      roundComplete: '완료',
      nextUp: '다음 게임기',
      nextCabinetBtn: '다음 게임기',
      breakCompleteHeader: '체험 완료 · 86.6 FM 고정됨',
      carrierLocked: '86.6 FM 신호 고정 완료 · 본편 준비됨',
      totalLabel: '총점',
      continueMainBtn: 'Dark Series: Signal 1986 계속하기',
      enterMainBtn: 'Dark Series: Signal 1986 시작하기',
      postBestBtn: '기록 등록',
      postingBtn: '등록 중…',
      sharePngBtn: 'PNG 공유',
      shareLinkBtn: '링크 공유',
      hideLinksBtn: '링크 닫기',
      sampleMoreBtn: '다른 3종 체험',
      fullArcadeBtn: '전체 Orbit Arcade (9종)',
      freePlayHint: '25¢ 무료 · 3종 체험 → DARK SERIES: SIGNAL 1986',
      shareBtn: '공유',
      runnerShareText:
        '클릭하여 1986 CRT 미니게임 Signal Runner를 바로 플레이하세요!',
      breakShareText:
        '클릭하여 1986 아케이드 게임기 3종을 바로 체험해 보세요!',
    },
    share: {
      copyLink: '링크 복사',
      copied: '복사됨',
      copyBlocked: '브라우저에서 복사가 차단되었습니다.',
      nativeShare: '공유',
      sharedOk: '공유됨!',
      sharePrefix: '공유:',
      pngCard: 'PNG 카드',
      urlAria: '클릭하여 바로 플레이 URL',
      cardInitials: '이니셜',
      cardFinalScore: '최종 점수',
      cardGrade: '등급',
      cardChallenge: '이 신호를 넘어설 수 있나요?',
      cardPersonalBest: '개인 최고 기록',
    },
  },
};

export function resolveInitialLocale(): SupportedLocale {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem('s86_locale_v1');
    if (saved && saved in TRANSLATIONS) return saved as SupportedLocale;
  } catch {
    // ignore storage restrictions
  }
  const langs =
    navigator.languages && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language || 'en'];
  for (const raw of langs) {
    const low = raw.toLowerCase();
    if (low.startsWith('pt')) return 'pt-BR';
    if (low.startsWith('es')) return 'es';
    if (low.startsWith('de')) return 'de';
    if (low.startsWith('fr')) return 'fr';
    if (low.startsWith('ja')) return 'ja';
    if (low.startsWith('ko')) return 'ko';
    if (low.startsWith('en')) return 'en';
  }
  return 'en';
}
