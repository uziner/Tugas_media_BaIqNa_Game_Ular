    window.__lw = function (u) {
      if (!u || !u.length) return;
      var rest = JSON.stringify(u.slice(1)).replace(/"/g, '&quot;');
      document.write('<script src="' + u[0] + '" onerror="__lw(' + rest + ')"><\/script>');
    };
