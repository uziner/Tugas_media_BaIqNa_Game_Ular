    /* =========================================================================
       GURU REFRESH: simpan keadaan permainan di browser guru, lalu lanjutkan lagi saat halaman dibuka ulang
       ========================================================================= */
    const HOST_SNAP_KEY = 'ut3d_host_snapshot_v1';
    const HOST_SNAP_MAX_AGE = 3 * 3600 * 1000;   // 3 jam: lebih lama dari itu dianggap permainan baru
    let lastHostSnapJson = '';
    function saveHostSnapshot() {
      if (IS_STUDENT || IS_REMOTE) return;
      try {
        const players = Object.values(allPlayers)
          .filter(p => p.id.startsWith('stu_') || p.id.startsWith('battle_'))
          .map(p => ({ id: p.id, num: p.num || 0, name: p.name, theme: p.theme, outfit: p.outfit, hair: p.hair, acc: p.acc,
            tile: p.tile, score: p.score, correct: p.correct || 0, wrong: p.wrong || 0, finished: !!p.finished, rank: p.rank || 0 }));
        const body = {
          mode: state.mode, roomCode: state.roomCode, ctrlKey: net.ctrlKey || '', phase: net.phase,
          gameOver: !!state.gameOver, winnerId: state.winnerId || null, finished: state.finished.slice(), finishMode: state.finishMode,
          banned: Array.from(net.banned || []), playerCount: state.playerCount, turnBased: !!state.turnBased,
          activeTurnIdx: state.activeTurnIdx || 0, drafts: playerDrafts, players
        };
        const json = JSON.stringify(body);
        if (json === lastHostSnapJson) return;
        lastHostSnapJson = json;
        localStorage.setItem(HOST_SNAP_KEY, JSON.stringify(Object.assign({ t: Date.now() }, body)));
      } catch (e) {}
    }
    function loadHostSnapshot() {
      try {
        const raw = localStorage.getItem(HOST_SNAP_KEY);
        if (!raw) return null;
        const d = JSON.parse(raw);
        if (!d || Date.now() - (d.t || 0) > HOST_SNAP_MAX_AGE) return null;
        if (d.mode !== 'siswa' && d.mode !== 'battle') return null;
        // Mode Siswa: refresh SELALU memulihkan ruang yang sama (kode, link, siswa, posisi, skor, soal).
        // Link baru hanya dibuat bila guru menekan Reset Link.
        return d;
      } catch (e) { return null; }
    }
    // Tahap 1 (sebelum tombol-tombol disiapkan): pulihkan pengaturan Battle 1 Layar
    function prepareFromSnapshot(snap) {
      if (!snap || snap.mode !== 'battle') return;
      state.playerCount = Math.max(1, Math.min(4, parseInt(snap.playerCount, 10) || 4));
      state.turnBased = !!snap.turnBased;
      const col = (v, d) => (/^#[0-9a-fA-F]{6}$/.test(String(v)) ? String(v) : d);
      (Array.isArray(snap.drafts) ? snap.drafts : []).slice(0, 4).forEach((d, i) => {
        if (!d || !playerDrafts[i]) return;
        playerDrafts[i].name = String(d.name || playerDrafts[i].name).replace(/[<>&"'`]/g, '').trim().slice(0, 15) || playerDrafts[i].name;
        playerDrafts[i].theme = d.theme === 'luffy' ? 'luffy' : 'naruto';
        playerDrafts[i].outfit = col(d.outfit, playerDrafts[i].outfit);
        playerDrafts[i].hair = col(d.hair, playerDrafts[i].hair);
        playerDrafts[i].acc = col(d.acc, playerDrafts[i].acc);
      });
    }
    // Tahap 2 (setelah arena siap): pulihkan posisi, skor, dan ruang kelas online
    function restoreHostSnapshot(snap) {
      if (!snap) return;
      const n = (v, lo, hi) => Math.max(lo, Math.min(hi, parseInt(v, 10) || lo));
      const apply = (p, d) => {
        p.tile = n(d.tile, 1, 100); p.prevTile = p.tile;
        p.score = n(d.score, 0, 99999); p.correct = n(d.correct, 0, 9999); p.wrong = n(d.wrong, 0, 9999);
        p.finished = !!d.finished; p.rank = d.rank || null;
        p.tileSince = performance.now();
        refreshCharacterTag(p);
      };
      state.gameOver = !!snap.gameOver;
      state.finishMode = snap.finishMode === 'top3' ? 'top3' : 'first';
      state.winnerId = snap.winnerId || null;
      state.finished = Array.isArray(snap.finished) ? snap.finished.filter(x => typeof x === 'string').slice(0, 200) : [];
      const players = Array.isArray(snap.players) ? snap.players : [];
      if (snap.mode === 'siswa') {
        state.mode = 'siswa';
        Object.keys(allPlayers).forEach(id => {
          if (id.startsWith('battle_') || id.startsWith('bot_')) {
            if (allPlayers[id].mesh) scene.remove(allPlayers[id].mesh);
            delete allPlayers[id];
          }
        });
        activeHudIds = [];
        state.activeTurnIdx = 0;
        net.phase = snap.phase === 'playing' ? 'playing' : 'lobby';
        net.roster = {};
        net.banned = new Set(Array.isArray(snap.banned) ? snap.banned.filter(x => typeof x === 'string') : []);
        players.forEach(d => {
          const pl = sanitizePlayer(d);
          if (!pl) return;
          const p = spawnOrUpdateCharacter(pl.id, pl);
          p.remote = true;
          apply(p, Object.assign({}, pl, { finished: d.finished, rank: d.rank }));
          net.roster[pl.id] = { name: pl.name, theme: pl.theme, online: false };   // jadi "online" lagi begitu HP siswa tersambung kembali
        });
        net.ctrlKey = /^[a-z0-9]{8,16}$/.test(String(snap.ctrlKey || '')) ? String(snap.ctrlKey) : '';
        const code = /^[A-Z0-9]{5}$/.test(String(snap.roomCode || '')) ? String(snap.roomCode) : null;
        hostOpenRoom(0, code);   // kode ruang yang sama: HP siswa tersambung ulang otomatis
        clearInterval(rosterTimer);
        rosterTimer = setInterval(renderTeacherRoster, 800);
        lastPeersJson = '';
        clearInterval(peersTimer);
        peersTimer = setInterval(() => { hostBroadcastPeers(false); hostBroadcastCtrl(false); }, 500);
        applyHostModeUI();
        renderFloatingHudCards();
        layoutCharactersInTiles();
        updateLobbyPanel();
        showTopBanner('🔄', 'Permainan dilanjutkan', 'Halaman dimuat ulang. Siswa tersambung lagi otomatis dan posisi tetap.');
      } else {
        players.forEach(d => {
          const p = allPlayers[d.id];
          if (p && /^battle_[1-4]$/.test(String(d.id))) apply(p, d);
        });
        state.activeTurnIdx = n(snap.activeTurnIdx, 0, 3);
        document.querySelectorAll('.btnTopCount').forEach(b => {
          b.className = parseInt(b.dataset.count, 10) === state.playerCount
            ? 'btnTopCount w-6 h-6 rounded-lg text-xs font-black bg-amber-400 text-slate-950 shadow transition cursor-pointer'
            : 'btnTopCount w-6 h-6 rounded-lg text-xs font-black text-slate-300 hover:bg-slate-800 transition cursor-pointer';
        });
        const bt = document.getElementById('btnTurnOrderTop');
        if (bt && state.turnBased) {
          bt.className = 'px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 transition shrink-0 cursor-pointer';
        }
        layoutCharactersInTiles();
        renderFloatingHudCards();
        const moved = players.some(d => (d.tile || 1) > 1 || (d.score || 0) > 0);
        if (moved) showTopBanner('🔄', 'Permainan dilanjutkan', 'Halaman dimuat ulang. Posisi dan skor tetap.');
      }
    }

    window.__appStart = function () {
      if (IS_REMOTE) { startRemoteController(); return; }
      const savedHost = IS_STUDENT ? null : loadHostSnapshot();
      if (savedHost) { try { prepareFromSnapshot(savedHost); } catch (e) { console.error(e); } }
      init3DWorld();
      loadSavedQuestions();
      setupUIListeners();
      setupPromptTools();
      if (IS_STUDENT) state.playerCount = 0;   // HP siswa hanya berisi karakter milik siswa itu sendiri
      applyBattlePlayersSetup();

      if (IS_STUDENT) {
        state.waiting = true;
        ['topBarWrap', 'shareBox', 'linkModalClose', 'btnRestartVictory'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.classList.add('hidden');
        });
        document.getElementById('linkModalTitle').textContent = 'Gabung Permainan';
        document.getElementById('linkModalSub').textContent = 'Isi nama & pilih karakter, lalu tunggu guru memulai';
        document.getElementById('joinStatus').classList.remove('hidden');
        document.getElementById('studentLinkModal').classList.remove('hidden');
        // Buang sisa data ruang LAMA di HP ini (link lama / guru sudah membuat link baru)
        try {
          const curKey = IDENT_PREFIX + (URL_PARAMS.get('room') || '').toUpperCase();
          Object.keys(localStorage).forEach(k => { if (k.indexOf(IDENT_PREFIX) === 0 && k !== curKey) localStorage.removeItem(k); });
        } catch (e) {}
        // Masuk lagi otomatis bila HP ini sudah pernah bergabung di ruang yang sama (halaman dimuat ulang / browser tertutup)
        const saved = loadStudentIdentity();
        if (saved) {
          myPlayerId = saved.id;
          const sn = (v, lo, hi) => Math.max(lo, Math.min(hi, parseInt(v, 10) || lo));
          spawnOrUpdateCharacter(saved.id, { name: saved.name, theme: saved.theme, outfit: saved.outfit, hair: saved.hair, acc: saved.acc,
            tile: sn(saved.tile, 1, 100), score: sn(saved.score, 0, 99999), correct: sn(saved.correct, 0, 9999), wrong: sn(saved.wrong, 0, 9999) });
          activeHudIds = [saved.id];
          state.activeTurnIdx = 0;
          pendingRejoin = true;
          renderFloatingHudCards();
          document.getElementById('studentLinkModal').classList.add('hidden');
          updateMeBanner();
        }
        studentLoadLinkData();   // soal di dalam link langsung dipakai, tanpa menunggu tersambung ke guru
        setInterval(saveStudentProgress, 1500);
        window.addEventListener('pagehide', saveStudentProgress);
        document.addEventListener('visibilitychange', () => { if (document.hidden) saveStudentProgress(); });
        studentConnect();
        window.addEventListener('online', () => { if (studentKick) studentKick(); });
        document.addEventListener('visibilitychange', () => { if (!document.hidden && studentKick) studentKick(); });
      } else {
        // Layar guru: mulai di Battle 1 Layar. Ruang online baru dibuka saat guru memilih Mode Siswa.
        const jf = document.getElementById('joinFormBox');
        if (jf) jf.classList.add('hidden');   // formulir join hanya untuk HP siswa
        if (savedHost) { try { restoreHostSnapshot(savedHost); } catch (e) { console.error(e); } }
        applyHostModeUI();
        updateLobbyPanel();
        // Simpan otomatis tiap detik & saat halaman ditutup/di-refresh
        lastHostSnapJson = '';
        setInterval(saveHostSnapshot, 1000);
        window.addEventListener('pagehide', saveHostSnapshot);
        document.addEventListener('visibilitychange', () => { if (document.hidden) saveHostSnapshot(); });
      }

      animateScene();
    };

    // Aplikasi baru dijalankan setelah halaman password dilewati (siswa & HP guru langsung masuk)
    (function () {
      let started = false;
      const go = () => { if (started) return; started = true; window.__appStart(); };
      window.__authOk = () => { if (document.readyState === 'complete') go(); };
      window.onload = () => { if (window.__authPassed) go(); };
    })();
