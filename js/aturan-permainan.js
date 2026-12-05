    /* ---------- Penerima pesan (dipakai guru & mode lama antar-tab) ---------- */
    liveChannel.onmessage = (e) => {
      const msg = e.data;
      if (!msg) return;
      if (net.peer && net.role === 'student') { studentHandle(msg); return; }
      if (net.role === 'host' && state.mode !== 'siswa') return;   // Mode Battle 1 Layar: tidak menerima siswa dari perangkat lain
      // Pemain mode battle/bot dikelola lokal di tiap tab: abaikan sinkronisasi dari tab lain.
      const msgId = msg.id || (msg.player && msg.player.id) || '';
      if (String(msgId).startsWith('battle_') || String(msgId).startsWith('bot_')) return;
      if (msg.type === 'JOIN_OR_SYNC') {
        hostOnPlayerSync(msg.player, !!msg.remote);
      } else if (msg.type === 'MOVE_TO') {
        if (state.gameOver) return;
        const p = allPlayers[msg.id];
        if (!p || p.finished) return;
        if (msg.remote) hostQueueMove(p, msg.targetTile);
        else moveCharacterStepByStep(p.id, msg.targetTile, false);
      } else if (msg.type === 'PLAYER_FINISH') {
        const w = allPlayers[msg.id];
        if (w && !state.finished.includes(w.id)) {
          w.score = msg.score;
          registerFinish(w, false);
        }
      } else if (msg.type === 'RESTART') {
        resetGameOver();
      }
    };


    /* ---- PENGATURAN GURU: permainan selesai saat juara 1 tiba, atau menunggu juara 1-3 ---- */
    function finishTargetCount() {
      if (state.finishMode !== 'top3') return 1;
      // Hitung peserta yang masih ikut (siswa yang putus koneksi tidak ditunggu), maksimal 3 juara
      const active = Object.values(allPlayers).filter(pl => {
        if (pl.finished) return true;
        const r = net.roster && net.roster[pl.id];
        return !(pl.id.startsWith('stu_') && r && !r.online);
      }).length;
      return Math.max(1, Math.min(3, active));
    }
    function updateFinishModeUI() {
      if (IS_STUDENT) return;
      const on = ['bg-amber-400', 'text-slate-950', 'border-amber-300'], off = ['bg-slate-800', 'text-slate-300', 'border-slate-600'];
      document.querySelectorAll('.fm-btn').forEach(b => {
        const act = b.dataset.fm === state.finishMode;
        b.classList.remove(...(act ? off : on));
        b.classList.add(...(act ? on : off));
      });
      document.querySelectorAll('.finishModeHint').forEach(h => {
        h.textContent = state.finishMode === 'top3'
          ? 'Siswa lain tetap bermain sampai juara 1, 2 dan 3 tiba di Petak 100. Baru podium muncul.'
          : 'Permainan langsung selesai begitu siswa pertama tiba di Petak 100.';
      });
      const running = state.mode === 'battle' ? true : net.phase === 'playing';
      document.querySelectorAll('.endNowBtn').forEach(e => e.classList.toggle('hidden', !(running && !state.gameOver)));
    }
    function setFinishMode(mode) {
      if (mode !== 'first' && mode !== 'top3') return;
      state.finishMode = mode;
      updateFinishModeUI();
      checkRaceEnd();
      hostBroadcastCtrl && hostBroadcastCtrl(true);
    }
    // Akhiri permainan bila syarat juara sudah terpenuhi (dipanggil setelah ada yang finish / mode diganti / siswa keluar)
    function checkRaceEnd() {
      if (state.gameOver || (net.peer && net.role === 'student')) return;
      if (!state.finished.length) return;
      if (state.finished.length >= finishTargetCount()) {
        const w = allPlayers[state.finished[0]];
        if (w) endRace(w);
      }
    }
    function endRace(winner) {
      if (state.gameOver) return;
      state.gameOver = true;   // kunci semua kartu dadu seketika
      activeHudIds.forEach((hid, i) => updateSingleHudCard(hid, i));
      updateFinishModeUI();
      setTimeout(() => showVictory(winner), 2500);
    }
    // Guru menutup permainan sekarang juga (mis. siswa sudah banyak yang keluar / waktu habis)
    function endRaceNow() {
      if (state.gameOver) return;
      const list = raceRankList().filter(pl => !pl.id.startsWith('bot_'));
      const w = list[0] || raceRankList()[0];
      if (!w) return;
      state.gameOver = true;
      activeHudIds.forEach((hid, i) => updateSingleHudCard(hid, i));
      updateFinishModeUI();
      showVictory(w);
    }

    /* ---- AKHIR PERMAINAN: siswa terus bermain, selesai begitu ADA yang mencapai petak 100 ---- */
    function raceRankList() {
      // Peringkat = urutan tiba di petak 100, lalu posisi petak (makin tinggi makin bagus).
      // Jika posisi sama, yang lebih dulu tiba di petak itu unggul. Poin TIDAK menentukan peringkat.
      return Object.values(allPlayers).sort((a, b) => {
        const ia = state.finished.indexOf(a.id), ib = state.finished.indexOf(b.id);
        if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
        return (b.tile - a.tile) || ((a.tileSince || 0) - (b.tileSince || 0));
      });
    }

    // Catat siswa yang sampai petak 100. Selesai atau tidaknya permainan mengikuti pengaturan guru (state.finishMode).
    function registerFinish(p, isLocal = true) {
      if (state.finished.includes(p.id)) return;
      const onStudentDevice = !!(net.peer && net.role === 'student');
      state.finished.push(p.id);
      p.finished = true;
      // Di HP siswa urutan tidak diketahui: peringkat resmi dikirim guru (pesan RANK)
      p.rank = onStudentDevice ? null : state.finished.length;
      if (state.finished.length === 1) state.winnerId = p.id;
      p.tile = 100;
      refreshCharacterTag(p);
      updateSingleHudCard(p.id);
      layoutCharactersInTiles();

      if (onStudentDevice) {
        showTopBanner('🏁', 'SAMPAI PETAK 100!', `${p.name} tiba di puncak! Menunggu peringkat dari guru...`);
        confetti({ particleCount: 90, spread: 100, origin: { y: 0.45 } });
        return;
      }

      const target = finishTargetCount();
      const willEnd = state.finished.length >= target;
      const medal = p.rank === 1 ? '🥇' : p.rank === 2 ? '🥈' : p.rank === 3 ? '🥉' : '🏁';
      const more = (!willEnd && state.finishMode === 'top3') ? ` Menunggu juara ${state.finished.length + 1}...` : ' Permainan selesai!';
      showTopBanner(medal, p.rank === 1 ? 'JUARA 1 BALAPAN!' : `JUARA ${p.rank}!`, `${p.name} tiba di Petak 100!${more}`);
      confetti({ particleCount: p.rank === 1 ? 160 : 90, spread: 100, origin: { y: 0.45 } });

      // Kabari HP siswa itu peringkat resminya
      try {
        Object.values(net.conns).forEach(c => { if (c._pid === p.id && c.open) c.send({ type: 'RANK', rank: p.rank }); });
      } catch (e) {}

      if (willEnd) endRace(allPlayers[state.finished[0]] || p);
    }

    // Podium: peringkat berdasarkan POSISI di papan (yang sampai petak 100 = juara 1), bukan poin.
    function showVictory(winner, listOverride) {
      state.gameOver = true;
      state.winnerId = winner.id;

      const list = listOverride || raceRankList().filter(pl => !pl.id.startsWith('bot_'));
      if (!listOverride && !IS_STUDENT) rpSaveSnapshot(list);   // simpan hasil akhir untuk laporan nilai
      const first = list[0];
      document.getElementById('podiumTitle').innerText =
        (first && first.finished && state.finishMode !== 'top3') ? `${winner.name} SAMPAI PUNCAK!` : 'PODIUM JUARA!';

      // Susunan podium: juara 2 - juara 1 - juara 3
      const order = [1, 0, 2].filter(i => list[i]);
      const heights = { 0: 110, 1: 80, 2: 58 };
      const medals = ['🥇', '🥈', '🥉'];
      const stage = document.getElementById('podiumStage');
      if (stage) {
        stage.innerHTML = order.map(i => {
          const pl = list[i];
          const em = pl.theme === 'naruto' ? '🍥' : '👒';
          return `
            <div class="flex flex-col items-center w-24">
              <div class="text-2xl">${em}</div>
              <div class="text-[11px] font-extrabold text-white truncate max-w-full">${pl.name}</div>
              <div class="text-[10px] text-slate-300 mb-1">Petak ${pl.tile}</div>
              <div class="w-full rounded-t-xl flex flex-col items-center justify-start pt-1 font-game font-black text-slate-950"
                   style="height:${heights[i]}px;background:linear-gradient(180deg,${i === 0 ? '#fde047,#f59e0b' : i === 1 ? '#e2e8f0,#94a3b8' : '#fdba74,#c2410c'})">
                <span class="text-xl">${medals[i]}</span>
                <span class="text-lg">${i + 1}</span>
              </div>
            </div>`;
        }).join('');
      }

      const rk = document.getElementById('victoryRanking');
      if (rk) {
        rk.innerHTML = list.map((pl, i) => `
          <div class="flex items-center justify-between text-[11px] py-1 border-b border-slate-800 last:border-0">
            <span class="font-bold text-slate-200">${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : (i + 1) + '.'} ${pl.name}</span>
            <span class="text-slate-400">${pl.finished ? '🏁 Sampai Petak 100' : 'Petak ' + pl.tile}</span>
          </div>`).join('');
      }
      document.getElementById('victoryModal').classList.remove('hidden');
      activeHudIds.forEach((hid, i) => updateSingleHudCard(hid, i));
      if (!listOverride && net.peer && net.role === 'host') {
        netSend({ type: 'GAME_OVER', winnerId: winner.id, winnerName: winner.name, mode: state.finishMode,
          list: list.slice(0, 40).map(pl => ({ id: pl.id, name: pl.name, theme: pl.theme, tile: pl.tile, finished: !!pl.finished })) });
      }
    }

    function resetGameOver() {
      state.gameOver = false;
      state.winnerId = null;
      state.finished = [];
      Object.values(allPlayers).forEach(pl => { pl.finished = false; pl.rank = null; });
      updateFinishModeUI();
    }

    function syncPlayerState(p) {
      if (!liveChannel) return;
      liveChannel.postMessage({
        type: 'JOIN_OR_SYNC',
        player: {
          id: p.id, name: p.name, theme: p.theme,
          outfit: p.outfit, hair: p.hair, acc: p.acc,
          tile: p.tile, score: p.score, correct: p.correct, wrong: p.wrong
        }
      });
    }

