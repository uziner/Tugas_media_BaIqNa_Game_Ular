    /* -------------------------------------------------------------------------
       B. BOARD CONSTANTS: 100 TILES, LADDERS, SNAKES & QUIZ BANK
       ------------------------------------------------------------------------- */
    const GRID_COUNT = 10; // 10x10 = 100 tiles
    const TILE_WIDTH = 2.35;
    const TILE_GAP = 0.12;
    const STEP_DIST = TILE_WIDTH + TILE_GAP;
    // Papan dimiringkan naik ke belakang (seperti panggung) supaya angka di petak jelas DAN karakter terlihat dari samping
    // Papan berupa KOTAK-KOTAK BERTUMPUK PER BARIS: baris depan (1-10) rata, baris kedua lebih tinggi satu tingkat, dst.
    // Dilihat dari depan, semua nomor petak tetap jelas terbaca.
    const BOARD_TILT = 0;   // permukaan tiap kotak datar; kemiringan datang dari tumpukan kotak
    const BOARD_LIFT = 0;
    const ROW_STEP = 0.85;  // kenaikan tinggi tiap baris (10 petak)
    const BASE_TOP = 0.9;   // tinggi permukaan baris pertama (rata)
    function tileTopY(n) { return BASE_TOP + Math.floor((n - 1) / GRID_COUNT) * ROW_STEP; }
    const MAX_TOP_Y = BASE_TOP + (GRID_COUNT - 1) * ROW_STEP;
    const tileGridTop = [];     // [baris][kolom] -> tinggi permukaan kotak
    const LADDER_PATHS = {};    // petak bawah tangga -> kurva jalur karakter
    const SNAKE_PATHS = {};     // petak kepala ular -> kurva jalur karakter

    const LADDERS = {
      4: 25,
      13: 46,
      33: 49,
      42: 63,
      50: 69,
      62: 81,
      74: 92
    };

    const SNAKES = {
      27: 5,
      40: 3,
      43: 18,
      54: 31,
      66: 45,
      76: 58,
      89: 53,
      98: 41
    };

    function isQuizTile(n) {
      if (n <= 1 || n >= 100) return false;
      if (LADDERS[n] || SNAKES[n]) return false;
      return (n % 2 === 0 || n % 3 === 0 || n % 5 === 0);
    }


    function escapeHtml(s) {
      return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function shuffleArr(a) {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }

    // Format: [pertanyaan, jawaban benar, salah 1, salah 2, salah 3] -> urutan pilihan diacak otomatis
    const RAW_SISTEM_KOMPUTER = [
      // --- Perangkat keras & dasar ---
      ["Perangkat keras komputer disebut juga...", "Hardware", "Software", "Brainware", "Internet"],
      ["Perangkat keras komputer dapat dilihat dan...", "Disentuh", "Dimakan", "Dicium", "Dilipat jadi kertas"],
      ["Contoh perangkat keras komputer adalah...", "Mouse", "Windows", "Microsoft Word", "Antivirus"],
      ["Program atau aplikasi di komputer disebut...", "Software", "Hardware", "Kabel", "Printer"],
      ["Orang yang menggunakan komputer disebut...", "Brainware", "Hardware", "Software", "Monitor"],
      ["Tiga unsur sistem komputer adalah hardware, software, dan...", "Brainware", "Internet", "Printer", "Monitor"],
      ["Windows termasuk perangkat...", "Lunak (software)", "Keras (hardware)", "Masukan", "Keluaran"],
      ["Monitor termasuk perangkat...", "Keras (hardware)", "Lunak (software)", "Aplikasi", "Game"],
      ["Casing komputer berfungsi sebagai...", "Pelindung komponen di dalamnya", "Penyimpan lagu", "Pencetak kertas", "Pengeras suara"],

      // --- Masukan (input) ---
      ["Perangkat masukan disebut juga...", "Input device", "Output device", "Storage", "Software"],
      ["Alat untuk mengetik huruf dan angka adalah...", "Keyboard", "Mouse", "Monitor", "Speaker"],
      ["Alat untuk menggerakkan kursor (panah) di layar adalah...", "Mouse", "Keyboard", "Printer", "Scanner"],
      ["Berikut ini yang termasuk perangkat masukan adalah...", "Keyboard", "Monitor", "Printer", "Speaker"],
      ["Mikrofon digunakan untuk memasukkan...", "Suara", "Gambar", "Kertas", "Listrik"],
      ["Webcam digunakan untuk memasukkan...", "Gambar atau video", "Kertas", "Listrik", "Tulisan cetak"],
      ["Alat untuk memindai gambar atau dokumen ke komputer adalah...", "Scanner", "Printer", "Monitor", "Speaker"],
      ["Pengganti mouse pada laptop disebut...", "Touchpad", "Joystick", "Webcam", "Scanner"],
      ["Joystick biasanya digunakan untuk...", "Bermain game", "Mencetak", "Menyimpan data", "Mengeluarkan suara"],
      ["Berikut ini yang BUKAN perangkat masukan adalah...", "Printer", "Keyboard", "Mouse", "Mikrofon"],

      // --- Pemrosesan ---
      ["Bagian komputer yang bertugas mengolah data disebut...", "Prosesor (CPU)", "Monitor", "Mouse", "Speaker"],
      ["CPU adalah singkatan dari...", "Central Processing Unit", "Computer Personal Unit", "Central Program Unit", "Control Power Unit"],
      ["Bagian komputer yang sering disebut 'otak' komputer adalah...", "CPU", "Keyboard", "Printer", "Kabel"],
      ["Memori sementara yang datanya hilang saat komputer mati adalah...", "RAM", "Hard disk", "Flashdisk", "CD"],
      ["Papan sirkuit utama tempat komponen komputer terpasang adalah...", "Motherboard", "Mouse", "Monitor", "Kabel"],
      ["Proses mengolah data di dalam komputer disebut...", "Pemrosesan", "Pencetakan", "Pengetikan", "Pemindaian"],
      ["Urutan kerja komputer yang benar adalah...", "Masukan → Pemrosesan → Keluaran", "Keluaran → Masukan → Pemrosesan", "Pemrosesan → Keluaran → Masukan", "Keluaran → Pemrosesan → Masukan"],
      ["Kipas (fan) di dalam casing komputer berfungsi untuk...", "Mendinginkan komputer", "Memutar lagu", "Mencetak", "Menyimpan file"],

      // --- Keluaran (output) ---
      ["Perangkat keluaran disebut juga...", "Output device", "Input device", "Storage", "Software"],
      ["Alat yang menampilkan gambar dan tulisan di layar adalah...", "Monitor", "Keyboard", "Mouse", "Scanner"],
      ["Alat untuk mencetak dokumen ke kertas adalah...", "Printer", "Scanner", "Speaker", "Webcam"],
      ["Alat untuk mengeluarkan suara dari komputer adalah...", "Speaker", "Mikrofon", "Keyboard", "Mouse"],
      ["Berikut ini yang termasuk perangkat keluaran adalah...", "Printer", "Keyboard", "Mouse", "Scanner"],
      ["Proyektor digunakan untuk menampilkan layar komputer ke...", "Dinding atau layar putih", "Dalam kulkas", "Kabel listrik", "Dalam flashdisk"],
      ["Headphone dan earphone mengeluarkan...", "Suara", "Gambar", "Kertas", "Listrik"],
      ["Hasil pengolahan komputer yang ditampilkan atau dicetak disebut...", "Keluaran (output)", "Masukan (input)", "Virus", "Port"],

      // --- Penyimpanan ---
      ["Perangkat penyimpanan berfungsi untuk...", "Menyimpan data", "Mencetak kertas", "Mengeluarkan suara", "Menggerakkan kursor"],
      ["Tempat menyimpan data secara tetap di dalam komputer adalah...", "Hard disk", "RAM", "Monitor", "Speaker"],
      ["Berikut ini yang termasuk perangkat penyimpanan adalah...", "Flashdisk", "Mouse", "Monitor", "Speaker"],
      ["Kartu memori (memory card) pada kamera dan HP termasuk perangkat...", "Penyimpanan", "Masukan", "Keluaran", "Pemrosesan"],
      ["Lubang untuk mencolokkan flashdisk ke komputer disebut port...", "USB", "Antena", "Baterai", "Layar"],
      ["Satuan untuk mengukur ukuran data atau penyimpanan adalah...", "Byte", "Meter", "Liter", "Kilogram"],
      ["Satuan yang lebih besar dari Megabyte (MB) adalah...", "Gigabyte (GB)", "Kilobyte (KB)", "Byte", "Bit"],
      ["Data yang tersimpan di hard disk ... saat komputer dimatikan.", "Tetap ada", "Langsung hilang", "Berubah jadi virus", "Berubah jadi suara"],

      // --- Lainnya ---
      ["Bagian yang mengalirkan listrik ke komponen komputer adalah...", "Power Supply", "Keyboard", "Mouse", "Speaker"],
      ["Tempat mencolokkan kabel atau flashdisk pada komputer disebut...", "Port", "Ikon", "Folder", "Layar"],
      ["Komputer yang bisa dibawa-bawa dan dilipat disebut...", "Laptop", "PC desktop", "Monitor", "Printer"],
      ["Komputer yang biasa diletakkan di atas meja disebut...", "PC desktop", "Laptop", "Flashdisk", "Speaker"],
      ["Cara yang benar untuk mematikan komputer adalah...", "Memilih menu Shutdown", "Mencabut kabel listrik", "Memukul monitor", "Menekan keyboard keras"],
      ["Sebaiknya kita tidak makan dan minum dekat komputer karena...", "Bisa tumpah dan merusak komputer", "Komputer jadi lebih cepat", "Layar jadi lebih terang", "Tidak ada pengaruh apa pun"],
      ["Layar yang bisa dioperasikan dengan sentuhan jari disebut...", "Touchscreen", "Keyboard", "Speaker", "Flashdisk"]
    ];

    let QUIZ_QUESTIONS = RAW_SISTEM_KOMPUTER.map(r => {
      const opts = shuffleArr([r[1], r[2], r[3], r[4]]);
      return { q: r[0], opts, ans: opts.indexOf(r[1]) };
    });

    const DEFAULT_QUIZ_QUESTIONS = JSON.parse(JSON.stringify(QUIZ_QUESTIONS));
    const QUIZ_STORE_KEY = 'ut3d_bank_soal_v1';
    function saveQuestions() {
      try { localStorage.setItem(QUIZ_STORE_KEY, JSON.stringify(QUIZ_QUESTIONS)); } catch (e) {}
    }
    function loadSavedQuestions() {
      if (typeof IS_STUDENT !== 'undefined' && IS_STUDENT) return;
      try {
        const raw = localStorage.getItem(QUIZ_STORE_KEY);
        if (!raw) return;
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length >= 2 && arr.every(x => x && typeof x.q === 'string' && Array.isArray(x.opts) && x.opts.length === 4 && x.ans >= 0 && x.ans <= 3)) {
          QUIZ_QUESTIONS = arr;
        }
      } catch (e) {}
    }

    // Tarik soal acak tanpa berulang sampai semua soal habis, lalu diacak ulang
    let quizDeck = [];
    function drawQuestion() {
      if (!QUIZ_QUESTIONS.length) return null;
      if (!quizDeck.length) quizDeck = shuffleArr([...QUIZ_QUESTIONS]);
      const src = quizDeck.pop();
      const correct = src.opts[src.ans];
      const opts = shuffleArr([...src.opts]);
      return { q: src.q, opts, ans: opts.indexOf(correct) };
    }

