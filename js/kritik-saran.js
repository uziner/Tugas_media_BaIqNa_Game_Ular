/* Tombol WhatsApp "Kritik & Saran" (guru & siswa) */
(function () {
  /* ====== UBAH DI SINI ====== */
  var NOMOR_WA = '6282139067447';          /* format 62..., tanpa + dan spasi */
  var NAMA_GAME = 'Game Ular Tangga';
  /* ========================== */

  function init() {
    var tools = document.getElementById('viewTools');
    if (!tools || document.getElementById('btnWa')) return;

    var css = document.createElement('style');
    css.textContent =
      '#btnWa{position:relative;width:40px;height:40px;padding:0;border-radius:12px;cursor:pointer;display:flex;align-items:center;justify-content:center;' +
      'background:#25D366;color:#fff;border:1.5px solid rgba(255,255,255,.7);box-shadow:0 6px 16px rgba(0,0,0,.35);touch-action:manipulation;transition:transform .1s,filter .15s}' +
      '#btnWa:hover{filter:brightness(1.08)}#btnWa:active{transform:scale(.92)}#btnWa svg{width:22px;height:22px;pointer-events:none}' +
      '#waModal{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;padding:14px;background:rgba(2,6,23,.75);backdrop-filter:blur(6px);font-family:"Plus Jakarta Sans",system-ui,sans-serif}' +
      '#waModal.open{display:flex}' +
      '#waBox{width:100%;max-width:400px;background:#0f172a;color:#e2e8f0;border:1.5px solid rgba(251,191,36,.6);border-radius:20px;padding:16px;box-shadow:0 20px 50px rgba(0,0,0,.6)}' +
      '#waBox h3{margin:0;font-size:16px;font-weight:900;color:#fbbf24}#waBox p{margin:2px 0 10px;font-size:11px;color:#94a3b8}' +
      '#waBox label{display:block;font-size:11px;font-weight:700;color:#94a3b8;margin-top:8px}' +
      '#waBox input,#waBox select,#waBox textarea{display:block;width:100%;margin-top:4px;box-sizing:border-box;background:#1e293b;color:#fff;border:1px solid #334155;border-radius:10px;padding:8px 10px;font-size:13px;font-family:inherit}' +
      '#waBox textarea{resize:vertical;min-height:90px}#waBox input:focus,#waBox select:focus,#waBox textarea:focus{outline:none;border-color:#fbbf24}' +
      '#waRow{display:flex;gap:8px;margin-top:12px}' +
      '#waRow button{flex:1;padding:10px;border-radius:12px;border:0;font-weight:800;font-size:13px;cursor:pointer;font-family:inherit}' +
      '#waSend{background:#25D366;color:#052e16}#waCancel{background:#334155;color:#e2e8f0;flex:0 0 90px!important}#waErr{display:none;margin-top:8px;font-size:11px;font-weight:700;color:#fcd34d}';
    document.head.appendChild(css);

    var ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>';

    var btn = document.createElement('button');
    btn.id = 'btnWa'; btn.type = 'button'; btn.title = 'Kritik & saran via WhatsApp'; btn.setAttribute('aria-label', 'Kritik dan saran via WhatsApp');
    btn.innerHTML = ICON;
    tools.insertBefore(btn, tools.firstChild);

    var modal = document.createElement('div');
    modal.id = 'waModal';
    modal.innerHTML =
      '<div id="waBox" role="dialog" aria-label="Kritik dan saran">' +
      '<h3>\uD83D\uDCAC Kritik &amp; Saran</h3><p>Pesan akan dikirim lewat WhatsApp ke pembuat game.</p>' +
      '<label>Nama (opsional)<input id="waNama" type="text" maxlength="40" placeholder="nama Anda"></label>' +
      '<label>Jenis<select id="waJenis"><option>Saran</option><option>Kritik</option><option>Laporan masalah / bug</option><option>Lainnya</option></select></label>' +
      '<label>Pesan *<textarea id="waPesan" maxlength="800" placeholder="Tulis kritik atau saran Anda di sini\u2026"></textarea></label>' +
      '<div id="waErr">\u26A0 Isi pesan dulu ya.</div>' +
      '<div id="waRow"><button id="waCancel" type="button">Batal</button><button id="waSend" type="button">Kirim ke WhatsApp</button></div>' +
      '</div>';
    document.body.appendChild(modal);

    function $(id) { return document.getElementById(id); }
    function open() { $('waErr').style.display = 'none'; modal.classList.add('open'); setTimeout(function () { try { $('waPesan').focus(); } catch (e) {} }, 50); }
    function close() { modal.classList.remove('open'); }
    btn.addEventListener('click', function (e) { e.stopPropagation(); open(); });
    $('waCancel').addEventListener('click', close);
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modal.classList.contains('open')) close(); });
    $('waSend').addEventListener('click', function () {
      var pesan = $('waPesan').value.trim();
      if (!pesan) { $('waErr').style.display = 'block'; $('waPesan').focus(); return; }
      var nama = $('waNama').value.trim() || '(tanpa nama)';
      var teks = '*Kritik & Saran ' + NAMA_GAME + '*\n' +
                 'Dari: ' + nama + '\n' +
                 'Jenis: ' + $('waJenis').value + '\n\n' + pesan;
      window.open('https://wa.me/' + NOMOR_WA + '?text=' + encodeURIComponent(teks), '_blank', 'noopener');
      $('waPesan').value = '';
      close();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
