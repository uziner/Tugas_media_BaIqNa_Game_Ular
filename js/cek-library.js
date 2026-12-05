    /* Pengaman: confetti hanya hiasan, jangan sampai game rusak bila gagal dimuat */
    if (typeof window.confetti !== 'function') window.confetti = function () {};
    /* Bila Three.js (inti arena 3D) benar-benar gagal dimuat: tampilkan pesan & coba muat ulang otomatis (maks. 3x) */
    if (typeof window.THREE === 'undefined') {
      var __n = 0;
      try { __n = parseInt(sessionStorage.getItem('ut3d_reload') || '0', 10) || 0; } catch (e) {}
      document.addEventListener('DOMContentLoaded', function () {
        var d = document.createElement('div');
        d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0f172a;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font-family:sans-serif;text-align:center;padding:24px';
        d.innerHTML = '<div style="font-size:42px">📶</div><div style="font-size:18px;font-weight:800">Internet sedang tidak stabil</div><div style="font-size:13px;opacity:.8">Game belum selesai dimuat. ' + (__n < 3 ? 'Mencoba lagi otomatis…' : 'Cek koneksi lalu tekan tombol di bawah.') + '</div><button onclick="try{sessionStorage.removeItem(\'ut3d_reload\')}catch(e){};location.reload()" style="padding:10px 22px;border-radius:12px;border:0;background:#f59e0b;color:#111;font-weight:800;font-size:14px">Muat Ulang</button>';
        document.body.appendChild(d);
      });
      if (__n < 3) setTimeout(function () { try { sessionStorage.setItem('ut3d_reload', String(__n + 1)); } catch (e) {} location.reload(); }, 5000);
    } else { try { sessionStorage.removeItem('ut3d_reload'); } catch (e) {} }
