    /* ---------- SISWA (HP / Chromebook siswa) ---------- */
    function setJoinStatus(text, kind) {
      const el = document.getElementById('joinStatus');
      if (!el) return;
      el.textContent = text;
      el.className = 'text-[11px] font-bold text-center leading-snug ' +
        (kind === 'ok' ? 'text-emerald-300' : kind === 'err' ? 'text-rose-300' : 'text-amber-300');
    }

    /* ---------- HP siswa: kartu identitas "KAMU" + tombol Cari Aku (kamera menuju karakter sendiri) ---------- */
    function updateMeBanner() {
      if (!IS_STUDENT) return;
      let box = document.getElementById('btnFindMe');
      const me = myPlayerId ? allPlayers[myPlayerId] : null;
      if (!me || net.kicked) { if (box) box.classList.remove('ready'); return; }
      if (!box) {
        box = document.createElement('div');
        box.id = 'btnFindMe';
        box.style.cssText = 'position:fixed;z-index:45;top:max(8px,env(safe-area-inset-top));left:max(8px,env(safe-area-inset-left));align-items:center;gap:8px;padding:6px 8px 6px 8px;border-radius:16px;background:rgba(15,23,42,.88);border:2px solid #fbbf24;color:#fff;box-shadow:0 8px 20px rgba(0,0,0,.4);max-width:calc(100vw - 16px);touch-action:manipulation';
        document.body.appendChild(box);
        box.addEventListener('click', (e) => {
          if (!e.target.closest('button')) return;
          if (myPlayerId && allPlayers[myPlayerId]) focusOnStudent(myPlayerId);
          updateMeBanner();
        });
      }
      const watching = focusPid === myPlayerId;
      box.innerHTML = `${idBadgeHtml(me)}<div style="min-width:0;line-height:1.1"><div style="font-size:9px;font-weight:800;color:#fbbf24;letter-spacing:.4px">KAMU</div><div style="font-size:12px;font-weight:800;max-width:34vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(me.name)}</div></div>` +
        `<button type="button" style="min-height:34px;padding:0 10px;border:0;border-radius:12px;font-size:11px;font-weight:800;color:#0f172a;background:${watching ? '#fde68a' : '#fbbf24'}">${watching ? '↩ Lihat papan' : '📍 Cari Aku'}</button>`;
      box.classList.add('ready');
    }

    function updateWaitBanner() {
      const wb = document.getElementById('waitBanner');
      if (!wb) return;
      if (!IS_STUDENT || !net.peer || !myPlayerId || !state.waiting) { wb.classList.add('hidden'); return; }
      if (net.kicked) {
        document.getElementById('waitTitle').textContent = '🚫 Kamu dikeluarkan dari permainan';
        document.getElementById('waitSub').textContent = 'Guru menghapus akunmu (mungkin karena login dobel). Bila ini keliru, muat ulang halaman lalu masuk lagi.';
        wb.classList.remove('hidden');
        return;
      }
      if (net.closed && net.closedReason === 'reset') {
        document.getElementById('waitTitle').textContent = '🔄 Link kelas sudah diganti guru';
        document.getElementById('waitSub').textContent = 'Minta link atau barcode yang BARU dari guru, lalu buka lagi.';
        wb.classList.remove('hidden');
        return;
      }
      if (net.closed) {
        document.getElementById('waitTitle').textContent = '🔒 Ruang kelas ditutup guru';
        document.getElementById('waitSub').textContent = 'Tunggu guru membuka Mode Siswa lagi, lalu scan barcode / buka link baru.';
        wb.classList.remove('hidden');
        return;
      }
      const p = allPlayers[myPlayerId];
      document.getElementById('waitTitle').textContent = '⏳ Menunggu guru memulai...';
      document.getElementById('waitSub').textContent = `${p ? p.name : ''} sudah masuk arena • ${studentConnText}`;
      wb.classList.remove('hidden');
    }

    function setConn(kind) {
      if (net.closed) { const c = document.getElementById('connChip'); if (c) c.classList.add('hidden'); return; }
      const room = (URL_PARAMS.get('room') || '').toUpperCase();
      const t = {
        server: ['Menghubungi server sambungan...', 'warn'],
        stale: ['Ruang kelas ' + room + ' tidak ditemukan terus-menerus. Link ini mungkin sudah diganti guru: minta link / barcode TERBARU. Masih mencoba...', 'err'],
        blocked: ['Server sambungan tidak terjangkau dari jaringan ini. Coba pindah WiFi ↔ data seluler, atau matikan VPN / penghemat data, lalu tekan Coba sambung ulang.', 'err'],
        connecting: ['Menghubungkan ke ruang kelas ' + room + '...', 'warn'],
        connected: ['✓ Terhubung ke ruang kelas ' + room, 'ok'],
        notfound: ['Ruang kelas ' + room + ' belum ditemukan. Pastikan guru sudah membuka game & link benar. Mencoba lagi...', 'err'],
        lost: ['Koneksi terputus. Menyambung ulang...', 'err'],
        nolib: ['Koneksi online gagal dimuat. Cek internet lalu muat ulang halaman.', 'err']
      }[kind];
      studentConnText = t[0];
      setJoinStatus(t[0], t[1]);
      const rb = document.getElementById('btnJoinRetry');
      if (rb) {
        rb.classList.toggle('hidden', kind === 'connected' || kind === 'connecting' || kind === 'server');
        if (!rb._wired) { rb._wired = true; rb.addEventListener('click', () => studentHardRetry()); }
      }
      updateWaitBanner();
      let chip = document.getElementById('connChip');
      if (!chip) {
        chip = document.createElement('div');
        chip.id = 'connChip';
        chip.className = 'hidden fixed bottom-3 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full text-[11px] font-extrabold bg-rose-600 text-white shadow-2xl text-center cursor-pointer';
        chip.addEventListener('click', () => studentHardRetry());
        document.body.appendChild(chip);
      }
      const bad = kind === 'lost' || kind === 'notfound';
      const hard = kind === 'stale' || kind === 'blocked';
      chip.textContent = hard ? (kind === 'stale' ? '📶 Link mungkin sudah diganti guru • ketuk untuk coba lagi' : '📶 Server tidak terjangkau • ganti WiFi/data lalu ketuk di sini')
        : bad ? '📶 Koneksi terputus, menyambung ulang… (ketuk untuk coba lagi)' : '📶 Menghubungkan…';
      chip.classList.toggle('hidden', kind === 'connected' || !myPlayerId);
    }

    function studentConnect() {
      if (typeof Peer === 'undefined') { setConn('nolib'); return; }
      const hostIdBase = PEER_PREFIX + (URL_PARAMS.get('room') || '').toUpperCase();
      let peer;
      try { peer = new Peer({ debug: 0, config: ICE_CONFIG }); } catch (e) { setConn('nolib'); return; }
      net.peer = peer;
      let retryTimer = null;
      let retryN = 0;
      setConn('server');
      // Belum tersambung setelah 7 detik: jalur cadangan ikut dicoba (yang lebih dulu berhasil dipakai)
      setTimeout(() => { if (net.peer === peer && !net.closed && !(net.hostConn && net.hostConn.open)) { studentStartRelay(); } }, 7000);
      // Server sambungan tidak merespons (sinyal lemah / diblokir): buat ulang otomatis, jangan menggantung
      const openWd = setTimeout(() => {
        if (net.peer !== peer || net.closed || peer.open) return;
        net.serverFails = (net.serverFails || 0) + 1;
        net.peer = null; if (net.hostConn && !net.hostConn._relay) net.hostConn = null;
        try { peer.destroy(); } catch (e) {}
        studentStartRelay();
        if (net.serverFails >= 3 && !(net.hostConn && net.hostConn.open)) setConn('blocked');
        setTimeout(() => { if (!net.peer && !net.closed) studentConnect(); }, net.serverFails >= 3 ? 4000 : 500);
      }, 15000);
      const markFail = () => {
        const c = net.hostConn;
        if (c && !c._failed) { c._failed = true; net.failN = (net.failN || 0) + 1; }
      };
      // Coba sambung ulang makin lama makin jarang (1-8 detik) + acak, supaya 30+ HP tidak menyerbu bersamaan
      const retry = () => {
        clearTimeout(retryTimer);
        const d = Math.min(8000, 1000 * Math.pow(1.6, retryN++)) + Math.random() * 800;
        retryTimer = setTimeout(tryConnect, d);
      };
      function tryConnect() {
        if (net.closed) return;
        if (net.peer !== peer) return;                       // objek koneksi lama sudah diganti
        if (peer.destroyed) { studentConnect(); return; }    // koneksi ke server putus total: buat ulang otomatis
        if (net.hostConn && net.hostConn.open) return;
        if (net.hostConn && !net.hostConn.open) { try { net.hostConn.close(); } catch (e) {} }
        if (peer.disconnected) { try { peer.reconnect(); } catch (e) {} }
        setConn('connecting');
        let conn;
        const hostId = hostIdBase + ((net.failN || 0) % 2 ? 'b' : '');   // gagal berselang-seling: coba ID utama, lalu ID cadangan guru
        try { conn = peer.connect(hostId, { reliable: true }); } catch (e) { setConn('lost'); retry(); return; }
        net.hostConn = conn;
        // HP di jaringan seluler butuh waktu lebih lama untuk negosiasi (TURN): beri 25 detik sebelum dianggap gagal
        const timeout = setTimeout(() => { if (net.hostConn === conn && !conn.open) { markFail(); setConn(net.failN >= 4 ? 'stale' : 'notfound'); try { conn.close(); } catch (e) {} retry(); } }, 25000);
        conn.on('open', () => {
          clearTimeout(timeout);
          if (net.hostConn !== conn) { try { conn.close(); } catch (e) {} return; }   // jalur cadangan sudah dipakai lebih dulu
          retryN = 0; net.failN = 0; net.serverFails = 0; net.lastRx = Date.now(); setConn('connected'); studentSendJoin();
        });
        conn.on('data', (d) => {
          net.lastRx = Date.now();
          if (d && d.type === 'PONG') return;
          if (liveChannel.onmessage) liveChannel.onmessage({ data: d });
        });
        const lost = () => { clearTimeout(timeout); if (net.kicked) return; if (net.hostConn === conn) { setConn('lost'); retry(); } };
        conn._lost = lost;
        conn.on('close', lost);
        conn.on('error', lost);
      }
      studentKick = () => { if (net.peer !== peer || net.closed) return; clearTimeout(retryTimer); retryN = 0; tryConnect(); };
      // Denyut (heartbeat): koneksi yang "mati diam-diam" (tampak tersambung padahal sinyal hilang) cepat terdeteksi lalu disambung ulang
      net.studentCheck = () => {
        if (net.peer !== peer || net.closed || document.hidden) return;
        const c = net.hostConn;
        if (!c || !c.open) return;
        try { c.send({ type: 'PING' }); } catch (e) {}
        if (Date.now() - (net.lastRx || 0) > 14000) {
          try { c.close(); } catch (e) {}
          if (c._lost) c._lost();
        }
      };
      peer.on('close', () => { if (net.peer === peer && !net.closed) { setConn('lost'); retry(); } });
      peer.on('open', () => { clearTimeout(openWd); net.serverFails = 0; tryConnect(); });
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
      peer.on('error', (err) => {
        if (err && err.type === 'peer-unavailable') {
          markFail();
          setConn(net.failN >= 4 ? 'stale' : 'notfound');
          // ruang belum ada / baru dibuka guru: coba lagi cepat (1-3 detik), bukan menunggu lama
          clearTimeout(retryTimer);
          retryTimer = setTimeout(tryConnect, 1000 + Math.random() * 2000);
        } else { setConn('lost'); retry(); }
      });
    }

    // Paksa sambung ulang dari nol (tombol "Coba sambung ulang" / ketuk chip)
    function studentHardRetry() {
      if (!IS_STUDENT || net.closed) return;
      const old = net.peer;
      const rc = net.relayConn;
      net.peer = null; net.hostConn = null; net.failN = 0; net.serverFails = 0;
      try { if (old) old.destroy(); } catch (e) {}
      try { if (rc) rc.close(); } catch (e) {}
      net.relayConn = null; net.relayStarting = false;
      studentConnect();
    }

    function studentSendJoin() {
      if (!myPlayerId) return;
      const p = allPlayers[myPlayerId];
      if (!p) return;
      if (pendingRejoin) {
        pendingRejoin = false;
        netSend({ type: 'JOIN_OR_SYNC', rejoin: true, player: {
          id: p.id, name: p.name, theme: p.theme, outfit: p.outfit, hair: p.hair, acc: p.acc,
          tile: p.tile, score: p.score, correct: p.correct, wrong: p.wrong } });
        return;
      }
      syncPlayerState(p);
      // Bila sempat finis saat koneksi putus, kabari guru lagi
      if (p.finished) netSend({ type: 'PLAYER_FINISH', id: p.id, score: p.score, targetTile: 100 });
    }

    /* ---------- LINK LENGKAP: soal & data kelas dipadatkan ke dalam link (parameter d) ---------- */
    function b64uFromBytes(u8) {
      let bin = '';
      for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    function bytesFromB64u(str) {
      str = String(str).replace(/-/g, '+').replace(/_/g, '/');
      while (str.length % 4) str += '=';
      const bin = atob(str);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return u8;
    }
    async function pipeBytes(u8, stream) {
      const w = stream.writable.getWriter();
      w.write(u8); w.close();
      return new Uint8Array(await new Response(stream.readable).arrayBuffer());
    }
    async function packLinkData(obj) {
      const raw = new TextEncoder().encode(JSON.stringify(obj));
      if (typeof CompressionStream === 'function') {
        try { return 'z' + b64uFromBytes(await pipeBytes(raw, new CompressionStream('deflate-raw'))); } catch (e) {}
      }
      return 'j' + b64uFromBytes(raw);
    }
    async function unpackLinkData(str) {
      str = String(str || '');
      const kind = str.charAt(0);
      let u8 = bytesFromB64u(str.slice(1));
      if (kind === 'z') {
        if (typeof DecompressionStream !== 'function') return null;
        u8 = await pipeBytes(u8, new DecompressionStream('deflate-raw'));
      } else if (kind !== 'j') return null;
      return JSON.parse(new TextDecoder().decode(u8));
    }
    function questionsFromLinkRows(rows) {
      if (!Array.isArray(rows)) return [];
      return rows.map(r => {
        if (!Array.isArray(r) || r.length < 6) return null;
        const q = String(r[0] || '').slice(0, 600);
        const opts = [r[1], r[2], r[3], r[4]].map(v => String(v == null ? '' : v).slice(0, 300));
        const ans = parseInt(r[5], 10);
        if (!q || !(ans >= 0 && ans <= 3)) return null;
        return { q, opts, ans };
      }).filter(Boolean);
    }
    let hostQuestionsApplied = false;   // siswa: true bila soal sudah diterima langsung dari guru (lebih baru dari soal di link)
    async function studentLoadLinkData() {
      const raw = URL_PARAMS.get('d');
      if (!raw) return;
      try {
        const o = await unpackLinkData(raw);
        const arr = questionsFromLinkRows(o && o.q);
        if (arr.length >= 2) applyQuestions(arr, true);
      } catch (e) {}
    }

    function applyQuestions(arr, fromLink) {
      if (fromLink && hostQuestionsApplied) return;   // soal dari guru lebih baru daripada soal di link
      if (Array.isArray(arr) && arr.length) {
        QUIZ_QUESTIONS = arr;
        quizDeck = [];
        if (!fromLink) hostQuestionsApplied = true;
      }
    }

    function setStudentPlaying(on) {
      state.waiting = !on;
      activeHudIds.forEach((hid, i) => updateSingleHudCard(hid, i));
      updateWaitBanner();
    }

    function studentResetLocal() {
      const p = myPlayerId ? allPlayers[myPlayerId] : null;
      document.getElementById('victoryModal').classList.add('hidden');
      resetGameOver();
      if (p) {
        p.tile = 1; p.prevTile = 1; p.score = 0; p.correct = 0; p.wrong = 0;
        p.lastRoll = null; p.quiz = null; p.feedback = null; p.finished = false; p.rank = null;
        refreshCharacterTag(p);
        layoutCharactersInTiles();
      }
      renderFloatingHudCards();
      setStudentPlaying(false);
      studentSendJoin();
    }

    /* ---------- Teman sekelas: tampilkan & gerakkan karakter siswa lain di HP ini ---------- */
    function peerPump(p) {
      if (!p || p.isMoving || p._peerPumping) return;
      p._peerPumping = true;
      (async () => {
        try {
          while (p.peerTarget && p.tile !== p.peerTarget && allPlayers[p.id] === p) {
            const target = p.peerTarget;
            if (Math.abs(target - p.tile) > 6) {
              // lompatan jauh (tangga / perosotan / reset): langsung pindah
              p.tile = target;
              p.tileSince = performance.now();
              layoutCharactersInTiles();
            } else {
              await moveCharacterStepByStep(p.id, target, false);
            }
          }
        } catch (e) { console.error(e); }
        p._peerPumping = false;
        layoutCharactersInTiles();
      })();
    }

    function studentApplyPeers(list) {
      if (!Array.isArray(list)) return;
      const seen = new Set();
      list.forEach(raw => {
        const d = sanitizePlayer(raw);
        if (!d) return;
        if (d.id === myPlayerId) {
          // Nomor milik sendiri datang dari guru lewat daftar ini
          const me = allPlayers[myPlayerId];
          if (me && d.num && me.num !== d.num) {
            me.num = d.num;
            refreshCharacterTag(me);
            activeHudIds.forEach((hid, i) => updateSingleHudCard(hid, i));
            updateMeBanner();
          }
          return;
        }
        seen.add(d.id);
        let p = allPlayers[d.id];
        if (p && d.num && p.num !== d.num) { p.num = d.num; refreshCharacterTag(p); }
        if (!p) {
          p = spawnOrUpdateCharacter(d.id, d);
          p.isPeer = true;
        } else if (p.outfit !== d.outfit || p.hair !== d.hair || p.acc !== d.acc || p.theme !== d.theme) {
          const keepTile = p.tile;
          p = spawnOrUpdateCharacter(d.id, d);
          p.isPeer = true;
          p.tile = keepTile;
          layoutCharactersInTiles();
        }
        const changed = p.name !== d.name || p.score !== d.score;
        p.name = d.name; p.score = d.score;
        p.finished = !!(raw && raw.finished);
        if (changed) refreshCharacterTag(p);
        p.peerTarget = d.tile;
        peerPump(p);
      });
      // siswa yang sudah keluar dari ruang: hapus dari arena
      Object.keys(allPlayers).forEach(id => {
        const p = allPlayers[id];
        if (p.isPeer && !seen.has(id)) {
          if (p.mesh) scene.remove(p.mesh);
          delete allPlayers[id];
        }
      });
      layoutCharactersInTiles();
    }

    function studentHandle(msg) {
      if (msg.type === 'PEERS') {
        studentApplyPeers(msg.list);
      } else if (msg.type === 'WELCOME') {
        applyQuestions(msg.questions);
        if (msg.phase === 'playing') setStudentPlaying(true);
        else if (!state.waiting) studentResetLocal();
        else updateWaitBanner();
      } else if (msg.type === 'RESTORE') {
        const p = myPlayerId ? allPlayers[myPlayerId] : null;
        if (p) {
          const n = (v, lo, hi) => Math.max(lo, Math.min(hi, parseInt(v, 10) || lo));
          p.tile = n(msg.tile, 1, 100); p.prevTile = p.tile;
          p.score = n(msg.score, 0, 99999); p.correct = n(msg.correct, 0, 9999); p.wrong = n(msg.wrong, 0, 9999);
          p.finished = !!msg.finished;
          p.rank = p.finished ? (parseInt(msg.rank, 10) || null) : null;
          refreshCharacterTag(p);
          layoutCharactersInTiles();
          activeHudIds.forEach((hid, i) => updateSingleHudCard(hid, i));
          showTopBanner('🔄', 'Tersambung lagi!', 'Posisi & skor kamu dikembalikan: Petak ' + p.tile);
        }
      } else if (msg.type === 'START') {
        applyQuestions(msg.questions);
        setStudentPlaying(true);
        showTopBanner('🚦', 'MULAI!', 'Lempar dadumu & jadi yang pertama sampai Petak 100!');
        confetti({ particleCount: 70, spread: 70, origin: { y: 0.5 } });
      } else if (msg.type === 'RESTART') {
        studentResetLocal();
      } else if (msg.type === 'KICKED') {
        net.closed = true; net.kicked = true;
        try {
          const key = IDENT_PREFIX + (URL_PARAMS.get('room') || '').toUpperCase();
          const raw = localStorage.getItem(key);
          if (raw) { const d = JSON.parse(raw); if (d && d.id === myPlayerId) localStorage.removeItem(key); }
        } catch (e) {}
        state.waiting = true;
        activeHudIds.forEach((hid, i) => updateSingleHudCard(hid, i));
        const chip = document.getElementById('connChip'); if (chip) chip.classList.add('hidden');
        updateWaitBanner();
      } else if (msg.type === 'CLOSED') {
        net.closed = true;
        net.closedReason = String(msg.reason || '');
        state.waiting = true;
        activeHudIds.forEach((hid, i) => updateSingleHudCard(hid, i));
        updateWaitBanner();
      } else if (msg.type === 'RANK') {
        const me = myPlayerId ? allPlayers[myPlayerId] : null;
        const rk = Math.max(1, Math.min(999, parseInt(msg.rank, 10) || 1));
        if (me && me.finished) {
          me.rank = rk;
          updateSingleHudCard(me.id);
          showTopBanner(rk === 1 ? '🥇' : rk === 2 ? '🥈' : rk === 3 ? '🥉' : '🏁', `JUARA ${rk}!`, 'Kamu sampai Petak 100!');
        }
      } else if (msg.type === 'GAME_OVER') {
        if (msg.mode === 'first' || msg.mode === 'top3') state.finishMode = msg.mode;
        state.gameOver = true;
        showVictory({ id: msg.winnerId || 'w', name: msg.winnerName || 'Juara' }, Array.isArray(msg.list) ? msg.list : null);
      }
    }

