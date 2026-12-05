    /* -------------------------------------------------------------------------
       PROMPT AI & IMPOR SOAL JSON
       ------------------------------------------------------------------------- */
    function buildAiPrompt() {
      const $ = (id) => document.getElementById(id);
      let mapel = $('aiMapel').value;
      if (mapel === '__custom') mapel = ($('aiMapelCustom').value.trim() || '(isi nama mapel)');
      const kelas = $('aiKelas').value;
      const topik = $('aiTopik').value.trim() || '(isi topik/materi)';
      const n = $('aiJumlah').value;
      const level = $('aiLevel').value;
      const bahasa = $('aiBahasa').value;
      const gaya = $('aiGaya').value;
      const catatan = $('aiCatatan').value.trim();

      return [
        `Kamu adalah guru ahli ${mapel} untuk ${kelas} di Indonesia (Kurikulum Merdeka). Buatkan ${n} soal pilihan ganda untuk game kuis edukasi di kelas.`,
        ``,
        `DATA SOAL`,
        `- Mata pelajaran: ${mapel}`,
        `- Jenjang/kelas: ${kelas}`,
        `- Topik/materi: ${topik}`,
        `- Jumlah soal: ${n}`,
        `- Tingkat kesulitan: ${level}`,
        `- Bahasa soal: ${bahasa}`,
        `- Gaya soal: ${gaya}`,
        catatan ? `- Catatan tambahan: ${catatan}` : null,
        ``,
        `ATURAN SOAL`,
        `1. Setiap soal punya tepat 4 pilihan jawaban dan hanya 1 jawaban benar.`,
        `2. Kalimat soal singkat dan jelas (maksimal 2 kalimat) karena dibaca di layar HP siswa. Tiap pilihan jawaban singkat (maksimal 8 kata).`,
        `3. Pilihan pengecoh harus masuk akal, tetapi jelas salah bagi siswa yang paham materi.`,
        `4. Sebarkan posisi jawaban benar secara acak dan merata di A, B, C, dan D.`,
        `5. Hindari pilihan "semua benar", "semua salah", atau "A dan B benar".`,
        `6. Isi soal harus akurat, sesuai tingkat ${kelas}, dan tidak ada soal ganda atau mirip.`,
        `7. Jangan menulis huruf "A.", "B.", dst. di dalam teks pilihan jawaban.`,
        `8. Jangan memakai gambar, tabel, atau rumus yang rumit. Tulis simbol matematika dengan teks biasa.`,
        ``,
        `FORMAT KELUARAN (WAJIB)`,
        `Keluarkan HANYA JSON valid berupa array, di dalam satu blok kode, tanpa penjelasan atau teks lain di luar blok kode. Gunakan tepat struktur ini:`,
        `[`,
        `  {`,
        `    "pertanyaan": "Teks soal",`,
        `    "pilihan": ["Teks pilihan 1", "Teks pilihan 2", "Teks pilihan 3", "Teks pilihan 4"],`,
        `    "jawaban": "B"`,
        `  }`,
        `]`,
        `Nilai "jawaban" hanya boleh satu huruf: "A", "B", "C", atau "D", sesuai urutan pada array "pilihan" (A = pilihan pertama, D = pilihan keempat). Pastikan huruf itu benar-benar menunjuk jawaban yang benar.`
      ].filter(l => l !== null).join('\n');
    }

    function aiStatus(text, kind) {
      const el = document.getElementById('aiImportStatus');
      if (!el) return;
      el.textContent = text;
      el.className = 'text-[11px] font-bold leading-snug ' + (kind === 'ok' ? 'text-emerald-400' : kind === 'warn' ? 'text-amber-300' : 'text-rose-400');
    }

    async function copyText(text) {
      try {
        if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
      } catch (e) {}
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.focus(); ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
      } catch (e) { return false; }
    }

    // Ambil array soal dari teks mentah (boleh berisi ```json, teks pembuka, koma berlebih, tanda kutip pintar)
    function parseQuestionJson(raw) {
      let t = String(raw || '').replace(/^\uFEFF/, '').trim();
      const fence = t.match(/```(?:json|JSON)?\s*([\s\S]*?)```/);
      if (fence) t = fence[1].trim();
      const attempt = (s) => { try { return JSON.parse(s); } catch (e) { return undefined; } };
      const slice = (s) => {
        const a = s.indexOf('['), b = s.lastIndexOf(']');
        const c = s.indexOf('{'), d = s.lastIndexOf('}');
        if (a !== -1 && b > a && (c === -1 || a < c)) return s.slice(a, b + 1);
        if (c !== -1 && d > c) return s.slice(c, d + 1);
        return s;
      };
      let data = attempt(t);
      if (data === undefined) data = attempt(slice(t));
      if (data === undefined) {
        const fixed = slice(t).replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/,\s*([\]}])/g, '$1');
        data = attempt(fixed);
      }
      if (data === undefined) throw new Error('Teks bukan JSON yang valid. Pastikan seluruh JSON dari AI tersalin (dari tanda [ sampai ]).');
      if (!Array.isArray(data) && data && typeof data === 'object') {
        const k = ['soal', 'questions', 'pertanyaan', 'data', 'items'].find(key => Array.isArray(data[key]));
        data = k ? data[k] : [data];
      }
      if (!Array.isArray(data)) throw new Error('Format JSON tidak dikenali. Harus berupa array soal.');
      return data;
    }

    function normalizeQuestion(it) {
      if (!it || typeof it !== 'object') return null;
      const q = String(it.pertanyaan ?? it.soal ?? it.q ?? it.question ?? '').trim();
      let opts = it.pilihan ?? it.opts ?? it.options ?? it.opsi ?? it.pilihan_jawaban;
      if (opts && !Array.isArray(opts) && typeof opts === 'object') {
        opts = ['A', 'B', 'C', 'D'].map(L => opts[L] ?? opts[L.toLowerCase()]);
      }
      if (!Array.isArray(opts)) {
        const alt = ['a', 'b', 'c', 'd'].map(L => it['opsi_' + L] ?? it['opsi' + L.toUpperCase()] ?? it[L] ?? it[L.toUpperCase()]);
        if (alt.every(x => x !== undefined)) opts = alt;
      }
      if (!q || !Array.isArray(opts) || opts.length !== 4) return null;
      opts = opts.map(o => String(o ?? '').trim());
      if (opts.some(o => !o)) return null;
      if (opts.every(o => /^[A-Da-d][\.\)\:]\s+/.test(o))) opts = opts.map(o => o.replace(/^[A-Da-d][\.\)\:]\s+/, '').trim());
      if (new Set(opts.map(o => o.toLowerCase())).size < 4) return null;

      let a = it.jawaban ?? it.jawaban_benar ?? it.ans ?? it.answer ?? it.kunci ?? it.kunci_jawaban;
      let ans = -1;
      if (typeof a === 'number' && a >= 0 && a <= 3) ans = a;
      else if (typeof a === 'string') {
        const s = a.trim();
        const m = s.match(/^([A-Da-d])(?:[\.\)\:]|$)/);
        if (m) ans = 'ABCD'.indexOf(m[1].toUpperCase());
        else if (/^[0-3]$/.test(s)) ans = parseInt(s, 10);
        else { const i = opts.findIndex(o => o.toLowerCase() === s.toLowerCase()); if (i !== -1) ans = i; }
      }
      if (ans < 0 || ans > 3) return null;
      return { q, opts, ans };
    }

    function importQuestionsFromText(raw, mode) {
      const data = parseQuestionJson(raw);
      const good = [], bad = [];
      data.forEach((it, i) => { const n = normalizeQuestion(it); if (n) good.push(n); else bad.push(i + 1); });
      if (!good.length) throw new Error('Tidak ada soal valid. Tiap soal harus punya pertanyaan, 4 pilihan yang berbeda, dan jawaban A/B/C/D.');

      let added = good, dup = 0;
      if (mode === 'replace') {
        if (good.length < 2) throw new Error('Minimal 2 soal valid untuk mengganti seluruh bank soal.');
        QUIZ_QUESTIONS = good;
      } else {
        const seen = new Set(QUIZ_QUESTIONS.map(x => x.q.trim().toLowerCase()));
        added = good.filter(x => { const k = x.q.toLowerCase(); if (seen.has(k)) { dup++; return false; } seen.add(k); return true; });
        QUIZ_QUESTIONS = added.concat(QUIZ_QUESTIONS);
      }
      quizDeck = [];
      saveQuestions();
      renderQuizAndScoreModal();
      return { added: added.length, dup, bad };
    }

    function setupPromptTools() {
      const $ = (id) => document.getElementById(id);
      const tabs = [
        ['tabBtnLiveScore', 'panelLiveScore'],
        ['tabBtnQuestionBank', 'panelQuestionBank'],
        ['tabBtnAiPrompt', 'panelAiPrompt']
      ];
      const ON = 'px-4 py-1.5 rounded-xl text-xs font-extrabold bg-amber-500 text-slate-950';
      const OFF = 'px-4 py-1.5 rounded-xl text-xs font-bold bg-slate-800 text-slate-300 hover:text-white';
      tabs.forEach(([btnId]) => {
        const btn = $(btnId);
        if (!btn) return;
        btn.onclick = () => {
          tabs.forEach(([b, p]) => { $(b).className = (b === btnId) ? ON : OFF; $(p).classList.toggle('hidden', b !== btnId); });
          if (btnId === 'tabBtnAiPrompt') refreshPrompt();
        };
      });

      function refreshPrompt() { $('aiPromptOut').value = buildAiPrompt(); }
      ['aiMapel', 'aiKelas', 'aiTopik', 'aiJumlah', 'aiLevel', 'aiBahasa', 'aiGaya', 'aiCatatan', 'aiMapelCustom'].forEach(id => {
        const el = $(id);
        if (el) { el.addEventListener('input', refreshPrompt); el.addEventListener('change', refreshPrompt); }
      });
      $('aiMapel').addEventListener('change', () => {
        $('aiMapelCustom').classList.toggle('hidden', $('aiMapel').value !== '__custom');
      });
      refreshPrompt();

      const hint = (msg) => { const h = $('aiPromptHint'); if (h) h.textContent = msg; };
      $('btnCopyPrompt').onclick = async () => {
        refreshPrompt();
        const ok = await copyText($('aiPromptOut').value);
        hint(ok ? '✅ Prompt tersalin. Tempel di Gemini / ChatGPT / Claude, kirim, lalu salin hasil JSON-nya ke langkah ③.' : '⚠️ Gagal menyalin otomatis. Tekan lama / klik kotak prompt, pilih semua, lalu salin manual.');
      };
      document.querySelectorAll('.btnOpenAi').forEach(btn => {
        btn.onclick = async () => {
          refreshPrompt();
          const prompt = $('aiPromptOut').value;
          const ok = await copyText(prompt);
          const which = btn.dataset.ai;
          const enc = encodeURIComponent(prompt);
          const urls = {
            gemini: 'https://gemini.google.com/app',
            chatgpt: 'https://chatgpt.com/?q=' + enc,
            claude: 'https://claude.ai/new?q=' + enc
          };
          window.open(urls[which], '_blank', 'noopener');
          hint((ok ? '✅ Prompt sudah disalin. ' : '') + 'Jika kotak chat di ' + (which === 'gemini' ? 'Gemini' : which === 'chatgpt' ? 'ChatGPT' : 'Claude') + ' masih kosong, tempel prompt (Ctrl+V), lalu kirim.');
        };
      });

      $('btnPasteClip').onclick = async () => {
        try { $('aiImportIn').value = await navigator.clipboard.readText(); aiStatus('Teks dari clipboard ditempel. Klik “Impor Soal”.', 'ok'); }
        catch (e) { aiStatus('Izin clipboard ditolak. Tempel manual ke kotak (Ctrl+V atau tekan lama → Tempel).', 'warn'); }
      };
      $('btnImportJson').onclick = () => {
        const mode = (document.querySelector('input[name="aiImportMode"]:checked') || {}).value || 'add';
        const raw = $('aiImportIn').value;
        if (!raw.trim()) { aiStatus('Kotak masih kosong. Tempel JSON dari AI terlebih dahulu.', 'warn'); return; }
        if (mode === 'replace' && !confirm('Seluruh bank soal saat ini akan diganti dengan soal hasil impor. Lanjutkan?')) return;
        try {
          const r = importQuestionsFromText(raw, mode);
          let msg = '✅ ' + r.added + ' soal berhasil diimpor. Total bank soal: ' + QUIZ_QUESTIONS.length + '.';
          if (r.dup) msg += ' ' + r.dup + ' soal dilewati karena sudah ada.';
          if (r.bad.length) msg += ' Soal nomor ' + r.bad.join(', ') + ' dilewati karena formatnya tidak lengkap.';
          aiStatus(msg, r.bad.length || r.dup ? 'warn' : 'ok');
          $('aiImportIn').value = '';
        } catch (e) { aiStatus('❌ ' + e.message, 'err'); }
      };
      $('btnExportJson').onclick = async () => {
        const L = 'ABCD';
        const out = QUIZ_QUESTIONS.map(x => ({ pertanyaan: x.q, pilihan: x.opts.slice(), jawaban: L[x.ans] }));
        const ok = await copyText(JSON.stringify(out, null, 2));
        aiStatus(ok ? '✅ ' + out.length + ' soal tersalin sebagai JSON (bisa disimpan sebagai cadangan atau diimpor lagi nanti).' : 'Gagal menyalin otomatis.', ok ? 'ok' : 'err');
      };
      // ---- Eksport / Impor soal lewat file JSON ----
      const bankStatus = (text, kind) => {
        const el = $('bankFileStatus');
        if (!el) return;
        el.textContent = text;
        el.className = 'text-[11px] font-bold leading-snug ' + (kind === 'ok' ? 'text-emerald-400' : kind === 'warn' ? 'text-amber-300' : 'text-rose-400');
      };
      $('btnExportFile').onclick = () => {
        try {
          const L = 'ABCD';
          const out = QUIZ_QUESTIONS.map(x => ({ pertanyaan: x.q, pilihan: x.opts.slice(), jawaban: L[x.ans] }));
          const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
          const d = new Date();
          const pad = (n) => String(n).padStart(2, '0');
          const name = 'bank-soal-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.json';
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = name;
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 2000);
          bankStatus('✅ ' + out.length + ' soal disimpan ke file ' + name + '. Cek folder Unduhan.', 'ok');
        } catch (e) { bankStatus('❌ Gagal membuat file: ' + e.message, 'err'); }
      };
      $('btnImportFile').onclick = () => { $('bankFileInput').click(); };
      $('bankFileInput').onchange = (ev) => {
        const input = ev.target;
        const file = input.files && input.files[0];
        if (!file) return;
        const mode = (document.querySelector('input[name="bankImportMode"]:checked') || {}).value || 'add';
        const reader = new FileReader();
        reader.onerror = () => { bankStatus('❌ File tidak dapat dibaca.', 'err'); input.value = ''; };
        reader.onload = () => {
          try {
            if (mode === 'replace' && !confirm('Seluruh bank soal saat ini akan diganti dengan soal dari file "' + file.name + '". Lanjutkan?')) { return; }
            const r = importQuestionsFromText(String(reader.result || ''), mode);
            let msg = '✅ ' + r.added + ' soal berhasil diimpor dari ' + file.name + '. Total bank soal: ' + QUIZ_QUESTIONS.length + '.';
            if (r.dup) msg += ' ' + r.dup + ' soal dilewati karena sudah ada.';
            if (r.bad.length) msg += ' Soal nomor ' + r.bad.join(', ') + ' dilewati karena formatnya tidak lengkap.';
            bankStatus(msg, r.bad.length || r.dup ? 'warn' : 'ok');
          } catch (e) {
            bankStatus('❌ ' + (/^Teks bukan JSON/.test(e.message) ? 'File bukan JSON yang valid.' : e.message), 'err');
          } finally { input.value = ''; }
        };
        reader.readAsText(file, 'UTF-8');
      };
      $('btnResetBank').onclick = () => {
        if (!confirm('Kembalikan bank soal ke soal bawaan (Sistem Komputer)? Soal buatan Anda akan terhapus.')) return;
        QUIZ_QUESTIONS = JSON.parse(JSON.stringify(DEFAULT_QUIZ_QUESTIONS));
        quizDeck = [];
        saveQuestions();
        renderQuizAndScoreModal();
        aiStatus('✅ Bank soal dikembalikan ke soal bawaan (' + QUIZ_QUESTIONS.length + ' soal).', 'ok');
      };
    }

    function setupUIListeners() {
      // 1. Logika Buka / Tutup Drawer Menu Guru
      const btnToggleMenu = document.getElementById('btnToggleMainMenu');
      const drawer = document.getElementById('collapsibleMenuDrawer');
      const menuIcon = document.getElementById('mainMenuIcon');
      const menuText = document.getElementById('mainMenuText');
      const btnCloseDrawer = document.getElementById('btnCloseDrawer');

      function toggleDrawer(forceState = null) {
        if (!drawer) return;
        const willOpen = forceState !== null ? forceState : drawer.classList.contains('hidden');
        if (willOpen) {
          drawer.classList.remove('hidden');
          if (menuIcon) menuIcon.className = "fa-solid fa-xmark text-sm";
          if (menuText) menuText.innerText = "Tutup Menu";
        } else {
          drawer.classList.add('hidden');
          if (menuIcon) menuIcon.className = "fa-solid fa-bars-staggered text-sm";
          if (menuText) menuText.innerText = "Menu Guru";
        }
      }

      if (btnToggleMenu) btnToggleMenu.onclick = () => toggleDrawer();
      if (btnCloseDrawer) btnCloseDrawer.onclick = () => toggleDrawer(false);

      // 2. Dua mode terpisah: Battle 1 Layar  vs  Siswa (join dari perangkat masing-masing)
      const btnBattle = document.getElementById('btnModeBattleTop');
      const btnMulti = document.getElementById('btnModeMultiTop');
      if (btnBattle) btnBattle.onclick = () => setHostMode('battle');
      if (btnMulti) btnMulti.onclick = () => setHostMode('siswa');
      applyHostModeUI();

      // 3. Tombol Pemilih Jumlah Siswa (1, 2, 3, 4)
      document.querySelectorAll('.btnTopCount').forEach(btn => {
        btn.onclick = () => {
          document.querySelectorAll('.btnTopCount').forEach(b => {
            b.className = "btnTopCount w-6 h-6 rounded-lg text-xs font-black text-slate-300 hover:bg-slate-800 transition cursor-pointer";
          });
          btn.className = "btnTopCount w-6 h-6 rounded-lg text-xs font-black bg-amber-400 text-slate-950 shadow transition cursor-pointer";
          state.playerCount = parseInt(btn.dataset.count);
          applyBattlePlayersSetup();
        };
      });

      // 4. Toggle Giliran Bergiliran vs Serentak
      const btnTurn = document.getElementById('btnTurnOrderTop');
      if (btnTurn) {
        btnTurn.innerText = state.turnBased ? '🔄 Giliran: Aktif' : '⚡ Balapan: Serentak';
        btnTurn.onclick = () => {
          state.turnBased = !state.turnBased;
          btnTurn.innerText = state.turnBased ? '🔄 Giliran: Aktif' : '⚡ Balapan: Serentak';
          btnTurn.className = state.turnBased
            ? "px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 transition shrink-0 cursor-pointer"
            : "px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 transition shrink-0 cursor-pointer";
          activeHudIds.forEach((id, i) => updateSingleHudCard(id, i));
        };
      }

      // 5. Buka Modal Karakter & Simpan
      const btnChar = document.getElementById('btnOpenCharModal');
      if (btnChar) {
        btnChar.onclick = () => {
          document.getElementById('charCustomModal').classList.remove('hidden');
          populateCharacterModal();
        };
      }

      const btnSaveChar = document.getElementById('btnSaveCharModal');
      if (btnSaveChar) {
        btnSaveChar.onclick = () => {
          for (let i = 0; i < state.playerCount; i++) {
            syncDraftFromModalInputs(i);
          }
          applyBattlePlayersSetup();
          document.getElementById('charCustomModal').classList.add('hidden');
        };
      }

      // 6. Reset & Hapus Bot di Modal
      const btnResetPos = document.getElementById('btnResetPositionsModal');
      if (btnResetPos) {
        btnResetPos.onclick = () => {
          resetGameOver();
          net.phase = 'lobby';
          if (liveChannel) liveChannel.postMessage({ type: 'RESTART' });
          Object.values(allPlayers).forEach(p => {
            p.pending = 0; p.reportedTile = 1;
            p.tile = 1;
            p.score = 0;
            p.lastRoll = null;
            p.quiz = null;
            p.feedback = null;
            refreshCharacterTag(p);
          });
          layoutCharactersInTiles();
          renderFloatingHudCards();
          updateLobbyPanel();
          document.getElementById('charCustomModal').classList.add('hidden');
        };
      }

      const btnClearB = document.getElementById('btnClearBotsModal');
      if (btnClearB) {
        btnClearB.onclick = () => {
          clearSimBots();
          document.getElementById('charCustomModal').classList.add('hidden');
        };
      }

      // 7. Modal Link Siswa: link panjang, link pendek, barcode
      // Link pendek bawaan: hanya kode ruang (soal diambil dari guru setelah tersambung)
      const buildCompactUrl = () => {
        const base = window.location.href.split('?')[0].split('#')[0];
        return `${base}?mode=siswa&room=${encodeURIComponent(state.roomCode)}`;
      };
      // Link panjang lengkap: kode ruang + seluruh bank soal dipadatkan di parameter d
      const buildLongUrl = async () => {
        const data = {
          v: 1,
          r: state.roomCode,
          n: QUIZ_QUESTIONS.length,
          q: QUIZ_QUESTIONS.map(x => [x.q, x.opts[0], x.opts[1], x.opts[2], x.opts[3], x.ans])
        };
        return buildCompactUrl() + '&d=' + await packLinkData(data);
      };
      const buildCtrlUrl = () => {
        const base = window.location.href.split('?')[0].split('#')[0];
        return `${base}?mode=guru&room=${encodeURIComponent(state.roomCode)}&key=${encodeURIComponent(net.ctrlKey)}`;
      };
      const isLocalFile = () => {
        const h = window.location.hostname;
        return window.location.protocol === 'file:' || h === 'localhost' || h === '127.0.0.1' || h === '';
      };
      const showCopied = (msg) => {
        const fb = document.getElementById('copyFeedbackText');
        fb.textContent = msg || '✓ Berhasil disalin! Bagikan ke grup kelas.';
        fb.classList.remove('hidden');
        setTimeout(() => fb.classList.add('hidden'), 2500);
      };
      const copyText = (inputEl, okMsg) => {
        const txt = inputEl.value.trim();
        if (!txt) return false;
        const done = () => showCopied(okMsg);
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(txt).then(done).catch(() => { inputEl.select(); document.execCommand('copy'); done(); });
        } else {
          inputEl.select();
          document.execCommand('copy');
          done();
        }
        return true;
      };
      const drawQr = (canvas, text, px) => {
        const qr = qrcode(0, 'M');
        qr.addData(text);
        qr.make();
        const n = qr.getModuleCount();
        const quiet = 2;
        const cell = Math.max(1, Math.floor(px / (n + quiet * 2)));
        const size = cell * (n + quiet * 2);
        canvas.width = size;
        canvas.height = size;
        const c = canvas.getContext('2d');
        c.fillStyle = '#ffffff';
        c.fillRect(0, 0, size, size);
        c.fillStyle = '#000000';
        for (let r = 0; r < n; r++) {
          for (let col = 0; col < n; col++) {
            if (qr.isDark(r, col)) c.fillRect((col + quiet) * cell, (r + quiet) * cell, cell, cell);
          }
        }
      };
      // Barcode: default link pendek (mudah discan). Link panjang hanya bila cukup pendek untuk QR.
      const refreshQr = () => {
        const shortVal = document.getElementById('shortUrlInput').value.trim();
        const longVal = document.getElementById('shareUrlInput').value.trim();
        const wantLong = document.getElementById('qrSourceSel').value === 'long';
        let target = /^https?:\/\//i.test(shortVal) ? shortVal : buildCompactUrl();
        let label = 'LINK PENDEK. ';
        if (wantLong) {
          if (longVal && longVal.length <= 1800) { target = longVal; label = 'LINK PANJANG. '; }
          else label = 'LINK PENDEK (link panjang terlalu panjang untuk barcode). ';
        }
        try {
          drawQr(document.getElementById('shareQrCanvas'), target, 480);
          document.getElementById('qrSourceInfo').textContent = 'Barcode berisi ' + label + 'Siswa cukup scan pakai kamera HP.';
        } catch (e) {
          document.getElementById('qrSourceInfo').textContent = 'Barcode gagal dibuat: ' + e.message;
        }
      };
      const setShortStatus = (msg, ok) => {
        const el = document.getElementById('shortStatus');
        el.textContent = msg;
        el.className = 'text-[10px] ' + (ok ? 'text-emerald-400' : 'text-amber-300');
      };
      const fetchT = (url, ms = 6000) => {
        const ac = new AbortController();
        const t = setTimeout(() => ac.abort(), ms);
        return fetch(url, { signal: ac.signal }).finally(() => clearTimeout(t));
      };
      const shortenUrl = async (longUrl) => {
        const attempts = [
          async () => {
            const r = await fetchT('https://is.gd/create.php?format=json&url=' + encodeURIComponent(longUrl));
            const j = await r.json();
            if (j && j.shorturl) return j.shorturl;
            throw new Error(j && j.errormessage ? j.errormessage : 'is.gd gagal');
          },
          async () => {
            const r = await fetchT('https://tinyurl.com/api-create.php?url=' + encodeURIComponent(longUrl));
            const t = (await r.text()).trim();
            if (/^https?:\/\//i.test(t)) return t;
            throw new Error('tinyurl gagal');
          }
        ];
        let lastErr = null;
        for (const fn of attempts) {
          try { return await fn(); } catch (e) { lastErr = e; }
        }
        throw lastErr || new Error('gagal');
      };

      // Isi ulang semua link (panjang, pendek, link guru, barcode) sesuai kode ruang & bank soal saat ini
      let refreshSeq = 0;
      const refreshShareLinks = async () => {
        const seq = ++refreshSeq;
        const room = state.roomCode;
        const shortInp = document.getElementById('shortUrlInput');
        document.getElementById('shareRoomCode').textContent = room;
        document.getElementById('ctrlUrlInput').value = net.ctrlKey ? buildCtrlUrl() : '';
        const compact = buildCompactUrl();
        let longUrl;
        try { longUrl = await buildLongUrl(); } catch (e) { longUrl = compact; }
        if (seq !== refreshSeq) return;
        document.getElementById('shareUrlInput').value = longUrl;
        document.getElementById('longUrlInfo').textContent =
          'Memuat ' + QUIZ_QUESTIONS.length + ' soal • ' + longUrl.length + ' karakter. Soal langsung ada di HP siswa, tidak menunggu tersambung ke guru.' +
          (longUrl.length > 6000 ? ' ⚠️ Link sangat panjang; bila gagal dibuka, pakai Link Pendek.' : '');
        // Link pendek buatan online / tempelan sendiri hanya dipertahankan bila masih untuk ruang & soal yang sama
        const keep = shortInp.dataset.kind && shortInp.dataset.room === room && shortInp.dataset.long === longUrl;
        if (!keep) {
          shortInp.value = compact;
          shortInp.dataset.kind = 'compact';
          shortInp.dataset.room = room;
          shortInp.dataset.long = longUrl;
          setShortStatus('Link pendek bawaan (hanya kode ruang). Klik "Pendekkan Online" untuk memendekkan Link Panjang lengkap.', true);
        }
        document.getElementById('shareHostWarn').classList.toggle('hidden', !isLocalFile());
        refreshQr();
      };
      window.__refreshShareLinks = () => {
        const m = document.getElementById('studentLinkModal');
        if (m && !m.classList.contains('hidden') && state.mode === 'siswa') refreshShareLinks();
      };

      const btnLink = document.getElementById('btnOpenLinkModal');
      if (btnLink) {
        btnLink.onclick = () => {
          document.getElementById('ctrlQrWrap').classList.add('hidden');
          refreshShareLinks();
          document.getElementById('studentLinkModal').classList.remove('hidden');
        };
      }

      const qrSel = document.getElementById('qrSourceSel');
      if (qrSel) qrSel.onchange = refreshQr;

      const btnResetLink = document.getElementById('btnResetLink');
      if (btnResetLink) {
        btnResetLink.onclick = async () => {
          if (state.mode !== 'siswa') return;
          const online = Object.values(net.roster || {}).filter(r => r.online).length;
          const stuCount = Object.keys(allPlayers).filter(id => id.startsWith('stu_')).length;
          const msg = '🔄 RESET LINK\n\nKode ruang, link siswa, barcode, dan link guru akan diganti BARU.\n\n' +
            '• link & barcode lama tidak berlaku lagi\n' +
            '• semua siswa terputus' + (Math.max(online, stuCount) ? ' (' + Math.max(online, stuCount) + ' siswa saat ini)' : '') + '\n' +
            '• posisi & skor siswa dihapus\n' +
            '• bank soal tetap dipakai\n\nLanjutkan?';
          if (!confirm(msg)) return;
          if (!hostResetRoom()) return;
          const si = document.getElementById('shortUrlInput');
          si.value = ''; delete si.dataset.kind; delete si.dataset.room; delete si.dataset.long;
          document.getElementById('ctrlQrWrap').classList.add('hidden');
          await refreshShareLinks();
          showCopied('✓ Link baru sudah dibuat (kode ' + state.roomCode + '). Bagikan lagi ke siswa.');
        };
      }

      const btnCopy = document.getElementById('btnCopyShareUrl');
      if (btnCopy) btnCopy.onclick = () => copyText(document.getElementById('shareUrlInput'));

      const btnCopyCtrl = document.getElementById('btnCopyCtrlUrl');
      if (btnCopyCtrl) btnCopyCtrl.onclick = () => {
        const inp = document.getElementById('ctrlUrlInput');
        inp.type = 'text';
        copyText(inp, '✓ Link guru disalin. Kirim ke HP sendiri, jangan ke grup kelas!');
        inp.type = 'password';
      };
      let ctrlQrTimer = null;
      const btnCtrlQr = document.getElementById('btnToggleCtrlQr');
      if (btnCtrlQr) btnCtrlQr.onclick = () => {
        const wrap = document.getElementById('ctrlQrWrap');
        clearTimeout(ctrlQrTimer);
        if (!wrap.classList.contains('hidden')) { wrap.classList.add('hidden'); return; }
        try { drawQr(document.getElementById('ctrlQrCanvas'), document.getElementById('ctrlUrlInput').value, 480); } catch (e) { return; }
        wrap.classList.remove('hidden');
        ctrlQrTimer = setTimeout(() => wrap.classList.add('hidden'), 30000);
      };

      const btnCopyShort = document.getElementById('btnCopyShortUrl');
      if (btnCopyShort) {
        btnCopyShort.onclick = () => {
          if (!copyText(document.getElementById('shortUrlInput'))) setShortStatus('Link pendek masih kosong. Klik "Buat Pendek" dulu.', false);
        };
      }

      const shortInp = document.getElementById('shortUrlInput');
      if (shortInp) shortInp.oninput = () => {
        // link tempelan sendiri: tandai sebagai milik ruang & soal ini
        shortInp.dataset.kind = 'custom';
        shortInp.dataset.room = state.roomCode;
        shortInp.dataset.long = document.getElementById('shareUrlInput').value;
        refreshQr();
      };

      const btnMakeShort = document.getElementById('btnMakeShort');
      if (btnMakeShort) {
        btnMakeShort.onclick = async () => {
          if (isLocalFile()) {
            setShortStatus('Link pendek hanya berguna kalau game sudah di-hosting online. Upload dulu, lalu buka dari alamat webnya.', false);
            return;
          }
          btnMakeShort.disabled = true;
          btnMakeShort.textContent = 'Membuat...';
          setShortStatus('Menghubungi layanan link pendek...', true);
          const longUrl = document.getElementById('shareUrlInput').value;
          const room = state.roomCode;
          try {
            let s, full = true;
            try { s = await shortenUrl(longUrl); }
            catch (e1) { full = false; s = await shortenUrl(buildCompactUrl()); }   // link lengkap terlalu panjang untuk layanan: pendekkan link kode ruang saja
            if (room !== state.roomCode) { setShortStatus('Kode ruang berubah saat proses berjalan. Klik "Pendekkan Online" lagi.', false); }
            else {
              shortInp.value = s;
              shortInp.dataset.kind = 'online'; shortInp.dataset.room = room; shortInp.dataset.long = longUrl;
              setShortStatus(full ? '✓ Link pendek siap (sudah berisi soal). Barcode otomatis memakai link ini.'
                                  : '✓ Link pendek siap, tetapi hanya berisi kode ruang (link lengkap terlalu panjang untuk layanan pemendek). Soal diambil dari guru setelah tersambung.', full);
              refreshQr();
            }
          } catch (e) {
            setShortStatus('Gagal membuat link pendek online (internet/layanan diblokir). Link pendek bawaan tetap bisa dipakai, atau buat sendiri di bit.ly / tinyurl.com lalu tempel hasilnya di kolom ini.', false);
          }
          btnMakeShort.disabled = false;
          btnMakeShort.textContent = 'Pendekkan Online';
        };
      }

      const btnDlQr = document.getElementById('btnDownloadQr');
      if (btnDlQr) {
        btnDlQr.onclick = () => {
          const cv = document.getElementById('shareQrCanvas');
          const a = document.createElement('a');
          a.href = cv.toDataURL('image/png');
          a.download = `barcode-ular-tangga-${state.roomCode}.png`;
          document.body.appendChild(a);
          a.click();
          a.remove();
        };
      }

      // 8. Join Siswa Mandiri di Link
      let joinTheme = 'naruto';
      const btnJN = document.getElementById('btnJoinThemeNaruto');
      const btnJL = document.getElementById('btnJoinThemeLuffy');
      if (btnJN && btnJL) {
        btnJN.onclick = () => {
          joinTheme = 'naruto';
          btnJN.className = "p-2.5 rounded-xl border-2 border-amber-400 bg-amber-500/15 flex items-center gap-2 transition";
          btnJL.className = "p-2.5 rounded-xl border-2 border-slate-700 bg-slate-900 flex items-center gap-2 transition";
        };
        btnJL.onclick = () => {
          joinTheme = 'luffy';
          btnJL.className = "p-2.5 rounded-xl border-2 border-rose-400 bg-rose-500/15 flex items-center gap-2 transition";
          btnJN.className = "p-2.5 rounded-xl border-2 border-slate-700 bg-slate-900 flex items-center gap-2 transition";
        };
      }

      const btnSubmitJoin = document.getElementById('btnSubmitStudentJoin');
      if (btnSubmitJoin) {
        btnSubmitJoin.onclick = () => {
          const name = (document.getElementById('joinStuName').value.replace(/[<>&"'`]/g, '').trim() || 'Siswa Baru').slice(0, 15);
          const outfit = document.getElementById('joinStuOutfit').value;
          const hair = document.getElementById('joinStuHair').value;
          const acc = document.getElementById('joinStuAcc').value;

          // --- Siswa di HP sendiri (mode online): masuk arena, lalu menunggu guru menekan MULAI ---
          if (IS_STUDENT && net.peer) {
            if (myPlayerId) return;
            const sid = 'stu_' + Math.random().toString(36).slice(2, 10);
            myPlayerId = sid;
            spawnOrUpdateCharacter(sid, { name, theme: joinTheme, outfit, hair, acc, tile: 1, score: 0 });
            saveStudentIdentity({ id: sid, name, theme: joinTheme, outfit, hair, acc });
            activeHudIds = [sid];
            state.activeTurnIdx = 0;
            renderFloatingHudCards();
            document.getElementById('studentLinkModal').classList.add('hidden');
            updateWaitBanner();
            updateMeBanner();
            studentSendJoin();
            return;
          }

          // --- Mode lama / simulasi di layar guru ---
          const sid = 'stu_' + Math.random().toString(36).slice(2, 10);
          const p = spawnOrUpdateCharacter(sid, { name, theme: joinTheme, outfit, hair, acc, tile: 1, score: 0 });

          if (activeHudIds.length >= 4) activeHudIds.pop();
          activeHudIds.unshift(sid);
          state.activeTurnIdx = 0;
          renderFloatingHudCards();
          syncPlayerState(p);

          document.getElementById('studentLinkModal').classList.add('hidden');
          showTopBanner('🚀', `${name} Siap Bermain!`, `Karakter 3D ${joinTheme.toUpperCase()} telah muncul di Petak 1!`);
        };
      }

      // Tombol mata & hapus di daftar siswa (guru)
      const lobbyListEl = document.getElementById('lobbyList');
      if (lobbyListEl) {
        let downBtn = null;
        const pick = (e) => { const b = e.target.closest && e.target.closest('[data-act]'); return b ? { act: b.dataset.act, id: b.dataset.id } : null; };
        lobbyListEl.addEventListener('pointerdown', e => { downBtn = pick(e); });
        lobbyListEl.addEventListener('pointercancel', () => { downBtn = null; });
        lobbyListEl.addEventListener('pointerup', e => {
          const up = pick(e), dn = downBtn; downBtn = null;
          if (!up || !dn || up.act !== dn.act || up.id !== dn.id) return;
          if (up.act === 'eye') focusOnStudent(up.id);
          else if (up.act === 'del') hostRemovePlayer(up.id);
        });
      }

      // Ruang tunggu guru
      const btnLobbyAction = document.getElementById('btnLobbyAction');
      if (btnLobbyAction) {
        btnLobbyAction.onclick = () => {
          if (net.phase === 'lobby') hostStartGame();
          else {
            const r = document.getElementById('btnResetPositionsModal');
            if (r) r.click();
          }
        };
      }
      document.querySelectorAll('.fm-btn').forEach(b => {
        b.onclick = () => {
          if (state.gameOver) { showTopBanner('🏁', 'Permainan sudah selesai', 'Pengaturan bisa diubah setelah Main Lagi / Ulang.'); return; }
          setFinishMode(b.dataset.fm);
        };
      });
      document.querySelectorAll('.endNowBtn').forEach(eb => {
        eb.onclick = () => {
          if (confirm('Akhiri permainan sekarang dan tampilkan podium berdasarkan posisi saat ini?')) endRaceNow();
        };
      });
      updateFinishModeUI();
      const btnLobbyToggle = document.getElementById('btnLobbyToggle');
      if (btnLobbyToggle) {
        btnLobbyToggle.onclick = () => {
          const body = document.getElementById('lobbyBody');
          const hide = !body.classList.contains('hidden');
          body.classList.toggle('hidden', hide);
          btnLobbyToggle.textContent = hide ? '+' : '–';
        };
      }

      // 9. Tombol Tambah Bot Simulasi
      const btnAddBots = document.getElementById('btnAdd5Bots');
      if (btnAddBots) btnAddBots.onclick = () => add5SimBots();

      // 10. Kamera & Audio
      const btnCam = document.getElementById('btnResetCameraQuick');
      if (btnCam) btnCam.onclick = () => resetCameraView();

      const btnAudio = document.getElementById('btnToggleAudioQuick');
      if (btnAudio) {
        btnAudio.onclick = () => {
          SFX.enabled = !SFX.enabled;
          btnAudio.innerHTML = SFX.enabled ? '<i class="fa-solid fa-volume-high text-xs"></i>' : '<i class="fa-solid fa-volume-xmark text-xs text-slate-500"></i>';
        };
      }

      // 11. Modal Bank Soal & Nilai
      const btnQuiz = document.getElementById('btnOpenQuizModal');
      if (btnQuiz) {
        btnQuiz.onclick = () => {
          renderQuizAndScoreModal();
          document.getElementById('quizAndScoreModal').classList.remove('hidden');
        };
      }

      const tScore = document.getElementById('tabBtnLiveScore');
      const tQuiz = document.getElementById('tabBtnQuestionBank');
      if (tScore && tQuiz) {
        tScore.onclick = () => {
          tScore.className = "px-4 py-1.5 rounded-xl text-xs font-extrabold bg-amber-500 text-slate-950";
          tQuiz.className = "px-4 py-1.5 rounded-xl text-xs font-bold bg-slate-800 text-slate-300";
          document.getElementById('panelLiveScore').classList.remove('hidden');
          document.getElementById('panelQuestionBank').classList.add('hidden');
        };
        tQuiz.onclick = () => {
          tQuiz.className = "px-4 py-1.5 rounded-xl text-xs font-extrabold bg-amber-500 text-slate-950";
          tScore.className = "px-4 py-1.5 rounded-xl text-xs font-bold bg-slate-800 text-slate-300";
          document.getElementById('panelQuestionBank').classList.remove('hidden');
          document.getElementById('panelLiveScore').classList.add('hidden');
        };
      }

      const btnSaveQ = document.getElementById('btnSaveNewQuestion');
      if (btnSaveQ) {
        btnSaveQ.onclick = () => {
          const q = document.getElementById('inputNewQuestion').value.trim();
          const o0 = document.getElementById('inputOpt0').value.trim();
          const o1 = document.getElementById('inputOpt1').value.trim();
          const o2 = document.getElementById('inputOpt2').value.trim();
          const o3 = document.getElementById('inputOpt3').value.trim();
          const ans = parseInt(document.getElementById('inputCorrectAns').value);
          if (!q || !o0 || !o1 || !o2 || !o3) return;
          QUIZ_QUESTIONS.unshift({ q, opts: [o0, o1, o2, o3], ans });
          quizDeck = [];
          saveQuestions();
          document.getElementById('inputNewQuestion').value = '';
          document.getElementById('inputOpt0').value = '';
          document.getElementById('inputOpt1').value = '';
          document.getElementById('inputOpt2').value = '';
          document.getElementById('inputOpt3').value = '';
          renderQuizAndScoreModal();
        };
      }

      const btnRestVic = document.getElementById('btnRestartVictory');
      if (btnRestVic) {
        btnRestVic.onclick = () => {
          document.getElementById('victoryModal').classList.add('hidden');
          if (btnResetPos) btnResetPos.click();
        };
      }
    }

