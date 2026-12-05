    /* -------------------------------------------------------------------------
       E. REAL 3D THREE.JS CHIBI ANIME CHARACTERS (NARUTO & LUFFY)
          WITH ARTICULATED ARMS/LEGS, KAWAII EYES, BLUSH CHEEKS & 3D PREVIEW
       ------------------------------------------------------------------------- */
    function buildChibiCharacterMesh(cfg, includeTag = true) {
      const root = new THREE.Group();
      const bodyWrap = new THREE.Group();
      root.add(bodyWrap);

      const outfitCol = new THREE.Color(cfg.outfit || '#f97316');
      const hairCol = new THREE.Color(cfg.hair || '#facc15');
      const accCol = new THREE.Color(cfg.acc || '#ef4444');
      const skinMat = new THREE.MeshStandardMaterial({ color: 0xffe4c4, roughness: 0.45 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
      const outfitMat = new THREE.MeshStandardMaterial({ color: outfitCol, roughness: 0.35 });
      const hairMat = new THREE.MeshStandardMaterial({ color: hairCol, roughness: 0.32 });
      const accMat = new THREE.MeshStandardMaterial({ color: accCol, roughness: 0.3 });

      // 1. Cute 3D Articulated Legs & Shoes
      const leftLeg = new THREE.Group();
      leftLeg.position.set(-0.15, 0.28, 0);
      const rightLeg = new THREE.Group();
      rightLeg.position.set(0.15, 0.28, 0);

      [leftLeg, rightLeg].forEach(legGroup => {
        const pantsMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.10, 0.09, 0.24, 12),
          cfg.theme === 'luffy' ? new THREE.MeshStandardMaterial({ color: 0x2563eb }) : outfitMat
        );
        pantsMesh.position.y = -0.10;
        pantsMesh.castShadow = true;
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.24), darkMat);
        shoe.position.set(0, -0.22, 0.04);
        legGroup.add(pantsMesh, shoe);
        bodyWrap.add(legGroup);
      });

      // 2. Chibi 3D Torso + Collar / Vest Details
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.50, 16), outfitMat);
      torso.position.y = 0.50;
      torso.castShadow = true;
      bodyWrap.add(torso);

      if (cfg.theme === 'naruto') {
        // White fluffy ninja collar & zipper line
        const collar = new THREE.Mesh(
          new THREE.TorusGeometry(0.23, 0.055, 10, 20),
          new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
        );
        collar.rotation.x = Math.PI / 2;
        collar.position.y = 0.72;
        bodyWrap.add(collar);
      } else {
        // Luffy Gold Vest Buttons & Yellow Sash
        const sash = new THREE.Mesh(
          new THREE.TorusGeometry(0.29, 0.05, 10, 20),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
        );
        sash.rotation.x = Math.PI / 2;
        sash.position.y = 0.32;
        bodyWrap.add(sash);
      }

      // 3. Cute 3D Articulated Stubby Arms & Hands
      const leftArm = new THREE.Group();
      leftArm.position.set(-0.28, 0.66, 0);
      const rightArm = new THREE.Group();
      rightArm.position.set(0.28, 0.66, 0);

      [leftArm, rightArm].forEach((armGroup, idx) => {
        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, 0.30, 12), outfitMat);
        sleeve.position.y = -0.12;
        sleeve.rotation.z = idx === 0 ? 0.38 : -0.38;
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 12), skinMat);
        hand.position.set(idx === 0 ? -0.10 : 0.10, -0.26, 0);
        armGroup.add(sleeve, hand);
        bodyWrap.add(armGroup);
      });

      // 4. Big Cute Chibi 3D Head + Ears + Blush + Shiny Anime Eyes
      const headGroup = new THREE.Group();
      headGroup.position.y = 1.08;
      bodyWrap.add(headGroup);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.41, 24, 24), skinMat);
      head.scale.set(1.04, 0.98, 1.0);
      head.castShadow = true;
      headGroup.add(head);

      // Cute 3D Ears
      [-0.41, 0.41].forEach(ex => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), skinMat);
        ear.position.set(ex, -0.02, 0);
        headGroup.add(ear);
      });

      // Shiny Kawaii 3D Eyes with White Sparkle Highlights & Pink Blush Cheeks
      const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const irisMat = new THREE.MeshBasicMaterial({ color: cfg.theme === 'naruto' ? 0x0284c7 : 0x0f172a });
      const pupilMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });
      const blushMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });

      [-0.15, 0.15].forEach(ex => {
        const ew = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 12), eyeWhiteMat);
        ew.scale.set(1, 1.25, 0.45);
        ew.position.set(ex, -0.01, 0.36);

        const iris = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 12), irisMat);
        iris.scale.set(1, 1.2, 0.45);
        iris.position.set(ex, -0.01, 0.385);

        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), pupilMat);
        pupil.scale.set(1, 1.15, 0.45);
        pupil.position.set(ex, -0.01, 0.40);

        const sparkle = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeWhiteMat);
        sparkle.position.set(ex + 0.025, 0.03, 0.415);

        const blush = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), blushMat);
        blush.scale.set(1.35, 0.65, 0.4);
        blush.position.set(ex * 1.48, -0.11, 0.34);

        headGroup.add(ew, iris, pupil, sparkle, blush);
      });

      // Cute Happy Smile Mouth
      const mouth = new THREE.Mesh(
        new THREE.TorusGeometry(0.045, 0.014, 8, 16, Math.PI),
        new THREE.MeshBasicMaterial({ color: 0xe11d48 })
      );
      mouth.rotation.x = Math.PI;
      mouth.position.set(0, -0.12, 0.39);
      headGroup.add(mouth);

      // 5. Iconic Anime Hair & Accessories (Naruto vs Luffy)
      if (cfg.theme === 'naruto') {
        // Konoha Headband Cloth + Metallic Plate + Back Ribbon Tails
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.415, 0.415, 0.14, 24), accMat);
        band.position.y = 0.14;
        headGroup.add(band);

        const plate = new THREE.Mesh(
          new THREE.BoxGeometry(0.30, 0.11, 0.06),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.18 })
        );
        plate.position.set(0, 0.14, 0.40);
        headGroup.add(plate);

        // 3D Whiskers on Cheeks
        [-1, 1].forEach(side => {
          [-0.06, -0.09].forEach(wy => {
            const w = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 0.015), darkMat);
            w.position.set(side * 0.25, wy, 0.35);
            w.rotation.y = side * 0.45;
            headGroup.add(w);
          });
        });

        // 3D Anime Spiky Hair Clumps
        for (let i = 0; i < 11; i++) {
          const ang = (i / 11) * Math.PI * 2;
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.38, 8), hairMat);
          spike.position.set(Math.cos(ang) * 0.25, 0.34, Math.sin(ang) * 0.25);
          spike.rotation.x = Math.sin(ang) * 0.52;
          spike.rotation.z = -Math.cos(ang) * 0.52;
          headGroup.add(spike);
        }
        const crownSpike = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.38, 9), hairMat);
        crownSpike.position.set(0, 0.44, 0);
        headGroup.add(crownSpike);
      } else {
        // Luffy Spiky Black Hair Peeking Under the Straw Hat + Iconic Scar under Left Eye
        const blackHairMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2;
          const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 7), blackHairMat);
          tuft.position.set(Math.cos(ang) * 0.34, 0.12, Math.sin(ang) * 0.34);
          tuft.rotation.x = Math.PI - Math.sin(ang) * 0.4;
          tuft.rotation.z = Math.cos(ang) * 0.4;
          headGroup.add(tuft);
        }

        // Luffy's Iconic Straw Hat (Wide Brim + Dome + Ribbon Band)
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.055, 28), hairMat);
        brim.position.y = 0.22;
        headGroup.add(brim);

        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.41, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2), hairMat);
        dome.position.y = 0.22;
        headGroup.add(dome);

        const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.415, 0.415, 0.10, 24), accMat);
        ribbon.position.y = 0.27;
        headGroup.add(ribbon);
      }

      // Garis tepi hitam-ungu ala kartun anime supaya karakter menonjol dari papan
      if (Object.keys(allPlayers).length < 12) addToonOutline(root, 1.09);

      root.userData = { bodyWrap, leftLeg, rightLeg, leftArm, rightArm, headGroup };

      if (includeTag) {
        // Warna identitas (unik per nomor siswa) dipakai untuk label, cincin, dan panah supaya tiap siswa mudah dibedakan
        const idCol = new THREE.Color(idColor(cfg.num || 0));
        const tagSprite = createFloatingNameTag(cfg.name, cfg.score || 0, idColor(cfg.num || 0), cfg.num || 0);
        tagSprite.position.set(0, 2.05, 0);
        tagSprite.name = "floatingTag";
        root.add(tagSprite);

        // Cincin & alas bercahaya warna identitas di bawah kaki
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.52, 0.72, 36),
          new THREE.MeshBasicMaterial({ color: idCol, transparent: true, opacity: 0.95, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.04;
        const disc = new THREE.Mesh(
          new THREE.CircleGeometry(0.52, 36),
          new THREE.MeshBasicMaterial({ color: idCol, transparent: true, opacity: 0.30, side: THREE.DoubleSide })
        );
        disc.rotation.x = -Math.PI / 2;
        disc.position.y = 0.03;
        root.add(ring, disc);

        // Panah penanda melayang di atas nama
        const marker = new THREE.Mesh(
          new THREE.ConeGeometry(0.17, 0.34, 12),
          new THREE.MeshBasicMaterial({ color: idCol })
        );
        marker.rotation.x = Math.PI;
        marker.position.y = 2.65;
        root.add(marker);

        root.userData.ring = ring;
        root.userData.marker = marker;
        root.userData.markerBase = 2.65;

        // Karakter milik siswa ini sendiri (di HP-nya): cincin emas besar + tulisan "KAMU" yang selalu terlihat
        if (cfg.isMe) {
          const meRing = new THREE.Mesh(
            new THREE.RingGeometry(0.80, 0.98, 40),
            new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthTest: false })
          );
          meRing.rotation.x = -Math.PI / 2;
          meRing.position.y = 0.06;
          meRing.renderOrder = 9;
          root.add(meRing);
          const meCvs = document.createElement('canvas');
          meCvs.width = 256; meCvs.height = 96;
          const mc = meCvs.getContext('2d');
          mc.fillStyle = '#fbbf24';
          mc.strokeStyle = '#0f172a'; mc.lineWidth = 7;
          mc.beginPath(); mc.roundRect(8, 8, 240, 62, 28); mc.fill(); mc.stroke();
          mc.beginPath(); mc.moveTo(108, 70); mc.lineTo(128, 90); mc.lineTo(148, 70); mc.fill();
          mc.fillStyle = '#0f172a';
          mc.font = '900 40px "Fredoka", "Plus Jakarta Sans", sans-serif';
          mc.textAlign = 'center'; mc.textBaseline = 'middle';
          mc.fillText('KAMU', 128, 41);
          const meTag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(meCvs), depthTest: false }));
          meTag.scale.set(1.5, 0.56, 1);
          meTag.renderOrder = 11;
          meTag.name = 'meTag';
          root.add(meTag);
          root.userData.meRing = meRing;
          root.userData.meTag = meTag;
        }
      }
      return root;
    }

    // Live 3D Three.js Character Preview Renderer inside the Customizer Modal
    let previewScene, previewCam, previewRenderer, previewMesh;
    function initOrUpdateCharacter3DPreview(slotIndex = 0) {
      state.selectedPreviewSlot = slotIndex;
      const badge = document.getElementById('previewSlotBadge');
      if (badge) badge.innerText = `Siswa #${slotIndex + 1}`;

      const container = document.getElementById('charPreview3DContainer');
      if (!container) return;

      if (!previewRenderer) {
        previewScene = new THREE.Scene();
        previewCam = new THREE.PerspectiveCamera(36, 1, 0.1, 30);
        previewCam.position.set(0, 1.25, 3.4);
        previewCam.lookAt(0, 0.85, 0);

        previewRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        container.innerHTML = '';
        container.appendChild(previewRenderer.domElement);

        previewScene.add(new THREE.HemisphereLight(0xffffff, 0xfbcfe8, 1.0));
        const dLight = new THREE.DirectionalLight(0xfffbeb, 0.85);
        dLight.position.set(3, 5, 4);
        previewScene.add(dLight);

        const stage = new THREE.Mesh(
          new THREE.CylinderGeometry(0.75, 0.85, 0.14, 28),
          new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.3 })
        );
        stage.position.y = -0.07;
        previewScene.add(stage);
      }

      const w = container.clientWidth || 240;
      const h = container.clientHeight || 220;
      previewCam.aspect = w / h;
      previewCam.updateProjectionMatrix();
      previewRenderer.setSize(w, h);

      if (previewMesh) previewScene.remove(previewMesh);
      const draft = playerDrafts[slotIndex] || playerDrafts[0];
      previewMesh = buildChibiCharacterMesh(draft, false);
      previewScene.add(previewMesh);
    }

    function addToonOutline(root, thickness) {
      const outlineMat = new THREE.MeshBasicMaterial({ color: 0x1e1b4b, side: THREE.BackSide });
      const list = [];
      root.traverse(o => {
        if (o.isMesh && o.material && !o.material.isMeshBasicMaterial && !o.userData.noOutline) list.push(o);
      });
      list.forEach(o => {
        const ol = new THREE.Mesh(o.geometry, outlineMat);
        ol.position.copy(o.position);
        ol.rotation.copy(o.rotation);
        ol.scale.copy(o.scale).multiplyScalar(thickness);
        ol.userData.noOutline = true;
        o.parent.add(ol);
      });
    }

    // Label nama: lingkaran NOMOR berwarna unik di kiri + nama + poin. Tepi label juga memakai warna unik itu.
    function createFloatingNameTag(name, score, borderCol, num) {
      const cvs = document.createElement('canvas');
      cvs.width = 340;
      cvs.height = 80;
      const ctx = cvs.getContext('2d');
      const col = borderCol || '#fbbf24';

      ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
      ctx.strokeStyle = col;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(6, 6, 328, 68, 28);
      ctx.fill();
      ctx.stroke();

      // lingkaran nomor
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(46, 40, 28, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 ' + (String(num || '?').length > 2 ? 24 : 32) + 'px "Fredoka", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.strokeText(String(num || '?'), 46, 42);
      ctx.fillText(String(num || '?'), 46, 42);

      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(name).slice(0, 12), 205, 36);

      ctx.fillStyle = '#fde047';
      ctx.font = '800 21px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`★ ${score} Poin`, 205, 62);

      const tex = new THREE.CanvasTexture(cvs);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
      sprite.scale.set(2.6, 0.64, 1);
      sprite.userData.bw = 2.6; sprite.userData.bh = 0.64;
      sprite.renderOrder = 10;
      return sprite;
    }

    // Lencana nomor saja (kecil): dipakai saat satu petak sangat ramai supaya tetap bisa dibedakan
    function createIdBadgeSprite(num, col) {
      const cvs = document.createElement('canvas');
      cvs.width = 128; cvs.height = 128;
      const ctx = cvs.getContext('2d');
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(64, 64, 54, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 ' + (String(num || '?').length > 2 ? 52 : 70) + 'px "Fredoka", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.strokeText(String(num || '?'), 64, 68);
      ctx.fillText(String(num || '?'), 64, 68);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cvs), depthTest: false }));
      sp.scale.set(0.8, 0.8, 1);
      sp.userData.bw = 0.8; sp.userData.bh = 0.8;
      sp.renderOrder = 10;
      sp.name = 'idBadge';
      return sp;
    }

    // Ukuran & tinggi label/lencana/penanda menyesuaikan skala karakter (karakter kecil di petak ramai tetap terbaca)
    function applyTagScale(p, scaleOverride, crowdCount) {
      const m = p && p.mesh;
      if (!m) return;
      const sc = scaleOverride || m.scale.x || 1;
      const count = crowdCount != null ? crowdCount : (p._crowd || 1);
      p._crowd = count;
      const k = Math.min(2.4, Math.pow(1 / sc, 0.65));
      const crowded = count > 9 && !p.isMe && focusPid !== p.id;
      const tag = m.getObjectByName('floatingTag');
      let badge = m.getObjectByName('idBadge');
      if (!badge) { badge = createIdBadgeSprite(p.num, idColor(p.num)); m.add(badge); }
      let top = 1.7;
      if (tag) {
        const bw = tag.userData.bw || 2.6, bh = tag.userData.bh || 0.64;
        tag.scale.set(bw * k, bh * k, 1);
        tag.position.set(0, 1.72 + bh * k / 2, 0);
        tag.visible = !crowded;
        if (!crowded) top = tag.position.y + bh * k / 2;
      }
      badge.scale.set(0.8 * k, 0.8 * k, 1);
      badge.position.set(0, 1.72 + 0.4 * k, 0);
      badge.visible = crowded;
      if (crowded) top = badge.position.y + 0.4 * k;
      const ud = m.userData;
      if (ud.marker) {
        ud.marker.scale.setScalar(k);
        ud.markerBase = top + 0.2 * k + 0.08;
        ud.marker.visible = !p.isMe && count <= 6;
      }
      if (ud.meTag) {
        ud.meTag.scale.set(1.5 * k, 0.56 * k, 1);
        ud.meBase = top + 0.28 * k + 0.06;
        ud.meTag.position.set(0, ud.meBase, 0);
      }
    }

    function refreshCharacterTag(p) {
      if (!p || !p.mesh) return;
      const old = p.mesh.getObjectByName("floatingTag");
      if (old) p.mesh.remove(old);
      const next = createFloatingNameTag(p.name, p.score, idColor(p.num), p.num);
      next.position.set(0, 2.05, 0);
      next.name = "floatingTag";
      p.mesh.add(next);
      // lencana nomor ikut diperbarui (nomor bisa baru diterima dari guru)
      const oldB = p.mesh.getObjectByName('idBadge');
      if (oldB) p.mesh.remove(oldB);
      applyTagScale(p);
    }

    // Sub-Grid Slotting so up to 40+ 3D characters fit inside 1 tile neatly
    function layoutCharactersInTiles() {
      const byTile = {};
      Object.values(allPlayers).forEach(p => {
        const t = p.tile || 1;
        if (!byTile[t]) byTile[t] = [];
        byTile[t].push(p);
      });

      Object.keys(byTile).forEach(k => {
        const tileNum = parseInt(k);
        const list = byTile[tileNum];
        const center = tilePositions[tileNum] || new THREE.Vector3(0, 0.18, 0);
        const count = list.length;

        const cols = Math.ceil(Math.sqrt(count));
        const usable = TILE_WIDTH * 0.82;
        const step = cols > 1 ? (usable / cols) : 0;

        let scale = 1.0;
        if (count === 2) scale = 0.78;
        else if (count <= 4) scale = 0.66;
        else if (count <= 9) scale = 0.46;
        else if (count <= 16) scale = 0.34;
        else if (count <= 25) scale = 0.27;
        else scale = 0.21;

        list.forEach((p, idx) => {
          if (!p.mesh || p.isMoving) return;
          p.mesh.scale.setScalar(scale);
          applyTagScale(p, scale, count);
          if (count === 1) {
            p.mesh.position.set(center.x, center.y, center.z);
          } else {
            const r = Math.floor(idx / cols);
            const c = idx % cols;
            const ox = (c - (cols - 1) / 2) * step;
            const oz = (r - (cols - 1) / 2) * step;
            p.mesh.position.set(center.x + ox, center.y - oz * Math.tan(BOARD_TILT), center.z + oz);
          }
        });
      });

      const botLbl = document.getElementById('botCountLabel');
      if (botLbl) botLbl.innerText = Object.keys(allPlayers).length;
    }

    function spawnOrUpdateCharacter(id, data) {
      if (allPlayers[id] && allPlayers[id].mesh) {
        scene.remove(allPlayers[id].mesh);
      }
      // Nomor identitas: guru yang memberi nomor urut ke siswa (tidak dipakai ulang); HP siswa menerimanya dari guru
      let num = parseInt(data.num, 10) || (allPlayers[id] && allPlayers[id].num) || 0;
      if (String(id).startsWith('stu_')) {
        if (!num && net.role === 'host') num = ++numSeq;
        if (net.role === 'host' && num > numSeq) numSeq = num;
      }
      const p = {
        id,
        num,
        isMe: !!(IS_STUDENT && myPlayerId && id === myPlayerId),
        name: data.name || 'Siswa',
        theme: data.theme || 'naruto',
        outfit: data.outfit || '#f97316',
        hair: data.hair || '#facc15',
        acc: data.acc || '#ef4444',
        tile: data.tile || 1,
        prevTile: data.prevTile || 1,
        score: data.score || 0,
        correct: data.correct || 0,
        wrong: data.wrong || 0,
        lastRoll: data.lastRoll || null,
        isRolling: false,
        isMoving: false,
        quiz: null,
        feedback: null,
        mesh: null
      };
      const mesh = buildChibiCharacterMesh(p, true);
      scene.add(mesh);
      p.mesh = mesh;
      allPlayers[id] = p;
      layoutCharactersInTiles();
      return p;
    }

