    /* -------------------------------------------------------------------------
       F. HOP-BY-HOP MOVEMENT ANIMATION WITH LIMB SWING & TILE LANDING LOGIC
       ------------------------------------------------------------------------- */
    function animateSingleHop(p, fromTile, toTile, duration = 225) {
      return new Promise(resolve => {
        if (!p || !p.mesh) return resolve();
        const startPos = p.mesh.position.clone();
        const destCenter = tilePositions[toTile] || tilePositions[1];
        const endPos = new THREE.Vector3(destCenter.x, destCenter.y, destCenter.z);
        if (shouldSkipAnim(p)) { p.mesh.position.copy(endPos); return resolve(); }   // menyusul tanpa animasi
        const t0 = performance.now();
        SFX.hop();

        // Face direction of hop
        const ud = p.mesh.userData;
        if (ud && ud.bodyWrap) {
          const dx = endPos.x - startPos.x;
          const dz = endPos.z - startPos.z;
          if (Math.abs(dx) > 0.01 || Math.abs(dz) > 0.01) {
            ud.bodyWrap.rotation.y = Math.atan2(dx, dz);
          }
        }

        function tick(now) {
          const prog = Math.min(1, (now - t0) / duration);
          p.mesh.position.lerpVectors(startPos, endPos, prog);
          p.mesh.position.y += Math.sin(prog * Math.PI) * 1.12;

          if (ud) {
            const swing = Math.sin(prog * Math.PI * 2) * 0.65;
            if (ud.leftLeg) ud.leftLeg.rotation.x = swing;
            if (ud.rightLeg) ud.rightLeg.rotation.x = -swing;
            if (ud.leftArm) ud.leftArm.rotation.x = -swing;
            if (ud.rightArm) ud.rightArm.rotation.x = swing;
          }

          if (prog < 1) {
            requestAnimationFrame(tick);
          } else {
            p.mesh.position.copy(endPos);
            if (ud) {
              if (ud.leftLeg) ud.leftLeg.rotation.x = 0;
              if (ud.rightLeg) ud.rightLeg.rotation.x = 0;
              if (ud.leftArm) ud.leftArm.rotation.x = 0;
              if (ud.rightArm) ud.rightArm.rotation.x = 0;
              if (ud.bodyWrap) ud.bodyWrap.rotation.y = 0;
            }
            resolve();
          }
        }
        requestAnimationFrame(tick);
      });
    }

    async function moveCharacterStepByStep(id, targetTile, checkLanding = true) {
      const p = allPlayers[id];
      if (!p) return;
      p.isMoving = true;

      try {
        const dir = targetTile >= p.tile ? 1 : -1;
        while (p.tile !== targetTile) {
          const next = p.tile + dir;
          await animateSingleHop(p, p.tile, next, 210);
          p.tile = next;
          p.tileSince = performance.now();
          updateSingleHudCard(id);
        }
      } catch (err) {
        console.error('Gerakan karakter gagal:', err);
      } finally {
        // Apa pun yang terjadi, tombol dadu tidak boleh terkunci selamanya
        p.isMoving = false;
        layoutCharactersInTiles();
        updateSingleHudCard(id);   // segarkan kartu: tombol dadu aktif lagi setelah selesai melompat
      }

      if (checkLanding) {
        try {
          await handleTileLandingEvents(id);
        } catch (err) {
          console.error('Kejadian petak gagal:', err);
          p.isMoving = false;
        }
        updateSingleHudCard(id); // petak biasa (tanpa kuis/tangga/perosotan) juga harus menyegarkan kartu
      }
    }

    async function handleTileLandingEvents(id) {
      const p = allPlayers[id];
      if (!p) return;
      const t = p.tile;

      // Sudah ada pemenang -> permainan selesai, tidak ada kejadian petak lagi
      if (state.gameOver) return;

      // 1. Victory Petak 100 -> PERMAINAN LANGSUNG SELESAI
      if (t >= 100) {
        if (p.finished) return;
        p.tile = 100;
        p.score += 200;
        SFX.correct();
        registerFinish(p, true);
        syncPlayerState(p);
        if (liveChannel) liveChannel.postMessage({ type: 'PLAYER_FINISH', id: p.id, score: p.score });
        return;
      }

      // 2. Ladder Climb
      if (LADDERS[t]) {
        const top = LADDERS[t];
        SFX.ladder();
        showTopBanner('🪜', `NAIK TANGGA PELANGI!`, `${p.name} naik dari Petak ${t} ke Petak ${top} (+50 Poin)`);
        p.isMoving = true;
        await (LADDER_PATHS[t] ? animateAlongPath(p, LADDER_PATHS[t], 1000, 'ladder') : animateSingleHop(p, t, top, 450));
        p.tile = top;
        p.tileSince = performance.now();
        p.score += 50;
        p.isMoving = false;
        refreshCharacterTag(p);
        layoutCharactersInTiles();
        updateSingleHudCard(id);
        syncPlayerState(p);
        if (p.tile >= 100) await handleTileLandingEvents(id);
        return;
      }

      // 3. Snake Slide
      if (SNAKES[t]) {
        const tail = SNAKES[t];
        SFX.snake();
        showTopBanner('🎢', `WUUSSH! PEROSOTAN!`, `${p.name} meluncur dari Petak ${t} ke Petak ${tail}`);
        p.isMoving = true;
        await (SNAKE_PATHS[t] ? animateAlongPath(p, SNAKE_PATHS[t], 1300, 'slide') : animateSingleHop(p, t, tail, 480));
        p.tile = tail;
        p.tileSince = performance.now();
        p.isMoving = false;
        layoutCharactersInTiles();
        updateSingleHudCard(id);
        syncPlayerState(p);
        return;
      }

      // 4. Quiz Tile -> Show Question Directly Inside That Player's Box!
      if (isQuizTile(t)) {
        const qObj = drawQuestion();
        if (qObj) p.quiz = qObj;
        updateSingleHudCard(id);
      }
    }

