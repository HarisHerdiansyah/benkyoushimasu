import type { ChapterDefinition, UnitDefinition } from "../types";

export const VOCAB_CHAPTERS: readonly ChapterDefinition[] = [
  {
    id: "vocab-ch0a",
    materialId: "vocabulary",
    order: 1,
    title: "Kosakata Dasar Hiragana I",
    description:
      "Kosakata pembuka yang langsung terbuka per unit Hiragana Gojūon (baris Vokal hingga baris N).",
    unitIds: ["vocab-u01", "vocab-h02", "vocab-h03", "vocab-h04", "vocab-h05"],
  },
  {
    id: "vocab-ch0b",
    materialId: "vocabulary",
    order: 2,
    title: "Kosakata Dasar Hiragana II",
    description:
      "Lanjutan kosakata bertahap dari baris H hingga baris R sebelum menyelesaikan seluruh Gojūon.",
    unitIds: ["vocab-h06", "vocab-h07", "vocab-h08", "vocab-h09"],
  },
  {
    id: "vocab-ch0c",
    materialId: "vocabulary",
    order: 3,
    title: "Kosakata Dasar Katakana",
    description:
      "Kata serapan sehari-hari Katakana yang terbuka bertahap sejak Unit 3 Katakana tanpa menunggu sokuon/chōonpu.",
    unitIds: ["vocab-k01", "vocab-k02", "vocab-k03", "vocab-k04", "vocab-k05"],
  },
  {
    id: "vocab-ch1",
    materialId: "vocabulary",
    order: 4,
    title: "Salam & Ungkapan Dasar",
    description:
      "Sapaan sopan harian dan respons komunikasi inti (mengacu pada Irodori Starter A1 Bab 1–2).",
    unitIds: ["vocab-u02", "vocab-h10"],
  },
  {
    id: "vocab-ch2",
    materialId: "vocabulary",
    order: 5,
    title: "Perkenalan Diri & Keluarga",
    description:
      "Kosakata inti untuk memperkenalkan nama, teman, dan anggota keluarga sehari-hari.",
    unitIds: ["vocab-u03", "vocab-u04"],
  },
  {
    id: "vocab-ch3",
    materialId: "vocabulary",
    order: 6,
    title: "Makanan & Minuman",
    description:
      "Kosakata makanan pokok, lauk, serta minuman serapan Katakana yang umum di kafe dan toko.",
    unitIds: ["vocab-u05", "vocab-u06"],
  },
  {
    id: "vocab-ch4",
    materialId: "vocabulary",
    order: 7,
    title: "Kehidupan Sehari-hari & Waktu",
    description:
      "Penyebutan waktu dalam hari serta kata kerja rutinitas harian yang paling sering dipakai.",
    unitIds: ["vocab-u07", "vocab-u08"],
  },
  {
    id: "vocab-ch5",
    materialId: "vocabulary",
    order: 8,
    title: "Waktu Luang & Transportasi",
    description:
      "Aktivitas hobi dan kosakata kendaraan umum di Jepang (Hiragana & Katakana).",
    unitIds: ["vocab-u09", "vocab-u10"],
  },
  {
    id: "vocab-ch6",
    materialId: "vocabulary",
    order: 9,
    title: "Berbelanja & Angka Dasar",
    description:
      "Angka dasar 1–5 serta kosakata seputar belanja di minimarket dan supermarket.",
    unitIds: ["vocab-u11", "vocab-u12"],
  },
  {
    id: "vocab-ch7",
    materialId: "vocabulary",
    order: 10,
    title: "Lingkungan & Tempat",
    description:
      "Fasilitas umum di sekitar lingkungan tempat tinggal dan kosakata alam/cuaca dasar.",
    unitIds: ["vocab-u13", "vocab-u14"],
  },
  {
    id: "vocab-ch8",
    materialId: "vocabulary",
    order: 11,
    title: "Pekerjaan & Aktivitas",
    description:
      "Istilah tempat kerja, peran sekolah, dan perlengkapan belajar sehari-hari.",
    unitIds: ["vocab-u15", "vocab-u16"],
  },
  {
    id: "vocab-ch9",
    materialId: "vocabulary",
    order: 12,
    title: "Liburan & Perjalanan",
    description:
      "Kosakata praktis saat berwisata, membeli tiket, menginap di hotel, dan membawa oleh-oleh.",
    unitIds: ["vocab-u17", "vocab-u18"],
  },
];

