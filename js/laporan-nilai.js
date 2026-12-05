    /* =========================================================================
       LAPORAN NILAI SISWA → MS WORD (.docx)
       Dibuat langsung di browser (tanpa library & tanpa internet): berkas .docx
       = paket ZIP berisi XML Word. Memuat mapel, tanggal, materi, daftar nilai.
       ========================================================================= */
    const RP_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const RP_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    function rpIsoHariIni() {
      const d = new Date(), z = n => String(n).padStart(2, '0');
      return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
    }
    function rpTanggalPanjang(iso) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
      const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date();
      return RP_HARI[d.getDay()] + ', ' + d.getDate() + ' ' + RP_BULAN[d.getMonth()] + ' ' + d.getFullYear();
    }
    function rpNilai(r) {                       // Nilai = persentase jawaban benar (0-100); belum menjawab = null
      const t = (r.correct || 0) + (r.wrong || 0);
      return t > 0 ? Math.round((r.correct || 0) * 100 / t) : null;
    }
    function rpSortRows(rows, mode) {
      const a = rows.slice();
      if (mode === 'nama') a.sort((x, y) => String(x.name).localeCompare(String(y.name), 'id', { sensitivity: 'base' }));
      else if (mode === 'nilai') a.sort((x, y) => ((rpNilai(y) ?? -1) - (rpNilai(x) ?? -1)) || ((y.score || 0) - (x.score || 0)));
      else a.sort((x, y) => x.rank - y.rank);
      return a;
    }
    function rpPosisi(r) { return r.finished ? 'Sampai Petak 100' : 'Petak ' + r.tile; }

    /* ---------- ZIP sederhana (tanpa kompresi) ---------- */
    const RP_CRC = (() => {
      const t = new Uint32Array(256);
      for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; }
      return t;
    })();
    function rpCrc32(buf) {
      let c = 0xFFFFFFFF;
      for (let i = 0; i < buf.length; i++) c = RP_CRC[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
      return (c ^ 0xFFFFFFFF) >>> 0;
    }
    function rpMakeZip(files) {
      const enc = new TextEncoder();
      const parts = [], central = [];
      let offset = 0;
      const now = new Date();
      const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
      const dosDate = (Math.max(0, now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
      files.forEach(f => {
        const name = enc.encode(f.name), data = f.data, crc = rpCrc32(data);
        const lh = new DataView(new ArrayBuffer(30));
        lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
        lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true); lh.setUint32(14, crc, true);
        lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
        parts.push(new Uint8Array(lh.buffer), name, data);
        const ch = new DataView(new ArrayBuffer(46));
        ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
        ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true);
        ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
        ch.setUint16(30, 0, true); ch.setUint16(32, 0, true); ch.setUint16(34, 0, true); ch.setUint16(36, 0, true); ch.setUint32(38, 0, true); ch.setUint32(42, offset, true);
        central.push(new Uint8Array(ch.buffer), name);
        offset += 30 + name.length + data.length;
      });
      let cdSize = 0;
      central.forEach(c => { cdSize += c.length; });
      const end = new DataView(new ArrayBuffer(22));
      end.setUint32(0, 0x06054b50, true); end.setUint16(4, 0, true); end.setUint16(6, 0, true);
      end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
      end.setUint32(12, cdSize, true); end.setUint32(16, offset, true); end.setUint16(20, 0, true);
      const all = parts.concat(central, [new Uint8Array(end.buffer)]);
      const total = all.reduce((s, a) => s + a.length, 0);
      const out = new Uint8Array(total);
      let p = 0;
      all.forEach(a => { out.set(a, p); p += a.length; });
      return out;
    }

    /* ---------- Pembangun XML Word ---------- */
    function rpX(s) {
      return String(s == null ? '' : s)
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function rpRun(t, o) {
      o = o || {};
      return '<w:r><w:rPr>' + (o.b ? '<w:b/>' : '') + (o.i ? '<w:i/>' : '') +
        (o.color ? '<w:color w:val="' + o.color + '"/>' : '') +
        (o.sz ? '<w:sz w:val="' + o.sz + '"/><w:szCs w:val="' + o.sz + '"/>' : '') +
        '</w:rPr><w:t xml:space="preserve">' + rpX(t) + '</w:t></w:r>';
    }
    function rpPara(runs, o) {
      o = o || {};
      return '<w:p><w:pPr>' + (o.keepNext ? '<w:keepNext/>' : '') +
        '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after == null ? 80 : o.after) + '"/>' +
        (o.jc ? '<w:jc w:val="' + o.jc + '"/>' : '') + '</w:pPr>' + runs + '</w:p>';
    }
    function rpCell(text, w, o) {
      o = o || {};
      return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' +
        (o.fill ? '<w:shd w:val="clear" w:color="auto" w:fill="' + o.fill + '"/>' : '') +
        '<w:vAlign w:val="center"/></w:tcPr>' +
        rpPara(rpRun(text, { b: o.b, sz: o.sz || 20, color: o.color }), { jc: o.jc || 'left', after: 0, before: 0 }) + '</w:tc>';
    }
    function rpBorders(color, sz) {
      const e = n => '<w:' + n + ' w:val="single" w:sz="' + sz + '" w:space="0" w:color="' + color + '"/>';
      return '<w:tblBorders>' + e('top') + e('left') + e('bottom') + e('right') + e('insideH') + e('insideV') + '</w:tblBorders>';
    }
    function rpTable(cols, rowsXml, borders) {
      const total = cols.reduce((s, c) => s + c, 0);
      return '<w:tbl><w:tblPr><w:tblW w:w="' + total + '" w:type="dxa"/>' + (borders ? rpBorders('808080', 4) : '') +
        '<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="50" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="50" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tblCellMar></w:tblPr>' +
        '<w:tblGrid>' + cols.map(c => '<w:gridCol w:w="' + c + '"/>').join('') + '</w:tblGrid>' + rowsXml + '</w:tbl>';
    }

    /* meta: {mapel, materi, kelas, sekolah, guru, tanggalIso, urut, sertakanSoal}; rows: [{name, correct, wrong, score, tile, finished, rank}] */
    function rpBuildDocx(meta, rowsIn, questions) {
      const rows = rpSortRows(rowsIn, meta.urut || 'nama');
      const tgl = rpTanggalPanjang(meta.tanggalIso);
      const body = [];

      // Kop
      if (meta.sekolah) body.push(rpPara(rpRun(String(meta.sekolah).toUpperCase(), { b: true, sz: 26 }), { jc: 'center', after: 40 }));
      body.push(rpPara(rpRun('LAPORAN NILAI SISWA', { b: true, sz: 32, color: '1F3864' }), { jc: 'center', after: 40 }));
      body.push(rpPara(rpRun('Permainan Edukasi Ular Tangga 3D', { i: true, sz: 20, color: '595959' }), { jc: 'center', after: 200 }));

      // Identitas
      const info = [['Mata Pelajaran', meta.mapel], ['Materi / Topik', meta.materi]];
      if (meta.kelas) info.push(['Kelas', meta.kelas]);
      info.push(['Hari, Tanggal', tgl]);
      if (meta.guru) info.push(['Guru', meta.guru]);
      const infoRows = info.map(r => '<w:tr>' + rpCell(r[0], 2300, { b: true, sz: 22 }) + rpCell(':  ' + (r[1] || '-'), 7338, { sz: 22 }) + '</w:tr>').join('');
      body.push(rpTable([2300, 7338], infoRows, false));
      body.push(rpPara('', { after: 120 }));

      // Daftar nilai
      body.push(rpPara(rpRun('Daftar Nilai Siswa', { b: true, sz: 24 }), { after: 80, keepNext: true }));
      const cols = [500, 2700, 800, 800, 900, 900, 1100, 1938];
      const head = ['No', 'Nama Siswa', 'Benar', 'Salah', 'Nilai', 'Poin', 'Peringkat', 'Posisi Akhir'];
      const headJc = ['center', 'left', 'center', 'center', 'center', 'center', 'center', 'center'];
      let trs = '<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>' +
        head.map((h, i) => rpCell(h, cols[i], { b: true, fill: 'D9E2F3', jc: headJc[i] })).join('') + '</w:tr>';
      if (!rows.length) {
        trs += '<w:tr>' + rpCell('Belum ada data siswa.', cols.reduce((s, c) => s + c, 0), { jc: 'center', color: '7F7F7F' }) + '</w:tr>';
        trs = trs.replace('<w:tcPr><w:tcW w:w="9638" w:type="dxa"/>', '<w:tcPr><w:tcW w:w="9638" w:type="dxa"/><w:gridSpan w:val="8"/>');
      }
      rows.forEach((r, i) => {
        const nl = rpNilai(r);
        const fill = i % 2 ? 'F2F2F2' : null;
        const vals = [String(i + 1), r.name, String(r.correct || 0), String(r.wrong || 0), nl == null ? '-' : String(nl), String(r.score || 0), String(r.rank), rpPosisi(r)];
        trs += '<w:tr><w:trPr><w:cantSplit/></w:trPr>' +
          vals.map((v, j) => rpCell(v, cols[j], { jc: headJc[j], fill, b: j === 4 })).join('') + '</w:tr>';
      });
      body.push(rpTable(cols, trs, true));

      // Ringkasan
      const nils = rowsIn.map(rpNilai).filter(v => v != null);
      const avg = nils.length ? Math.round(nils.reduce((s, v) => s + v, 0) / nils.length) : null;
      const juara = rowsIn.filter(r => r.finished).sort((a, b) => a.rank - b.rank)[0];
      body.push(rpPara('', { after: 100 }));
      body.push(rpPara(rpRun('Ringkasan', { b: true, sz: 24 }), { after: 60, keepNext: true }));
      const sum = [
        ['Jumlah siswa', String(rowsIn.length)],
        ['Rata-rata nilai', avg == null ? '-' : String(avg)],
        ['Nilai tertinggi', nils.length ? String(Math.max.apply(null, nils)) : '-'],
        ['Nilai terendah', nils.length ? String(Math.min.apply(null, nils)) : '-'],
        ['Juara 1 (sampai Petak 100)', juara ? juara.name : '-']
      ];
      body.push(rpTable([3600, 6038], sum.map(r => '<w:tr>' + rpCell(r[0], 3600, { sz: 21 }) + rpCell(':  ' + r[1], 6038, { sz: 21, b: true }) + '</w:tr>').join(''), false));
      body.push(rpPara(rpRun('Keterangan: Nilai = persentase jawaban benar (Benar ÷ jumlah soal yang dijawab × 100). Poin = skor permainan (+100 jawaban benar, −50 jawaban salah). Peringkat berdasarkan posisi di papan.', { i: true, sz: 18, color: '595959' }), { before: 120, after: 200 }));

      // Tanda tangan
      body.push(rpPara(rpRun('Guru Mata Pelajaran,', { sz: 22 }), { jc: 'right', after: 700, keepNext: true }));
      body.push(rpPara(rpRun(meta.guru ? meta.guru : '(................................)', { b: !!meta.guru, sz: 22 }), { jc: 'right', after: 0 }));

      // Lampiran soal (opsional)
      if (meta.sertakanSoal && questions && questions.length) {
        body.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
        body.push(rpPara(rpRun('Lampiran: Daftar Soal & Kunci Jawaban', { b: true, sz: 26, color: '1F3864' }), { after: 40 }));
        body.push(rpPara(rpRun('Materi: ' + (meta.materi || '-') + ' • ' + questions.length + ' soal', { i: true, sz: 20, color: '595959' }), { after: 160 }));
        const L = ['A', 'B', 'C', 'D'];
        questions.forEach((q, i) => {
          body.push(rpPara(rpRun((i + 1) + '. ' + q.q, { b: true, sz: 21 }), { after: 20, before: 60, keepNext: true }));
          (q.opts || []).forEach((o, k) => {
            const ok = k === q.ans;
            body.push(rpPara(rpRun('    ' + L[k] + '. ' + o + (ok ? '   ✔ (kunci)' : ''), { b: ok, sz: 20, color: ok ? '2E7D32' : null }), { after: 0 }));
          });
        });
      }

      const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
      const sect = '<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>';
      const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + NS + '><w:body>' + body.join('') + sect + '</w:body></w:document>';
      const footerXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ' + NS + '><w:p><w:pPr><w:jc w:val="center"/></w:pPr>' +
        rpRun('Laporan Nilai Siswa • ' + (meta.mapel || '') + ' • ' + tgl + ' • Halaman ', { sz: 17, color: '7F7F7F' }) +
        '<w:fldSimple w:instr=" PAGE "><w:r><w:rPr><w:sz w:val="17"/><w:color w:val="7F7F7F"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>';
      const stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="259" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>';
      const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>';
      const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
      const docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>';
      const enc = new TextEncoder();
      return rpMakeZip([
        { name: '[Content_Types].xml', data: enc.encode(contentTypes) },
        { name: '_rels/.rels', data: enc.encode(rootRels) },
        { name: 'word/document.xml', data: enc.encode(documentXml) },
        { name: 'word/_rels/document.xml.rels', data: enc.encode(docRels) },
        { name: 'word/styles.xml', data: enc.encode(stylesXml) },
        { name: 'word/footer1.xml', data: enc.encode(footerXml) }
      ]);
    }

    /* ---------- Jendela "Laporan Nilai" (layar guru) ---------- */
    const RP_META_KEY = 'ut3d_laporan_meta';
    const RP_SNAP_KEY = 'ut3d_hasil_terakhir';
    let rpSnapshot = null;   // hasil akhir permainan terakhir (disimpan saat juara diumumkan) agar tetap bisa diunduh setelah "Main Lagi"
    try { const s = JSON.parse(localStorage.getItem(RP_SNAP_KEY) || 'null'); if (s && Array.isArray(s.rows)) rpSnapshot = s; } catch (e) {}

    function rpBankSig() { return QUIZ_QUESTIONS.length + '|' + String((QUIZ_QUESTIONS[0] && QUIZ_QUESTIONS[0].q) || '').slice(0, 40); }
    function rpLiveRows() {
      return raceRankList().filter(p => !String(p.id).startsWith('bot_')).map((p, i) => ({
        name: p.name, correct: p.correct || 0, wrong: p.wrong || 0, score: p.score || 0,
        tile: p.tile || 1, finished: !!p.finished, rank: i + 1
      }));
    }
    function rpSaveSnapshot(list) {
      try {
        const rows = list.filter(p => !String(p.id).startsWith('bot_')).map((p, i) => ({
          name: p.name, correct: p.correct || 0, wrong: p.wrong || 0, score: p.score || 0,
          tile: p.tile || 1, finished: !!p.finished, rank: i + 1
        }));
        if (!rows.length) return;
        rpSnapshot = { at: Date.now(), rows, sig: rpBankSig() };
        localStorage.setItem(RP_SNAP_KEY, JSON.stringify(rpSnapshot));
      } catch (e) {}
    }
    function rpCurrentRows() {
      const src = document.getElementById('rpSumber');
      if (src && src.value === 'terakhir' && rpSnapshot) return rpSnapshot.rows;
      return rpLiveRows();
    }
    function rpReadMeta() {
      const v = id => (document.getElementById(id).value || '').trim();
      return {
        mapel: v('rpMapel'), materi: v('rpMateri'), kelas: v('rpKelas'), sekolah: v('rpSekolah'), guru: v('rpGuru'),
        tanggalIso: v('rpTanggal') || rpIsoHariIni(), urut: v('rpUrut'),
        sertakanSoal: document.getElementById('rpSoal').checked
      };
    }
    function rpRefreshPreview() {
      const rows = rpSortRows(rpCurrentRows(), document.getElementById('rpUrut').value);
      const box = document.getElementById('rpPreview');
      const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      if (!rows.length) {
        box.innerHTML = '<div class="p-3 text-center text-[11px] text-amber-300 font-bold">Belum ada siswa/skor. Laporan tetap bisa diunduh, tetapi tabel nilai akan kosong.</div>';
        return;
      }
      box.innerHTML = '<table class="w-full text-[11px]"><thead class="text-slate-400"><tr><th class="text-left py-1 pr-1">Nama</th><th class="px-1">Benar</th><th class="px-1">Salah</th><th class="px-1">Nilai</th><th class="px-1">Poin</th></tr></thead><tbody>' +
        rows.map(r => { const n = rpNilai(r); return '<tr class="border-t border-slate-800"><td class="py-1 pr-1 font-bold text-slate-100 truncate max-w-[9rem]">' + esc(r.name) + '</td><td class="text-center text-emerald-300">' + r.correct + '</td><td class="text-center text-rose-300">' + r.wrong + '</td><td class="text-center font-black text-amber-300">' + (n == null ? '-' : n) + '</td><td class="text-center text-slate-300">' + r.score + '</td></tr>'; }).join('') +
        '</tbody></table>';
    }
    function rpOpen() {
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem(RP_META_KEY) || '{}') || {}; } catch (e) {}
      const aiSel = document.getElementById('aiMapel'), aiCus = document.getElementById('aiMapelCustom'), aiTop = document.getElementById('aiTopik');
      const aiMapel = aiSel ? (aiSel.value === '__custom' ? (aiCus && aiCus.value.trim()) : aiSel.value) : '';
      const isDefaultBank = JSON.stringify(QUIZ_QUESTIONS) === JSON.stringify(DEFAULT_QUIZ_QUESTIONS);
      const materiSaved = (saved.sig === rpBankSig()) ? saved.materi : '';
      const set = (id, v) => { document.getElementById(id).value = v || ''; };
      set('rpMapel', saved.mapel || aiMapel || 'Informatika');
      set('rpMateri', materiSaved || (aiTop && aiTop.value.trim()) || (isDefaultBank ? 'Sistem Komputer' : ''));
      set('rpKelas', saved.kelas); set('rpSekolah', saved.sekolah); set('rpGuru', saved.guru);
      set('rpTanggal', rpIsoHariIni());
      set('rpUrut', saved.urut || 'nama');
      document.getElementById('rpSoal').checked = false;
      // Sumber data: bila permainan sudah di-reset (Main Lagi) tetapi ada hasil terakhir, pakai hasil terakhir
      const live = rpLiveRows();
      const liveEmpty = !live.length || live.every(r => !r.score && !r.correct && !r.wrong && r.tile <= 1);
      const wrap = document.getElementById('rpSumberWrap'), src = document.getElementById('rpSumber');
      if (rpSnapshot && rpSnapshot.rows && rpSnapshot.rows.length) {
        wrap.classList.remove('hidden');
        const jam = new Date(rpSnapshot.at);
        src.options[1].textContent = 'Hasil akhir permainan terakhir (' + jam.getHours() + ':' + String(jam.getMinutes()).padStart(2, '0') + ')';
        src.value = liveEmpty ? 'terakhir' : 'sekarang';
      } else { wrap.classList.add('hidden'); src.value = 'sekarang'; }
      document.getElementById('rpStatus').textContent = '';
      document.getElementById('reportModal').classList.remove('hidden');
      rpRefreshPreview();
    }
    function rpDownload() {
      const meta = rpReadMeta();
      const st = document.getElementById('rpStatus');
      if (!meta.mapel) { st.textContent = '⚠ Isi nama mata pelajaran dulu.'; st.className = 'text-[11px] font-bold text-amber-300'; document.getElementById('rpMapel').focus(); return; }
      if (!meta.materi) { st.textContent = '⚠ Isi materi / topik dulu.'; st.className = 'text-[11px] font-bold text-amber-300'; document.getElementById('rpMateri').focus(); return; }
      try {
        localStorage.setItem(RP_META_KEY, JSON.stringify({ mapel: meta.mapel, materi: meta.materi, kelas: meta.kelas, sekolah: meta.sekolah, guru: meta.guru, urut: meta.urut, sig: rpBankSig() }));
      } catch (e) {}
      try {
        const bytes = rpBuildDocx(meta, rpCurrentRows(), QUIZ_QUESTIONS);
        const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
        const safe = s => String(s).replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30) || 'Mapel';
        const fname = 'Laporan_Nilai_' + safe(meta.mapel) + '_' + meta.tanggalIso + '.docx';
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = fname;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 15000);
        st.textContent = '✓ Laporan diunduh: ' + fname; st.className = 'text-[11px] font-bold text-emerald-300';
      } catch (e) {
        console.error(e);
        st.textContent = '⚠ Gagal membuat berkas Word: ' + e.message; st.className = 'text-[11px] font-bold text-rose-300';
      }
    }
    (function setupReportUI() {
      const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
      ['btnOpenReportModal', 'btnLobbyReport', 'btnReportVictory'].forEach(id => on(id, rpOpen));
      on('rpClose', () => document.getElementById('reportModal').classList.add('hidden'));
      on('rpDownload', rpDownload);
      ['rpUrut', 'rpSumber'].forEach(id => { const el = document.getElementById(id); if (el) el.addEventListener('change', rpRefreshPreview); });
    })();

