    /* =========================================================================
       HP GURU (REMOTE): ?mode=guru&room=KODE&key=KUNCI
       Terhubung ke komputer kelas (host) lewat PeerJS. Tidak membuka arena 3D sama sekali.
       ========================================================================= */
    function startRemoteController() {
      const room = (URL_PARAMS.get('room') || '').toUpperCase();
      const key = URL_PARAMS.get('key') || '';
      document.title = 'Kontrol Guru - Ular Tangga 3D';
      Array.from(document.body.children).forEach(el => { if (el.tagName !== 'SCRIPT') el.style.display = 'none'; });
      document.body.style.overflow = 'auto';
      const root = document.createElement('div');
      root.id = 'remoteCtl';
      root.style.cssText = 'position:fixed;inset:0;z-index:99999;overflow-y:auto;background:#020617;color:#fff;font-family:system-ui,sans-serif;-webkit-overflow-scrolling:touch';
      root.innerHTML = `
        <div class="max-w-md mx-auto p-3 space-y-3" style="padding-top:max(12px,env(safe-area-inset-top))">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h1 class="text-base font-black text-amber-300">🎮 Kontrol Guru</h1>
              <p class="text-[11px] text-slate-400">Kode ruang: <b id="rcCode" class="font-mono text-amber-300 tracking-wider">${escapeHtml(room || '-----')}</b></p>
            </div>
            <span id="rcStatus" class="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40">⏳ Menyambung...</span>
          </div>
          <div class="rounded-2xl border border-slate-700 bg-slate-900/80 p-3 space-y-2">
            <div class="flex items-center justify-between text-xs">
              <span id="rcPhase" class="font-extrabold text-white">-</span>
              <span class="text-slate-300">Siswa online: <b id="rcOnline" class="text-emerald-300">0</b> / <b id="rcTotal">0</b></span>
            </div>
            <div class="rounded-xl bg-slate-800/70 border border-slate-700 p-2 space-y-1.5">
              <div class="text-[11px] font-extrabold text-slate-300">🏁 Kapan permainan selesai?</div>
              <div class="grid grid-cols-2 gap-1.5">
                <button type="button" id="rcFmFirst" data-rfm="first" class="py-2 rounded-lg text-[12px] font-extrabold border">🥇 Juara 1 saja</button>
                <button type="button" id="rcFmTop3" data-rfm="top3" class="py-2 rounded-lg text-[12px] font-extrabold border">🥇🥈🥉 Juara 1-3</button>
              </div>
              <button type="button" id="rcEndNow" class="hidden w-full py-2 rounded-lg bg-rose-600/80 text-white text-[12px] font-extrabold">🏁 Akhiri Sekarang &amp; Tampilkan Podium</button>
            </div>
            <button id="rcAction" disabled class="w-full py-3.5 rounded-xl font-extrabold text-sm shadow-lg bg-slate-700 text-slate-400">Menunggu koneksi...</button>
            <p id="rcMsg" class="text-[11px] font-bold text-emerald-300 min-h-[1em]"></p>
          </div>
          <div class="rounded-2xl border border-slate-700 bg-slate-900/80 p-2.5">
            <div id="rcList" class="flex flex-col gap-1.5"><span class="text-[11px] text-slate-400 font-semibold p-1">Belum ada data...</span></div>
          </div>
          <p class="text-[10px] text-slate-500 leading-snug text-center pb-4">Komputer kelas harus tetap menyala dan terbuka. Jangan bagikan link ini ke siswa.</p>
        </div>`;
      document.body.appendChild(root);

      const $ = (id) => document.getElementById(id);
      let peer = null, conn = null, retryTimer = null, retryN = 0, lastRx = 0, denied = false, closed = false, phase = 'lobby', msgTimer = null;
      const setStatus = (kind) => {
        const map = {
          connecting: ['⏳ Menyambung...', 'bg-amber-500/20 text-amber-300 border-amber-400/40'],
          online: ['🟢 Tersambung', 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'],
          lost: ['🔴 Terputus, mencoba lagi...', 'bg-rose-500/20 text-rose-300 border-rose-400/40'],
          notfound: ['🔴 Komputer kelas belum terbuka', 'bg-rose-500/20 text-rose-300 border-rose-400/40'],
          denied: ['⛔ Link guru tidak valid', 'bg-rose-500/20 text-rose-300 border-rose-400/40'],
          closed: ['⛔ Ruang ditutup guru', 'bg-rose-500/20 text-rose-300 border-rose-400/40'],
          nolib: ['⚠ Pustaka jaringan gagal dimuat (cek internet)', 'bg-rose-500/20 text-rose-300 border-rose-400/40']
        };
        const m = map[kind] || map.connecting;
        const el = $('rcStatus');
        el.textContent = m[0];
        el.className = 'text-[11px] font-extrabold px-2.5 py-1 rounded-full border ' + m[1];
        if (kind !== 'online') {
          const b = $('rcAction');
          b.disabled = true;
          b.textContent = kind === 'denied' || kind === 'closed' ? 'Tidak bisa mengontrol' : 'Menunggu koneksi...';
          b.className = 'w-full py-3.5 rounded-xl font-extrabold text-sm shadow-lg bg-slate-700 text-slate-400';
        }
      };
      const toast = (text) => {
        const el = $('rcMsg'); el.textContent = text;
        clearTimeout(msgTimer); msgTimer = setTimeout(() => { el.textContent = ''; }, 3500);
      };
      const send = (obj) => {
        if (conn && conn.open) { try { conn.send(obj); return true; } catch (e) {} }
        toast('Belum tersambung ke komputer kelas.');
        return false;
      };
      const render = (d) => {
        phase = d.phase;
        if (d.code) $('rcCode').textContent = d.code;
        const list = Array.isArray(d.list) ? d.list : [];
        const online = list.filter(p => p.online).length;
        $('rcOnline').textContent = online;
        $('rcTotal').textContent = list.length;
        $('rcPhase').textContent = d.phase === 'lobby' ? '👥 Ruang Tunggu' : (d.over ? '🏁 Permainan Selesai' : '🏆 Sedang Bermain');
        const b = $('rcAction');
        b.disabled = false;
        if (d.phase === 'lobby') {
          b.textContent = '▶ MULAI PERMAINAN';
          b.className = 'w-full py-3.5 rounded-xl font-extrabold text-sm shadow-lg bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950';
        } else {
          b.textContent = '↺ ULANG & kembali ke ruang tunggu';
          b.className = 'w-full py-3.5 rounded-xl font-extrabold text-sm shadow-lg bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950';
        }
        const playing = d.phase !== 'lobby';
        const fmOn = 'bg-amber-400 text-slate-950 border-amber-300', fmOff = 'bg-slate-900 text-slate-300 border-slate-600';
        $('rcFmFirst').className = 'py-2 rounded-lg text-[12px] font-extrabold border ' + (d.mode !== 'top3' ? fmOn : fmOff);
        $('rcFmTop3').className = 'py-2 rounded-lg text-[12px] font-extrabold border ' + (d.mode === 'top3' ? fmOn : fmOff);
        $('rcEndNow').classList.toggle('hidden', !(playing && !d.over));
        $('rcList').innerHTML = list.length ? list.map((p, i) => {
          const emoji = p.theme === 'naruto' ? '🍥' : '👒';
          const medal = ['🥇', '🥈', '🥉'][i] || ((i + 1) + '.');
          const sub = p.finished ? ('🏁 Juara ' + (p.rank || '')) : (p.online ? (playing ? 'Bermain' : '✓ Siap') : 'putus');
          return `<div class="flex items-center gap-2 rounded-xl px-2 py-1.5 border ${p.online ? 'bg-slate-800/80 border-slate-600' : 'bg-slate-900/60 border-slate-800 opacity-60'}">
            ${playing ? `<span class="w-6 text-center text-[12px] font-black text-amber-300 shrink-0">${medal}</span>` : ''}
            <span class="shrink-0 inline-flex items-center justify-center rounded-full text-white font-black" style="min-width:22px;height:22px;padding:0 5px;font-size:12px;background:${idColor(p.num)};border:2px solid rgba(255,255,255,.85)">${p.num || '?'}</span>
            <span class="shrink-0 text-base">${emoji}</span>
            <div class="min-w-0 flex-1 leading-tight">
              <div class="text-[12px] font-extrabold text-white truncate">${escapeHtml(p.name)}</div>
              <div class="text-[10px] text-slate-300">${sub} • ${p.correct} benar / ${p.wrong} salah</div>
            </div>
            <div class="text-center shrink-0 leading-none px-1.5 py-1 rounded-lg bg-slate-950/60 border border-amber-400/40 min-w-[36px]"><b class="text-sm text-amber-300">${p.tile}</b><div class="text-[8px] text-slate-400">petak</div></div>
            ${playing ? `<div class="text-center shrink-0 leading-none min-w-[30px]"><b class="text-sm text-emerald-300">${p.score}</b><div class="text-[9px] text-slate-400">poin</div></div>` : ''}
            <button data-kick="${escapeHtml(p.id)}" data-name="${escapeHtml(p.name)}" class="w-8 h-8 shrink-0 rounded-lg bg-rose-600/80 text-white text-xs font-black" title="Hapus siswa ini">🗑</button>
          </div>`;
        }).join('') : '<span class="text-[11px] text-slate-400 font-semibold p-1">Belum ada siswa yang masuk...</span>';
      };
      $('rcAction').addEventListener('click', () => {
        if (phase === 'lobby') send({ type: 'CTRL_START' });
        else if (confirm('Ulang permainan dan kembali ke ruang tunggu?\n\nPosisi dan skor semua siswa akan direset.')) send({ type: 'CTRL_RESET' });
      });
      ['rcFmFirst', 'rcFmTop3'].forEach(id => $(id).addEventListener('click', (e) => send({ type: 'CTRL_FINISH_MODE', mode: e.currentTarget.dataset.rfm })));
      $('rcEndNow').addEventListener('click', () => {
        if (confirm('Akhiri permainan sekarang dan tampilkan podium?')) send({ type: 'CTRL_END_NOW' });
      });
      $('rcList').addEventListener('click', (e) => {
        const b = e.target.closest('[data-kick]');
        if (!b) return;
        if (confirm('Hapus "' + b.dataset.name + '" dari permainan?\n\nKarakternya hilang dan HP-nya dikeluarkan. Gunakan bila ada siswa login dobel.')) send({ type: 'CTRL_KICK', id: b.dataset.kick });
      });

      const onData = (d) => {
        lastRx = Date.now();
        if (!d || typeof d !== 'object') return;
        if (d.type === 'CTRL_STATE') { setStatus('online'); render(d); }
        else if (d.type === 'CTRL_MSG') toast(String(d.text || ''));
        else if (d.type === 'CTRL_DENIED') { denied = true; setStatus('denied'); }
        else if (d.type === 'CLOSED') { closed = true; setStatus('closed'); }
      };
      const retry = () => {
        if (denied || closed) return;
        clearTimeout(retryTimer);
        retryTimer = setTimeout(tryConnect, Math.min(8000, 1000 * Math.pow(1.6, retryN++)) + Math.random() * 500);
      };
      const hostId = PEER_PREFIX + room;
      function tryConnect() {
        if (denied || closed || !peer) return;
        if (conn && conn.open) return;
        if (conn) { try { conn.close(); } catch (e) {} }
        if (peer.destroyed) { makePeer(); return; }
        if (peer.disconnected) { try { peer.reconnect(); } catch (e) {} }
        setStatus('connecting');
        let c;
        try { c = peer.connect(hostId, { reliable: true }); } catch (e) { setStatus('lost'); retry(); return; }
        conn = c;
        const to = setTimeout(() => { if (conn === c && !c.open) { setStatus('notfound'); try { c.close(); } catch (e) {} retry(); } }, 12000);
        c.on('open', () => { clearTimeout(to); retryN = 0; lastRx = Date.now(); try { c.send({ type: 'CTRL_HELLO', key }); } catch (e) {} });
        c.on('data', onData);
        const lost = () => { clearTimeout(to); if (conn !== c || denied || closed) return; setStatus('lost'); retry(); };
        c.on('close', lost); c.on('error', lost);
      }
      function makePeer() {
        if (typeof Peer === 'undefined') { setStatus('nolib'); return; }
        try { if (peer) peer.destroy(); } catch (e) {}
        let pr;
        try { pr = new Peer({ debug: 0, config: ICE_CONFIG }); } catch (e) { setStatus('nolib'); return; }
        peer = pr;
        net.peer = pr;
        pr.on('open', tryConnect);
        pr.on('disconnected', () => { try { pr.reconnect(); } catch (e) {} });
        pr.on('close', () => { if (peer === pr && !denied && !closed) { setStatus('lost'); setTimeout(() => { if (peer === pr) makePeer(); }, 1500); } });
        pr.on('error', (err) => { if (peer !== pr) return; setStatus(err && err.type === 'peer-unavailable' ? 'notfound' : 'lost'); retry(); });
      }
      if (!room || !key) { denied = true; setStatus('denied'); return; }
      setStatus('connecting');
      makePeer();
      // Denyut: koneksi yang mati diam-diam cepat terdeteksi lalu disambung ulang
      setInterval(() => {
        if (document.hidden || denied || closed) return;
        if (conn && conn.open) {
          try { conn.send({ type: 'PING' }); } catch (e) {}
          if (Date.now() - lastRx > 14000) { try { conn.close(); } catch (e) {} }
        }
      }, 5000);
      window.addEventListener('online', () => { retryN = 0; tryConnect(); });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) { retryN = 0; tryConnect(); } });
    }

