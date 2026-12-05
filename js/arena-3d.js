    /* -------------------------------------------------------------------------
       D. THREE.JS SCENE: ADORABLE PASTEL TOY-WORLD ARENA (100 TILES + CLOUDS)
       ------------------------------------------------------------------------- */
    let scene, camera, renderer, controls, dice3DMesh;
    let sunLightRef = null;

    /* ---------- PENGATURAN GRAFIK (tiap perangkat memilih sendiri; tersimpan di browser) ---------- */
    const GFX_LEVELS = {
      auto:    { cap: IS_STUDENT ? 1.5 : 2, shadow: 2048, extras: true },
      hemat:   { cap: 0.75, shadow: 0,    extras: false },
      sedang:  { cap: 1,    shadow: 1024, extras: true },
      tinggi:  { cap: 2,    shadow: 2048, extras: true },
      terbaik: { cap: 3,    shadow: 4096, extras: true }
    };
    const gfx = { level: IS_STUDENT ? 'auto' : 'tinggi', fps: 0 };
    function gfxApplyShadows(size) {
      if (!renderer || !sunLightRef) return;
      const on = size > 0;
      const was = renderer.shadowMap.enabled;
      if (on) {
        const maxT = (renderer.capabilities && renderer.capabilities.maxTextureSize) || 2048;
        const sz = Math.min(size, maxT);
        const sh = sunLightRef.shadow;
        if (sh.mapSize.width !== sz) { sh.mapSize.set(sz, sz); if (sh.map) { sh.map.dispose(); sh.map = null; } }
      }
      sunLightRef.castShadow = on;
      renderer.shadowMap.enabled = on;
      if (was !== on && scene) {
        scene.traverse(o => {
          if (!o.material) return;
          (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; });
        });
      }
    }
    function gfxApplyExtras(show) {
      try {
        const list = [].concat(lively.birds || [], lively.butterflies || [], lively.balloons || []);
        list.forEach(o => { if (o && o.g) o.g.visible = show; });
        if (lively.sparkles) lively.sparkles.visible = show;
      } catch (e) {}
    }
    function gfxApply(level, save) {
      if (!GFX_LEVELS[level]) level = IS_STUDENT ? 'auto' : 'tinggi';
      gfx.level = level;
      const c = GFX_LEVELS[level];
      if (renderer) {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, c.cap));
        const sz = getArenaSize();
        renderer.setSize(sz.w, sz.h);
        gfxApplyShadows(c.shadow);
      }
      gfxApplyExtras(c.extras);
      fpsG.t0 = performance.now(); fpsG.n = 0;
      document.querySelectorAll('#gfxPanel .gfx-opt').forEach(b => b.classList.toggle('sel', b.dataset.q === level));
      if (save) { try { localStorage.setItem('ut3d_gfx', level); } catch (e) {} }
    }
    function gfxShowFps() {
      const el = document.getElementById('gfxFps');
      if (!el || !gfx.fps) return;
      el.textContent = '≈ ' + Math.round(gfx.fps) + ' fps';
      el.classList.toggle('slow', gfx.fps < 22);
    }
    function gfxInit() {
      let saved = null;
      try { saved = localStorage.getItem('ut3d_gfx'); } catch (e) {}
      gfxApply(saved && GFX_LEVELS[saved] ? saved : gfx.level, false);
      const btn = document.getElementById('btnGfx');
      const panel = document.getElementById('gfxPanel');
      if (!btn || !panel) return;
      const close = () => { panel.classList.remove('open'); btn.classList.remove('on'); };
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const o = !panel.classList.contains('open');
        panel.classList.toggle('open', o); btn.classList.toggle('on', o);
        if (o) gfxShowFps();
      });
      panel.addEventListener('click', e => {
        e.stopPropagation();
        const b = e.target.closest('.gfx-opt');
        if (b) gfxApply(b.dataset.q, true);
      });
      document.addEventListener('pointerdown', e => { if (!e.target.closest('#viewTools')) close(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    }
    let cloudsGroup;
    const tilePositions = {}; // 1..100 -> THREE.Vector3
    const clock = new THREE.Clock();
    let diceSpinRemaining = 0;
    let diceTargetRot = new THREE.Euler(0, 0, 0);

    function getArenaSize() {
      const container = document.getElementById('canvas-container');
      const w = container ? container.clientWidth : window.innerWidth;
      const h = container ? container.clientHeight : (window.innerHeight - 168);
      return { w: Math.max(300, w), h: Math.max(240, h) };
    }


    /* -------------------------------------------------------------------------
       D2. DUNIA HIDUP: langit, pelangi, pulau melayang, piala, bunga, balon, kilau
       ------------------------------------------------------------------------- */
    const lively = { gems: [], balloons: [], spinners: [], sparkles: null, clouds: [], sway: [], snakes: [], birds: [], butterflies: [], sun: null };

    function makeSkyTexture() {
      const c = document.createElement('canvas');
      c.width = 16; c.height = 512;
      const g = c.getContext('2d');
      const grad = g.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, '#4f9cf5');
      grad.addColorStop(0.45, '#9ccfff');
      grad.addColorStop(0.8, '#ffd9ec');
      grad.addColorStop(1, '#fff1d6');
      g.fillStyle = grad;
      g.fillRect(0, 0, 16, 512);
      return new THREE.CanvasTexture(c);
    }

    function makeBannerTexture(text, bg, fg) {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 160;
      const g = c.getContext('2d');
      g.fillStyle = bg;
      g.beginPath(); g.roundRect(6, 6, 500, 148, 40); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.stroke();
      g.fillStyle = fg;
      g.font = '800 78px "Fredoka", "Plus Jakarta Sans", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, 256, 84);
      return new THREE.CanvasTexture(c);
    }

    function makeCheckerTexture() {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 80;
      const g = c.getContext('2d');
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 6; x++) {
          g.fillStyle = (x + y) % 2 === 0 ? '#0f172a' : '#ffffff';
          g.fillRect(x * (128 / 6), y * 20, 128 / 6 + 1, 21);
        }
      }
      return new THREE.CanvasTexture(c);
    }

    function buildLivelyExtras() {
      const boardSpan = GRID_COUNT * STEP_DIST + 1.4;

      // 1. Pulau melayang: batu runcing di bawah padang rumput
      const rock = new THREE.Mesh(
        new THREE.ConeGeometry(boardSpan * 0.72, 11, 24),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.9, flatShading: true })
      );
      rock.rotation.x = Math.PI;
      rock.position.y = -6.6;
      scene.add(rock);

      [[-18, -6, 6, 1.6], [19, -8, -8, 1.2], [-20, -9, -10, 1.0], [21, -7, 10, 1.4]].forEach(([x, y, z, r]) => {
        const fr = new THREE.Mesh(
          new THREE.DodecahedronGeometry(r, 0),
          new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.9, flatShading: true })
        );
        fr.position.set(x, y, z);
        scene.add(fr);
        lively.balloons.push({ g: fr, baseY: y, ph: x });
      });

      // 2. Pelangi besar di belakang papan
      [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x38bdf8, 0x8b5cf6].forEach((col, i) => {
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(13 - i * 0.7, 0.4, 10, 64, Math.PI),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 })
        );
        band.position.set(0, 0.5, -26);
        scene.add(band);
      });

      // 3. Permata kuis melayang di pojok tiap petak kuis
      const gemGeo = new THREE.OctahedronGeometry(0.2, 0);
      for (let n = 2; n < 100; n++) {
        if (!isQuizTile(n)) continue;
        const tp = tilePositions[n];
        const gem = new THREE.Mesh(gemGeo, new THREE.MeshStandardMaterial({
          color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.5, roughness: 0.2, metalness: 0.3
        }));
        gem.position.set(tp.x + 0.82, tp.y + 0.55 + 0.82 * Math.tan(BOARD_TILT), tp.z - 0.82);
        scene.add(gem);
        lively.gems.push({ m: gem, baseY: tp.y + 0.55 + 0.82 * Math.tan(BOARD_TILT), ph: n * 0.7 });
      }

      // 4. Piala emas + bendera finis di belakang petak 100
      const t100 = tilePositions[100];
      const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6, roughness: 0.25, emissive: 0xb45309, emissiveIntensity: 0.3 });
      const trophy = new THREE.Group();
      const tBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 0.55, 24), gold);
      tBase.position.y = 0.27;
      const tStem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.0, 16), gold);
      tStem.position.y = 1.05;
      const tCup = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.38, 1.3, 24), gold);
      tCup.position.y = 2.2;
      trophy.add(tBase, tStem, tCup);
      [-1, 1].forEach(sd => {
        const h = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.08, 10, 20), gold);
        h.position.set(sd * 0.95, 2.3, 0);
        trophy.add(h);
      });
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.8 }));
      star.position.y = 3.35;
      trophy.add(star);
      lively.spinners.push(star);
      const tBaseY = t100.y - 0.35;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.4, tBaseY + 0.9, 24), new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.4 }));
      ped.position.set(t100.x, (tBaseY - 0.9) / 2, t100.z - 3.0);
      ped.castShadow = true;
      scene.add(ped);
      trophy.position.set(t100.x, tBaseY, t100.z - 3.0);
      trophy.scale.setScalar(1.1);
      trophy.traverse(o => { if (o.isMesh) o.castShadow = true; });
      scene.add(trophy);

      const glow = new THREE.PointLight(0xfde047, 1.3, 14);
      glow.position.set(t100.x, tBaseY + 3.7, t100.z - 2.4);
      scene.add(glow);

      const checker = makeCheckerTexture();
      [-2.6, 2.6].forEach(dx => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.2, 8), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.3 }));
        pole.position.set(t100.x + dx, tBaseY + 2.0, t100.z - 3.0);
        scene.add(pole);
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.95), new THREE.MeshBasicMaterial({ map: checker, side: THREE.DoubleSide }));
        flag.position.set(t100.x + dx + (dx > 0 ? -0.78 : 0.78), tBaseY + 3.7, t100.z - 3.0);
        scene.add(flag);
      });

      // 5. Papan START di samping petak 1
      const t1 = tilePositions[1];
      const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.2, 8), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 }));
      const sBase = t1.y - 0.38;
      signPole.scale.y = (sBase + 0.2 + 3.2) / 3.2;
      signPole.position.set(t1.x - 2.9, (-0.2 + sBase + 3.2) / 2, t1.z + 0.4);
      signPole.castShadow = true;
      scene.add(signPole);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.78), new THREE.MeshBasicMaterial({ map: makeBannerTexture('🚀 START', '#059669', '#ffffff'), side: THREE.DoubleSide }));
      sign.position.set(t1.x - 2.9, sBase + 2.9, t1.z + 0.45);
      scene.add(sign);

      // 6. Bunga-bunga di tepi padang rumput
      const petal = [0xf472b6, 0xfacc15, 0xffffff, 0xc084fc, 0xfb923c];
      const stemMat = new THREE.MeshStandardMaterial({ color: 0x16a34a });
      for (let i = 0; i < 70; i++) {
        const ang = i * 2.399;
        const r = 15.2 + (i % 7) * 0.5;
        const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
        if (Math.abs(x) < 13.6 && Math.abs(z) < 13.6) continue;
        if (r > 18.6) continue;
        if (DICE_SLOT_POS.some(([dx, dz]) => Math.hypot(x - dx, z - dz) < 3.2)) continue;
        if (Math.hypot(Math.abs(x) - 17.4, z - 0.5) < 1.6) continue;
        const f = new THREE.Group();
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 6), stemMat);
        stem.position.y = 0.25;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), new THREE.MeshStandardMaterial({ color: petal[i % petal.length], roughness: 0.4 }));
        head.position.y = 0.58;
        f.add(stem, head);
        f.position.set(x, -0.22, z);
        scene.add(f);
        lively.sway.push({ g: f, ph: i * 0.9, amp: 0.14 });
      }

      // 7. Balon udara melayang
      const balloonCols = [0xf43f5e, 0xfacc15, 0x38bdf8, 0xa855f7, 0x34d399, 0xfb923c];
      [[-17, 4.5, 14], [18, 5.5, -14], [-18.5, 6.5, -8], [17.5, 4.8, 13], [-6, 7, -19], [7, 6, -19]].forEach(([x, y, z], i) => {
        const b = new THREE.Group();
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 16), new THREE.MeshStandardMaterial({ color: balloonCols[i % balloonCols.length], roughness: 0.25 }));
        body.scale.y = 1.18;
        const str = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 3, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        str.position.y = -2.4;
        b.add(body, str);
        b.position.set(x, y, z);
        scene.add(b);
        lively.balloons.push({ g: b, baseY: y, ph: i * 1.3 });
      });

      // 8. Kilau bintang melayang
      const N = 160;
      const pos = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 46;
        pos[i * 3 + 1] = 1.5 + Math.random() * (MAX_TOP_Y + 4);
        pos[i * 3 + 2] = (Math.random() - 0.5) * 46;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      lively.sparkles = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff7c2, size: 0.32, transparent: true, opacity: 0.8, depthWrite: false }));
      scene.add(lively.sparkles);
    }

    // Langit hidup: matahari bersinar, burung terbang mengepak, kupu-kupu beterbangan
    function buildLivingSky() {
      // Matahari
      const sunGroup = new THREE.Group();
      const core = new THREE.Mesh(new THREE.SphereGeometry(2.2, 24, 24), new THREE.MeshBasicMaterial({ color: 0xfff176, fog: false }));
      const gc = document.createElement('canvas');
      gc.width = gc.height = 128;
      const gg = gc.getContext('2d');
      const grad = gg.createRadialGradient(64, 64, 4, 64, 64, 64);
      grad.addColorStop(0, 'rgba(255,244,160,0.95)');
      grad.addColorStop(0.35, 'rgba(255,214,102,0.45)');
      grad.addColorStop(1, 'rgba(255,200,120,0)');
      gg.fillStyle = grad;
      gg.fillRect(0, 0, 128, 128);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, depthWrite: false, fog: false }));
      glow.scale.set(17, 17, 1);
      const rays = new THREE.Group();
      for (let i = 0; i < 12; i++) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.7, 0.1), new THREE.MeshBasicMaterial({ color: 0xffe066, fog: false }));
        const a = (i / 12) * Math.PI * 2;
        r.position.set(Math.cos(a) * 3.7, Math.sin(a) * 3.7, 0);
        r.rotation.z = a - Math.PI / 2;
        rays.add(r);
      }
      sunGroup.add(glow, core, rays);
      sunGroup.position.set(-27, 5, -42);
      scene.add(sunGroup);
      lively.sun = { rays, glow };

      // Burung kawaii mengelilingi bagian belakang pulau
      const birdCols = [0xffffff, 0x93c5fd, 0xfbcfe8, 0xfde68a, 0xbbf7d0];
      for (let i = 0; i < 6; i++) {
        const b = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ color: birdCols[i % birdCols.length], roughness: 0.5 });
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mat);
        body.scale.set(0.9, 0.8, 1.5);
        const hd = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mat);
        hd.position.set(0, 0.1, 0.38);
        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0xfb923c }));
        beak.rotation.x = Math.PI / 2;
        beak.position.set(0, 0.08, 0.58);
        const wings = [-1, 1].map(sd => {
          const w = new THREE.Group();
          const wm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.42), mat);
          wm.position.x = sd * 0.48;
          w.add(wm);
          w.position.y = 0.08;
          b.add(w);
          return { w, sd };
        });
        b.add(body, hd, beak);
        scene.add(b);
        lively.birds.push({ g: b, wings, ph: i * 1.05, speed: 0.16 + (i % 3) * 0.03, y: 11 + (i % 3) * 1.8, rx: 24 + (i % 2) * 4, rz: 13 + (i % 3) * 2 });
      }

      // Kupu-kupu di padang rumput
      const wingCols = [0xf472b6, 0xfacc15, 0x38bdf8, 0xc084fc, 0xfb923c, 0x4ade80];
      const spots = [[-16, 0], [16, 2], [-15, 9], [15, 10], [-17, -8], [17, -9], [0, 15], [-8, 15]];
      spots.forEach(([bx, bz], i) => {
        const g = new THREE.Group();
        const wm = new THREE.MeshBasicMaterial({ color: wingCols[i % wingCols.length], side: THREE.DoubleSide });
        const wl = new THREE.Group(), wr = new THREE.Group();
        const geo = new THREE.CircleGeometry(0.28, 10);
        const l = new THREE.Mesh(geo, wm); l.position.x = -0.26; l.rotation.x = -Math.PI / 2; wl.add(l);
        const r = new THREE.Mesh(geo, wm); r.position.x = 0.26; r.rotation.x = -Math.PI / 2; wr.add(r);
        const bd = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 6), new THREE.MeshBasicMaterial({ color: 0x1e293b }));
        bd.rotation.x = Math.PI / 2;
        g.add(wl, wr, bd);
        scene.add(g);
        lively.butterflies.push({ g, wl, wr, bx, bz, ph: i * 1.9, y: 1.4 + (i % 3) * 0.9 });
      });
    }

    function init3DWorld() {
      const container = document.getElementById('canvas-container');
      const { w, h } = getArenaSize();

      scene = new THREE.Scene();
      // Cute pastel sky fog matching the CSS sky gradient
      scene.fog = new THREE.FogExp2(0xcfe6ff, 0.0045);
      scene.background = makeSkyTexture();

      camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 280);

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, IS_STUDENT ? 1.5 : 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.maxPolarAngle = Math.PI / 2 - 0.08;
      controls.minDistance = 12;
      controls.maxDistance = 90;

      // Klik dadu 3D = lempar dadu siswa pemiliknya (klik singkat, bukan geser kamera)
      const diceRay = new THREE.Raycaster();
      const dicePtr = new THREE.Vector2();
      // Lacak tiap jari/pointer sendiri-sendiri (pointerId) supaya sentuhan bersamaan tidak saling menimpa
      const ptrDownMap = new Map();
      renderer.domElement.addEventListener('pointerdown', e => { ptrDownMap.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
      renderer.domElement.addEventListener('pointercancel', e => { ptrDownMap.delete(e.pointerId); });
      renderer.domElement.addEventListener('pointerup', e => {
        const ptrDown = ptrDownMap.get(e.pointerId);
        ptrDownMap.delete(e.pointerId);
        if (!ptrDown) return;
        const moved = Math.hypot(e.clientX - ptrDown.x, e.clientY - ptrDown.y);
        if (moved > 12) return;
        const r = renderer.domElement.getBoundingClientRect();
        dicePtr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        diceRay.setFromCamera(dicePtr, camera);
        const live = diceSlots.filter(sl => sl.group.visible && sl.playerId);
        const hit = diceRay.intersectObjects(live.map(sl => sl.mesh), false)[0];
        if (hit) {
          const slot = live.find(sl => sl.mesh === hit.object);
          if (slot) rollStudentDice(slot.playerId);
        }
      });

      // Cheerful Toy-World Lighting
      const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0xfbcfe8, 0.78);
      scene.add(hemiLight);

      // Cahaya isi (biru) dan cahaya tepi (pink) supaya objek terlihat bervolume
      const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
      fillLight.position.set(-26, 14, -12);
      scene.add(fillLight);
      const rimLight = new THREE.DirectionalLight(0xf9a8d4, 0.5);
      rimLight.position.set(10, 8, -30);
      scene.add(rimLight);

      const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.1);
      sunLight.position.set(18, 38, 24);
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.width = 2048;
      sunLight.shadow.mapSize.height = 2048;
      sunLight.shadow.bias = -0.0006;
      const d = 32;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.target.position.set(0, 8, 0);
      scene.add(sunLight.target);
      scene.add(sunLight);
      sunLightRef = sunLight;

      buildBoard100Tiles();
      buildCuteToyScenery();
      build3DLaddersMesh();
      build3DSnakesMesh();
      buildPhysical3DDice();
      buildLivelyExtras();
      buildLivingSky();
      resetCameraView();

      let rzTimer = null;
      const applyArenaResize = () => {
        if (!renderer || !camera) return;
        const sz = getArenaSize();
        camera.aspect = sz.w / sz.h;
        camera.updateProjectionMatrix();
        renderer.setSize(sz.w, sz.h);
        if (!focusPid) resetCameraView();
      };
      const onArenaResize = () => { clearTimeout(rzTimer); rzTimer = setTimeout(applyArenaResize, 120); };
      window.addEventListener('resize', onArenaResize);
      window.addEventListener('orientationchange', () => { onArenaResize(); setTimeout(applyArenaResize, 450); });   // sebagian browser HP telat memperbarui ukuran layar
      if (window.visualViewport) window.visualViewport.addEventListener('resize', onArenaResize);
      if (window.ResizeObserver) new ResizeObserver(onArenaResize).observe(container);
      gfxInit();
    }

    function resetCameraView() {
      if (focusPid) stopFocus(false);
      if (!camera || !controls) return;
      const { w, h } = getArenaSize();
      const aspect = w / h;
      const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const elev = 32 * Math.PI / 180;
      // Pastikan seluruh tumpukan kotak (tinggi) + papan (lebar) + 4 dadu di samping terlihat penuh
      const structH = MAX_TOP_Y + 2.5;
      const span = GRID_COUNT * STEP_DIST;
      const projH = structH * Math.cos(elev) + span * Math.sin(elev);
      const needDv = (projH / 2 + 1.5) / tanHalf;
      const needDh = 18.2 / (tanHalf * aspect);
      const D = Math.min(Math.max(needDv, needDh), aspect < 0.85 ? 140 : 95);
      const cy = structH / 2 - 0.5;
      camera.position.set(0.8, cy + D * Math.sin(elev), D * Math.cos(elev));
      controls.target.set(0.8, cy, 0.0);
      controls.maxDistance = 160;
      controls.update();
    }

    const tileSideColors = {};
    // Generate Adorable Candy-Pastel Tile Canvas Texture (1..100)
    function makeTileTexture(num) {
      const cvs = document.createElement('canvas');
      cvs.width = 256;
      cvs.height = 256;
      const ctx = cvs.getContext('2d');

      // Macaron pastel palette for regular tiles
      const macarons = [
        ['#fef08a', '#fde047', '#eab308'], // Lemon Cream
        ['#fbcfe8', '#f9a8d4', '#ec4899'], // Strawberry Milk
        ['#bae6fd', '#7dd3fc', '#0284c7'], // Sky Soda
        ['#bbf7d0', '#86efac', '#16a34a'], // Mint Candy
        ['#e9d5ff', '#d8b4fe', '#9333ea']  // Lavender Taro
      ];
      const pal = macarons[num % macarons.length];

      let cTop = pal[0], cBot = pal[1], stroke = pal[2], numCol = '#1e293b', tag = '', tagBg = '#ffffff';
      tileSideColors[num] = pal[2];

      if (num === 1) {
        cTop = '#34d399'; cBot = '#10b981'; stroke = '#059669'; numCol = '#ffffff'; tag = '🚀 MULAI'; tagBg = '#065f46';
      } else if (num === 100) {
        cTop = '#fde047'; cBot = '#f59e0b'; stroke = '#b45309'; numCol = '#78350f'; tag = '👑 JUARA'; tagBg = '#78350f';
      } else if (LADDERS[num]) {
        cTop = '#38bdf8'; cBot = '#0284c7'; stroke = '#0369a1'; numCol = '#ffffff'; tag = `🪜 NAIK ${LADDERS[num]}`; tagBg = '#0c4a6e';
      } else if (SNAKES[num]) {
        cTop = '#fb7185'; cBot = '#e11d48'; stroke = '#9f1239'; numCol = '#ffffff'; tag = `🎢 TURUN ${SNAKES[num]}`; tagBg = '#881337';
      } else if (isQuizTile(num)) {
        cTop = '#c084fc'; cBot = '#9333ea'; stroke = '#6b21a8'; numCol = '#ffffff'; tag = '⭐ KUIS'; tagBg = '#4c1d95';
      }

      tileSideColors[num] = stroke;
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, cTop);
      grad.addColorStop(1, cBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);

      // Cute white inner candy border
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 14;
      ctx.strokeRect(10, 10, 236, 236);

      ctx.strokeStyle = stroke;
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, 248, 248);

      // Crisp Number
      ctx.fillStyle = numCol;
      ctx.font = '900 112px "Fredoka", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), 128, tag ? 98 : 128);

      if (tag) {
        ctx.fillStyle = tagBg;
        ctx.beginPath();
        ctx.roundRect(22, 174, 212, 54, 20);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(tag, 128, 202);
      }

      const tex = new THREE.CanvasTexture(cvs);
      tex.anisotropy = 8;
      return tex;
    }

    function buildBoard100Tiles() {
      const group = new THREE.Group();
      const boardSpan = GRID_COUNT * STEP_DIST + 1.4;

      // Pastel Meadow Island Base
      const meadowBase = new THREE.Mesh(
        new THREE.CylinderGeometry(boardSpan * 0.76, boardSpan * 0.80, 1.2, 56),
        new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.55 })
      );
      meadowBase.position.y = -0.82;
      meadowBase.receiveShadow = true;
      scene.add(meadowBase);

      // Alas datar di bawah tumpukan kotak
      const creamRim = new THREE.Mesh(
        new THREE.BoxGeometry(boardSpan + 0.6, 0.5, boardSpan + 0.6),
        new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.35 })
      );
      creamRim.position.y = -0.2;
      creamRim.receiveShadow = true;
      group.add(creamRim);

      const whitePlatform = new THREE.Mesh(
        new THREE.BoxGeometry(boardSpan, 0.5, boardSpan),
        new THREE.MeshStandardMaterial({ color: 0xfff1f2, roughness: 0.4 })
      );
      whitePlatform.position.y = -0.16;
      whitePlatform.receiveShadow = true;
      group.add(whitePlatform);

      const halfOffset = ((GRID_COUNT - 1) * STEP_DIST) / 2;

      for (let r = 0; r < GRID_COUNT; r++) {
        tileGridTop[r] = [];
        for (let c = 0; c < GRID_COUNT; c++) {
          const zigZagCol = (r % 2 === 0) ? c : (GRID_COUNT - 1 - c);
          const num = r * GRID_COUNT + c + 1;

          const x = zigZagCol * STEP_DIST - halfOffset;
          const z = (GRID_COUNT - 1 - r) * STEP_DIST - halfOffset;
          const top = tileTopY(num);
          tileGridTop[r][zigZagCol] = top;

          tilePositions[num] = new THREE.Vector3(x, top + 0.03, z);

          const topMat = new THREE.MeshStandardMaterial({ map: makeTileTexture(num), roughness: 0.25 });
          const sideMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(tileSideColors[num] || '#ffffff'), roughness: 0.4 });

          // Kotak (pilar) dari dasar sampai permukaan petak -> terlihat seperti kotak bertumpuk
          const tileMesh = new THREE.Mesh(
            new THREE.BoxGeometry(TILE_WIDTH, top, TILE_WIDTH),
            [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]
          );
          tileMesh.position.set(x, top / 2, z);
          tileMesh.castShadow = true;
          tileMesh.receiveShadow = true;
          group.add(tileMesh);
        }
      }

      scene.add(group);
    }

    // Add Adorable 3D Trees, Cute Toadstool Mushrooms, Clouds & Dice Coaster around the board
    function buildCuteToyScenery() {
      const decoGroup = new THREE.Group();

      // Helper to build a cute pastel tree
      function makeCuteTree(x, z, foliageColor, scale = 1) {
        const t = new THREE.Group();
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.25, 0.38, 1.3, 12),
          new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 })
        );
        trunk.position.y = 0.65;
        trunk.castShadow = true;
        t.add(trunk);

        const puffMat = new THREE.MeshStandardMaterial({ color: foliageColor, roughness: 0.35 });
        [[0, 1.7, 0, 0.95], [-0.55, 1.4, 0.3, 0.65], [0.55, 1.4, -0.2, 0.65], [0, 1.45, -0.55, 0.65]].forEach(([px, py, pz, r]) => {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 16), puffMat);
          puff.position.set(px, py, pz);
          puff.castShadow = true;
          t.add(puff);
        });

        t.position.set(x, -0.25, z);
        t.scale.setScalar(scale);
        decoGroup.add(t);
        lively.sway.push({ g: t, ph: x * 0.7, amp: 0.035 });
      }

      // Helper to build a cute spotted mushroom
      function makeCuteMushroom(x, z, capColor, scale = 1) {
        const m = new THREE.Group();
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.38, 0.8, 14),
          new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.4 })
        );
        stem.position.y = 0.4;
        m.add(stem);

        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.75, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
          new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.3 })
        );
        cap.position.y = 0.65;
        m.add(cap);

        const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        [[0, 1.25, 0.3], [-0.38, 1.1, 0.25], [0.38, 1.1, -0.2], [0, 1.15, -0.42]].forEach(([dx, dy, dz]) => {
          const dot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), dotMat);
          dot.position.set(dx, dy, dz);
          m.add(dot);
        });

        m.position.set(x, -0.25, z);
        m.scale.setScalar(scale);
        decoGroup.add(m);
        lively.sway.push({ g: m, ph: x * 0.5, amp: 0.05 });
      }

      // Place cute trees & mushrooms around the perimeter of the 100-tile board
      makeCuteTree(-14.6, -12.5, 0xf472b6, 1.25); // Sakura Pink Tree
      makeCuteTree(-17.4, 0.5, 0x4ade80, 1.1);    // Mint Tree
      makeCuteTree(14.5, -12.2, 0x38bdf8, 1.2);   // Candy Blue Tree
      makeCuteTree(17.4, 0.5, 0xfacc15, 1.0);    // Lemon Tree
      makeCuteMushroom(-14.2, -2.5, 0xf43f5e, 1.15);
      makeCuteMushroom(-13.8, 12.2, 0xa855f7, 1.1);
      makeCuteMushroom(14.5, 11.8, 0xf43f5e, 1.1);

      scene.add(decoGroup);

      // Awan 3D yang bergerak: awan belakang melintas pelan, awan samping melayang-layang di tempat
      cloudsGroup = new THREE.Group();
      const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, emissive: 0xdbeafe, emissiveIntensity: 0.18 });
      function makeCloud(sc) {
        const c = new THREE.Group();
        [[0, 0, 0, 1.45], [-1.5, -0.25, 0.2, 1.05], [1.55, -0.2, -0.1, 1.1], [0.45, 0.65, 0.3, 1.0],
         [-0.7, 0.45, -0.35, 0.85], [2.6, -0.4, 0.1, 0.75], [-2.5, -0.45, -0.1, 0.7]].forEach(([px, py, pz, r]) => {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), cloudMat);
          puff.position.set(px, py, pz);
          c.add(puff);
        });
        c.scale.setScalar(sc);
        return c;
      }
      // [x, y, z, skala, kecepatan, melintas?]
      [
        [-40, 8.5, -24, 1.7, 0.55, true], [-18, 10.5, -30, 2.2, 0.38, true], [6, 7.5, -26, 1.5, 0.62, true],
        [26, 10, -34, 2.4, 0.3, true], [44, 6.5, -22, 1.3, 0.7, true], [-8, 4.5, -36, 2.6, 0.26, true],
        [-24, 6.5, -4, 1.5, 0.5, false], [25, 7.5, -6, 1.6, 0.42, false], [-27, 3.5, 8, 1.3, 0.55, false],
        [27, 4.5, 10, 1.4, 0.48, false], [-22, 11, 2, 1.1, 0.6, false], [23, 12, -1, 1.2, 0.5, false]
      ].forEach(([cx, cy, cz, sc, spd, drift], i) => {
        const g = makeCloud(sc);
        g.position.set(cx, cy, cz);
        cloudsGroup.add(g);
        lively.clouds.push({ g, baseX: cx, baseY: cy, s: sc, speed: spd, drift, ph: i * 1.7 });
      });
      scene.add(cloudsGroup);
    }

    /* ---- Jalur ular/tangga: melengkung di atas tumpukan kotak supaya tidak menembus ---- */
    function terrainTopAt(x, z) {
      const half = ((GRID_COUNT - 1) * STEP_DIST) / 2;
      const c = Math.round((x + half) / STEP_DIST);
      const rr = Math.round((z + half) / STEP_DIST);
      if (c < 0 || c > GRID_COUNT - 1 || rr < 0 || rr > GRID_COUNT - 1) return 0;
      const row = tileGridTop[GRID_COUNT - 1 - rr];
      return (row && row[c]) || 0;
    }

    function buildClearPath(a, b, wobble, margin, mono) {
      const dir = new THREE.Vector3().subVectors(b, a);
      const flat = Math.hypot(dir.x, dir.z);
      const segs = Math.max(10, Math.ceil(flat / 0.9));
      const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      const lat = perp.clone().multiplyScalar(0.85);
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const pt = new THREE.Vector3().lerpVectors(a, b, t);
        if (i > 0 && i < segs && wobble > 0) {
          pt.add(perp.clone().multiplyScalar(Math.sin(t * Math.PI * 3) * wobble * Math.sin(t * Math.PI)));
        }
        pts.push(pt);
      }
      const need = (pt, i) => {
        const m = margin * 0.35 + margin * 0.65 * Math.min(1, Math.min(i, segs - i) / 3);
        return Math.max(
          terrainTopAt(pt.x, pt.z),
          terrainTopAt(pt.x + lat.x, pt.z + lat.z),
          terrainTopAt(pt.x - lat.x, pt.z - lat.z)
        ) + m;
      };
      for (let it = 0; it < 5; it++) {
        for (let i = 1; i < segs; i++) pts[i].y = Math.max(pts[i].y, need(pts[i], i));
        const ys = pts.map(q => q.y);
        for (let i = 1; i < segs; i++) pts[i].y = (ys[i - 1] + 2 * ys[i] + ys[i + 1]) / 4;
      }
      for (let i = 1; i < segs; i++) pts[i].y = Math.max(pts[i].y, need(pts[i], i));
      // Perosotan hanya boleh menurun, tangga hanya boleh naik (tidak ada gundukan aneh)
      if (mono === 'down') {
        for (let i = segs - 1; i >= 1; i--) pts[i].y = Math.max(pts[i].y, pts[i + 1].y + 0.01);
      } else if (mono === 'up') {
        for (let i = 1; i < segs; i++) pts[i].y = Math.max(pts[i].y, pts[i - 1].y + 0.01);
      }
      return new THREE.CatmullRomCurve3(pts);
    }

    function sideVecAt(curve, u) {
      const T = curve.getTangentAt(u);
      const S = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), T);
      if (S.lengthSq() < 1e-6) S.set(1, 0, 0);
      return S.normalize();
    }

    function offsetTube(curve, side, dy, radius, mat) {
      const n = Math.max(12, Math.ceil(curve.getLength() / 0.7));
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const q = curve.getPointAt(u);
        const S = sideVecAt(curve, u);
        pts.push(new THREE.Vector3(q.x + S.x * side, q.y + dy, q.z + S.z * side));
      }
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 3, radius, 8, false), mat);
      m.castShadow = true;
      return m;
    }

    function build3DLaddersMesh() {
      const railMat = new THREE.MeshStandardMaterial({
        color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.2, roughness: 0.2
      });
      const rungColors = [0xfef08a, 0xfbcfe8, 0xbae6fd, 0xbbf7d0];

      Object.keys(LADDERS).forEach(k => {
        const from = parseInt(k);
        const to = LADDERS[from];
        const curve = buildClearPath(tilePositions[from].clone(), tilePositions[to].clone(), 0, 0.5, 'up');
        LADDER_PATHS[from] = curve;

        const lGroup = new THREE.Group();
        [-1, 1].forEach(sd => lGroup.add(offsetTube(curve, 0.38 * sd, 0.0, 0.13, railMat)));

        const len = curve.getLength();
        const steps = Math.max(4, Math.floor(len / 0.8));
        for (let i = 1; i < steps; i++) {
          const u = i / steps;
          const pos = curve.getPointAt(u);
          const S = sideVecAt(curve, u);
          const rMat = new THREE.MeshStandardMaterial({ color: rungColors[i % rungColors.length], roughness: 0.25 });
          const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.85, 10), rMat);
          rung.castShadow = true;
          rung.position.copy(pos).add(new THREE.Vector3(0, 0.02, 0));
          rung.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), S);
          lGroup.add(rung);
        }
        scene.add(lGroup);
      });
    }

    // Kulit ular bermotif belah ketupat (berwarna) untuk perosotan
    function makeSnakeSkinTexture(hex) {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const g = c.getContext('2d');
      const base = new THREE.Color(hex);
      const dark = '#' + base.clone().multiplyScalar(0.6).getHexString();
      const light = '#' + base.clone().lerp(new THREE.Color(0xffffff), 0.5).getHexString();
      g.fillStyle = '#' + base.getHexString();
      g.fillRect(0, 0, 128, 128);
      const diamond = (cx, cy, r) => {
        g.beginPath();
        g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r, cy);
        g.closePath();
      };
      [[64, 32, 28], [0, 96, 28], [128, 96, 28]].forEach(([cx, cy, r]) => {
        diamond(cx, cy, r);
        g.fillStyle = dark; g.fill();
        g.strokeStyle = light; g.lineWidth = 4; g.stroke();
        g.fillStyle = light;
        g.beginPath(); g.arc(cx, cy, 5, 0, Math.PI * 2); g.fill();
      });
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      return tex;
    }

    // (Ular sudah diganti perosotan)
    function smoothstep(e0, e1, x) {
      const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    }

    // PEROSOTAN 3D: papan luncur berwarna dengan pagar pinggir, tiang penyangga, dan gerbang di petak atas
    function buildRealSnake(headNum, tailNum, col, seed) {
      const pHead = tilePositions[headNum].clone();
      const pTail = tilePositions[tailNum].clone();
      const lift = new THREE.Vector3(0, 0.3, 0);

      // Jalur luncur (juga dipakai karakter): melengkung lembut di atas kotak-kotak
      const path = buildClearPath(pHead.clone().add(lift), pTail.clone().add(lift), 0.7, 0.5, 'down');
      SNAKE_PATHS[headNum] = path;

      const len = path.getLength();
      const N = Math.max(40, Math.ceil(len * 5));
      const HALF_W = 0.46, THICK = 0.09;
      const M = 24, R = M + 1;

      // Tinggi permukaan luncur = tempat kaki karakter (sama dengan rumus animateAlongPath)
      const surf = (u) => -0.27 + 0.49 * Math.min(1, u * 8) * Math.min(1, (1 - u) * 8);

      const pos = new Float32Array((N + 1) * R * 3);
      const idx = [];
      const geo = new THREE.BufferGeometry();
      const centers = [], sides = [];
      let prevS = new THREE.Vector3(1, 0, 0);
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const q = path.getPointAt(u);
        const T = path.getTangentAt(u);
        let S = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), T);
        if (S.lengthSq() > 0.04) { S.normalize(); if (S.dot(prevS) < 0) S.negate(); }
        else S = prevS.clone();
        prevS = S;
        q.y += surf(u) - THICK;            // pusat papan = permukaan - setengah tebal
        centers.push(q); sides.push(S);
        for (let j = 0; j < R; j++) {
          const th = (j / M) * Math.PI * 2;
          const c = Math.cos(th), sn = Math.sin(th);
          // penampang papan tebal bersudut membulat (superelips)
          const x = HALF_W * Math.sign(c) * Math.pow(Math.abs(c), 0.22);
          const y = THICK * Math.sign(sn) * Math.pow(Math.abs(sn), 0.5);
          const k = (i * R + j) * 3;
          pos[k]     = q.x + S.x * x;
          pos[k + 1] = q.y + y;
          pos[k + 2] = q.z + S.z * x;
        }
      }
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < M; j++) {
          const a0 = i * R + j, b0 = a0 + R;
          idx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0);
        }
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const slabMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.18, metalness: 0.08, side: THREE.DoubleSide });
      const slab = new THREE.Mesh(geo, slabMat);
      slab.castShadow = true; slab.receiveShadow = true; slab.frustumCulled = false;
      scene.add(slab);

      // Pagar pinggir (dua sisi)
      const railMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
      [-1, 1].forEach(sd => {
        const pts = centers.map((q, i) => new THREE.Vector3(
          q.x + sides[i].x * (HALF_W + 0.02) * sd, q.y + THICK + 0.1, q.z + sides[i].z * (HALF_W + 0.02) * sd));
        const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N * 2, 0.085, 8, false), railMat);
        m.castShadow = true; m.frustumCulled = false;
        scene.add(m);
      });

      // Tiang penyangga dari kotak sampai papan
      const legMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 });
      const legCount = Math.max(2, Math.floor(len / 2.4));
      for (let n = 1; n <= legCount; n++) {
        const u = n / (legCount + 1);
        const q = path.getPointAt(u);
        const slabBottom = q.y + surf(u) - THICK * 2;
        const ground = terrainTopAt(q.x, q.z);
        const h = slabBottom - ground;
        if (h < 0.15) continue;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, h, 10), legMat);
        leg.position.set(q.x, ground + h / 2, q.z);
        leg.castShadow = true;
        scene.add(leg);
      }

      // Gerbang kecil di petak atas (dua tiang + palang + bola warna)
      const gateU = 0.07;
      const gq = path.getPointAt(gateU);
      const gS = sideVecAt(path, gateU);
      const gBase = terrainTopAt(gq.x, gq.z);
      const gTop = gq.y + surf(gateU) + 1.15;
      const gMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.3 });
      const ballMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.25 });
      [-1, 1].forEach(sd => {
        const px = gq.x + gS.x * 0.7 * sd, pz = gq.z + gS.z * 0.7 * sd;
        const h = gTop - gBase;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, h, 10), gMat);
        post.position.set(px, gBase + h / 2, pz);
        post.castShadow = true;
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), ballMat);
        ball.position.set(px, gTop + 0.06, pz);
        scene.add(post, ball);
      });
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 10), gMat);
      bar.position.set(gq.x, gTop, gq.z);
      bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), gS);
      bar.castShadow = true;
      scene.add(bar);
    }

    function build3DSnakesMesh() {
      const colors = [0xf43f5e, 0xa855f7, 0xf97316, 0x22c55e, 0x06b6d4, 0xeab308, 0xec4899, 0x3b82f6];
      Object.keys(SNAKES).forEach((k, i) => {
        buildRealSnake(parseInt(k), SNAKES[parseInt(k)], colors[i % colors.length], i * 1.9);
      });
    }

    // Karakter bergerak mengikuti kurva (naik tangga / meluncur di perosotan ular)
    function animateAlongPath(p, curve, duration, kind) {
      return new Promise(resolve => {
        if (!p || !p.mesh || !curve) return resolve();
        if (shouldSkipAnim(p)) return resolve();   // menyusul tanpa animasi
        const ud = p.mesh.userData;
        const t0 = performance.now();
        function tick(now) {
          const prog = Math.min(1, (now - t0) / duration);
          const e = kind === 'slide' ? Math.pow(prog, 1.6) : prog;
          const q = curve.getPointAt(e);
          if (kind === 'slide') {
            // Berdiri di atas badan ular; di ujung-ujungnya menyatu dengan petak
            const k = Math.min(1, e * 8) * Math.min(1, (1 - e) * 8);
            q.y += -0.27 + 0.50 * k;
          }
          p.mesh.position.copy(q);
          const T = curve.getTangentAt(Math.min(e, 0.999));
          if (ud && ud.bodyWrap) ud.bodyWrap.rotation.y = Math.atan2(T.x, T.z);
          if (ud && kind !== 'slide') {
            const swing = Math.sin(prog * Math.PI * 10) * 0.65;
            if (ud.leftLeg) ud.leftLeg.rotation.x = swing;
            if (ud.rightLeg) ud.rightLeg.rotation.x = -swing;
            if (ud.leftArm) ud.leftArm.rotation.x = -swing;
            if (ud.rightArm) ud.rightArm.rotation.x = swing;
          }
          if (prog < 1) {
            requestAnimationFrame(tick);
          } else {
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

    // Physical High-Contrast 3D Dice on the Cute Pedestal beside the board
    function makeDiceFaceMaterial(val) {
      const cvs = document.createElement('canvas');
      cvs.width = 256;
      cvs.height = 256;
      const ctx = cvs.getContext('2d');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, 242, 242);

      const coords = {
        1: [[128, 128]],
        2: [[68, 68], [188, 188]],
        3: [[64, 64], [128, 128], [192, 192]],
        4: [[68, 68], [188, 68], [68, 188], [188, 188]],
        5: [[64, 64], [192, 64], [128, 128], [64, 192], [192, 192]],
        6: [[68, 56], [188, 56], [68, 128], [188, 128], [68, 200], [188, 200]]
      };

      (coords[val] || coords[6]).forEach(([x, y]) => {
        ctx.fillStyle = (val === 1 || val === 4) ? '#ef4444' : '#0f172a';
        ctx.beginPath();
        ctx.arc(x, y, val === 1 ? 34 : 22, 0, Math.PI * 2);
        ctx.fill();
      });

      const tex = new THREE.CanvasTexture(cvs);
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.2 });
    }

    // 4 dadu fisik di layar arena: 2 di kiri papan, 2 di kanan papan (1 dadu per kotak siswa)
    const DICE_SLOT_POS = [[-15.6, -5.5], [-15.6, 5.5], [15.6, -5.5], [15.6, 5.5]];
    const DICE_BASE_Y = 1.2;
    const diceSlots = [];

    function makeDiceLabel(name, color, num) {
      const cvs = document.createElement('canvas');
      cvs.width = 320; cvs.height = 96;
      const ctx = cvs.getContext('2d');
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = color || '#fbbf24';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.roundRect(6, 6, 308, 84, 28);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 38px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🎲 ' + (num ? '#' + num + ' ' : '') + String(name).slice(0, num ? 8 : 11), 160, 50);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cvs), depthTest: false }));
      sprite.scale.set(3.2, 0.96, 1);
      sprite.renderOrder = 10;
      return sprite;
    }

    function buildPhysical3DDice() {
      const mats = [1, 6, 2, 5, 3, 4].map(n => makeDiceFaceMaterial(n));
      DICE_SLOT_POS.forEach(([x, z], i) => {
        const group = new THREE.Group();
        const lift = 4.6;   // dadu dinaikkan supaya enak dilihat
        group.position.set(x, lift, z);
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.05, 1, 16), new THREE.MeshStandardMaterial({ color: 0xc4b5fd, roughness: 0.5 }));
        pillar.scale.y = lift + 0.8;
        pillar.position.y = -0.3 - (lift + 0.8) / 2;
        pillar.castShadow = true;
        group.add(pillar);

        const pad = new THREE.Mesh(
          new THREE.CylinderGeometry(1.7, 1.95, 0.5, 28),
          new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.3 })
        );
        pad.position.y = -0.05;
        pad.receiveShadow = true;
        group.add(pad);

        const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.9, 1.9), mats);
        mesh.position.y = DICE_BASE_Y;
        mesh.castShadow = true;
        group.add(mesh);

        group.visible = false;
        scene.add(group);
        diceSlots.push({ group, pad, mesh, label: null, spin: 0, target: new THREE.Euler(0, 0, 0), playerId: null });
      });
    }

    function spinSlotDiceTo(slotIdx, resultValue) {
      const slot = diceSlots[slotIdx];
      if (!slot) return;
      slot.spin = 24;
      const rotMap = {
        2: new THREE.Euler(0, 0, 0),
        5: new THREE.Euler(Math.PI, 0, 0),
        1: new THREE.Euler(0, 0, Math.PI / 2),
        6: new THREE.Euler(0, 0, -Math.PI / 2),
        3: new THREE.Euler(-Math.PI / 2, 0, 0),
        4: new THREE.Euler(Math.PI / 2, 0, 0)
      };
      slot.target = rotMap[resultValue] || new THREE.Euler(0, 0, 0);
    }

    // Sinkronkan dadu dengan siswa yang sedang tampil di kotak bawah (urutan kiri-ke-kanan)
    function refreshDiceSlots() {
      diceSlots.forEach((slot, i) => {
        const id = activeHudIds[i];
        const p = id ? allPlayers[id] : null;
        slot.playerId = p ? id : null;
        slot.group.visible = !!p;
        if (slot.label) {
          slot.group.remove(slot.label);
          slot.label = null;
        }
        if (p) {
          slot.pad.material.color.set(p.outfit).lerp(new THREE.Color(0xffffff), 0.35);
          slot.label = makeDiceLabel(p.name, idColor(p.num) || p.outfit, p.num);
          slot.label.position.set(0, 4.3, 0);
          slot.group.add(slot.label);
        }
      });
    }

