    /* ---------- HOST (layar guru) ---------- */
    /* ---------- KODE RUANG TETAP (dibuat guru sendiri) ---------- */
    const FIXED_CODE_KEY = 'ut3d_kode_ruang_tetap';
    function normalizeRoomCode(v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
    function isValidRoomCode(c) { return /^[A-Z0-9]{4,12}$/.test(c); }
    function getFixedRoomCode() {
      try { const c = normalizeRoomCode(localStorage.getItem(FIXED_CODE_KEY)); return isValidRoomCode(c) ? c : ''; } catch (e) { return ''; }
    }
    function setFixedRoomCode(c) {   // c kosong = kembali ke kode acak
      try { if (c) localStorage.setItem(FIXED_CODE_KEY, c); else localStorage.removeItem(FIXED_CODE_KEY); } catch (e) {}
    }

    function genRoomCode() {
      const fixed = getFixedRoomCode();
      if (fixed) return fixed;   // kode buatan guru: tidak pernah berganti
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let c = '';
      for (let i = 0; i < 5; i++) c += chars[Math.floor(Math.random() * chars.length)];
      return c;
    }

    function genCtrlKey() {
      const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
      let k = '';
      try {
        const a = new Uint8Array(12); crypto.getRandomValues(a);
        a.forEach(v => { k += chars[v % chars.length]; });
      } catch (e) { for (let i = 0; i < 12; i++) k += chars[Math.floor(Math.random() * chars.length)]; }
      return k;
    }

    function hostOpenRoom(attempt = 0, keepCode = null) {
      if (!keepCode) keepCode = getFixedRoomCode() || null;   // kode tetap: ikut jalur "kode yang sama"
      if (!keepCode || !net.ctrlKey) net.ctrlKey = genCtrlKey();   // kunci link guru ikut kode ruang
      if (typeof Peer === 'undefined') { net.status = 'error'; updateLobbyPanel(); return; }
      const code = keepCode || genRoomCode();
      state.roomCode = code;
      const badge = document.getElementById('roomCodeBadge');
      if (badge) badge.textContent = code;
      hostStartRelay(code);   // jalur cadangan ikut dibuka
      net.status = 'connecting';
      let peer;
      // Setelah refresh, server kadang masih memegang ID lama: setelah beberapa kali gagal pakai ID cadangan (akhiran "b"); siswa mencoba keduanya
      const idSuffix = (keepCode && attempt >= 6 && attempt % 2 === 0) ? 'b' : '';
      try { peer = new Peer(PEER_PREFIX + code + idSuffix, { debug: 0, config: ICE_CONFIG }); } catch (e) { net.status = 'error'; updateLobbyPanel(); return; }
      net.peer = peer;
      updateLobbyPanel();
      try { if (window.__refreshShareLinks) window.__refreshShareLinks(); } catch (e) {}
      // Server perantara terputus total: buka lagi dengan KODE YANG SAMA supaya siswa otomatis tersambung kembali
      peer.on('close', () => {
        if (net.peer !== peer || state.mode !== 'siswa') return;
        net.status = 'connecting'; updateLobbyPanel();
        setTimeout(() => { if (net.peer === peer && state.mode === 'siswa') { net.peer = null; hostOpenRoom(0, code); } }, 1500);
      });
      peer.on('open', () => { if (net.peer !== peer) return; net.status = 'online'; updateLobbyPanel(); });
      peer.on('connection', (c) => { if (net.peer !== peer || state.mode !== 'siswa') { try { c.close(); } catch (e) {} return; } hostAccept(c); });
      peer.on('disconnected', () => { if (net.peer !== peer) return; net.status = 'connecting'; updateLobbyPanel(); try { peer.reconnect(); } catch (e) {} });
      peer.on('error', (err) => {
        if (net.peer !== peer) return;
        if (err && err.type === 'unavailable-id' && keepCode && attempt < 20) {
          // kode lama masih "dipegang" server sebentar: tunggu lalu coba lagi dengan kode yang sama
          try { peer.destroy(); } catch (e) {}
          net.peer = null; net.status = 'connecting'; updateLobbyPanel();
          setTimeout(() => { if (state.mode === 'siswa' && !net.peer) hostOpenRoom(attempt + 1, keepCode); }, 1500);
        } else if (err && err.type === 'unavailable-id' && attempt < 5) {
          try { peer.destroy(); } catch (e) {}
          net.peer = null;
          hostOpenRoom(attempt + 1);
        } else if (err && (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error')) {
          net.status = 'connecting'; updateLobbyPanel();
        } else if (net.status !== 'online') {
          net.status = 'error'; updateLobbyPanel();
        }
      });
    }

    /* ---------- SIAPA SAJA YANG TAMPIL: guru menyiarkan daftar semua siswa ke semua HP siswa ---------- */
    let lastPeersJson = '';
    let peersTimer = null;
    function buildPeersMsg() {
      const list = Object.values(allPlayers)
        .filter(p => p.id.startsWith('stu_'))
        .slice(0, 60)
        .map(p => ({
          id: p.id, num: p.num || 0, name: p.name, theme: p.theme,
          outfit: p.outfit, hair: p.hair, acc: p.acc,
          tile: p.tile, score: p.score, finished: !!p.finished
        }));
      return { type: 'PEERS', list };
    }
    let peersTick = 0;
    function hostBroadcastPeers(force) {
      if (net.role !== 'host' || !net.peer || state.mode !== 'siswa') return;
      const conns = Object.values(net.conns);
      // Banyak siswa: kurangi frekuensi siaran jadi tiap 1 detik supaya ringan
      if (!force && conns.length > 25 && (++peersTick % 2)) return;
      const msg = buildPeersMsg();
      const json = JSON.stringify(msg.list);
      lastPeersJson = json;
      conns.forEach(c => {
        if (!c.open) return;
        if (c._relay && !force && Date.now() - (c._peersAt || 0) < 1500) return;   // jalur cadangan: jangan terlalu sering
        if (!force) {
          if (c._peersJson === json) return;           // HP ini sudah punya data terbaru
          if (connBacklog(c) > 48 * 1024) return;      // jaringan HP ini lambat: lewati dulu, data terbaru dikirim begitu lancar (tidak menumpuk)
        }
        try { c.send(msg); c._peersJson = json; c._peersAt = Date.now(); } catch (e) {}
      });
    }

    function hostAccept(conn) {
      conn.on('open', () => {
        net.conns[conn.peer] = conn;
        conn._last = Date.now();
        try {
          conn.send({
            type: 'WELCOME',
            phase: (net.phase === 'playing' && !state.gameOver) ? 'playing' : 'lobby',
            questions: QUIZ_QUESTIONS
          });
          const pm = buildPeersMsg();
          conn.send(pm);   // siswa baru langsung melihat siswa yang sudah ada
          conn._peersJson = JSON.stringify(pm.list);
        } catch (e) {}
      });
      conn.on('data', (msg) => hostReceive(conn, msg));
      const drop = () => hostOnDrop(conn);
      conn.on('close', drop);
      conn.on('error', drop);
    }

    function hostReceive(conn, msg) {
      if (!msg || typeof msg !== 'object') return;
      conn._last = Date.now();
      if (msg.type === 'PING') { try { conn.send({ type: 'PONG' }); } catch (e) {} return; }
      if (msg.type === 'CTRL_HELLO') {
        if (!net.ctrlKey || String(msg.key || '') !== net.ctrlKey) {
          try { conn.send({ type: 'CTRL_DENIED' }); } catch (e) {}
          setTimeout(() => { try { conn.close(); } catch (e) {} }, 400);
          return;
        }
        delete net.conns[conn.peer];   // HP guru bukan siswa: keluarkan dari daftar siswa
        conn._ctrl = true;
        net.ctrlConns[conn.peer] = conn;
        const gone = () => { if (net.ctrlConns[conn.peer] === conn) delete net.ctrlConns[conn.peer]; };
        conn.on('close', gone); conn.on('error', gone);
        hostBroadcastCtrl(true);
        return;
      }
      if (conn._ctrl) { hostCtrlCommand(conn, msg); return; }
      if (msg.type === 'JOIN_OR_SYNC') {
        const pl = sanitizePlayer(msg.player);
        if (!pl) return;
        if (conn._pid && conn._pid !== pl.id) return;
        if (net.banned.has(pl.id)) { try { conn.send({ type: 'KICKED' }); } catch (e) {} setTimeout(() => { try { conn.close(); } catch (e) {} }, 400); return; }
        conn._pid = pl.id;
        // Siswa yang sama masuk lagi lewat koneksi baru: putuskan koneksi lama agar tidak "menendang" siswa saat kadaluarsa
        Object.keys(net.conns).forEach(k => {
          const c = net.conns[k];
          if (c !== conn && c._pid === pl.id) { delete net.conns[k]; try { c.close(); } catch (e) {} }
        });
        // HP dimuat ulang: posisi & skor diambil dari guru (bukan dari HP yang baru mulai dari petak 1)
        const had = allPlayers[pl.id];
        if (msg.rejoin && had) {
          pl.tile = had.tile; pl.score = had.score; pl.correct = had.correct; pl.wrong = had.wrong;
          try { conn.send({ type: 'RESTORE', tile: had.tile, score: had.score, correct: had.correct, wrong: had.wrong, finished: !!had.finished, rank: had.rank || 0 }); } catch (e) {}
        }
        liveChannel.onmessage({ data: { type: 'JOIN_OR_SYNC', player: pl, remote: true } });
      } else if (msg.type === 'MOVE_TO' || msg.type === 'PLAYER_FINISH') {
        if (!conn._pid || msg.id !== conn._pid) return;
        const t = Math.max(1, Math.min(100, parseInt(msg.targetTile, 10) || 1));
        liveChannel.onmessage({ data: { type: msg.type, id: conn._pid, targetTile: t, score: Math.max(0, parseInt(msg.score, 10) || 0), remote: true } });
      }
    }

    /* ---------- HP GURU (remote): kirim status ruang & terima perintah ---------- */
    function buildCtrlState() {
      const list = raceRankList().filter(p => p.id.startsWith('stu_')).slice(0, 80).map(p => ({
        id: p.id, num: p.num || 0, name: p.name, theme: p.theme, tile: p.tile, score: p.score,
        correct: p.correct || 0, wrong: p.wrong || 0, finished: !!p.finished, rank: p.rank || 0,
        online: !!(net.roster[p.id] && net.roster[p.id].online)
      }));
      return { type: 'CTRL_STATE', code: state.roomCode, phase: net.phase, over: !!state.gameOver, mode: state.finishMode, list };
    }
    function hostBroadcastCtrl(force) {
      const conns = Object.values(net.ctrlConns);
      if (!conns.length || net.role !== 'host') return;
      const msg = buildCtrlState();
      const json = JSON.stringify(msg);
      conns.forEach(c => {
        if (!c.open) return;
        if (!force && c._ctrlJson === json) return;
        try { c.send(msg); c._ctrlJson = json; } catch (e) {}
      });
    }
    function hostCtrlCommand(conn, msg) {
      if (net.role !== 'host' || state.mode !== 'siswa') return;
      const say = (text) => { try { conn.send({ type: 'CTRL_MSG', text }); } catch (e) {} };
      if (msg.type === 'CTRL_START') {
        if (net.phase !== 'lobby') return;
        const n = Object.values(net.roster).filter(r => r.online).length;
        if (n === 0) { say('Belum ada siswa yang masuk.'); return; }
        hostStartGame();
        say('Permainan dimulai!');
      } else if (msg.type === 'CTRL_RESET') {
        if (net.phase === 'lobby') return;
        const r = document.getElementById('btnResetPositionsModal');
        if (r) r.click();
        say('Permainan diulang ke ruang tunggu.');
      } else if (msg.type === 'CTRL_FINISH_MODE') {
        if (!state.gameOver && (msg.mode === 'first' || msg.mode === 'top3')) { setFinishMode(msg.mode); say(msg.mode === 'top3' ? 'Mode: tunggu juara 1-3.' : 'Mode: selesai saat juara 1.'); }
      } else if (msg.type === 'CTRL_END_NOW') {
        if (net.phase === 'playing' && !state.gameOver) { endRaceNow(); say('Permainan diakhiri. Podium ditampilkan.'); }
      } else if (msg.type === 'CTRL_KICK') {
        const id = String(msg.id || '');
        if (allPlayers[id] && id.startsWith('stu_')) { hostRemovePlayer(id, true); say('Siswa dihapus.'); }
      }
      hostBroadcastCtrl(true);
    }

    function hostOnDrop(conn) {
      if (net.conns[conn.peer] !== conn) return;   // koneksi lama yang sudah diganti koneksi baru
      delete net.conns[conn.peer];
      const pid = conn._pid;
      if (!pid) return;
      if (net.phase === 'lobby') {
        // Beri waktu 20 detik: sinyal sesaat hilang tidak langsung menghapus karakter siswa dari ruang tunggu
        if (net.roster[pid]) net.roster[pid].online = false;
        setTimeout(() => {
          if (net.phase !== 'lobby') return;
          if (Object.values(net.conns).some(c => c._pid === pid && c.open)) return;   // sudah tersambung lagi
          const p = allPlayers[pid];
          if (p && p.mesh) scene.remove(p.mesh);
          delete allPlayers[pid];
          delete net.roster[pid];
          layoutCharactersInTiles();
          updateLobbyPanel();
        }, 20000);
      } else if (net.roster[pid]) {
        net.roster[pid].online = false;
        checkRaceEnd();   // siswa yang putus tidak ditunggu lagi (mode juara 1-3)
      }
      updateLobbyPanel();
    }

    /* ---------- PENJAGA JARINGAN: berjalan tiap 4 detik di layar guru maupun HP siswa ---------- */
    let wdTick = 0;
    function netWatchdog() {
      wdTick++;
      const peer = net.peer;
      if (!peer) return;
      if (net.role === 'host') {
        if (state.mode !== 'siswa') return;
        // Koneksi ke server perantara putus & belum pulih: sambung ulang
        if (!peer.destroyed && peer.disconnected) { try { peer.reconnect(); } catch (e) {} }
        // Buang koneksi siswa yang diam > 25 detik (HP mati/sinyal hilang) agar tidak menggantung
        const now = Date.now();
        Object.values(net.conns).forEach(c => {
          if (c.open && c._last && now - c._last > 25000) { try { c.close(); } catch (e) {} hostOnDrop(c); }
        });
      } else if (net.role === 'student') {
        if (!peer.destroyed && peer.disconnected) { try { peer.reconnect(); } catch (e) {} }
        if (net.studentCheck) net.studentCheck();
        // Tiap ~12 detik kirim posisi/skor terbaru: bila ada pesan gerak yang sempat hilang, guru tetap sinkron
        if (wdTick % 3 === 0 && !state.waiting && myPlayerId && net.hostConn && net.hostConn.open) {
          const p = allPlayers[myPlayerId];
          if (p && !p.isMoving && !p.isRolling && !p.finished) syncPlayerState(p);
        }
      }
    }
    setInterval(netWatchdog, 4000);
    window.addEventListener('offline', () => { if (IS_STUDENT && myPlayerId && typeof setConn === 'function') setConn('lost'); });
    // Tab disembunyikan / layar dikunci: animasi berhenti, jadi gerakan yang menumpuk TIDAK diputar ulang cepat saat kembali.
    // Begitu tab terlihat lagi, antrean gerakan diselesaikan seketika (langsung ke posisi terbaru) tanpa animasi & suara lompat.
    let animSkipUntil = 0;
    function shouldSkipAnim(p) {
      return document.hidden || performance.now() < animSkipUntil || (p && p.pending > 3);
    }
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        animSkipUntil = performance.now() + 1500;
        if (net.studentCheck) net.studentCheck();
        netWatchdog();
      }
    });

    function hostOnPlayerSync(pl, remote) {
      const exist = allPlayers[pl.id];
      if (exist) {
        exist.name = pl.name; exist.score = pl.score; exist.correct = pl.correct; exist.wrong = pl.wrong;
        exist.reportedTile = pl.tile;
        if (!exist.isMoving && !(exist.pending > 0) && !exist.finished && exist.tile !== pl.tile) {
          exist.tile = pl.tile;
          exist.tileSince = performance.now();
          layoutCharactersInTiles();
        }
        refreshCharacterTag(exist);
        updateSingleHudCard(exist.id);
      } else {
        const p = spawnOrUpdateCharacter(pl.id, pl);
        if (remote) p.remote = true;
        p.reportedTile = pl.tile;
        if (!remote && !activeHudIds.includes(pl.id) && activeHudIds.length < 4) activeHudIds.push(pl.id);
        renderFloatingHudCards();
        showTopBanner('👋', `${pl.name} Bergabung!`, `Karakter 3D ${pl.theme.toUpperCase()} siap di Petak ${pl.tile}`);
      }
      if (remote) {
        net.roster[pl.id] = { name: pl.name, theme: pl.theme, online: true };
        updateLobbyPanel();
      }
    }

    function hostQueueMove(p, target) {
      p.pending = (p.pending || 0) + 1;
      p.reportedTile = target;
      p.moveQ = (p.moveQ || Promise.resolve())
        .then(() => moveCharacterStepByStep(p.id, target, false))
        .catch(() => {})
        .then(() => {
          p.pending--;
          if (p.pending === 0 && p.reportedTile && p.tile !== p.reportedTile && !p.finished) {
            p.tile = p.reportedTile;
            layoutCharactersInTiles();
            updateSingleHudCard(p.id);
          }
        });
    }

    function updateLobbyPanel() {
      const el = document.getElementById('lobbyPanel');
      if (!el) return;
      if (net.role !== 'host' || state.mode !== 'siswa' || (!net.peer && net.status !== 'error')) { el.classList.add('hidden'); return; }
      el.classList.remove('hidden');
      document.getElementById('lobbyCode').textContent = state.roomCode;
      const st = document.getElementById('lobbyNetStatus');
      const map = {
        connecting: ['⏳ Membuka ruang kelas online...', 'text-amber-300'],
        online: ['✓ Ruang kelas online. Siswa bisa join lewat Link/Barcode.', 'text-emerald-300'],
        error: ['⚠ Tidak bisa membuka ruang online (cek internet). Siswa belum bisa join.', 'text-rose-300']
      };
      const m = map[net.status] || ['', 'text-slate-300'];
      st.textContent = m[0];
      st.className = 'text-[10px] font-bold leading-snug ' + m[1];

      const ids = Object.keys(net.roster);
      const online = ids.filter(i => net.roster[i].online).length;
      document.getElementById('lobbyCount').textContent = online + (ids.length !== online ? ` (+${ids.length - online} putus)` : '');
      const playing = net.phase === 'playing';
      const ttl = document.getElementById('lobbyTitle');
      if (ttl) ttl.textContent = playing ? (state.gameOver ? '🏁 Skor Akhir Siswa' : '🏆 Skor Siswa Live') : '👥 Ruang Tunggu';
      let list = Object.values(allPlayers).filter(p => p.id.startsWith('stu_'));
      if (playing) list = raceRankList().filter(p => p.id.startsWith('stu_'));
      const listEl = document.getElementById('lobbyList');
      const prevScroll = listEl.scrollTop;
      const html = list.length ? list.map((p, i) => {
        const on = !!(net.roster[p.id] && net.roster[p.id].online);
        const emoji = p.theme === 'naruto' ? '🍥' : '👒';
        const medal = ['🥇', '🥈', '🥉'][i] || ((i + 1) + '.');
        const sub = p.finished ? `🏁 Juara ${p.rank || ''}` : (on ? (playing ? 'Bermain' : '✓ Siap') : 'putus');
        const watching = focusPid === p.id;
        return `<div class="flex items-center gap-1.5 rounded-xl px-2 py-1 border ${watching ? 'border-amber-400 bg-amber-400/15' : on ? 'bg-slate-800/80 border-slate-600' : 'bg-slate-900/60 border-slate-800 opacity-60'}">
          ${playing ? `<span class="w-6 text-center text-[11px] font-black text-amber-300 shrink-0">${medal}</span>` : ''}
          ${idBadgeHtml(p)}
          <span class="w-6 h-6 rounded-lg flex items-center justify-center text-xs shrink-0 border border-white/25" style="background:${p.outfit}">${emoji}</span>
          <div class="min-w-0 flex-1 leading-tight">
            <div class="text-[11px] font-extrabold text-white truncate">${escapeHtml(p.name)}</div>
            <div class="text-[10px] text-slate-300">${sub}</div>
          </div>
          <div class="text-center shrink-0 leading-none px-1.5 py-1 rounded-lg bg-slate-950/60 border border-amber-400/40 min-w-[34px]" title="Posisi: petak ${p.tile}"><b class="text-sm text-amber-300 font-game">${p.tile}</b><div class="text-[8px] text-slate-400">petak</div></div>
          ${playing ? `<div class="text-center shrink-0 leading-none min-w-[30px]"><b class="text-sm text-emerald-300 font-game">${p.score}</b><div class="text-[9px] text-slate-400">poin</div></div>` : ''}
          <button data-act="eye" data-id="${p.id}" class="w-7 h-7 shrink-0 rounded-lg flex items-center justify-center text-xs font-black ${watching ? 'bg-amber-400 text-slate-950' : 'bg-slate-700 text-slate-100'}" title="${watching ? 'Berhenti memantau' : 'Lihat siswa ini dari dekat'}"><i class="fa-solid fa-eye"></i></button>
          <button data-act="del" data-id="${p.id}" class="w-7 h-7 shrink-0 rounded-lg flex items-center justify-center text-xs font-black bg-rose-600/80 text-white" title="Hapus siswa ini (mis. login dobel)"><i class="fa-solid fa-trash"></i></button>
        </div>`;
      }).join('') : '<span class="text-[10px] text-slate-400 font-semibold">Belum ada siswa yang masuk...</span>';
      if (listEl._lastHtml !== html) { listEl.innerHTML = html; listEl._lastHtml = html; }
      listEl.scrollTop = prevScroll;

      const btn = document.getElementById('btnLobbyAction');
      if (net.phase === 'lobby') {
        btn.textContent = '▶ MULAI PERMAINAN';
        btn.className = 'w-full bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-extrabold py-2 rounded-xl text-xs shadow-lg';
      } else {
        btn.textContent = '↺ Ulang & kembali ke ruang tunggu';
        btn.className = 'w-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-extrabold py-2 rounded-xl text-xs shadow-lg';
      }
      updateFinishModeUI();
      updateFocusChip();
    }

    /* ---------- Pantau siswa dari dekat (tombol mata) & hapus siswa (login dobel) ---------- */
    let focusPid = null;
    let focusApproach = false;
    let focusRingGrp = null;
    const focusTmp = new THREE.Vector3();

    function makeFocusRing() {
      const g = new THREE.Group();
      g.name = 'focusRing';
      const mat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.95, depthTest: false, fog: false });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.07, 8, 36), mat);
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.08; ring.renderOrder = 999;
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.55, 16), mat);
      arrow.rotation.x = Math.PI; arrow.position.y = 3.1; arrow.renderOrder = 999;
      g.add(ring); g.add(arrow);
      g.userData.arrow = arrow;
      return g;
    }

    function focusOnStudent(id) {
      const p = allPlayers[id];
      if (!p || !p.mesh || !controls) return;
      if (focusPid === id) { stopFocus(true); return; }
      if (focusRingGrp && focusRingGrp.parent) focusRingGrp.parent.remove(focusRingGrp);
      focusPid = id;
      focusApproach = true;
      controls.minDistance = 3;
      focusRingGrp = makeFocusRing();
      p.mesh.add(focusRingGrp);
      updateLobbyPanel();
    }

    function stopFocus(resetView) {
      if (focusRingGrp && focusRingGrp.parent) focusRingGrp.parent.remove(focusRingGrp);
      focusRingGrp = null;
      focusPid = null;
      focusApproach = false;
      if (controls) controls.minDistance = 12;
      if (resetView) resetCameraView();
      updateLobbyPanel();
    }

    // dipanggil tiap frame: kamera mengikuti siswa yang dipantau (juga saat ia melompat antar petak)
    function focusFrame(dt, elapsed) {
      if (!focusPid) return;
      const p = allPlayers[focusPid];
      if (!p || !p.mesh) { stopFocus(true); return; }
      const sc = p.mesh.scale.x || 1;
      if (focusRingGrp) {
        if (focusRingGrp.parent !== p.mesh) p.mesh.add(focusRingGrp);
        const g = Math.max(1, 0.7 / sc) * (1 + 0.07 * Math.sin(elapsed * 6));
        focusRingGrp.scale.setScalar(g);
        const ar = focusRingGrp.userData.arrow;
        if (ar) ar.position.y = 3.1 + Math.sin(elapsed * 5) * 0.15;
      }
      const k = 1 - Math.pow(0.001, dt);
      focusTmp.copy(p.mesh.position); focusTmp.y += 0.9 * sc;
      const dx = (focusTmp.x - controls.target.x) * k;
      const dy = (focusTmp.y - controls.target.y) * k;
      const dz = (focusTmp.z - controls.target.z) * k;
      controls.target.x += dx; controls.target.y += dy; controls.target.z += dz;
      camera.position.x += dx; camera.position.y += dy; camera.position.z += dz;
      if (focusApproach) {
        const desired = 4.5 + 5 * sc;
        const off = camera.position.clone().sub(controls.target);
        const len = off.length();
        off.setLength(len + (desired - len) * k);
        camera.position.copy(controls.target).add(off);
        if (Math.abs(len - desired) < 0.15) focusApproach = false;
      }
    }

    function updateFocusChip() {
      let chip = document.getElementById('focusChip');
      const panelOn = !document.getElementById('lobbyPanel').classList.contains('hidden');
      const p = focusPid ? allPlayers[focusPid] : null;
      if (!p || !panelOn) { if (chip) chip.classList.add('hidden'); return; }
      if (!chip) {
        chip = document.createElement('div');
        chip.id = 'focusChip';
        chip.className = 'hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-40 glass-modal rounded-2xl px-4 py-2 flex items-center gap-3 text-xs font-extrabold';
        chip.innerHTML = '<span id="focusChipText" class="text-amber-300"></span><button id="focusChipBtn" class="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-black">Kembali ke papan</button>';
        document.body.appendChild(chip);
        document.getElementById('focusChipBtn').onclick = () => stopFocus(true);
      }
      document.getElementById('focusChipText').textContent = '👁 ' + p.name + ' • Petak ' + p.tile;
      chip.classList.remove('hidden');
    }

    function hostRemovePlayer(id, skipConfirm) {
      if (net.role !== 'host' || state.mode !== 'siswa') return;
      const p = allPlayers[id];
      if (!p) return;
      if (!skipConfirm && !confirm('Hapus "' + p.name + '" dari permainan?\n\nKarakternya hilang dari papan dan HP-nya dikeluarkan. Gunakan ini bila ada siswa yang login dobel.')) return;
      if (focusPid === id) stopFocus(true);
      net.banned.add(id);
      Object.keys(net.conns).forEach(k => {
        const c = net.conns[k];
        if (c._pid !== id) return;
        delete net.conns[k];
        try { if (c.open) c.send({ type: 'KICKED' }); } catch (e) {}
        setTimeout(() => { try { c.close(); } catch (e) {} }, 400);
      });
      if (p.mesh) scene.remove(p.mesh);
      delete allPlayers[id];
      delete net.roster[id];
      state.finished = state.finished.filter(x => x !== id);
      if (state.winnerId === id) state.winnerId = null;
      activeHudIds = activeHudIds.filter(x => x !== id);
      layoutCharactersInTiles();
      hostBroadcastPeers(true);
      renderFloatingHudCards();
      updateLobbyPanel();
      checkRaceEnd();
      showTopBanner('🗑️', 'Siswa dihapus', p.name + ' dikeluarkan dari permainan.');
    }

    function hostStartGame() {
      const n = Object.values(net.roster).filter(r => r.online).length;
      if (n === 0) { showTopBanner('👥', 'Belum ada siswa', 'Tunggu siswa bergabung lewat link / barcode dulu.'); return; }
      net.phase = 'playing';
      netSend({ type: 'START', questions: QUIZ_QUESTIONS });
      showTopBanner('🚦', 'MULAI!', `${n} siswa berlomba menuju Petak 100!`);
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.4 } });
      updateLobbyPanel();
    }

