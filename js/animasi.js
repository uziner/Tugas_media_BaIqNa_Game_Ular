    /* -------------------------------------------------------------------------
       I. MAIN ANIMATION LOOP
       ------------------------------------------------------------------------- */
    let lastElapsed = 0;
    // Penjaga FPS: bila perangkat terasa berat (<28 fps), resolusi render diturunkan bertahap agar tetap mulus
    const fpsG = { t0: performance.now(), n: 0 };
    function fpsGovernor() {
      if (!renderer || document.hidden) { fpsG.t0 = performance.now(); fpsG.n = 0; return; }
      fpsG.n++;
      const now = performance.now();
      if (now - fpsG.t0 < 3000) return;
      const fps = fpsG.n * 1000 / (now - fpsG.t0);
      fpsG.t0 = now; fpsG.n = 0;
      gfx.fps = fps; gfxShowFps();
      if (gfx.level !== 'auto') return;   // level manual: tidak diubah otomatis
      const cur = renderer.getPixelRatio();
      if (fps < 28 && cur > 0.8) {
        renderer.setPixelRatio(Math.max(0.75, cur - 0.25));
        const sz = getArenaSize();
        renderer.setSize(sz.w, sz.h);
      } else if (fps < 28 && renderer.shadowMap.enabled) {
        gfxApplyShadows(0);   // sudah di resolusi terendah tapi masih berat: matikan bayangan
      }
    }
    function animateScene() {
      requestAnimationFrame(animateScene);
      fpsGovernor();
      const elapsed = clock.getElapsedTime();
      const dt = Math.min(0.1, elapsed - lastElapsed);
      lastElapsed = elapsed;

      // Cute idle bobbing & joyful arm wave for all 3D Chibi characters
      Object.values(allPlayers).forEach((p, idx) => {
        if (p.mesh && !p.isMoving && p.mesh.userData.bodyWrap) {
          const ud = p.mesh.userData;
          ud.bodyWrap.position.y = Math.abs(Math.sin(elapsed * 3.5 + idx)) * 0.08;
          if (ud.headGroup) {
            ud.headGroup.rotation.z = Math.sin(elapsed * 2.2 + idx) * 0.06;
          }
        }
      });

      // Penanda & cincin karakter berdenyut, hiasan dunia ikut bergerak
      Object.values(allPlayers).forEach((p, idx) => {
        const ud = p.mesh && p.mesh.userData;
        if (!ud) return;
        if (ud.marker) ud.marker.position.y = (ud.markerBase || 2.65) + Math.sin(elapsed * 4 + idx) * 0.12;
        if (ud.ring) ud.ring.scale.setScalar(1 + Math.sin(elapsed * 3 + idx) * 0.07);
        if (ud.meTag) ud.meTag.position.y = (ud.meBase || 2.9) + Math.sin(elapsed * 4.5) * 0.1;
        if (ud.meRing) ud.meRing.scale.setScalar(1 + Math.sin(elapsed * 5) * 0.08);
      });
      lively.gems.forEach(g => {
        g.m.rotation.y = elapsed * 1.6 + g.ph;
        g.m.position.y = g.baseY + Math.sin(elapsed * 2 + g.ph) * 0.12;
      });
      lively.balloons.forEach(b => {
        b.g.position.y = b.baseY + Math.sin(elapsed * 0.9 + b.ph) * 0.45;
        b.g.rotation.z = Math.sin(elapsed * 0.7 + b.ph) * 0.06;
      });
      lively.spinners.forEach(sp => { sp.rotation.y = elapsed * 1.3; });
      if (lively.sparkles) {
        lively.sparkles.rotation.y = elapsed * 0.03;
        lively.sparkles.material.opacity = 0.7 + Math.sin(elapsed * 2.2) * 0.2;
      }

      // Awan bergerak: awan belakang melintas, awan samping melayang pelan
      lively.clouds.forEach(c => {
        if (c.drift) {
          c.g.position.x += c.speed * dt;
          if (c.g.position.x > 58) c.g.position.x = -58;
        } else {
          c.g.position.x = c.baseX + Math.sin(elapsed * 0.18 * c.speed * 2 + c.ph) * 3.2;
        }
        c.g.position.y = c.baseY + Math.sin(elapsed * 0.5 + c.ph) * 0.4;
        c.g.scale.setScalar(c.s * (1 + Math.sin(elapsed * 0.6 + c.ph) * 0.035));
      });

      // Ular melata, lidah menjulur
      lively.snakes.forEach(sn => sn.update(elapsed));

      // Pohon, jamur, dan bunga bergoyang tertiup angin
      lively.sway.forEach(sw => {
        sw.g.rotation.z = Math.sin(elapsed * 1.3 + sw.ph) * sw.amp;
        sw.g.rotation.x = Math.cos(elapsed * 1.1 + sw.ph) * sw.amp * 0.6;
      });

      // Matahari berdenyut dan sinarnya berputar
      if (lively.sun) {
        lively.sun.rays.rotation.z = elapsed * 0.15;
        lively.sun.glow.scale.setScalar(17 + Math.sin(elapsed * 1.2) * 0.9);
      }

      // Burung terbang mengitari pulau sambil mengepak
      lively.birds.forEach(b => {
        const a = b.ph + elapsed * b.speed;
        b.g.position.set(Math.cos(a) * b.rx, b.y + Math.sin(elapsed * 1.3 + b.ph) * 0.6, -8 + Math.sin(a) * b.rz);
        b.g.rotation.y = Math.atan2(-Math.sin(a) * b.rx, Math.cos(a) * b.rz);
        const flap = Math.sin(elapsed * 9 + b.ph * 3) * 0.75;
        b.wings.forEach(w => { w.w.rotation.z = flap * w.sd; });
      });

      // Kupu-kupu beterbangan
      lively.butterflies.forEach(bf => {
        const t = elapsed * 0.6 + bf.ph;
        const nx = bf.bx + Math.sin(t * 1.3) * 2.2 + Math.sin(t * 2.9) * 0.6;
        const nz = bf.bz + Math.cos(t * 1.1) * 2.2;
        const dx = nx - bf.g.position.x, dz = nz - bf.g.position.z;
        bf.g.position.set(nx, bf.y + Math.sin(t * 2.2) * 0.5, nz);
        if (Math.abs(dx) + Math.abs(dz) > 1e-4) bf.g.rotation.y = Math.atan2(dx, dz);
        const fl = Math.sin(elapsed * 14 + bf.ph) * 0.9;
        bf.wl.rotation.z = fl;
        bf.wr.rotation.z = -fl;
      });

      // Live 3D Character Customizer Turntable Preview
      if (previewRenderer && previewScene && previewCam && previewMesh) {
        const modal = document.getElementById('charCustomModal');
        if (modal && !modal.classList.contains('hidden')) {
          previewMesh.rotation.y = elapsed * 1.1;
          if (previewMesh.userData.bodyWrap) {
            previewMesh.userData.bodyWrap.position.y = Math.abs(Math.sin(elapsed * 4)) * 0.06;
          }
          previewRenderer.render(previewScene, previewCam);
        }
      }

      // 4 dadu 3D: berguling lalu berhenti di angka hasil lemparan
      diceSlots.forEach(slot => {
        if (!slot.group.visible) return;
        const m = slot.mesh;
        if (slot.spin > 0) {
          slot.spin--;
          m.rotation.x += 0.45;
          m.rotation.y += 0.55;
          m.rotation.z += 0.35;
          m.position.y = DICE_BASE_Y + Math.sin(slot.spin * 0.3) * 1.6;
        } else {
          m.position.y = DICE_BASE_Y;
          m.rotation.x += (slot.target.x - m.rotation.x) * 0.25;
          m.rotation.y += (slot.target.y - m.rotation.y) * 0.25;
          m.rotation.z += (slot.target.z - m.rotation.z) * 0.25;
        }
      });

      focusFrame(dt, elapsed);
      if (controls) controls.update();
      if (renderer && scene && camera) renderer.render(scene, camera);
    }

