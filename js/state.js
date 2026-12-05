    /* -------------------------------------------------------------------------
       C. GAME STATE & PLAYER PROFILES
       ------------------------------------------------------------------------- */
    const state = {
      mode: 'battle',         // 'battle' (1 layar) atau 'siswa' (siswa join dari perangkat masing-masing)
      playerCount: 4,         // 1 to 4 battle cards side-by-side
      turnBased: false,       // BALAPAN SERENTAK: Semua siswa bisa lempar bersamaan tanpa antri!
      activeTurnIdx: 0,
      roomCode: 'BaIqNa100',
      selectedPreviewSlot: 0,
      waiting: false,         // siswa: true selama menunggu guru menekan MULAI
      gameOver: false,        // true begitu ada siswa pertama yang sampai petak 100
      winnerId: null,         // juara 1 (siswa pertama yang sampai petak 100)
      finished: [],           // urutan id siswa yang sudah sampai petak 100
      finishMode: 'first'     // pengaturan guru: 'first' = selesai saat juara 1 tiba | 'top3' = tunggu juara 1, 2 & 3
    };

    const playerDrafts = [
      { name: "Siswa 1", theme: "naruto", outfit: "#f97316", hair: "#facc15", acc: "#2563eb" },
      { name: "Siswa 2", theme: "luffy", outfit: "#ef4444", hair: "#facc15", acc: "#e11d48" },
      { name: "Siswa 3", theme: "naruto", outfit: "#ec4899", hair: "#f472b6", acc: "#10b981" },
      { name: "Siswa 4", theme: "luffy", outfit: "#10b981", hair: "#4ade80", acc: "#9333ea" }
    ];

    const allPlayers = {}; // id -> playerObj
    let activeHudIds = []; // 1..4 IDs shown in bottom side-by-side dock

