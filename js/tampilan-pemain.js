    /* -------------------------------------------------------------------------
       G. 4 PLAYER BOXES STRICTLY SIDE-BY-SIDE LEFT TO RIGHT (DOCK AT BOTTOM)
       ------------------------------------------------------------------------- */
    const PIP_MAP = {
      1: [4],
      2: [0, 8],
      3: [0, 4, 8],
      4: [0, 2, 6, 8],
      5: [0, 2, 4, 6, 8],
      6: [0, 2, 3, 5, 6, 8]
    };

    function renderMiniDiceHTML(val = 6, rolling = false) {
      const activePips = PIP_MAP[val] || PIP_MAP[6];
      let html = `<div class="dice-box ${rolling ? 'rolling' : ''} shrink-0">`;
      for (let i = 0; i < 9; i++) {
        const on = activePips.includes(i);
        const red = (val === 1 && i === 4) || (val === 4 && on);
        html += `<span class="dice-pip ${on ? 'active' : ''} ${red ? 'red-pip' : ''}"></span>`;
      }
      html += `</div>`;
      return html;
    }

    /* ---------- MODE SISWA (layar guru): daftar nama siswa yang sudah masuk ---------- */
    let rosterTimer = null;
    function renderTeacherRoster() {
      if (IS_STUDENT || state.mode !== 'siswa') return;
      updateLobbyPanel();   // satu-satunya daftar siswa + skor: panel di sisi kanan
    }

    /* ---------- PEMISAHAN MODE (layar guru) ---------- */
    function applyHostModeUI() {
      if (IS_STUDENT) return;
      const siswa = state.mode === 'siswa';
      const show = (id, on) => { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !on); };
      // Hanya untuk Battle 1 Layar
      show('battleOnlyCount', !siswa);
      show('btnTurnOrderTop', !siswa);
      show('btnOpenCharModal', !siswa);
      show('btnAdd5Bots', !siswa);
      // Hanya untuk Mode Siswa
      show('btnOpenLinkModal', siswa);
      show('roomCodeWrap', siswa);
      const dock = document.getElementById('bottomDock');
      const arena = document.getElementById('canvas-container');
      if (dock && arena) {
        dock.classList.toggle('hidden', siswa);
        if (siswa) document.documentElement.style.setProperty('--dock-h', '0px'); else document.documentElement.style.removeProperty('--dock-h');
        setTimeout(() => window.dispatchEvent(new Event('resize')), 30);
      }
      const bB = document.getElementById('btnModeBattleTop');
      const bM = document.getElementById('btnModeMultiTop');
      const on = 'px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-gradient-to-r from-amber-400 to-pink-500 text-slate-950 shadow transition cursor-pointer';
      const onM = 'px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 shadow transition cursor-pointer';
      const off = 'px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-300 hover:text-white transition cursor-pointer';
      if (bB) bB.className = siswa ? off : on;
      if (bM) bM.className = siswa ? onM : off;
      updateFinishModeUI();
    }

    function hostCloseRoom(reason) {
      if (focusPid) stopFocus(true);
      net.banned = new Set();
      const peer = net.peer;
      const conns = Object.values(net.conns).concat(Object.values(net.ctrlConns));
      netSend({ type: 'CLOSED', reason: reason || '' });   // beri tahu HP siswa bahwa ruang ditutup
      Object.values(net.ctrlConns).forEach(c => { try { if (c.open) c.send({ type: 'CLOSED', reason: reason || '' }); } catch (e) {} });
      net.ctrlConns = {}; net.ctrlKey = '';
      net.peer = null; net.conns = {}; net.roster = {}; net.status = 'off'; net.phase = 'lobby';
      hostStopRelay(600);
      setTimeout(() => { conns.forEach(c => { try { c.close(); } catch (e) {} }); try { if (peer) peer.destroy(); } catch (e) {} }, 400);
      Object.keys(allPlayers).forEach(id => {
        if (id.startsWith('stu_')) {
          if (allPlayers[id].mesh) scene.remove(allPlayers[id].mesh);
          delete allPlayers[id];
        }
      });
    }

    // RESET LINK: tutup ruang lama, buat kode ruang + kunci guru BARU (link & barcode lama tidak berlaku lagi)
    function hostResetRoom() {
      if (IS_STUDENT || state.mode !== 'siswa') return false;
      clearInterval(rosterTimer);
      clearInterval(peersTimer);
      hostCloseRoom('reset');
      try { localStorage.removeItem(HOST_SNAP_KEY); } catch (e) {}
      lastHostSnapJson = '';
      numSeq = 0;
      activeHudIds = [];
      state.activeTurnIdx = 0;
      resetGameOver();
      net.phase = 'lobby';
      net.roster = {};
      net.banned = new Set();
      lastPeersJson = '';
      hostOpenRoom();
      rosterTimer = setInterval(renderTeacherRoster, 800);
      peersTimer = setInterval(() => { hostBroadcastPeers(false); hostBroadcastCtrl(false); }, 500);
      renderFloatingHudCards();
      layoutCharactersInTiles();
      updateLobbyPanel();
      return true;
    }

    function setHostMode(mode) {
      if (IS_STUDENT) return;
      if (state.mode === mode) { applyHostModeUI(); return; }
      // Pengaman: jangan sampai ruang kelas tertutup karena salah klik saat siswa sedang bergabung / bermain
      if (mode === 'battle' && state.mode === 'siswa') {
        const online = Object.values(net.roster || {}).filter(r => r.online).length;
        const stuCount = Object.keys(allPlayers).filter(id => id.startsWith('stu_')).length;
        if (net.peer && (net.phase === 'playing' || online > 0 || stuCount > 0)) {
          const msg = '⚠️ PERHATIAN!\n\nMode Siswa sedang berjalan (' + Math.max(online, stuCount) + ' siswa' + (net.phase === 'playing' ? ', permainan sedang berlangsung' : ' sudah bergabung') + ').\n\nBila pindah ke Battle 1 Layar:\n• ruang kelas ditutup dan semua siswa terputus\n• posisi & skor siswa hilang\n• kode permainan berganti saat Mode Siswa dibuka lagi\n\nTetap pindah ke Battle 1 Layar?';
          if (!confirm(msg)) return;
        }
      }
      if (mode === 'siswa' && state.mode === 'battle') {
        const berjalan = Object.keys(allPlayers).filter(id => id.startsWith('battle_') || id.startsWith('bot_'))
          .some(id => (allPlayers[id].tile || 1) > 1 || (allPlayers[id].score || 0) > 0);
        if (berjalan && !confirm('⚠️ PERHATIAN!\n\nPermainan Battle 1 Layar sedang berlangsung.\n\nBila pindah ke Mode Siswa, semua karakter battle & bot dihapus dan posisi serta skor pemain hilang.\n\nTetap pindah ke Mode Siswa?')) return;
      }
      state.mode = mode;
      document.getElementById('victoryModal').classList.add('hidden');
      document.getElementById('charCustomModal').classList.add('hidden');
      if (mode === 'siswa') {
        // Arena yang sama, tetapi kosong dari karakter battle / bot: hanya siswa dari perangkat mereka yang tampil
        Object.keys(allPlayers).forEach(id => {
          if (id.startsWith('battle_') || id.startsWith('bot_')) {
            if (allPlayers[id].mesh) scene.remove(allPlayers[id].mesh);
            delete allPlayers[id];
          }
        });
        botSeq = 1;
        numSeq = 0;   // nomor siswa mulai dari 1 lagi untuk ruang baru
        activeHudIds = [];
        state.activeTurnIdx = 0;
        resetGameOver();
        net.phase = 'lobby';
        net.roster = {};
        net.banned = new Set();
        hostOpenRoom();
        clearInterval(rosterTimer);
        rosterTimer = setInterval(renderTeacherRoster, 800);
        lastPeersJson = '';
        clearInterval(peersTimer);
        peersTimer = setInterval(() => { hostBroadcastPeers(false); hostBroadcastCtrl(false); }, 500);   // siarkan posisi semua siswa ke semua HP
        applyHostModeUI();
        renderFloatingHudCards();
        layoutCharactersInTiles();
        updateLobbyPanel();
        const lm = document.getElementById('btnOpenLinkModal');
        if (lm) lm.click();
      } else {
        clearInterval(rosterTimer);
        rosterTimer = null;
        clearInterval(peersTimer);
        peersTimer = null;
        lastPeersJson = '';
        hostCloseRoom();
        document.getElementById('studentLinkModal').classList.add('hidden');
        applyBattlePlayersSetup();   // 1-4 kotak battle di layar ini
        applyHostModeUI();
        updateLobbyPanel();
      }
    }

    function renderFloatingHudCards() {
      const container = document.getElementById('battleHudContainer');
      if (!container) return;

      // Mode Siswa di layar guru: tidak ada kartu battle, hanya daftar nama siswa
      if (!IS_STUDENT && state.mode === 'siswa') {
        renderTeacherRoster();
        refreshDiceSlots();
        return;
      }

      const count = activeHudIds.length;
      // Always side-by-side left-to-right (1, 2, 3, or 4 columns in a single horizontal row)
      if (count === 1) {
        container.className = "w-full max-w-md h-full grid grid-cols-1 gap-2.5 items-stretch";
      } else if (count === 2) {
        container.className = "w-full max-w-3xl h-full grid grid-cols-2 gap-2.5 items-stretch";
      } else if (count === 3) {
        container.className = "w-full max-w-5xl h-full grid grid-cols-3 gap-2.5 items-stretch";
      } else {
        container.className = "w-full max-w-[1600px] h-full grid grid-cols-4 gap-2.5 items-stretch";
      }

      container.innerHTML = '';
      activeHudIds.forEach((id, idx) => {
        const card = document.createElement('div');
        card.id = `floatingCard_${id}`;
        container.appendChild(card);
        updateSingleHudCard(id, idx);
      });
      refreshDiceSlots();
    }

    /* ---------- Identitas siswa: nomor + warna unik (supaya Siswa A / Siswa B mudah dibedakan) ---------- */
    let numSeq = 0;   // penghitung nomor siswa (hanya dipakai di layar guru)
    const ID_COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#84cc16', '#f43f5e', '#0ea5e9'];
    function idColor(num) { return num > 0 ? ID_COLORS[(num - 1) % ID_COLORS.length] : '#94a3b8'; }
    function idBadgeHtml(p) {
      const n = (p && p.num) || 0;
      return `<span class="id-badge" style="background:${idColor(n)}">${n || '?'}</span>`;
    }

    /* ---------- Teks soal / pilihan jawaban: mengecil otomatis sampai MUAT (tidak ada yang terpotong) ---------- */
    const QUIZ_MIN_FS = 7;
    function fitQuizCard(card) {
      if (!card || !card.isConnected || card.clientHeight < 40) return;
      const q = card.querySelector('.quiz-q');
      if (!q) return;
      // Soal: boleh memakai paling banyak ~42% tinggi kartu; sisanya untuk 4 pilihan jawaban
      q.style.maxHeight = Math.floor(card.clientHeight * 0.42) + 'px';
      q.style.removeProperty('--fs');
      let fs = parseFloat(getComputedStyle(q).fontSize) || 11;
      q.style.overflowY = 'hidden';
      while (q.scrollHeight > q.clientHeight + 1 && fs > QUIZ_MIN_FS) {
        fs -= 0.5;
        q.style.setProperty('--fs', fs + 'px');
      }
      // Soal sangat panjang (huruf sudah minimum): bisa digeser ke bawah, tidak hilang
      if (q.scrollHeight > q.clientHeight + 1) { q.style.overflowY = 'auto'; q.style.touchAction = 'pan-y'; }
      card.querySelectorAll('[data-quiz]').forEach(btn => {
        const t = btn.querySelector('.quiz-opt-text');
        if (!t) return;
        t.style.removeProperty('--fs');
        const cs = getComputedStyle(btn);
        const avail = btn.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
        let f = parseFloat(getComputedStyle(t).fontSize) || 11;
        while (t.offsetHeight > avail + 0.5 && f > QUIZ_MIN_FS) {
          f -= 0.5;
          t.style.setProperty('--fs', f + 'px');
        }
      });
    }
    function refitAllQuizCards() {
      activeHudIds.forEach(id => {
        const c = document.getElementById(`floatingCard_${id}`);
        if (c && c.querySelector('.quiz-q')) fitQuizCard(c);
      });
    }
    let fitResizeTimer = null;
    window.addEventListener('resize', () => { clearTimeout(fitResizeTimer); fitResizeTimer = setTimeout(refitAllQuizCards, 150); });

    function updateSingleHudCard(id, forcedIdx = null) {
      const p = allPlayers[id];
      const card = document.getElementById(`floatingCard_${id}`);
      if (!p || !card) return;

      // Sedang mengetik nama baru: jangan gambar ulang kartu (kecuali soal/umpan balik muncul)
      if (renamingId === id) {
        if (!p.quiz && !p.feedback) return;
        renamingId = null; activeRenameFinish = null;
      }
      const canRename = !IS_STUDENT && state.mode === 'battle' && !p.finished;

      const idx = forcedIdx !== null ? forcedIdx : activeHudIds.indexOf(id);
      // Dalam balapan serentak, semua kartu aktif & tidak ada yang diblokir oleh giliran
      const isTurn = !state.turnBased || (state.activeTurnIdx === idx);
      const canRoll = !state.gameOver && !state.waiting && !p.finished && !p.isRolling && !p.isMoving && !p.quiz && !p.feedback;
      const emoji = p.theme === 'naruto' ? '🍥' : '👒';
      const shownRoll = p.lastRoll || 6;

      card.className = `glass-panel rounded-2xl px-3 py-2.5 transition-all duration-300 flex flex-col justify-between h-full overflow-hidden ${
        canRoll ? 'border-2 border-amber-400/80 shadow-lg' : 'border border-slate-700/80'
      }`;
      // Siswa yang sudah sampai Petak 100: kartunya terkunci total (tidak ada yang bisa diklik)
      card.style.pointerEvents = p.finished ? 'none' : '';

      // 1. If Card has Feedback Popup Inside Card (Benar / Salah)
      if (p.feedback) {
        const fb = p.feedback;
        card.innerHTML = `
          <div class="flex-1 flex flex-col items-center justify-center text-center p-1.5 rounded-xl animate-pop ${
            fb.ok ? 'bg-emerald-500/25 border border-emerald-400/60' : 'bg-rose-500/25 border border-rose-400/60'
          }">
            <div class="text-xl mb-0.5">${fb.ok ? '🎉⚡' : '💥🔙'}</div>
            <h4 class="font-game text-xs sm:text-sm font-black ${fb.ok ? 'text-emerald-300' : 'text-rose-300'}">${fb.title}</h4>
            <p class="text-[10px] font-bold text-white mt-0.5 leading-tight">${fb.desc}</p>
          </div>
        `;
        return;
      }

      // 2. If Card has Active Quiz Question Inside Card
      if (p.quiz) {
        const q = p.quiz;
        const letters = ['A', 'B', 'C', 'D'];
        card.innerHTML = `
          <div class="flex items-center justify-between border-b border-slate-700/70 pb-1 mb-1">
            <div class="flex items-center gap-1.5 truncate">
              ${idBadgeHtml(p)}
              <span class="font-extrabold text-[11px] text-white truncate">${escapeHtml(p.name)}</span>
              ${p.isMe ? '<span class="me-pill">KAMU</span>' : ''}
            </div>
            <span class="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-amber-500/25 text-amber-300 border border-amber-400/40 shrink-0 animate-pulse">
              ⚡ JAWAB CEPAT!
            </span>
          </div>
          <p class="quiz-q font-extrabold text-amber-100 mb-1.5">${escapeHtml(q.q)}</p>
          <div class="grid grid-cols-2 grid-rows-2 gap-1.5 mt-auto flex-1 min-h-0">
            ${q.opts.map((opt, oi) => `
              <button data-quiz="${p.id}" data-opt="${oi}"
                class="tap-flash bg-slate-900/95 border-2 border-slate-600 rounded-xl px-2 py-1 text-left font-bold text-slate-100 transition flex items-center gap-1.5 overflow-hidden">
                <span class="w-5 h-5 rounded-md bg-slate-800 text-amber-400 font-black text-[10px] flex items-center justify-center shrink-0 pointer-events-none">${letters[oi]}</span>
                <span class="quiz-opt-text pointer-events-none">${escapeHtml(opt)}</span>
              </button>
            `).join('')}
          </div>
        `;
        fitQuizCard(card);
        requestAnimationFrame(() => fitQuizCard(card));
        return;
      }

      // 3. Default Card View: Student Header + High-Clarity Dice + Roll Button
      card.innerHTML = `
        <div class="flex items-center justify-between gap-1.5 pb-1.5 border-b border-slate-700/60">
          <div class="flex items-center gap-2 min-w-0">
            <div class="w-7 h-7 rounded-xl flex items-center justify-center text-sm shadow shrink-0" style="background:${p.outfit};border:2.5px solid ${idColor(p.num)}">
              ${emoji}
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-1">
                ${idBadgeHtml(p)}
                ${canRename
                  ? `<button type="button" data-rename="${p.id}" title="Klik untuk ubah nama" class="flex items-center gap-1 min-w-0 text-left bg-transparent border-0 p-0" style="min-height:0;touch-action:manipulation"><h4 class="font-extrabold text-xs text-white truncate">${escapeHtml(p.name)}</h4><span class="text-[10px] opacity-70 shrink-0">✏️</span></button>`
                  : `<h4 class="font-extrabold text-xs text-white truncate">${escapeHtml(p.name)}</h4>`}
                ${p.isMe ? '<span class="me-pill">KAMU</span>' : ''}
                <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
              </div>
              <div class="text-[10px] text-slate-300 leading-none mt-0.5">
                Petak <b class="text-amber-300 font-black">#${p.tile}</b> / 100
              </div>
            </div>
          </div>
          <div class="bg-slate-950/80 px-2 py-0.5 rounded-xl border border-slate-800 text-right shrink-0">
            <span class="text-[8px] text-slate-400 font-bold uppercase block leading-none">Poin</span>
            <span class="font-game text-xs font-bold text-emerald-400">${p.score}</span>
          </div>
        </div>

        <div class="flex items-center justify-between gap-2 pt-1.5 my-auto">
          <button data-roll="${p.id}" ${!canRoll ? 'disabled' : ''}
            class="tap-flash flex-1 h-14 rounded-xl font-extrabold text-sm shadow-lg transition transform flex flex-col items-center justify-center ${
              canRoll
                ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-pink-500 hover:from-amber-300 hover:to-pink-400 text-slate-950 cursor-pointer shadow-amber-500/20'
                : 'bg-slate-800/90 text-slate-500 cursor-not-allowed border border-slate-700/70'
            }">
            <span>🎲 LEMPAR DADU</span>
            <span class="text-[9px] font-bold opacity-90">${p.finished ? ('🏁 SAMPAI!' + (p.rank ? ' JUARA ' + p.rank : ' MENUNGGU PERINGKAT...')) : state.waiting ? 'MENUNGGU GURU MULAI...' : state.gameOver ? 'GAME SELESAI' : (p.isRolling ? 'Mengocok...' : (p.isMoving ? 'Melompat...' : 'SIAP BALAPAN!'))}</span>
          </button>
        </div>
      `;
    }

    function rollStudentDice(id) {
      const p = allPlayers[id];
      if (state.gameOver || state.waiting) return;
      if (p && p.remote) return;   // karakter siswa online hanya digerakkan dari HP-nya sendiri
      if (!p || p.finished || p.isRolling || p.isMoving || p.quiz || p.feedback) return;

      // Mode Balapan Serentak: Tidak perlu cek giliran pemain lain!
      if (state.turnBased) {
        const idx = activeHudIds.indexOf(id);
        if (idx !== -1 && idx !== state.activeTurnIdx) return;
      }

      p.isRolling = true;
      p.prevTile = p.tile;
      SFX.dice();
      updateSingleHudCard(id);

      const finalVal = Math.floor(Math.random() * 6) + 1;
      const diceSlotIdx = activeHudIds.indexOf(id);
      if (diceSlotIdx >= 0) spinSlotDiceTo(diceSlotIdx, finalVal);

      let ticks = 0;
      const timer = setInterval(async () => {
        ticks++;
        p.lastRoll = Math.floor(Math.random() * 6) + 1;
        updateSingleHudCard(id);

        if (ticks >= 8) {
          clearInterval(timer);
          p.lastRoll = finalVal;
          p.isRolling = false;
          updateSingleHudCard(id);

          const dest = Math.min(100, p.tile + finalVal);
          showTopBanner('🎲', `ANGKA ${finalVal}!`, `${p.name} melesat ke Petak ${dest}!`);

          if (liveChannel) {
            liveChannel.postMessage({ type: 'MOVE_TO', id: p.id, targetTile: dest });
          }

          try {
            await moveCharacterStepByStep(id, dest, true);
          } catch (err) {
            console.error(err);
            p.isRolling = false;
            p.isMoving = false;
            updateSingleHudCard(id);
          }
        }
      }, 50);
    }

    /* ---------- UBAH NAMA SISWA LANGSUNG DI KARTU (Battle 1 Layar) ---------- */
    let renamingId = null;
    let activeRenameFinish = null;
    function startHudRename(id) {
      const p = allPlayers[id];
      const card = document.getElementById(`floatingCard_${id}`);
      if (!p || !card || p.quiz || p.feedback || p.finished) return;
      if (activeRenameFinish) activeRenameFinish(true);
      const btn = card.querySelector('[data-rename]');
      if (!btn) return;
      renamingId = id;
      const input = document.createElement('input');
      input.type = 'text';
      input.value = p.name;
      input.maxLength = 15;
      input.setAttribute('aria-label', 'Nama siswa');
      input.className = 'w-full min-w-0 bg-slate-950 border border-amber-400 rounded-lg px-1.5 py-0.5 text-xs font-extrabold text-white outline-none';
      input.style.minHeight = '0';
      input.style.touchAction = 'auto';
      btn.replaceWith(input);
      let done = false;
      const finish = (save) => {
        if (done) return;
        done = true;
        if (save) {
          const v = input.value.trim().slice(0, 15);
          if (v && v !== p.name) {
            p.name = v;
            const di = parseInt(String(id).replace('battle_', ''), 10) - 1;
            if (playerDrafts[di]) playerDrafts[di].name = v;
            refreshCharacterTag(p);
          }
        }
        renamingId = null;
        activeRenameFinish = null;
        updateSingleHudCard(id);
      };
      activeRenameFinish = finish;
      input.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') { e.preventDefault(); finish(true); }
        else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
      });
      input.addEventListener('blur', () => finish(true));
      input.focus();
      input.select();
    }

    // Sentuhan langsung (pointerdown) untuk semua tombol di kotak siswa.
    // Tiap jari diproses sendiri, jadi 4 siswa bisa menyentuh layar BERSAMAAN tanpa saling membatalkan,
    // dan tetap terbaca walau kartu digambar ulang saat dadu dikocok.
    (function setupMultiTouchHud() {
      const hud = document.getElementById('battleHudContainer');
      if (!hud) return;
      hud.addEventListener('pointerdown', (e) => {
        // Selesaikan pengubahan nama dulu bila siswa menekan tombol lain
        if (activeRenameFinish && !e.target.closest('input')) activeRenameFinish(true);
        const quizBtn = e.target.closest('[data-quiz]');
        if (quizBtn) {
          e.preventDefault();
          { const fp = allPlayers[quizBtn.dataset.quiz]; if (fp && fp.finished) return; }
          SFX.init();
          answerCardQuiz(quizBtn.dataset.quiz, parseInt(quizBtn.dataset.opt, 10));
          return;
        }
        const rollBtn = e.target.closest('[data-roll]');
        if (rollBtn) {
          e.preventDefault();
          { const fp = allPlayers[rollBtn.dataset.roll]; if (fp && fp.finished) return; }
          SFX.init();
          rollStudentDice(rollBtn.dataset.roll);
        }
      });
      // Cegah menu tahan-lama / seret gambar yang mengganggu di layar sentuh
      hud.addEventListener('contextmenu', (e) => e.preventDefault());
      // Klik nama siswa (✏️) = ubah nama langsung, tanpa mengulang permainan
      hud.addEventListener('click', (e) => {
        const rn = e.target.closest('[data-rename]');
        if (rn) { e.preventDefault(); { const fp = allPlayers[rn.dataset.rename]; if (fp && fp.finished) return; } startHudRename(rn.dataset.rename); }
      });
    })();

    // Penjaga: jika status "Mengocok/Melompat" menggantung > 12 detik, buka kunci tombol dadu
    setInterval(() => {
      const now = performance.now();
      Object.values(allPlayers).forEach(pl => {
        const busy = pl.isRolling || pl.isMoving;
        if (!busy) { pl._busySince = 0; return; }
        if (!pl._busySince) { pl._busySince = now; return; }
        if (now - pl._busySince > 12000 && !document.hidden) {
          pl.isRolling = false;
          pl.isMoving = false;
          pl._busySince = 0;
          layoutCharactersInTiles();
          updateSingleHudCard(pl.id);
        }
      });
    }, 2000);

    async function answerCardQuiz(id, optIndex) {
      const p = allPlayers[id];
      if (!p || !p.quiz || p.finished) return;
      if (state.gameOver) { p.quiz = null; updateSingleHudCard(id); return; }

      const q = p.quiz;
      const isRight = (optIndex === q.ans);
      p.quiz = null;

      if (isRight) {
        p.score += 100;
        p.correct += 1;
        SFX.correct();
        confetti({ particleCount: 55, spread: 50, origin: { y: 0.75 } });
        refreshCharacterTag(p);
        syncPlayerState(p);

        p.feedback = {
          ok: true,
          title: "BENAR! (+100 POIN)",
          desc: "Bagus sekali! Langsung klik dadu lagi sekarang!"
        };
        updateSingleHudCard(id);

        // Umpan balik singkat agar siswa bisa langsung melempar dadu lagi
        setTimeout(() => {
          p.feedback = null;
          updateSingleHudCard(id);
        }, 1100);
      } else {
        p.wrong += 1;
        p.score = Math.max(0, p.score - 50);
        SFX.wrong();
        refreshCharacterTag(p);
        syncPlayerState(p);
        // Jawaban salah: kembali ke petak semula (sebelum lempar dadu), lalu mundur 2 petak lagi
        const origin = p.prevTile || 1;
        const backTo = Math.max(1, origin - 2);
        p.feedback = {
          ok: false,
          title: "KURANG TEPAT! (-50 POIN)",
          desc: `Kembali ke petak ${origin}, lalu mundur 2 petak ke petak ${backTo}!`
        };
        updateSingleHudCard(id);

        setTimeout(async () => {
          p.feedback = null;
          // Jika ada siswa lain yang sudah sampai petak 100, posisi dibekukan: tidak perlu mundur
          if (state.gameOver) { updateSingleHudCard(id); return; }
          showTopBanner('💥', 'JAWABAN SALAH!', `${p.name} mundur ke Petak ${backTo}`);
          try {
            // Kembali ke petak semula dulu (jika berbeda), lalu mundur 2 petak. Tanpa memicu kejadian petak.
            if (p.tile !== origin) await moveCharacterStepByStep(id, origin, false);
            if (backTo !== origin) await moveCharacterStepByStep(id, backTo, false);
          } catch (err) {
            console.error(err);
            p.isMoving = false;
          }
          p.tile = backTo;
          p.prevTile = backTo;
          p.tileSince = performance.now();
          layoutCharactersInTiles();
          updateSingleHudCard(id);
          syncPlayerState(p);
          if (liveChannel) liveChannel.postMessage({ type: 'MOVE_TO', id: p.id, targetTile: backTo });
        }, 1100);
      }
    }

    function advanceTurn() {
    }

    function advanceTurn() {
      if (state.turnBased && activeHudIds.length > 0) {
        // Lewati pemain yang sudah sampai Petak 100 (mode tunggu juara 1-3)
        for (let k = 0; k < activeHudIds.length; k++) {
          state.activeTurnIdx = (state.activeTurnIdx + 1) % activeHudIds.length;
          const np = allPlayers[activeHudIds[state.activeTurnIdx]];
          if (!np || !np.finished) break;
        }
      }
      activeHudIds.forEach((id, i) => updateSingleHudCard(id, i));
    }

    let bannerTimer = null;
    function showTopBanner(emoji, title, sub) {
      const b = document.getElementById('diceRollBanner');
      if (!b) return;
      document.getElementById('bannerDiceEmoji').innerText = emoji;
      document.getElementById('bannerRollNumber').innerText = title;
      document.getElementById('bannerRollSub').innerText = sub;
      b.classList.remove('hidden');
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => b.classList.add('hidden'), 2600);
    }

