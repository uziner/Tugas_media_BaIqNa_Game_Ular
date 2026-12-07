/* Tutup kotak (modal) dengan DOUBLE-KLIK / dobel-tap di area gelap di luar kotak.
   Satu klik tidak melakukan apa-apa, jadi tidak tertutup karena salah sentuh. */
(function () {
  /* daftar id kotak yang bisa ditutup dengan cara ini */
  var IDS = ['reportModal', 'studentLinkModal', 'quizAndScoreModal', 'victoryModal', 'charCustomModal'];

  function pasang(id) {
    var overlay = document.getElementById(id);
    if (!overlay) return;
    var mulaiDiLuar = false;   /* tekan harus dimulai di area gelap, bukan dari dalam kotak (mis. saat menyeleksi teks) */
    overlay.addEventListener('pointerdown', function (e) { mulaiDiLuar = (e.target === overlay); });
    overlay.addEventListener('dblclick', function (e) {
      if (e.target !== overlay || !mulaiDiLuar) return;
      try { window.getSelection().removeAllRanges(); } catch (err) {}
      overlay.classList.add('hidden');
    });
  }

  function init() { IDS.forEach(pasang); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
