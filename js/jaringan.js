    /* =========================================================================
       JARINGAN: guru = "host", siswa terhubung lewat PeerJS (WebRTC) dari HP masing-masing.
       Bila PeerJS gagal dimuat, otomatis kembali ke mode lama (antar tab di satu perangkat).
       ========================================================================= */
    const URL_PARAMS = new URLSearchParams(window.location.search);
    const IS_STUDENT = URL_PARAMS.get('mode') === 'siswa';
    const IS_REMOTE = URL_PARAMS.get('mode') === 'guru';   // HP guru: remote kontrol ke komputer kelas
    const PEER_PREFIX = 'ut3d-';
    // Beberapa server STUN + TURN cadangan supaya HP siswa tetap bisa tersambung di jaringan seluler / WiFi yang ketat
    const ICE_CONFIG = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:global.stun.twilio.com:3478' },
        { urls: 'stun:stun.cloudflare.com:3478' },
        { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' },
        { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turns:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' }
      ],
      iceCandidatePoolSize: 4
    };
    function connBacklog(c) {   // antrean kirim yang menumpuk = jaringan HP itu sedang lambat
      try { return (c.bufferSize || 0) + ((c.dataChannel && c.dataChannel.bufferedAmount) || 0); } catch (e) { return 0; }
    }
    const HOST_SENDS = new Set(['WELCOME', 'START', 'RESTART', 'GAME_OVER', 'CLOSED', 'PEERS', 'KICKED']);

    const bc = ('BroadcastChannel' in window) ? new BroadcastChannel('BaIqNa100_3d_channel') : null;
    const net = {
      role: IS_STUDENT ? 'student' : (IS_REMOTE ? 'remote' : 'host'),
      peer: null,          // objek Peer bila mode online aktif
      conns: {},           // host: peerId -> koneksi siswa
      ctrlConns: {},       // host: peerId -> koneksi HP guru (remote)
      ctrlKey: '',         // host: kunci rahasia link guru
      hostConn: null,      // siswa: koneksi ke guru
      status: 'off',       // host: off | connecting | online | error
      phase: 'lobby',      // host: lobby | playing
      roster: {},          // host: id siswa -> {name, theme, online}
      banned: new Set()    // host: id siswa yang dihapus guru (tidak boleh masuk lagi)
    };
    let myPlayerId = null; // siswa: id karakter sendiri
    let studentKick = null;        // siswa: paksa coba sambung ulang sekarang
    let pendingRejoin = false;     // siswa: baru masuk lagi setelah halaman dimuat ulang -> minta posisi dari guru
    const IDENT_PREFIX = 'ut3d_siswa_';
    function saveStudentIdentity(d) {
      try {
        const room = (URL_PARAMS.get('room') || '').toUpperCase();
        localStorage.setItem(IDENT_PREFIX + room, JSON.stringify({ id: d.id, name: d.name, theme: d.theme, outfit: d.outfit, hair: d.hair, acc: d.acc, t: Date.now() }));
      } catch (e) {}
    }
    function loadStudentIdentity() {
      try {
        const room = (URL_PARAMS.get('room') || '').toUpperCase();
        const raw = localStorage.getItem(IDENT_PREFIX + room);
        if (!raw) return null;
        const d = JSON.parse(raw);
        if (!d || !/^stu_[a-z0-9]{4,12}$/.test(String(d.id || '')) || Date.now() - (d.t || 0) > 12 * 3600 * 1000) return null;
        return d;
      } catch (e) { return null; }
    }
    // Simpan posisi & skor siswa di HP ini: bila halaman di-refresh, siswa lanjut dari petak terakhir (bukan dari awal)
    function saveStudentProgress() {
      if (!IS_STUDENT || !myPlayerId || net.kicked) return;
      const p = allPlayers[myPlayerId];
      if (!p) return;
      try {
        const key = IDENT_PREFIX + (URL_PARAMS.get('room') || '').toUpperCase();
        const raw = localStorage.getItem(key);
        if (!raw) return;
        const d = JSON.parse(raw);
        if (!d || d.id !== myPlayerId) return;
        d.tile = p.tile; d.score = p.score; d.correct = p.correct; d.wrong = p.wrong; d.t = Date.now();
        localStorage.setItem(key, JSON.stringify(d));
      } catch (e) {}
    }
    let studentConnText = '';

    const liveChannel = {
      onmessage: null,
      postMessage(msg) {
        if (net.peer) netSend(msg);
        else if (bc) bc.postMessage(msg);
      }
    };
    if (bc) bc.onmessage = (e) => { if (!net.peer && liveChannel.onmessage) liveChannel.onmessage(e); };

    function netSend(msg) {
      if (net.role === 'host') {
        if (!HOST_SENDS.has(msg.type)) return;
        Object.values(net.conns).forEach(c => { if (c.open) { try { c.send(msg); } catch (e) {} } });
      } else if (net.hostConn && net.hostConn.open) {
        try { net.hostConn.send(msg); } catch (e) {}
      }
    }

    function sanitizePlayer(pl) {
      if (!pl || typeof pl !== 'object') return null;
      const id = String(pl.id || '');
      if (!/^stu_[a-z0-9]{4,12}$/.test(id)) return null;
      const col = (v, d) => (/^#[0-9a-fA-F]{6}$/.test(String(v)) ? String(v) : d);
      const num = (v, lo, hi) => Math.max(lo, Math.min(hi, parseInt(v, 10) || lo));
      return {
        id,
        num: num(pl.num, 0, 999),   // 0 = belum diberi nomor oleh guru
        name: String(pl.name || 'Siswa').replace(/[<>&"'`]/g, '').trim().slice(0, 15) || 'Siswa',
        theme: pl.theme === 'luffy' ? 'luffy' : 'naruto',
        outfit: col(pl.outfit, '#f97316'), hair: col(pl.hair, '#facc15'), acc: col(pl.acc, '#ef4444'),
        tile: num(pl.tile, 1, 100), score: num(pl.score, 0, 99999),
        correct: num(pl.correct, 0, 9999), wrong: num(pl.wrong, 0, 9999)
      };
    }

    /* =========================================================================
       JALUR CADANGAN (RELAY): bila koneksi langsung HP siswa <-> guru (WebRTC) gagal karena jaringan seluler / WiFi sekolah,
       pesan dilewatkan lewat server pesan publik (MQTT lewat WebSocket, port 443). Cara kerjanya sama persis untuk game:
       objek RelayConn meniru objek koneksi PeerJS (send / open / on / close), jadi sisa kode tidak berubah.
       ========================================================================= */
    const RELAY_BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081'];
    const RELAY_ROOT = 'ut3d/v1/';
    function relayNewClient(url, opts) {
      return mqtt.connect(url, Object.assign({
        clientId: 'ut3d_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4),
        clean: true, connectTimeout: 8000, reconnectPeriod: 2500, keepalive: 30, resubscribe: true
      }, opts || {}));
    }
    // Siswa: coba server satu per satu sampai ada yang tersambung
    function relayOpenClient(cb) {
      if (typeof mqtt === 'undefined') { cb(new Error('nolib')); return; }
      let i = 0;
      const next = () => {
        if (i >= RELAY_BROKERS.length) { cb(new Error('semua server gagal')); return; }
        const url = RELAY_BROKERS[i++];
        let done = false, c;
        try { c = relayNewClient(url); } catch (e) { next(); return; }
        const skip = () => { if (!done) { done = true; clearTimeout(t); try { c.end(true); } catch (e) {} next(); } };
        const t = setTimeout(skip, 9000);
        c.once('connect', () => { if (done) { try { c.end(true); } catch (e) {} return; } done = true; clearTimeout(t); cb(null, c); });
        c.on('error', skip);   // server menolak / diblokir: langsung coba server berikutnya
      };
      next();
    }
    class RelayConn {
      constructor(client, outTopic, peerId) {
        this.client = client; this.outTopic = outTopic; this.peer = peerId;
        this.open = false; this._closed = false; this._h = {}; this._relay = true;
        this.bufferSize = 0; this._sid = ''; this._born = Date.now();
      }
      on(ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); return this; }
      _emit(ev, a) { (this._h[ev] || []).slice().forEach(fn => { try { fn(a); } catch (e) { console.error(e); } }); }
      send(msg) {
        if (!this.open) return;
        const light = msg && (msg.type === 'PEERS' || msg.type === 'PING' || msg.type === 'PONG');
        try { this.client.publish(this.outTopic, JSON.stringify({ k: 'd', f: this._sid, d: msg }), { qos: light ? 0 : 1 }); } catch (e) {}
      }
      close() {
        if (this._closed) return;
        this._closed = true; this.open = false;
        this._emit('close');
      }
    }

    // Guru: dengarkan di SEMUA server sekaligus (siswa bisa memakai salah satunya)
    function hostStartRelay(code) {
      if (IS_STUDENT || IS_REMOTE) return;
      if (net.relay && net.relay.code === code) return;
      hostStopRelay(0);
      if (typeof mqtt === 'undefined') return;
      const r = { code, clients: [], conns: {}, stopped: false, online: 0 };
      net.relay = r;
      const base = RELAY_ROOT + code;
      RELAY_BROKERS.forEach(url => {
        let c;
        try { c = relayNewClient(url, { reconnectPeriod: 3000 }); } catch (e) { return; }
        r.clients.push(c);
        let up = false;
        c.on('error', () => {});
        c.on('connect', () => { if (!up) { up = true; r.online++; } c.subscribe(base + '/h', { qos: 1 }); });
        c.on('close', () => { if (up) { up = false; r.online--; } });
        c.on('message', (topic, payload) => {
          if (r.stopped || net.relay !== r || state.mode !== 'siswa') return;
          let m; try { m = JSON.parse(payload.toString()); } catch (e) { return; }
          if (!m || typeof m.f !== 'string' || !/^[a-z0-9]{6,16}$/.test(m.f)) return;
          const out = base + '/s/' + m.f;
          if (m.k === 'hello') {
            const old = r.conns[m.f];
            if (old && old.open && !old._closed && Date.now() - old._born < 4000) return;   // hello ganda saat jabat tangan
            const conn = new RelayConn(c, out, 'rl-' + m.f);
            conn._sid = m.f; conn.open = true; conn._last = Date.now();
            r.conns[m.f] = conn;
            hostAccept(conn);
            conn._emit('open');
            if (old) { try { old.close(); } catch (e) {} }   // koneksi lama sudah diganti (hostOnDrop mengabaikannya)
          } else if (m.k === 'd') {
            const conn = r.conns[m.f];
            if (!conn || !conn.open || conn._closed) {
              try { c.publish(out, JSON.stringify({ k: 'bye' }), { qos: 0 }); } catch (e) {}   // guru tidak mengenal HP ini: suruh gabung ulang
              return;
            }
            conn._emit('data', m.d);
          }
        });
      });
    }
    function hostStopRelay(delay) {
      const r = net.relay;
      if (!r) return;
      net.relay = null;
      r.stopped = true;
      setTimeout(() => {
        Object.values(r.conns).forEach(cn => { try { cn.close(); } catch (e) {} });
        r.clients.forEach(c => { try { c.end(true); } catch (e) {} });
      }, delay == null ? 600 : delay);
    }

    // Siswa: jalur cadangan dimulai bila koneksi langsung belum berhasil
    function studentStartRelay() {
      if (!IS_STUDENT || net.closed || net.kicked || net.relayStarting) return;
      if (net.relayConn && !net.relayConn._closed) return;
      if (net.hostConn && net.hostConn.open) return;
      if (typeof mqtt === 'undefined') return;
      const room = (URL_PARAMS.get('room') || '').toUpperCase();
      if (!room) return;
      net.relayStarting = true;
      relayOpenClient((err, client) => {
        net.relayStarting = false;
        if (net.closed || net.kicked || (net.hostConn && net.hostConn.open)) { try { client && client.end(true); } catch (e) {} return; }
        if (err) { setTimeout(studentStartRelay, 8000); return; }
        const sid = 'r' + Math.random().toString(36).slice(2, 10);
        const base = RELAY_ROOT + room;
        const conn = new RelayConn(client, base + '/h', 'relay');
        conn._sid = sid;
        net.relayConn = conn;
        const hello = () => { try { client.publish(base + '/h', JSON.stringify({ k: 'hello', f: sid }), { qos: 1 }); } catch (e) {} };
        client.subscribe(base + '/s/' + sid, { qos: 1 }, () => hello());
        const helloTimer = setInterval(() => { if (conn.open || conn._closed) clearInterval(helloTimer); else hello(); }, 2000);
        client.on('error', () => {});
        client.on('message', (topic, payload) => {
          let m; try { m = JSON.parse(payload.toString()); } catch (e) { return; }
          if (!m) return;
          if (m.k === 'bye') { conn.close(); return; }
          if (m.k !== 'd') return;
          net.lastRx = Date.now();
          if (!conn.open) { conn.open = true; conn._emit('open'); }
          if (m.d && m.d.type === 'PONG') return;
          conn._emit('data', m.d);
        });
        conn.on('open', () => {
          if (net.hostConn && net.hostConn !== conn && net.hostConn.open) { conn.close(); return; }   // koneksi langsung sudah berhasil lebih dulu
          net.hostConn = conn;
          net.failN = 0;
          setConn('connected');
          studentSendJoin();
        });
        conn.on('data', (d) => { if (liveChannel.onmessage) liveChannel.onmessage({ data: d }); });
        conn.on('close', () => {
          clearInterval(helloTimer);
          try { client.end(true); } catch (e) {}
          if (net.relayConn === conn) net.relayConn = null;
          if (net.hostConn === conn) { net.hostConn = null; if (!net.closed) setConn('lost'); }
          if (!net.closed && !net.kicked && !(net.hostConn && net.hostConn.open)) setTimeout(studentStartRelay, 1500 + Math.random() * 1500);
        });
      });
    }

