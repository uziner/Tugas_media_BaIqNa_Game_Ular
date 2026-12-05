    /* -------------------------------------------------------------------------
       H. TOP BAR ACTIONS, MODALS, BOTS & INITIALIZATION
       ------------------------------------------------------------------------- */
    let botSeq = 1;
    function add5SimBots() {
      const colors = ['#f97316', '#ef4444', '#3b82f6', '#10b981', '#a855f7', '#ec4899', '#06b6d4', '#eab308'];
      for (let i = 0; i < 5; i++) {
        const bid = `bot_${botSeq}`;
        const naruto = botSeq % 2 === 0;
        spawnOrUpdateCharacter(bid, {
          num: botSeq + 4,
          name: `Siswa #${botSeq + 4}`,
          theme: naruto ? 'naruto' : 'luffy',
          outfit: colors[botSeq % colors.length],
          hair: naruto ? '#facc15' : '#eab308',
          acc: '#ef4444',
          tile: 1,
          score: (botSeq * 20) % 200
        });
        botSeq++;
      }
      layoutCharactersInTiles();
      showTopBanner('👥', `Total ${Object.keys(allPlayers).length} Karakter 3D!`, `Muat hingga 40+ karakter 3D berbaris rapi dalam 1 kotak!`);
    }

    function clearSimBots() {
      Object.keys(allPlayers).forEach(id => {
        if (id.startsWith('bot_')) {
          if (allPlayers[id].mesh) scene.remove(allPlayers[id].mesh);
          delete allPlayers[id];
        }
      });
      botSeq = 1;
      layoutCharactersInTiles();
    }

    function applyBattlePlayersSetup() {
      Object.keys(allPlayers).forEach(id => {
        if (id.startsWith('battle_')) {
          if (allPlayers[id].mesh) scene.remove(allPlayers[id].mesh);
          delete allPlayers[id];
        }
      });

      activeHudIds = [];
      state.activeTurnIdx = 0;
      resetGameOver();

      for (let i = 0; i < state.playerCount; i++) {
        const pid = `battle_${i + 1}`;
        const d = playerDrafts[i];
        spawnOrUpdateCharacter(pid, {
          num: i + 1,
          name: d.name,
          theme: d.theme,
          outfit: d.outfit,
          hair: d.hair,
          acc: d.acc,
          tile: 1,
          score: 0
        });
        activeHudIds.push(pid);
      }

      renderFloatingHudCards();
      layoutCharactersInTiles();
    }

    function syncDraftFromModalInputs(slotIdx) {
      const n = document.getElementById(`modalName_${slotIdx}`);
      const t = document.getElementById(`modalTheme_${slotIdx}`);
      const o = document.getElementById(`modalOutfit_${slotIdx}`);
      const h = document.getElementById(`modalHair_${slotIdx}`);
      const a = document.getElementById(`modalAcc_${slotIdx}`);
      if (n) playerDrafts[slotIdx].name = n.value.trim() || `Siswa ${slotIdx + 1}`;
      if (t) playerDrafts[slotIdx].theme = t.value;
      if (o) playerDrafts[slotIdx].outfit = o.value;
      if (h) playerDrafts[slotIdx].hair = h.value;
      if (a) playerDrafts[slotIdx].acc = a.value;
      initOrUpdateCharacter3DPreview(slotIdx);
    }

    function populateCharacterModal() {
      const grid = document.getElementById('charModalGrid');
      if (!grid) return;
      grid.innerHTML = '';

      for (let i = 0; i < state.playerCount; i++) {
        const d = playerDrafts[i];
        const card = document.createElement('div');
        card.className = "bg-slate-900/90 hover:border-amber-400 border border-slate-700 rounded-2xl p-3 space-y-2 transition cursor-pointer";
        card.onclick = () => initOrUpdateCharacter3DPreview(i);
        card.innerHTML = `
          <div class="flex items-center justify-between">
            <span class="text-xs font-extrabold text-amber-400">Siswa #${i + 1}</span>
            <select id="modalTheme_${i}" onchange="syncDraftFromModalInputs(${i})" class="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-bold text-white">
              <option value="naruto" ${d.theme === 'naruto' ? 'selected' : ''}>🍥 Naruto 3D</option>
              <option value="luffy" ${d.theme === 'luffy' ? 'selected' : ''}>👒 Luffy 3D</option>
            </select>
          </div>
          <div>
            <label class="block text-[10px] text-slate-400 mb-0.5">Nama Siswa</label>
            <input id="modalName_${i}" oninput="syncDraftFromModalInputs(${i})" type="text" value="${escapeHtml(d.name)}" maxlength="15" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-bold text-white">
          </div>
          <div class="grid grid-cols-3 gap-1.5 pt-1 text-center">
            <div>
              <span class="text-[9px] text-slate-400 block">Baju</span>
              <input id="modalOutfit_${i}" oninput="syncDraftFromModalInputs(${i})" type="color" value="${d.outfit}" class="w-full h-7 rounded cursor-pointer bg-transparent">
            </div>
            <div>
              <span class="text-[9px] text-slate-400 block">Rambut/Topi</span>
              <input id="modalHair_${i}" oninput="syncDraftFromModalInputs(${i})" type="color" value="${d.hair}" class="w-full h-7 rounded cursor-pointer bg-transparent">
            </div>
            <div>
              <span class="text-[9px] text-slate-400 block">Aksesoris</span>
              <input id="modalAcc_${i}" oninput="syncDraftFromModalInputs(${i})" type="color" value="${d.acc}" class="w-full h-7 rounded cursor-pointer bg-transparent">
            </div>
          </div>
        `;
        grid.appendChild(card);
      }

      setTimeout(() => initOrUpdateCharacter3DPreview(0), 60);
    }

    function renderQuizAndScoreModal() {
      const tbody = document.getElementById('liveScoreTableBody');
      if (tbody) {
        const list = raceRankList();
        tbody.innerHTML = list.map((p, i) => `
          <tr class="hover:bg-slate-800/40">
            <td class="py-2 px-2 font-black text-amber-400">#${i + 1}</td>
            <td class="py-2 px-2 font-bold text-white"><span class="inline-flex items-center gap-1.5">${idBadgeHtml(p)}${escapeHtml(p.name)}</span></td>
            <td class="py-2 px-2">
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold" style="background:${p.outfit}33; color:${p.outfit}">
                ${p.theme === 'naruto' ? '🍥 Naruto 3D' : '👒 Luffy 3D'}
              </span>
            </td>
            <td class="py-2 px-2 font-extrabold text-cyan-300">Petak #${p.tile}</td>
            <td class="py-2 px-2">
              <span class="text-emerald-400 font-bold">${p.correct} Benar</span> •
              <span class="text-rose-400 font-bold">${p.wrong} Salah</span>
            </td>
            <td class="py-2 px-2 text-right font-game text-sm font-bold text-emerald-400">${p.score} Poin</td>
          </tr>
        `).join('');
      }

      document.getElementById('totalQuestionsCount').innerText = QUIZ_QUESTIONS.length;
      const qContainer = document.getElementById('questionBankListContainer');
      if (qContainer) {
        const letters = ['A', 'B', 'C', 'D'];
        qContainer.innerHTML = QUIZ_QUESTIONS.map((q, idx) => `
          <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-3 flex items-start justify-between gap-2">
            <div>
              <p class="text-xs font-bold text-white">${idx + 1}. ${escapeHtml(q.q)}</p>
              <p class="text-[11px] text-slate-400 mt-1">
                ${q.opts.map((o, oi) => `<span class="${oi === q.ans ? 'text-emerald-400 font-extrabold' : ''}">${letters[oi]}) ${escapeHtml(o)}</span>`).join(' | ')}
              </p>
            </div>
            <button onclick="removeQuizQuestion(${idx})" class="text-slate-500 hover:text-rose-400 text-xs px-2 py-1">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        `).join('');
      }
    }

    function removeQuizQuestion(idx) {
      if (QUIZ_QUESTIONS.length <= 2) return;
      QUIZ_QUESTIONS.splice(idx, 1);
      quizDeck = [];
      saveQuestions();
      renderQuizAndScoreModal();
    }

