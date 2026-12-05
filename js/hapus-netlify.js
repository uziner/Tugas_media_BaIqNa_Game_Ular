/* Hapus elemen Netlify Drawer yang disuntik hosting ke halaman */
(function () {
  function kill(root) {
    try {
      var list = (root.querySelectorAll ? root.querySelectorAll('netlify-drawer,#netlify-drawer') : []);
      for (var i = 0; i < list.length; i++) list[i].remove();
      if (root.nodeName && /^NETLIFY-DRAWER$/i.test(root.nodeName)) root.remove();
    } catch (e) {}
  }
  kill(document);
  try {
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) {
        var n = ms[i].addedNodes[j]; if (n.nodeType === 1) kill(n);
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
})();
