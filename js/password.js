(function () {
  var HASH = 'e9ea9c356edd7a12da5ce6a3ac00569cd290c1c70584c60bef95a687ba4a89a4';
  var SALT = 'ut3d-aes|';
  var KEY = 'ut3d_auth_v1';
  var gate = document.getElementById('authGate');
  function open_() {
    window.__authPassed = true;
    if (gate) { gate.classList.add('out'); setTimeout(function () { gate.style.display = 'none'; }, 400); }
    if (typeof window.__authOk === 'function') window.__authOk();
  }
  // Siswa (mode=siswa) & HP guru (mode=guru, sudah punya kunci rahasia sendiri) tidak perlu password
  var mode = '';
  try { mode = new URLSearchParams(location.search).get('mode') || ''; } catch (e) {}
  var authed = false;
  try { authed = sessionStorage.getItem(KEY) === HASH; } catch (e) {}
  if (mode === 'siswa' || mode === 'guru' || authed) {
    window.__authPassed = true;
    if (gate) gate.style.display = 'none';
    return;
  }

    function sha256Fallback(str) {
      var msg = unescape(encodeURIComponent(str)), b = [], i, j;
      for (i = 0; i < msg.length; i++) b.push(msg.charCodeAt(i));
      var bitLen = b.length * 8;
      b.push(0x80);
      while (b.length % 64 !== 56) b.push(0);
      b.push(0, 0, 0, 0, (bitLen >>> 24) & 255, (bitLen >>> 16) & 255, (bitLen >>> 8) & 255, bitLen & 255);
      var primes = [], n = 2;
      while (primes.length < 64) { var ok = true; for (i = 0; i < primes.length; i++) { if (n % primes[i] === 0) { ok = false; break; } } if (ok) primes.push(n); n++; }
      var frac = function (x) { return Math.floor((x - Math.floor(x)) * 4294967296); };
      var K = primes.map(function (p) { return frac(Math.cbrt(p)); });
      var h = primes.slice(0, 8).map(function (p) { return frac(Math.sqrt(p)); });
      var rotr = function (x, c) { return (x >>> c) | (x << (32 - c)); };
      for (var off = 0; off < b.length; off += 64) {
        var w = [];
        for (i = 0; i < 16; i++) w[i] = (b[off + 4 * i] << 24) | (b[off + 4 * i + 1] << 16) | (b[off + 4 * i + 2] << 8) | b[off + 4 * i + 3];
        for (i = 16; i < 64; i++) {
          var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
          var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
          w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
        }
        var a = h[0], bb = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
        for (i = 0; i < 64; i++) {
          var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
          var ch = (e & f) ^ (~e & g);
          var t1 = (hh + S1 + ch + K[i] + w[i]) | 0;
          var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
          var mj = (a & bb) ^ (a & c) ^ (bb & c);
          var t2 = (S0 + mj) | 0;
          hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
        }
        h[0] = (h[0] + a) | 0; h[1] = (h[1] + bb) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
        h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
      }
      return h.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
    }

  function hashPw(pw) {
    var data = SALT + pw;
    if (window.crypto && window.crypto.subtle && window.isSecureContext && window.TextEncoder) {
      return window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(data)).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      }).catch(function () { return sha256Fallback(data); });
    }
    return Promise.resolve(sha256Fallback(data));
  }
  var pw = document.getElementById('agPw'), btn = document.getElementById('agGo'), err = document.getElementById('agErr'),
      card = document.getElementById('agCard'), eye = document.getElementById('agEye');
  var fails = 0, lockTimer = null;
  eye.addEventListener('click', function () {
    var show = pw.type === 'password';
    pw.type = show ? 'text' : 'password';
    eye.innerHTML = '<i class="fa-solid ' + (show ? 'fa-eye-slash' : 'fa-eye') + '"></i>';
    pw.focus();
  });
  function lock(sec) {
    btn.disabled = true; pw.disabled = true;
    var left = sec;
    err.textContent = 'Terlalu banyak percobaan. Tunggu ' + left + ' detik.';
    clearInterval(lockTimer);
    lockTimer = setInterval(function () {
      left--;
      if (left <= 0) { clearInterval(lockTimer); btn.disabled = false; pw.disabled = false; err.textContent = ''; fails = 0; pw.focus(); }
      else err.textContent = 'Terlalu banyak percobaan. Tunggu ' + left + ' detik.';
    }, 1000);
  }
  function submit() {
    if (btn.disabled) return;
    var v = pw.value;
    if (!v) { err.textContent = 'Isi password dulu.'; pw.focus(); return; }
    btn.disabled = true;
    hashPw(v).then(function (h) {
      btn.disabled = false;
      if (h === HASH) {
        try { sessionStorage.setItem(KEY, HASH); } catch (e) {}
        err.textContent = '';
        open_();
      } else {
        fails++;
        pw.value = '';
        card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
        if (fails >= 5) lock(30);
        else { err.textContent = '❌ Password salah. Coba lagi.'; pw.focus(); }
      }
    });
  }
  card.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
  btn.addEventListener('click', function (e) { e.preventDefault(); submit(); });
  setTimeout(function () { try { pw.focus(); } catch (e) {} }, 150);
})();
