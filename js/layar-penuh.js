  (function () {
    var b = document.getElementById('btnFullscreen');
    if (!b) return;
    var de = document.documentElement;
    var req = de.requestFullscreen || de.webkitRequestFullscreen || de.msRequestFullscreen;
    if (!req) return; /* mis. iPhone Safari: tidak mendukung layar penuh, tombol tetap tersembunyi */
    b.classList.add('fs-ok');
    function cur() { return document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement || null; }
    function sync() {
      var on = !!cur();
      b.classList.toggle('is-full', on);
      b.title = on ? 'Keluar layar penuh' : 'Layar penuh';
      try { window.dispatchEvent(new Event('resize')); } catch (e) {}
      setTimeout(function () { try { window.dispatchEvent(new Event('resize')); } catch (e) {} }, 300);
    }
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      try {
        if (cur()) {
          (document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen).call(document);
        } else {
          var r = req.call(de, { navigationUI: 'hide' });
          if (r && r.catch) r.catch(function () {});
        }
      } catch (err) {}
    });
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
  })();