export const VOCAB_UNITS: readonly UnitDefinition[] = [
  // Chapter 1 — Kosakata Dasar Hiragana I (order 1..5)
  {
    id: "vocab-u01",
    materialId: "vocabulary",
    chapterId: "vocab-ch0a",
    order: 1,
    title: "Kata Pertama (Vokal Dasar)",
    subtitle: "5 kata hanya dari あいうえお",
    canDoObjective:
      "Mampu membaca, mendengarkan, dan memahami 5 kata dasar yang hanya memakai huruf vokal Hiragana.",
    prerequisiteUnitIds: ["hira-u01"],
    targetItemIds: ["vocab-ai", "vocab-ie", "vocab-ue", "vocab-ao", "vocab-au"],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Unit ini langsung terbuka begitu Anda menuntaskan Unit 1 Hiragana. Setiap huruf menampilkan bantuan romaji progresif sesuai tingkat penguasaan Anda.",
    sampleWords: [
      { kana: "あい", romaji: "ai", meaningId: "cinta" },
      { kana: "いえ", romaji: "ie", meaningId: "rumah" },
      { kana: "うえ", romaji: "ue", meaningId: "atas" },
      { kana: "あお", romaji: "ao", meaningId: "biru" },
    ],
  },
  {
    id: "vocab-h02",
    materialId: "vocabulary",
    chapterId: "vocab-ch0a",
    order: 2,
    title: "Kata Dasar Baris K",
    subtitle: "Terbuka setelah Hiragana Unit 2",
    canDoObjective:
      "Mampu membaca dan mendengarkan 5 kata baru dari gabungan vokal dan baris K.",
    prerequisiteUnitIds: ["vocab-u01", "hira-u02"],
    targetItemIds: ["vocab-aka", "vocab-aki", "vocab-kao", "vocab-ike", "vocab-koe"],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Semua kata di unit ini murni tersusun dari あ-お dan か-こ agar langsung menguatkan bacaan baris K.",
    sampleWords: [
      { kana: "あか", romaji: "aka", meaningId: "merah" },
      { kana: "あき", romaji: "aki", meaningId: "musim gugur" },
      { kana: "かお", romaji: "kao", meaningId: "wajah" },
      { kana: "いけ", romaji: "ike", meaningId: "kolam" },
    ],
  },
  {
    id: "vocab-h03",
    materialId: "vocabulary",
    chapterId: "vocab-ch0a",
    order: 3,
    title: "Kata Dasar Baris S",
    subtitle: "Terbuka setelah Hiragana Unit 3",
    canDoObjective:
      "Mampu membaca dan membedakan kata harian dengan bunyi し (shi) dan す (su).",
    prerequisiteUnitIds: ["vocab-h02", "hira-u03"],
    targetItemIds: ["vocab-sushi", "vocab-isu", "vocab-kasa", "vocab-ashi", "vocab-ushi"],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Latih perbedaan あし (kaki) dan うし (sapi) sembari membiasakan bunyi lembut し.",
    sampleWords: [
      { kana: "すし", romaji: "sushi", meaningId: "sushi" },
      { kana: "いす", romaji: "isu", meaningId: "kursi" },
      { kana: "かさ", romaji: "kasa", meaningId: "payung" },
      { kana: "あし", romaji: "ashi", meaningId: "kaki" },
    ],
  },
  {
    id: "vocab-h04",
    materialId: "vocabulary",
    chapterId: "vocab-ch0a",
    order: 4,
    title: "Kata Dasar Baris T",
    subtitle: "Terbuka setelah Hiragana Unit 4",
    canDoObjective:
      "Mampu membaca kata pendek dan majemuk yang mengandung ち (chi) dan つ (tsu).",
    prerequisiteUnitIds: ["vocab-h03", "hira-u04"],
    targetItemIds: ["vocab-kuchi", "vocab-te", "vocab-tokei", "vocab-chikatetsu", "vocab-uta"],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Mulai kenali pola bunyi panjang けい pada とけい (tokei) dan gabungan baris T di ちかてつ.",
    sampleWords: [
      { kana: "くち", romaji: "kuchi", meaningId: "mulut" },
      { kana: "て", romaji: "te", meaningId: "tangan" },
      { kana: "とけい", romaji: "tokei", meaningId: "jam" },
      { kana: "うた", romaji: "uta", meaningId: "lagu" },
    ],
  },
  {
    id: "vocab-h05",
    materialId: "vocabulary",
    chapterId: "vocab-ch0a",
    order: 5,
    title: "Kata Dasar Baris N",
    subtitle: "Terbuka setelah Hiragana Unit 5",
    canDoObjective:
      "Mampu membaca dan membedakan kata baris N termasuk pasangan ね dan ぬ.",
    prerequisiteUnitIds: ["vocab-h04", "hira-u05"],
    targetItemIds: ["vocab-neko", "vocab-inu", "vocab-natsu", "vocab-kuni", "vocab-niku"],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Perhatikan urutan huruf yang berlawanan antara くに (negara) dan にく (daging).",
    sampleWords: [
      { kana: "ねこ", romaji: "neko", meaningId: "kucing" },
      { kana: "いぬ", romaji: "inu", meaningId: "anjing" },
      { kana: "なつ", romaji: "natsu", meaningId: "musim panas" },
      { kana: "にく", romaji: "niku", meaningId: "daging" },
    ],
  },

  // Chapter 2 — Kosakata Dasar Hiragana II (order 6..9)
  {
    id: "vocab-h06",
    materialId: "vocabulary",
    chapterId: "vocab-ch0b",
    order: 6,
    title: "Kata Dasar Baris H",
    subtitle: "Terbuka setelah Hiragana Unit 6",
    canDoObjective:
      "Mampu membaca dan membedakan は, ほ, dan ふ dalam kosakata sehari-hari.",
    prerequisiteUnitIds: ["vocab-h05", "hira-u06"],
    targetItemIds: ["vocab-hana", "vocab-hito", "vocab-fune", "vocab-hoshi", "vocab-hashi"],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Bandingkan はし (sumpit/jembatan) dengan ほし (bintang) untuk membedakan は dan ほ.",
    sampleWords: [
      { kana: "はな", romaji: "hana", meaningId: "bunga" },
      { kana: "ひと", romaji: "hito", meaningId: "orang" },
      { kana: "ふね", romaji: "fune", meaningId: "kapal" },
      { kana: "ほし", romaji: "hoshi", meaningId: "bintang" },
    ],
  },
  {
    id: "vocab-h07",
    materialId: "vocabulary",
    chapterId: "vocab-ch0b",
    order: 7,
    title: "Kata Dasar Baris M",
    subtitle: "Terbuka setelah Hiragana Unit 7",
    canDoObjective:
      "Mampu mengenali kata pendek baris M termasuk pembedaan め dan ま.",
    prerequisiteUnitIds: ["vocab-h06", "hira-u07"],
    targetItemIds: ["vocab-umi", "vocab-mimi", "vocab-me", "vocab-kami", "vocab-machi"],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Kosakata pendek satu dan dua huruf ini sangat baik untuk latihan membaca cepat dan menulis.",
    sampleWords: [
      { kana: "うみ", romaji: "umi", meaningId: "laut" },
      { kana: "みみ", romaji: "mimi", meaningId: "telinga" },
      { kana: "め", romaji: "me", meaningId: "mata" },
      { kana: "まち", romaji: "machi", meaningId: "kota" },
    ],
  },
  {
    id: "vocab-h08",
    materialId: "vocabulary",
    chapterId: "vocab-ch0b",
    order: 8,
    title: "Kata Dasar Baris Y",
    subtitle: "Terbuka setelah Hiragana Unit 8",
    canDoObjective:
      "Mampu membaca kata sifat dan kata kerja dasar yang memakai や, ゆ, よ.",
    prerequisiteUnitIds: ["vocab-h07", "hira-u08"],
    targetItemIds: ["vocab-fuyu", "vocab-yume", "vocab-yasui", "vocab-yomu", "vocab-yuka"],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Kenali や・ゆ・よ penuh sebelum nanti bertemu bentuk kecilnya di materi Yōon.",
    sampleWords: [
      { kana: "ふゆ", romaji: "fuyu", meaningId: "musim dingin" },
      { kana: "ゆめ", romaji: "yume", meaningId: "mimpi" },
      { kana: "やすい", romaji: "yasui", meaningId: "murah" },
      { kana: "よむ", romaji: "yomu", meaningId: "membaca" },
    ],
  },
  {
    id: "vocab-h09",
    materialId: "vocabulary",
    chapterId: "vocab-ch0b",
    order: 9,
    title: "Kata Dasar Baris R",
    subtitle: "Terbuka setelah Hiragana Unit 9",
    canDoObjective:
      "Mampu membedakan る dan ろ dalam kosakata musim, warna, dan aktivitas dasar.",
    prerequisiteUnitIds: ["vocab-h08", "hira-u09"],
    targetItemIds: ["vocab-haru", "vocab-tori", "vocab-shiro", "vocab-kuro", "vocab-aruku"],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Unit ini melengkapi pasangan warna しろ (putih) / くろ (hitam) dan keempat musim Jepang.",
    sampleWords: [
      { kana: "はる", romaji: "haru", meaningId: "musim semi" },
      { kana: "とり", romaji: "tori", meaningId: "burung" },
      { kana: "しろ", romaji: "shiro", meaningId: "putih" },
      { kana: "くろ", romaji: "kuro", meaningId: "hitam" },
    ],
  },

  // Chapter 3 — Kosakata Dasar Katakana (order 10..14)
  {
    id: "vocab-k01",
    materialId: "vocabulary",
    chapterId: "vocab-ch0c",
    order: 10,
    title: "Katakana Awal (Vokal–S)",
    subtitle: "Terbuka setelah Katakana Unit 3",
    canDoObjective:
      "Mampu membaca 5 kata serapan pendek dari アイウエオ hingga サシスセソ.",
    prerequisiteUnitIds: ["kata-u03"],
    targetItemIds: ["vocab-aisu", "vocab-ika", "vocab-kokoa", "vocab-kiui", "vocab-akusesu"],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Tidak perlu menunggu akhir Katakana untuk mulai membaca kata serapan asli sehari-hari.",
    sampleWords: [
      { kana: "アイス", romaji: "aisu", meaningId: "es krim" },
      { kana: "イカ", romaji: "ika", meaningId: "cumi-cumi" },
      { kana: "ココア", romaji: "kokoa", meaningId: "cokelat panas" },
      { kana: "キウイ", romaji: "kiui", meaningId: "kiwi" },
    ],
  },
  {
    id: "vocab-k02",
    materialId: "vocabulary",
    chapterId: "vocab-ch0c",
    order: 11,
    title: "Katakana Dasar (Baris T–N)",
    subtitle: "Terbuka setelah Katakana Unit 5",
    canDoObjective:
      "Mampu membaca dan membedakan ツ (tsu) serta karakter baris T dan N Katakana.",
    prerequisiteUnitIds: ["vocab-k01", "kata-u05"],
    targetItemIds: ["vocab-tesuto", "vocab-tenisu", "vocab-nekutai", "vocab-takosu", "vocab-tsuna"],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Perhatikan arah goresan ツ yang tegak turun pada kata ツナ (tuna).",
    sampleWords: [
      { kana: "テスト", romaji: "tesuto", meaningId: "ujian" },
      { kana: "テニス", romaji: "tenisu", meaningId: "tenis" },
      { kana: "タコス", romaji: "takosu", meaningId: "taco" },
      { kana: "ツナ", romaji: "tsuna", meaningId: "tuna" },
    ],
  },
  {
    id: "vocab-k03",
    materialId: "vocabulary",
    chapterId: "vocab-ch0c",
    order: 12,
    title: "Katakana Dasar (Baris H–M)",
    subtitle: "Terbuka setelah Katakana Unit 7",
    canDoObjective:
      "Mampu membaca kata modern sehari-hari seperti スマホ, アニメ, dan メモ.",
    prerequisiteUnitIds: ["vocab-k02", "kata-u07"],
    targetItemIds: ["vocab-tomato", "vocab-memo", "vocab-masuku", "vocab-sumaho", "vocab-anime"],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Kosakata singkat populer ini langsung terasa dekat dengan kehidupan sehari-hari.",
    sampleWords: [
      { kana: "トマト", romaji: "tomato", meaningId: "tomat" },
      { kana: "メモ", romaji: "memo", meaningId: "catatan" },
      { kana: "スマホ", romaji: "sumaho", meaningId: "ponsel pintar" },
      { kana: "アニメ", romaji: "anime", meaningId: "anime" },
    ],
  },
  {
    id: "vocab-k04",
    materialId: "vocabulary",
    chapterId: "vocab-ch0c",
    order: 13,
    title: "Katakana Dasar (Baris Y–N)",
    subtitle: "Terbuka setelah Katakana Unit 10",
    canDoObjective:
      "Mampu membaca seluruh 46 Katakana Gojūon termasuk akhiran ン (n).",
    prerequisiteUnitIds: ["vocab-k03", "kata-u10"],
    targetItemIds: ["vocab-kurasu", "vocab-remon", "vocab-meron", "vocab-taoru", "vocab-eakon"],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Latih pembedaan bentuk ン, ソ, dan ロ di akhir maupun tengah kata serapan.",
    sampleWords: [
      { kana: "クラス", romaji: "kurasu", meaningId: "kelas" },
      { kana: "レモン", romaji: "remon", meaningId: "lemon" },
      { kana: "メロン", romaji: "meron", meaningId: "melon" },
      { kana: "エアコン", romaji: "eakon", meaningId: "AC" },
    ],
  },
  {
    id: "vocab-k05",
    materialId: "vocabulary",
    chapterId: "vocab-ch0c",
    order: 14,
    title: "Katakana Dakuten & Handakuten",
    subtitle: "Terbuka setelah Katakana Unit 13",
    canDoObjective:
      "Mampu membaca kata Katakana dengan tanda tenten (゛) dan maru (゜).",
    prerequisiteUnitIds: ["vocab-k04", "kata-u13"],
    targetItemIds: ["vocab-banana", "vocab-terebi", "vocab-pen", "vocab-doa", "vocab-sarada"],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Mempersiapkan Anda menuju unit kafe dan belanja Katakana dengan tanda vokal panjang ー.",
    sampleWords: [
      { kana: "バナナ", romaji: "banana", meaningId: "pisang" },
      { kana: "テレビ", romaji: "terebi", meaningId: "televisi" },
      { kana: "ペン", romaji: "pen", meaningId: "pulpen" },
      { kana: "サラダ", romaji: "sarada", meaningId: "salad" },
    ],
  },

  // Chapter 4 — Salam & Ungkapan Dasar (order 15..16)
  {
    id: "vocab-u02",
    materialId: "vocabulary",
    chapterId: "vocab-ch1",
    order: 15,
    title: "Sapaan Sehari-hari",
    subtitle: "Salam pagi, siang, dan permisi",
    canDoObjective:
      "Mampu mengenali dan mengucapkan salam dasar bahasa Jepang dalam Hiragana utuh.",
    prerequisiteUnitIds: ["vocab-u01", "hira-u10"],
    targetItemIds: [
      "vocab-ohayou",
      "vocab-konnichiwa",
      "vocab-sayounara",
      "vocab-sumimasen",
      "vocab-hai",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Perhatikan penulisan partikel は pada こんにちは yang tetap dibaca 'wa' dalam percakapan.",
    sampleWords: [
      { kana: "おはよう", romaji: "ohayō", meaningId: "selamat pagi" },
      { kana: "こんにちは", romaji: "konnichiwa", meaningId: "halo / selamat siang" },
      { kana: "すみません", romaji: "sumimasen", meaningId: "permisi / maaf" },
      { kana: "はい", romaji: "hai", meaningId: "ya / baik" },
    ],
  },
  {
    id: "vocab-h10",
    materialId: "vocabulary",
    chapterId: "vocab-ch1",
    order: 16,
    title: "Respons & Ungkapan Sopan",
    subtitle: "Tidak, tolong, maaf akrab, sehat & paham",
    canDoObjective:
      "Mampu memahami 5 respons percakapan sehari-hari termasuk dakuten が・ご・げ.",
    prerequisiteUnitIds: ["vocab-u02", "hira-u12"],
    targetItemIds: [
      "vocab-iie",
      "vocab-onegai",
      "vocab-gomennasai",
      "vocab-genki",
      "vocab-wakarimasu",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Melengkapi sapaan dasar agar siap berkomunikasi sopan dalam percakapan harian.",
    sampleWords: [
      { kana: "いいえ", romaji: "iie", meaningId: "tidak" },
      { kana: "おねがい", romaji: "onegai", meaningId: "tolong" },
      { kana: "げんき", romaji: "genki", meaningId: "sehat" },
      { kana: "わかります", romaji: "wakarimasu", meaningId: "mengerti" },
    ],
  },

  // Chapter 5 — Perkenalan Diri & Keluarga (order 17..18)
  {
    id: "vocab-u03",
    materialId: "vocabulary",
    chapterId: "vocab-ch2",
    order: 17,
    title: "Ungkapan Perkenalan",
    subtitle: "Menyebut nama dan berterima kasih",
    canDoObjective:
      "Mampu memahami dan mengenali kata-kata inti ketika memperkenalkan diri kepada teman baru.",
    prerequisiteUnitIds: ["vocab-u02", "hira-u12"],
    targetItemIds: [
      "vocab-hajimemashite",
      "vocab-arigatou",
      "vocab-namae",
      "vocab-watashi",
      "vocab-tomodachi",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Kata-kata ini memanfaatkan dakuten (じ, が, だ) yang sudah diperkenalkan pada Chapter 2 Hiragana.",
    sampleWords: [
      { kana: "はじめまして", romaji: "hajimemashite", meaningId: "perkenalkan" },
      { kana: "ありがとう", romaji: "arigatō", meaningId: "terima kasih" },
      { kana: "なまえ", romaji: "namae", meaningId: "nama" },
      { kana: "わたし", romaji: "watashi", meaningId: "saya" },
    ],
  },
  {
    id: "vocab-u04",
    materialId: "vocabulary",
    chapterId: "vocab-ch2",
    order: 18,
    title: "Anggota Keluarga",
    subtitle: "Istilah dasar keluarga inti",
    canDoObjective:
      "Mampu membaca dan mendengarkan penyebutan keluarga inti dalam bahasa Jepang.",
    prerequisiteUnitIds: ["vocab-u03"],
    targetItemIds: [
      "vocab-kazoku",
      "vocab-okaasan",
      "vocab-otousan",
      "vocab-ani",
      "vocab-ane",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Perhatikan vokal panjang pada おかあさん (kā) dan おとうさん (tō).",
    sampleWords: [
      { kana: "かぞく", romaji: "kazoku", meaningId: "keluarga" },
      { kana: "おかあさん", romaji: "okāsan", meaningId: "ibu" },
      { kana: "おとうさん", romaji: "otōsan", meaningId: "ayah" },
      { kana: "あに", romaji: "ani", meaningId: "kakak laki-laki" },
    ],
  },

  // Chapter 6 — Makanan & Minuman (order 19..20)
  {
    id: "vocab-u05",
    materialId: "vocabulary",
    chapterId: "vocab-ch3",
    order: 19,
    title: "Makanan & Minuman Lokal",
    subtitle: "Kosakata meja makan dalam Hiragana",
    canDoObjective:
      "Mampu membaca dan mengenali nama makanan serta minuman dasar termasuk bunyi gabungan おちゃ.",
    prerequisiteUnitIds: ["vocab-u04", "hira-u15"],
    targetItemIds: [
      "vocab-gohan",
      "vocab-mizu",
      "vocab-ocha",
      "vocab-sakana",
      "vocab-yasai",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Menggunakan kombinasi Yōon ちゃ pada おちゃ sebagai satu ketukan bunyi.",
    sampleWords: [
      { kana: "ごはん", romaji: "gohan", meaningId: "nasi / makanan" },
      { kana: "みず", romaji: "mizu", meaningId: "air" },
      { kana: "おちゃ", romaji: "ocha", meaningId: "teh" },
      { kana: "さかな", romaji: "sakana", meaningId: "ikan" },
    ],
  },
  {
    id: "vocab-u06",
    materialId: "vocabulary",
    chapterId: "vocab-ch3",
    order: 20,
    title: "Menu Kafe (Katakana)",
    subtitle: "Kata serapan makanan & minuman",
    canDoObjective:
      "Mampu membaca dan mendengarkan kata serapan Katakana lengkap dengan vokal panjang (ー).",
    prerequisiteUnitIds: ["vocab-k05", "kata-u17"],
    targetItemIds: [
      "vocab-koohii",
      "vocab-pan",
      "vocab-keeki",
      "vocab-juusu",
      "vocab-miruku",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Seluruh kosakata unit ini memakai Katakana termasuk tanda vokal panjang ー (chōonpu) dan ジュ.",
    sampleWords: [
      { kana: "コーヒー", romaji: "kōhī", meaningId: "kopi" },
      { kana: "パン", romaji: "pan", meaningId: "roti" },
      { kana: "ケーキ", romaji: "kēki", meaningId: "kue" },
      { kana: "ジュース", romaji: "jūsu", meaningId: "jus" },
    ],
  },

  // Chapter 7 — Kehidupan Sehari-hari & Waktu (order 21..22)
  {
    id: "vocab-u07",
    materialId: "vocabulary",
    chapterId: "vocab-ch4",
    order: 21,
    title: "Waktu dalam Hari",
    subtitle: "Pagi, siang, malam, hari ini & besok",
    canDoObjective:
      "Mampu membedakan kosakata waktu dasar saat membaca jadwal atau mendengar percakapan.",
    prerequisiteUnitIds: ["vocab-u05"],
    targetItemIds: [
      "vocab-asa",
      "vocab-hiru",
      "vocab-yoru",
      "vocab-kyou",
      "vocab-ashita",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Perhatikan vokal panjang pada きょう (kyō) yang terdiri dari dua ketukan bunyi: きょ + う.",
    sampleWords: [
      { kana: "あさ", romaji: "asa", meaningId: "pagi" },
      { kana: "ひる", romaji: "hiru", meaningId: "siang" },
      { kana: "きょう", romaji: "kyō", meaningId: "hari ini" },
      { kana: "あした", romaji: "ashita", meaningId: "besok" },
    ],
  },
  {
    id: "vocab-u08",
    materialId: "vocabulary",
    chapterId: "vocab-ch4",
    order: 22,
    title: "Aktivitas Rutin Harian",
    subtitle: "Tidur, bangun, makan, minum & sekolah",
    canDoObjective:
      "Mampu membaca dan mendengarkan kata kerja dasar rutinitas serta kata がっこう dengan sokuon.",
    prerequisiteUnitIds: ["vocab-u07", "hira-u17"],
    targetItemIds: [
      "vocab-neru",
      "vocab-okiru",
      "vocab-taberu",
      "vocab-nomu",
      "vocab-gakkou",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Pada がっこう (gakkō), tahan jeda satu ketukan pada huruf っ sebelum bunyi こ.",
    sampleWords: [
      { kana: "ねる", romaji: "neru", meaningId: "tidur" },
      { kana: "たべる", romaji: "taberu", meaningId: "makan" },
      { kana: "のむ", romaji: "nomu", meaningId: "minum" },
      { kana: "がっこう", romaji: "gakkō", meaningId: "sekolah" },
    ],
  },

  // Chapter 8 — Waktu Luang & Transportasi (order 23..24)
  {
    id: "vocab-u09",
    materialId: "vocabulary",
    chapterId: "vocab-ch5",
    order: 23,
    title: "Hobi & Waktu Luang",
    subtitle: "Film, musik, memasak & jalan santai",
    canDoObjective:
      "Mampu mengenali dan membaca kosakata aktivitas waktu luang dalam Hiragana.",
    prerequisiteUnitIds: ["vocab-u08", "hira-u16"],
    targetItemIds: [
      "vocab-eiga",
      "vocab-ongaku",
      "vocab-ryouri",
      "vocab-sanpo",
      "vocab-yasumi",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Perhatikan handakuten ぽ pada さんぽ dan bunyi panjang りょう pada りょうり.",
    sampleWords: [
      { kana: "えいが", romaji: "eiga", meaningId: "film" },
      { kana: "おんがく", romaji: "ongaku", meaningId: "musik" },
      { kana: "りょうり", romaji: "ryōri", meaningId: "masakan" },
      { kana: "やすみ", romaji: "yasumi", meaningId: "libur" },
    ],
  },
  {
    id: "vocab-u10",
    materialId: "vocabulary",
    chapterId: "vocab-ch5",
    order: 24,
    title: "Transportasi Umum",
    subtitle: "Kereta, stasiun, mobil, bus & taksi",
    canDoObjective:
      "Mampu membaca gabungan istilah transportasi dalam Hiragana maupun Katakana.",
    prerequisiteUnitIds: ["vocab-u09", "kata-u17"],
    targetItemIds: [
      "vocab-densha",
      "vocab-eki",
      "vocab-kuruma",
      "vocab-basu",
      "vocab-takushii",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Unit ini melatih perpindahan lancar antara Hiragana (でんしゃ) dan Katakana (タクシー).",
    sampleWords: [
      { kana: "でんしゃ", romaji: "densha", meaningId: "kereta listrik" },
      { kana: "えき", romaji: "eki", meaningId: "stasiun" },
      { kana: "バス", romaji: "basu", meaningId: "bus" },
      { kana: "タクシー", romaji: "takushī", meaningId: "taksi" },
    ],
  },

  // Chapter 9 — Berbelanja & Angka Dasar (order 25..26)
  {
    id: "vocab-u11",
    materialId: "vocabulary",
    chapterId: "vocab-ch6",
    order: 25,
    title: "Angka Dasar 1–5",
    subtitle: "Hitungan paling sering dalam belanja",
    canDoObjective:
      "Mampu mengenali tulisan dan pelafalan angka 1 sampai 5 secara cepat.",
    prerequisiteUnitIds: ["vocab-u02", "hira-u11"],
    targetItemIds: [
      "vocab-ichi",
      "vocab-ni",
      "vocab-san",
      "vocab-yon",
      "vocab-go",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Fondasi angka pertama sebelum melangkah ke hitungan harga dan barang sehari-hari.",
    sampleWords: [
      { kana: "いち", romaji: "ichi", meaningId: "satu" },
      { kana: "に", romaji: "ni", meaningId: "dua" },
      { kana: "さん", romaji: "san", meaningId: "tiga" },
      { kana: "よん", romaji: "yon", meaningId: "empat" },
    ],
  },
  {
    id: "vocab-u12",
    materialId: "vocabulary",
    chapterId: "vocab-ch6",
    order: 26,
    title: "Belanja & Toko Modern",
    subtitle: "Uang, tas, sepatu, minimarket & supermarket",
    canDoObjective:
      "Mampu membaca istilah belanja harian termasuk コンビニ dan スーパー.",
    prerequisiteUnitIds: ["vocab-u11", "hira-u12", "vocab-k05", "kata-u17"],
    targetItemIds: [
      "vocab-okane",
      "vocab-kaban",
      "vocab-kutsu",
      "vocab-konbini",
      "vocab-suupaa",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Perhatikan tanda vokal panjang ー ganda pada スーパー (sūpā).",
    sampleWords: [
      { kana: "おかね", romaji: "okane", meaningId: "uang" },
      { kana: "かばん", romaji: "kaban", meaningId: "tas" },
      { kana: "コンビニ", romaji: "konbini", meaningId: "minimarket" },
      { kana: "スーパー", romaji: "sūpā", meaningId: "supermarket" },
    ],
  },

  // Chapter 10 — Lingkungan & Tempat (order 27..28)
  {
    id: "vocab-u13",
    materialId: "vocabulary",
    chapterId: "vocab-ch7",
    order: 27,
    title: "Fasilitas Umum & Tempat",
    subtitle: "Rumah sakit, bank, taman, toko & kamar",
    canDoObjective:
      "Mampu membaca dan membedakan nama tempat umum sehari-hari.",
    prerequisiteUnitIds: ["vocab-u09", "hira-u16"],
    targetItemIds: [
      "vocab-byouin",
      "vocab-ginkou",
      "vocab-kouen",
      "vocab-mise",
      "vocab-heya",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Perhatikan gabungan びょ + う pada びょういん (rumah sakit) dan vokal panjang こう pada ぎんこう / こうえん.",
    sampleWords: [
      { kana: "びょういん", romaji: "byōin", meaningId: "rumah sakit" },
      { kana: "ぎんこう", romaji: "ginkō", meaningId: "bank" },
      { kana: "こうえん", romaji: "kōen", meaningId: "taman" },
      { kana: "みせ", romaji: "mise", meaningId: "toko" },
    ],
  },
  {
    id: "vocab-u14",
    materialId: "vocabulary",
    chapterId: "vocab-ch7",
    order: 28,
    title: "Alam & Cuaca Dasar",
    subtitle: "Gunung, sungai, langit, hujan & salju",
    canDoObjective:
      "Mampu mengenali lima kata dua huruf penting terkait alam dan cuaca.",
    prerequisiteUnitIds: ["vocab-u02"],
    targetItemIds: [
      "vocab-yama",
      "vocab-kawa",
      "vocab-sora",
      "vocab-ame",
      "vocab-yuki",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Seluruh kata unit ini terdiri dari dua huruf Hiragana sederhana yang sangat baik untuk melatih kecepatan membaca.",
    sampleWords: [
      { kana: "やま", romaji: "yama", meaningId: "gunung" },
      { kana: "かわ", romaji: "kawa", meaningId: "sungai" },
      { kana: "あめ", romaji: "ame", meaningId: "hujan" },
      { kana: "ゆき", romaji: "yuki", meaningId: "salju" },
    ],
  },

  // Chapter 11 — Pekerjaan & Aktivitas (order 29..30)
  {
    id: "vocab-u15",
    materialId: "vocabulary",
    chapterId: "vocab-ch8",
    order: 29,
    title: "Dunia Kerja & Sekolah",
    subtitle: "Pekerjaan, kantor, guru, pelajar & belajar",
    canDoObjective:
      "Mampu memahami kosakata inti ketika membicarakan profesi dan aktivitas belajar.",
    prerequisiteUnitIds: ["vocab-u13", "hira-u17"],
    targetItemIds: [
      "vocab-shigoto",
      "vocab-kaisha",
      "vocab-sensei",
      "vocab-gakusei",
      "vocab-benkyou",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Kenali pola akhiran せい pada せんせい dan がくせい yang diucapkan halus memanjang.",
    sampleWords: [
      { kana: "しごと", romaji: "shigoto", meaningId: "pekerjaan" },
      { kana: "かいしゃ", romaji: "kaisha", meaningId: "perusahaan" },
      { kana: "せんせい", romaji: "sensei", meaningId: "guru" },
      { kana: "べんきょう", romaji: "benkyō", meaningId: "belajar" },
    ],
  },
  {
    id: "vocab-u16",
    materialId: "vocabulary",
    chapterId: "vocab-ch8",
    order: 30,
    title: "Perlengkapan Belajar & Kerja",
    subtitle: "Buku, pensil, telepon, laptop & catatan",
    canDoObjective:
      "Mampu mengenali nama benda meja kerja dalam tulisan Hiragana dan Katakana.",
    prerequisiteUnitIds: ["vocab-u15", "kata-u17"],
    targetItemIds: [
      "vocab-hon",
      "vocab-enpitsu",
      "vocab-denwa",
      "vocab-pasokon",
      "vocab-nooto",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Unit ini mengombinasikan benda tradisional Hiragana (ほん, えんぴつ) dan perangkat modern Katakana (パソコン, ノート).",
    sampleWords: [
      { kana: "ほん", romaji: "hon", meaningId: "buku" },
      { kana: "えんぴつ", romaji: "enpitsu", meaningId: "pensil" },
      { kana: "パソコン", romaji: "pasokon", meaningId: "komputer" },
      { kana: "ノート", romaji: "nōto", meaningId: "buku catatan" },
    ],
  },

  // Chapter 12 — Liburan & Perjalanan (order 31..32)
  {
    id: "vocab-u17",
    materialId: "vocabulary",
    chapterId: "vocab-ch9",
    order: 31,
    title: "Persiapan Wisata",
    subtitle: "Perjalanan, foto, tiket, hotel & kamera",
    canDoObjective:
      "Mampu membaca istilah penting saat merencanakan perjalanan di Jepang.",
    prerequisiteUnitIds: ["vocab-u15", "kata-u09"],
    targetItemIds: [
      "vocab-ryokou",
      "vocab-shashin",
      "vocab-kippu",
      "vocab-hoteru",
      "vocab-kamera",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Perhatikan sokuon っ pada きっぷ (kippu) dan bedakan dari チケット pada unit berikutnya.",
    sampleWords: [
      { kana: "りょこう", romaji: "ryokō", meaningId: "perjalanan" },
      { kana: "しゃしん", romaji: "shashin", meaningId: "foto" },
      { kana: "きっぷ", romaji: "kippu", meaningId: "tiket" },
      { kana: "ホテル", romaji: "hoteru", meaningId: "hotel" },
    ],
  },
  {
    id: "vocab-u18",
    materialId: "vocabulary",
    chapterId: "vocab-ch9",
    order: 32,
    title: "Menjelajah Jepang",
    subtitle: "Oleh-oleh, peta, Jepang, restoran & tiket acara",
    canDoObjective:
      "Mampu menuntaskan seluruh kosakata pemula A1 dengan membaca campuran Hiragana dan Katakana.",
    prerequisiteUnitIds: ["vocab-u17", "kata-u17"],
    targetItemIds: [
      "vocab-omiyage",
      "vocab-chizu",
      "vocab-nihon",
      "vocab-resutoran",
      "vocab-chiketto",
    ],
    dominantActivities: ["reading", "listening", "recall"],
    explanation:
      "Selamat! Unit penutup ini menguji seluruh keterampilan membaca Anda termasuk sokuon Katakana (ッ) pada チケット.",
    sampleWords: [
      { kana: "おみやげ", romaji: "omiyage", meaningId: "oleh-oleh" },
      { kana: "ちず", romaji: "chizu", meaningId: "peta" },
      { kana: "レストラン", romaji: "resutoran", meaningId: "restoran" },
      { kana: "チケット", romaji: "chiketto", meaningId: "tiket acara" },
    ],
  },
];
