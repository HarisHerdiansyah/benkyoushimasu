import type { VocabItem, VocabSegment } from "../types";

function makeVocab(
  id: string,
  meaningId: string,
  topic: string,
  scriptType: VocabItem["scriptType"],
  romaji: string,
  segments: readonly VocabSegment[],
  noteId: string,
  confusionIds: readonly string[],
): VocabItem {
  const kana = segments.map((s) => s.char).join("");
  const requiredKanaIds = Array.from(
    new Set(segments.map((s) => s.kanaItemId)),
  );
  return {
    id,
    kana,
    romaji,
    meaningId,
    topic,
    scriptType,
    segments,
    requiredKanaIds,
    audioText: kana,
    audioPath: `/audio/vocab/${id}.mp3`,
    noteId,
    confusionIds,
  };
}

export const VOCAB_ITEMS: readonly VocabItem[] = [
  // =========================================================================
  // Chapter 1 — Salam & Kata Pertama (vocab-u01, vocab-u02)
  // =========================================================================
  makeVocab("vocab-ai", "cinta / kasih sayang", "Kosakata Dasar Hiragana I", "hiragana", "ai", [
    { char: "あ", romaji: "a", kanaItemId: "hira-a" },
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
  ], "Salah satu kata paling dasar dari gabungan dua vokal.", ["vocab-ao", "vocab-au", "vocab-ie"]),
  makeVocab("vocab-ie", "rumah", "Kosakata Dasar Hiragana I", "hiragana", "ie", [
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
    { char: "え", romaji: "e", kanaItemId: "hira-e" },
  ], "Ucapkan pendek dan jelas: i-e.", ["vocab-ue", "vocab-ai", "vocab-ao"]),
  makeVocab("vocab-ue", "atas", "Kosakata Dasar Hiragana I", "hiragana", "ue", [
    { char: "う", romaji: "u", kanaItemId: "hira-u" },
    { char: "え", romaji: "e", kanaItemId: "hira-e" },
  ], "Lawan katanya adalah した (bawah).", ["vocab-ie", "vocab-au", "vocab-ai"]),
  makeVocab("vocab-ao", "biru", "Kosakata Dasar Hiragana I", "hiragana", "ao", [
    { char: "あ", romaji: "a", kanaItemId: "hira-a" },
    { char: "お", romaji: "o", kanaItemId: "hira-o" },
  ], "Bandingkan bentuk あ dan お dengan saksama.", ["vocab-ai", "vocab-au", "vocab-ie"]),
  makeVocab("vocab-au", "bertemu", "Kosakata Dasar Hiragana I", "hiragana", "au", [
    { char: "あ", romaji: "a", kanaItemId: "hira-a" },
    { char: "う", romaji: "u", kanaItemId: "hira-u" },
  ], "Kata kerja dasar yang berarti bertemu dengan seseorang.", ["vocab-ao", "vocab-ai", "vocab-ue"]),

  makeVocab("vocab-ohayou", "selamat pagi", "Salam & Ungkapan Dasar", "hiragana", "ohayō", [
    { char: "お", romaji: "o", kanaItemId: "hira-o" },
    { char: "は", romaji: "ha", kanaItemId: "hira-ha" },
    { char: "よ", romaji: "yo", kanaItemId: "hira-yo" },
    { char: "う", romaji: "u", kanaItemId: "hira-u" },
  ], "Sapaan santai pagi hari; bentuk sopannya おはようございます.", ["vocab-konnichiwa", "vocab-sayounara", "vocab-sumimasen"]),
  makeVocab("vocab-konnichiwa", "halo / selamat siang", "Salam & Ungkapan Dasar", "hiragana", "konnichiwa", [
    { char: "こ", romaji: "ko", kanaItemId: "hira-ko" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
    { char: "に", romaji: "ni", kanaItemId: "hira-ni" },
    { char: "ち", romaji: "chi", kanaItemId: "hira-chi" },
    { char: "は", romaji: "wa", kanaItemId: "hira-ha" },
  ], "Huruf は di akhir sapaan ini berfungsi sebagai partikel dan dibaca 'wa'.", ["vocab-ohayou", "vocab-sayounara", "vocab-hai"]),
  makeVocab("vocab-sayounara", "selamat tinggal", "Salam & Ungkapan Dasar", "hiragana", "sayōnara", [
    { char: "さ", romaji: "sa", kanaItemId: "hira-sa" },
    { char: "よ", romaji: "yo", kanaItemId: "hira-yo" },
    { char: "う", romaji: "u", kanaItemId: "hira-u" },
    { char: "な", romaji: "na", kanaItemId: "hira-na" },
    { char: "ら", romaji: "ra", kanaItemId: "hira-ra" },
  ], "Gabungan よう dibaca panjang 'yō'.", ["vocab-ohayou", "vocab-konnichiwa", "vocab-sumimasen"]),
  makeVocab("vocab-sumimasen", "permisi / maaf", "Salam & Ungkapan Dasar", "hiragana", "sumimasen", [
    { char: "す", romaji: "su", kanaItemId: "hira-su" },
    { char: "み", romaji: "mi", kanaItemId: "hira-mi" },
    { char: "ま", romaji: "ma", kanaItemId: "hira-ma" },
    { char: "せ", romaji: "se", kanaItemId: "hira-se" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
  ], "Sangat sering dipakai untuk memanggil staf, meminta maaf ringan, atau berterima kasih.", ["vocab-ohayou", "vocab-hai", "vocab-sayounara"]),
  makeVocab("vocab-hai", "ya / baik", "Salam & Ungkapan Dasar", "hiragana", "hai", [
    { char: "は", romaji: "ha", kanaItemId: "hira-ha" },
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
  ], "Jawaban singkat untuk mengiyakan atau menyahut panggilan.", ["vocab-ai", "vocab-sumimasen", "vocab-konnichiwa"]),

  // =========================================================================
  // Chapter 2 — Perkenalan Diri & Keluarga (vocab-u03, vocab-u04)
  // =========================================================================
  makeVocab("vocab-hajimemashite", "perkenalkan (salam awal)", "Perkenalan Diri & Keluarga", "hiragana", "hajimemashite", [
    { char: "は", romaji: "ha", kanaItemId: "hira-ha" },
    { char: "じ", romaji: "ji", kanaItemId: "hira-ji" },
    { char: "め", romaji: "me", kanaItemId: "hira-me" },
    { char: "ま", romaji: "ma", kanaItemId: "hira-ma" },
    { char: "し", romaji: "shi", kanaItemId: "hira-shi" },
    { char: "て", romaji: "te", kanaItemId: "hira-te" },
  ], "Diucapkan saat pertama kali berkenalan dengan seseorang.", ["vocab-arigatou", "vocab-namae", "vocab-tomodachi"]),
  makeVocab("vocab-arigatou", "terima kasih", "Perkenalan Diri & Keluarga", "hiragana", "arigatō", [
    { char: "あ", romaji: "a", kanaItemId: "hira-a" },
    { char: "り", romaji: "ri", kanaItemId: "hira-ri" },
    { char: "が", romaji: "ga", kanaItemId: "hira-ga" },
    { char: "と", romaji: "to", kanaItemId: "hira-to" },
    { char: "う", romaji: "u", kanaItemId: "hira-u" },
  ], "Bentuk sopannya ありがとうございます.", ["vocab-hajimemashite", "vocab-sumimasen", "vocab-tomodachi"]),
  makeVocab("vocab-namae", "nama", "Perkenalan Diri & Keluarga", "hiragana", "namae", [
    { char: "な", romaji: "na", kanaItemId: "hira-na" },
    { char: "ま", romaji: "ma", kanaItemId: "hira-ma" },
    { char: "え", romaji: "e", kanaItemId: "hira-e" },
  ], "Dalam bentuk sopan sering ditambahkan お di depan menjadi おなまえ.", ["vocab-watashi", "vocab-kazoku", "vocab-tomodachi"]),
  makeVocab("vocab-watashi", "saya", "Perkenalan Diri & Keluarga", "hiragana", "watashi", [
    { char: "わ", romaji: "wa", kanaItemId: "hira-wa" },
    { char: "た", romaji: "ta", kanaItemId: "hira-ta" },
    { char: "し", romaji: "shi", kanaItemId: "hira-shi" },
  ], "Kata ganti orang pertama yang sopan dan netral.", ["vocab-namae", "vocab-tomodachi", "vocab-ani"]),
  makeVocab("vocab-tomodachi", "teman", "Perkenalan Diri & Keluarga", "hiragana", "tomodachi", [
    { char: "と", romaji: "to", kanaItemId: "hira-to" },
    { char: "も", romaji: "mo", kanaItemId: "hira-mo" },
    { char: "だ", romaji: "da", kanaItemId: "hira-da" },
    { char: "ち", romaji: "chi", kanaItemId: "hira-chi" },
  ], "Perhatikan tanda tenten pada だ (da).", ["vocab-kazoku", "vocab-watashi", "vocab-arigatou"]),

  makeVocab("vocab-kazoku", "keluarga", "Perkenalan Diri & Keluarga", "hiragana", "kazoku", [
    { char: "か", romaji: "ka", kanaItemId: "hira-ka" },
    { char: "ぞ", romaji: "zo", kanaItemId: "hira-zo" },
    { char: "く", romaji: "ku", kanaItemId: "hira-ku" },
  ], "Menggunakan dakuten ぞ (zo).", ["vocab-okaasan", "vocab-otousan", "vocab-tomodachi"]),
  makeVocab("vocab-okaasan", "ibu (orang lain / sapaan)", "Perkenalan Diri & Keluarga", "hiragana", "okāsan", [
    { char: "お", romaji: "o", kanaItemId: "hira-o" },
    { char: "か", romaji: "ka", kanaItemId: "hira-ka" },
    { char: "あ", romaji: "a", kanaItemId: "hira-a" },
    { char: "さ", romaji: "sa", kanaItemId: "hira-sa" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
  ], "Huruf あ memanjangkan bunyi か menjadi 'kā'.", ["vocab-otousan", "vocab-ane", "vocab-kazoku"]),
  makeVocab("vocab-otousan", "ayah (orang lain / sapaan)", "Perkenalan Diri & Keluarga", "hiragana", "otōsan", [
    { char: "お", romaji: "o", kanaItemId: "hira-o" },
    { char: "と", romaji: "to", kanaItemId: "hira-to" },
    { char: "う", romaji: "u", kanaItemId: "hira-u" },
    { char: "さ", romaji: "sa", kanaItemId: "hira-sa" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
  ], "Huruf う memanjangkan bunyi と menjadi 'tō'.", ["vocab-okaasan", "vocab-ani", "vocab-kazoku"]),
  makeVocab("vocab-ani", "kakak laki-laki (sendiri)", "Perkenalan Diri & Keluarga", "hiragana", "ani", [
    { char: "あ", romaji: "a", kanaItemId: "hira-a" },
    { char: "に", romaji: "ni", kanaItemId: "hira-ni" },
  ], "Dipakai saat menceritakan kakak laki-laki sendiri kepada orang lain.", ["vocab-ane", "vocab-otousan", "vocab-watashi"]),
  makeVocab("vocab-ane", "kakak perempuan (sendiri)", "Perkenalan Diri & Keluarga", "hiragana", "ane", [
    { char: "あ", romaji: "a", kanaItemId: "hira-a" },
    { char: "ね", romaji: "ne", kanaItemId: "hira-ne" },
  ], "Dipakai saat menceritakan kakak perempuan sendiri kepada orang lain.", ["vocab-ani", "vocab-okaasan", "vocab-namae"]),

  // =========================================================================
  // Chapter 3 — Makanan & Minuman (vocab-u05, vocab-u06)
  // =========================================================================
  makeVocab("vocab-gohan", "nasi / makanan", "Makanan & Minuman", "hiragana", "gohan", [
    { char: "ご", romaji: "go", kanaItemId: "hira-go" },
    { char: "は", romaji: "ha", kanaItemId: "hira-ha" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
  ], "Bisa berarti nasi matang maupun waktu makan (mis. あさごはん).", ["vocab-mizu", "vocab-sakana", "vocab-yasai"]),
  makeVocab("vocab-mizu", "air (putih)", "Makanan & Minuman", "hiragana", "mizu", [
    { char: "み", romaji: "mi", kanaItemId: "hira-mi" },
    { char: "ず", romaji: "zu", kanaItemId: "hira-zu" },
  ], "Bentuk sopannya おみず.", ["vocab-ocha", "vocab-gohan", "vocab-miruku"]),
  makeVocab("vocab-ocha", "teh (Jepang)", "Makanan & Minuman", "hiragana", "ocha", [
    { char: "お", romaji: "o", kanaItemId: "hira-o" },
    { char: "ちゃ", romaji: "cha", kanaItemId: "hira-cha" },
  ], "ちゃ adalah bunyi gabungan (yōon) satu ketukan.", ["vocab-mizu", "vocab-koohii", "vocab-gohan"]),
  makeVocab("vocab-sakana", "ikan", "Makanan & Minuman", "hiragana", "sakana", [
    { char: "さ", romaji: "sa", kanaItemId: "hira-sa" },
    { char: "か", romaji: "ka", kanaItemId: "hira-ka" },
    { char: "な", romaji: "na", kanaItemId: "hira-na" },
  ], "Salah satu lauk utama dalam masakan Jepang.", ["vocab-yasai", "vocab-gohan", "vocab-ocha"]),
  makeVocab("vocab-yasai", "sayuran", "Makanan & Minuman", "hiragana", "yasai", [
    { char: "や", romaji: "ya", kanaItemId: "hira-ya" },
    { char: "さ", romaji: "sa", kanaItemId: "hira-sa" },
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
  ], "Perhatikan huruf や yang merupakan dasar bunyi 'ya'.", ["vocab-sakana", "vocab-gohan", "vocab-pan"]),

  makeVocab("vocab-koohii", "kopi", "Makanan & Minuman", "katakana", "kōhī", [
    { char: "コ", romaji: "ko", kanaItemId: "kata-ko" },
    { char: "ー", romaji: "ō", kanaItemId: "kata-choonpu" },
    { char: "ヒ", romaji: "hi", kanaItemId: "kata-hi" },
    { char: "ー", romaji: "ī", kanaItemId: "kata-choonpu" },
  ], "Dua tanda ー memanjangkan vokal 'o' dan 'i'.", ["vocab-keeki", "vocab-juusu", "vocab-miruku"]),
  makeVocab("vocab-pan", "roti", "Makanan & Minuman", "katakana", "pan", [
    { char: "パ", romaji: "pa", kanaItemId: "kata-pa" },
    { char: "ン", romaji: "n", kanaItemId: "kata-n" },
  ], "Kata serapan dari bahasa Portugis 'pão'.", ["vocab-keeki", "vocab-koohii", "vocab-miruku"]),
  makeVocab("vocab-keeki", "kue (cake)", "Makanan & Minuman", "katakana", "kēki", [
    { char: "ケ", romaji: "ke", kanaItemId: "kata-ke" },
    { char: "ー", romaji: "ē", kanaItemId: "kata-choonpu" },
    { char: "キ", romaji: "ki", kanaItemId: "kata-ki" },
  ], "Tanda ー memanjangkan bunyi ケ menjadi 'kē'.", ["vocab-pan", "vocab-koohii", "vocab-juusu"]),
  makeVocab("vocab-juusu", "jus / minuman ringan", "Makanan & Minuman", "katakana", "jūsu", [
    { char: "ジュ", romaji: "ju", kanaItemId: "kata-ju" },
    { char: "ー", romaji: "ū", kanaItemId: "kata-choonpu" },
    { char: "ス", romaji: "su", kanaItemId: "kata-su" },
  ], "Gabungan Yōon ジュ ditambah vokal panjang ー.", ["vocab-koohii", "vocab-miruku", "vocab-keeki"]),
  makeVocab("vocab-miruku", "susu", "Makanan & Minuman", "katakana", "miruku", [
    { char: "ミ", romaji: "mi", kanaItemId: "kata-mi" },
    { char: "ル", romaji: "ru", kanaItemId: "kata-ru" },
    { char: "ク", romaji: "ku", kanaItemId: "kata-ku" },
  ], "Serapan kata 'milk' untuk susu cair atau krimer kopi.", ["vocab-juusu", "vocab-mizu", "vocab-koohii"]),

  // =========================================================================
  // Chapter 4 — Kehidupan Sehari-hari & Waktu (vocab-u07, vocab-u08)
  // =========================================================================
  makeVocab("vocab-asa", "pagi", "Kehidupan Sehari-hari & Waktu", "hiragana", "asa", [
    { char: "あ", romaji: "a", kanaItemId: "hira-a" },
    { char: "さ", romaji: "sa", kanaItemId: "hira-sa" },
  ], "Dapat digabung dengan ごはん menjadi あさごはん (sarapan).", ["vocab-hiru", "vocab-yoru", "vocab-ashita"]),
  makeVocab("vocab-hiru", "siang", "Kehidupan Sehari-hari & Waktu", "hiragana", "hiru", [
    { char: "ひ", romaji: "hi", kanaItemId: "hira-hi" },
    { char: "る", romaji: "ru", kanaItemId: "hira-ru" },
  ], "Waktu tengah hari sebelum sore.", ["vocab-asa", "vocab-yoru", "vocab-kyou"]),
  makeVocab("vocab-yoru", "malam", "Kehidupan Sehari-hari & Waktu", "hiragana", "yoru", [
    { char: "よ", romaji: "yo", kanaItemId: "hira-yo" },
    { char: "る", romaji: "ru", kanaItemId: "hira-ru" },
  ], "Waktu setelah matahari terbenam.", ["vocab-hiru", "vocab-asa", "vocab-neru"]),
  makeVocab("vocab-kyou", "hari ini", "Kehidupan Sehari-hari & Waktu", "hiragana", "kyō", [
    { char: "きょ", romaji: "kyo", kanaItemId: "hira-kyo" },
    { char: "う", romaji: "u", kanaItemId: "hira-u" },
  ], "Gabungan きょ + う menghasilkan bunyi panjang 'kyō'.", ["vocab-ashita", "vocab-asa", "vocab-hiru"]),
  makeVocab("vocab-ashita", "besok", "Kehidupan Sehari-hari & Waktu", "hiragana", "ashita", [
    { char: "あ", romaji: "a", kanaItemId: "hira-a" },
    { char: "し", romaji: "shi", kanaItemId: "hira-shi" },
    { char: "た", romaji: "ta", kanaItemId: "hira-ta" },
  ], "Sering dipakai untuk membuat janji keesokan hari.", ["vocab-kyou", "vocab-asa", "vocab-gakkou"]),

  makeVocab("vocab-neru", "tidur", "Kehidupan Sehari-hari & Waktu", "hiragana", "neru", [
    { char: "ね", romaji: "ne", kanaItemId: "hira-ne" },
    { char: "る", romaji: "ru", kanaItemId: "hira-ru" },
  ], "Bentuk sopannya ねます (tidur).", ["vocab-okiru", "vocab-taberu", "vocab-nomu"]),
  makeVocab("vocab-okiru", "bangun (tidur)", "Kehidupan Sehari-hari & Waktu", "hiragana", "okiru", [
    { char: "お", romaji: "o", kanaItemId: "hira-o" },
    { char: "き", romaji: "ki", kanaItemId: "hira-ki" },
    { char: "る", romaji: "ru", kanaItemId: "hira-ru" },
  ], "Lawan kegiatan dari ねる (tidur).", ["vocab-neru", "vocab-taberu", "vocab-nomu"]),
  makeVocab("vocab-taberu", "makan", "Kehidupan Sehari-hari & Waktu", "hiragana", "taberu", [
    { char: "た", romaji: "ta", kanaItemId: "hira-ta" },
    { char: "べ", romaji: "be", kanaItemId: "hira-be" },
    { char: "る", romaji: "ru", kanaItemId: "hira-ru" },
  ], "Bentuk sopannya たべます.", ["vocab-nomu", "vocab-gohan", "vocab-okiru"]),
  makeVocab("vocab-nomu", "minum", "Kehidupan Sehari-hari & Waktu", "hiragana", "nomu", [
    { char: "の", romaji: "no", kanaItemId: "hira-no" },
    { char: "む", romaji: "mu", kanaItemId: "hira-mu" },
  ], "Bentuk sopannya のみます.", ["vocab-taberu", "vocab-mizu", "vocab-neru"]),
  makeVocab("vocab-gakkou", "sekolah", "Kehidupan Sehari-hari & Waktu", "hiragana", "gakkō", [
    { char: "が", romaji: "ga", kanaItemId: "hira-ga" },
    { char: "っ", romaji: "k", kanaItemId: "hira-sokuon" },
    { char: "こ", romaji: "ko", kanaItemId: "hira-ko" },
    { char: "う", romaji: "u", kanaItemId: "hira-u" },
  ], "Memuat sokuon っ (konsonan ganda 'kk') dan vokal panjang 'ō'.", ["vocab-gakusei", "vocab-sensei", "vocab-benkyou"]),

  // =========================================================================
  // Chapter 5 — Waktu Luang & Transportasi (vocab-u09, vocab-u10)
  // =========================================================================
  makeVocab("vocab-eiga", "film", "Waktu Luang & Transportasi", "hiragana", "eiga", [
    { char: "え", romaji: "e", kanaItemId: "hira-e" },
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
    { char: "が", romaji: "ga", kanaItemId: "hira-ga" },
  ], "Huruf い setelah え memanjangkan bunyi menjadi 'ēga' / 'eiga'.", ["vocab-ongaku", "vocab-ryouri", "vocab-yasumi"]),
  makeVocab("vocab-ongaku", "musik", "Waktu Luang & Transportasi", "hiragana", "ongaku", [
    { char: "お", romaji: "o", kanaItemId: "hira-o" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
    { char: "が", romaji: "ga", kanaItemId: "hira-ga" },
    { char: "く", romaji: "ku", kanaItemId: "hira-ku" },
  ], "Menggunakan huruf ん dan dakuten が.", ["vocab-eiga", "vocab-sanpo", "vocab-yasumi"]),
  makeVocab("vocab-ryouri", "masakan / memasak", "Waktu Luang & Transportasi", "hiragana", "ryōri", [
    { char: "りょ", romaji: "ryo", kanaItemId: "hira-ryo" },
    { char: "う", romaji: "u", kanaItemId: "hira-u" },
    { char: "り", romaji: "ri", kanaItemId: "hira-ri" },
  ], "Bedakan りょうり (masakan) dengan りょこう (perjalanan).", ["vocab-ryokou", "vocab-eiga", "vocab-sanpo"]),
  makeVocab("vocab-sanpo", "jalan-jalan santai", "Waktu Luang & Transportasi", "hiragana", "sanpo", [
    { char: "さ", romaji: "sa", kanaItemId: "hira-sa" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
    { char: "ぽ", romaji: "po", kanaItemId: "hira-po" },
  ], "Menggunakan handakuten ぽ (po).", ["vocab-yasumi", "vocab-ongaku", "vocab-kouen"]),
  makeVocab("vocab-yasumi", "libur / istirahat", "Waktu Luang & Transportasi", "hiragana", "yasumi", [
    { char: "や", romaji: "ya", kanaItemId: "hira-ya" },
    { char: "す", romaji: "su", kanaItemId: "hira-su" },
    { char: "み", romaji: "mi", kanaItemId: "hira-mi" },
  ], "Sering dipakai untuk menanyakan hari libur.", ["vocab-sanpo", "vocab-eiga", "vocab-ryouri"]),

  makeVocab("vocab-densha", "kereta listrik", "Waktu Luang & Transportasi", "hiragana", "densha", [
    { char: "で", romaji: "de", kanaItemId: "hira-de" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
    { char: "しゃ", romaji: "sha", kanaItemId: "hira-sha" },
  ], "Transportasi utama antar kota di Jepang.", ["vocab-eki", "vocab-kuruma", "vocab-basu"]),
  makeVocab("vocab-eki", "stasiun", "Waktu Luang & Transportasi", "hiragana", "eki", [
    { char: "え", romaji: "e", kanaItemId: "hira-e" },
    { char: "き", romaji: "ki", kanaItemId: "hira-ki" },
  ], "Kata dua huruf penting saat menggunakan transportasi umum.", ["vocab-densha", "vocab-kuruma", "vocab-kippu"]),
  makeVocab("vocab-kuruma", "mobil", "Waktu Luang & Transportasi", "hiragana", "kuruma", [
    { char: "く", romaji: "ku", kanaItemId: "hira-ku" },
    { char: "る", romaji: "ru", kanaItemId: "hira-ru" },
    { char: "ま", romaji: "ma", kanaItemId: "hira-ma" },
  ], "Kendaraan roda empat pribadi.", ["vocab-basu", "vocab-takushii", "vocab-densha"]),
  makeVocab("vocab-basu", "bus", "Waktu Luang & Transportasi", "katakana", "basu", [
    { char: "バ", romaji: "ba", kanaItemId: "kata-ba" },
    { char: "ス", romaji: "su", kanaItemId: "kata-su" },
  ], "Ditulis dengan Katakana karena berasal dari kata 'bus'.", ["vocab-takushii", "vocab-densha", "vocab-kuruma"]),
  makeVocab("vocab-takushii", "taksi", "Waktu Luang & Transportasi", "katakana", "takushī", [
    { char: "タ", romaji: "ta", kanaItemId: "kata-ta" },
    { char: "ク", romaji: "ku", kanaItemId: "kata-ku" },
    { char: "シ", romaji: "shi", kanaItemId: "kata-shi" },
    { char: "ー", romaji: "ī", kanaItemId: "kata-choonpu" },
  ], "Perhatikan tanda ー yang memanjangkan bunyi シ.", ["vocab-basu", "vocab-kuruma", "vocab-eki"]),

  // =========================================================================
  // Chapter 6 — Berbelanja & Angka Dasar (vocab-u11, vocab-u12)
  // =========================================================================
  makeVocab("vocab-ichi", "satu (1)", "Berbelanja & Angka Dasar", "hiragana", "ichi", [
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
    { char: "ち", romaji: "chi", kanaItemId: "hira-chi" },
  ], "Angka dasar 1 dalam bahasa Jepang.", ["vocab-ni", "vocab-san", "vocab-go"]),
  makeVocab("vocab-ni", "dua (2)", "Berbelanja & Angka Dasar", "hiragana", "ni", [
    { char: "に", romaji: "ni", kanaItemId: "hira-ni" },
  ], "Angka dasar 2 dalam bahasa Jepang.", ["vocab-ichi", "vocab-san", "vocab-yon"]),
  makeVocab("vocab-san", "tiga (3)", "Berbelanja & Angka Dasar", "hiragana", "san", [
    { char: "さ", romaji: "sa", kanaItemId: "hira-sa" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
  ], "Angka 3 (berbeda konteks dari akhiran sopan '-san').", ["vocab-yon", "vocab-ichi", "vocab-go"]),
  makeVocab("vocab-yon", "empat (4)", "Berbelanja & Angka Dasar", "hiragana", "yon", [
    { char: "よ", romaji: "yo", kanaItemId: "hira-yo" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
  ], "Lebih umum dipakai dalam hitungan sehari-hari dibanding 'shi'.", ["vocab-san", "vocab-go", "vocab-ni"]),
  makeVocab("vocab-go", "lima (5)", "Berbelanja & Angka Dasar", "hiragana", "go", [
    { char: "ご", romaji: "go", kanaItemId: "hira-go" },
  ], "Angka dasar 5 menggunakan dakuten ご.", ["vocab-yon", "vocab-san", "vocab-ichi"]),

  makeVocab("vocab-okane", "uang", "Berbelanja & Angka Dasar", "hiragana", "okane", [
    { char: "お", romaji: "o", kanaItemId: "hira-o" },
    { char: "か", romaji: "ka", kanaItemId: "hira-ka" },
    { char: "ね", romaji: "ne", kanaItemId: "hira-ne" },
  ], "Awalan お bersifat memperhalus kata.", ["vocab-kaban", "vocab-konbini", "vocab-suupaa"]),
  makeVocab("vocab-kaban", "tas", "Berbelanja & Angka Dasar", "hiragana", "kaban", [
    { char: "か", romaji: "ka", kanaItemId: "hira-ka" },
    { char: "ば", romaji: "ba", kanaItemId: "hira-ba" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
  ], "Menggunakan dakuten ば (ba).", ["vocab-kutsu", "vocab-okane", "vocab-hon"]),
  makeVocab("vocab-kutsu", "sepatu", "Berbelanja & Angka Dasar", "hiragana", "kutsu", [
    { char: "く", romaji: "ku", kanaItemId: "hira-ku" },
    { char: "つ", romaji: "tsu", kanaItemId: "hira-tsu" },
  ], "Perhatikan pelafalan lembut 'tsu' pada つ.", ["vocab-kaban", "vocab-okane", "vocab-enpitsu"]),
  makeVocab("vocab-konbini", "minimarket (24 jam)", "Berbelanja & Angka Dasar", "katakana", "konbini", [
    { char: "コ", romaji: "ko", kanaItemId: "kata-ko" },
    { char: "ン", romaji: "n", kanaItemId: "kata-n" },
    { char: "ビ", romaji: "bi", kanaItemId: "kata-bi" },
    { char: "ニ", romaji: "ni", kanaItemId: "kata-ni" },
  ], "Singkatan Katakana dari 'convenience store'.", ["vocab-suupaa", "vocab-mise", "vocab-okane"]),
  makeVocab("vocab-suupaa", "supermarket", "Berbelanja & Angka Dasar", "katakana", "sūpā", [
    { char: "ス", romaji: "su", kanaItemId: "kata-su" },
    { char: "ー", romaji: "ū", kanaItemId: "kata-choonpu" },
    { char: "パ", romaji: "pa", kanaItemId: "kata-pa" },
    { char: "ー", romaji: "ā", kanaItemId: "kata-choonpu" },
  ], "Dua tanda ー memanjangkan ス dan パ.", ["vocab-konbini", "vocab-mise", "vocab-pan"]),

  // =========================================================================
  // Chapter 7 — Lingkungan & Tempat (vocab-u13, vocab-u14)
  // =========================================================================
  makeVocab("vocab-byouin", "rumah sakit", "Lingkungan & Tempat", "hiragana", "byōin", [
    { char: "びょ", romaji: "byo", kanaItemId: "hira-byo" },
    { char: "う", romaji: "u", kanaItemId: "hira-u" },
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
  ], "Vokal panjang 'byō' (4 ketukan) — jangan tertukar dengan びよういん (salon kecantikan).", ["vocab-ginkou", "vocab-kouen", "vocab-mise"]),
  makeVocab("vocab-ginkou", "bank", "Lingkungan & Tempat", "hiragana", "ginkō", [
    { char: "ぎ", romaji: "gi", kanaItemId: "hira-gi" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
    { char: "こ", romaji: "ko", kanaItemId: "hira-ko" },
    { char: "う", romaji: "u", kanaItemId: "hira-u" },
  ], "Bagian こう dibaca panjang 'kō'.", ["vocab-kouen", "vocab-byouin", "vocab-okane"]),
  makeVocab("vocab-kouen", "taman", "Lingkungan & Tempat", "hiragana", "kōen", [
    { char: "こ", romaji: "ko", kanaItemId: "hira-ko" },
    { char: "う", romaji: "u", kanaItemId: "hira-u" },
    { char: "え", romaji: "e", kanaItemId: "hira-e" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
  ], "Tempat umum untuk bersantai atau jalan-jalan.", ["vocab-ginkou", "vocab-byouin", "vocab-heya"]),
  makeVocab("vocab-mise", "toko / kedai", "Lingkungan & Tempat", "hiragana", "mise", [
    { char: "み", romaji: "mi", kanaItemId: "hira-mi" },
    { char: "せ", romaji: "se", kanaItemId: "hira-se" },
  ], "Bentuk sopannya おみせ.", ["vocab-heya", "vocab-konbini", "vocab-suupaa"]),
  makeVocab("vocab-heya", "kamar / ruangan", "Lingkungan & Tempat", "hiragana", "heya", [
    { char: "へ", romaji: "he", kanaItemId: "hira-he" },
    { char: "や", romaji: "ya", kanaItemId: "hira-ya" },
  ], "Perhatikan huruf や berukuran normal (bukan kecil).", ["vocab-mise", "vocab-ie", "vocab-kouen"]),

  makeVocab("vocab-yama", "gunung", "Lingkungan & Tempat", "hiragana", "yama", [
    { char: "や", romaji: "ya", kanaItemId: "hira-ya" },
    { char: "ま", romaji: "ma", kanaItemId: "hira-ma" },
  ], "Kosakata alam yang sangat umum dalam nama tempat Jepang.", ["vocab-kawa", "vocab-sora", "vocab-yuki"]),
  makeVocab("vocab-kawa", "sungai", "Lingkungan & Tempat", "hiragana", "kawa", [
    { char: "か", romaji: "ka", kanaItemId: "hira-ka" },
    { char: "わ", romaji: "wa", kanaItemId: "hira-wa" },
  ], "Bedakan わ (wa) dengan れ (re) dan ね (ne).", ["vocab-yama", "vocab-sora", "vocab-ame"]),
  makeVocab("vocab-sora", "langit", "Lingkungan & Tempat", "hiragana", "sora", [
    { char: "そ", romaji: "so", kanaItemId: "hira-so" },
    { char: "ら", romaji: "ra", kanaItemId: "hira-ra" },
  ], "Berbeda jelas dengan そら → そ (so) + ら (ra).", ["vocab-yama", "vocab-kawa", "vocab-ame"]),
  makeVocab("vocab-ame", "hujan", "Lingkungan & Tempat", "hiragana", "ame", [
    { char: "あ", romaji: "a", kanaItemId: "hira-a" },
    { char: "め", romaji: "me", kanaItemId: "hira-me" },
  ], "Perhatikan め tidak memiliki simpul ekor seperti ぬ.", ["vocab-yuki", "vocab-sora", "vocab-kawa"]),
  makeVocab("vocab-yuki", "salju", "Lingkungan & Tempat", "hiragana", "yuki", [
    { char: "ゆ", romaji: "yu", kanaItemId: "hira-yu" },
    { char: "き", romaji: "ki", kanaItemId: "hira-ki" },
  ], "Muncul setiap musim dingin di Jepang bagian utara.", ["vocab-ame", "vocab-yama", "vocab-sora"]),

  // =========================================================================
  // Chapter 8 — Pekerjaan & Aktivitas Belajar (vocab-u15, vocab-u16)
  // =========================================================================
  makeVocab("vocab-shigoto", "pekerjaan", "Pekerjaan & Aktivitas", "hiragana", "shigoto", [
    { char: "し", romaji: "shi", kanaItemId: "hira-shi" },
    { char: "ご", romaji: "go", kanaItemId: "hira-go" },
    { char: "と", romaji: "to", kanaItemId: "hira-to" },
  ], "Bentuk sopannya おしごと.", ["vocab-kaisha", "vocab-sensei", "vocab-benkyou"]),
  makeVocab("vocab-kaisha", "perusahaan / kantor", "Pekerjaan & Aktivitas", "hiragana", "kaisha", [
    { char: "か", romaji: "ka", kanaItemId: "hira-ka" },
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
    { char: "しゃ", romaji: "sha", kanaItemId: "hira-sha" },
  ], "Pegawai perusahaan disebut かいしゃいん.", ["vocab-shigoto", "vocab-gakkou", "vocab-sensei"]),
  makeVocab("vocab-sensei", "guru / pengajar", "Pekerjaan & Aktivitas", "hiragana", "sensei", [
    { char: "せ", romaji: "se", kanaItemId: "hira-se" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
    { char: "せ", romaji: "se", kanaItemId: "hira-se" },
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
  ], "Bagian せい biasanya dibaca memanjang 'sē' dalam percakapan alami.", ["vocab-gakusei", "vocab-gakkou", "vocab-benkyou"]),
  makeVocab("vocab-gakusei", "pelajar / mahasiswa", "Pekerjaan & Aktivitas", "hiragana", "gakusei", [
    { char: "が", romaji: "ga", kanaItemId: "hira-ga" },
    { char: "く", romaji: "ku", kanaItemId: "hira-ku" },
    { char: "せ", romaji: "se", kanaItemId: "hira-se" },
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
  ], "Bandingkan akhiran せい pada せんせい dan がくせい.", ["vocab-sensei", "vocab-gakkou", "vocab-shigoto"]),
  makeVocab("vocab-benkyou", "belajar", "Pekerjaan & Aktivitas", "hiragana", "benkyō", [
    { char: "べ", romaji: "be", kanaItemId: "hira-be" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
    { char: "きょ", romaji: "kyo", kanaItemId: "hira-kyo" },
    { char: "う", romaji: "u", kanaItemId: "hira-u" },
  ], "Asal nama aplikasi Benkyoushimasu (べんきょうします = belajar).", ["vocab-sensei", "vocab-gakusei", "vocab-shigoto"]),

  makeVocab("vocab-hon", "buku", "Pekerjaan & Aktivitas", "hiragana", "hon", [
    { char: "ほ", romaji: "ho", kanaItemId: "hira-ho" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
  ], "Bentuk pendek dua huruf yang sangat sering dipakai.", ["vocab-nooto", "vocab-enpitsu", "vocab-kaban"]),
  makeVocab("vocab-enpitsu", "pensil", "Pekerjaan & Aktivitas", "hiragana", "enpitsu", [
    { char: "え", romaji: "e", kanaItemId: "hira-e" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
    { char: "ぴ", romaji: "pi", kanaItemId: "hira-pi" },
    { char: "つ", romaji: "tsu", kanaItemId: "hira-tsu" },
  ], "Menggunakan handakuten ぴ (pi).", ["vocab-nooto", "vocab-hon", "vocab-pasokon"]),
  makeVocab("vocab-denwa", "telepon", "Pekerjaan & Aktivitas", "hiragana", "denwa", [
    { char: "で", romaji: "de", kanaItemId: "hira-de" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
    { char: "わ", romaji: "wa", kanaItemId: "hira-wa" },
  ], "Juga dipakai dalam gabungan でんわばんごう (nomor telepon).", ["vocab-pasokon", "vocab-densha", "vocab-kamera"]),
  makeVocab("vocab-pasokon", "komputer / laptop", "Pekerjaan & Aktivitas", "katakana", "pasokon", [
    { char: "パ", romaji: "pa", kanaItemId: "kata-pa" },
    { char: "ソ", romaji: "so", kanaItemId: "kata-so" },
    { char: "コ", romaji: "ko", kanaItemId: "kata-ko" },
    { char: "ン", romaji: "n", kanaItemId: "kata-n" },
  ], "Singkatan dari 'personal computer'.", ["vocab-nooto", "vocab-denwa", "vocab-kamera"]),
  makeVocab("vocab-nooto", "buku catatan", "Pekerjaan & Aktivitas", "katakana", "nōto", [
    { char: "ノ", romaji: "no", kanaItemId: "kata-no" },
    { char: "ー", romaji: "ō", kanaItemId: "kata-choonpu" },
    { char: "ト", romaji: "to", kanaItemId: "kata-to" },
  ], "Kata serapan dari 'notebook'.", ["vocab-hon", "vocab-pasokon", "vocab-enpitsu"]),

  // =========================================================================
  // Chapter 9 — Liburan & Perjalanan (vocab-u17, vocab-u18)
  // =========================================================================
  makeVocab("vocab-ryokou", "perjalanan / wisata", "Liburan & Perjalanan", "hiragana", "ryokō", [
    { char: "りょ", romaji: "ryo", kanaItemId: "hira-ryo" },
    { char: "こ", romaji: "ko", kanaItemId: "hira-ko" },
    { char: "う", romaji: "u", kanaItemId: "hira-u" },
  ], "Bedakan りょこう (perjalanan) dari りょうり (masakan).", ["vocab-ryouri", "vocab-hoteru", "vocab-kippu"]),
  makeVocab("vocab-shashin", "foto", "Liburan & Perjalanan", "hiragana", "shashin", [
    { char: "しゃ", romaji: "sha", kanaItemId: "hira-sha" },
    { char: "し", romaji: "shi", kanaItemId: "hira-shi" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
  ], "Sering dipasangkan dengan カメラ (kamera).", ["vocab-kamera", "vocab-ryokou", "vocab-chizu"]),
  makeVocab("vocab-kippu", "tiket (kereta / masuk)", "Liburan & Perjalanan", "hiragana", "kippu", [
    { char: "き", romaji: "ki", kanaItemId: "hira-ki" },
    { char: "っ", romaji: "p", kanaItemId: "hira-sokuon" },
    { char: "ぷ", romaji: "pu", kanaItemId: "hira-pu" },
  ], "Gabungan sokuon っ dan handakuten ぷ.", ["vocab-chiketto", "vocab-eki", "vocab-ryokou"]),
  makeVocab("vocab-hoteru", "hotel", "Liburan & Perjalanan", "katakana", "hoteru", [
    { char: "ホ", romaji: "ho", kanaItemId: "kata-ho" },
    { char: "テ", romaji: "te", kanaItemId: "kata-te" },
    { char: "ル", romaji: "ru", kanaItemId: "kata-ru" },
  ], "Kata serapan dari 'hotel'.", ["vocab-resutoran", "vocab-kamera", "vocab-ryokou"]),
  makeVocab("vocab-kamera", "kamera", "Liburan & Perjalanan", "katakana", "kamera", [
    { char: "カ", romaji: "ka", kanaItemId: "kata-ka" },
    { char: "メ", romaji: "me", kanaItemId: "kata-me" },
    { char: "ラ", romaji: "ra", kanaItemId: "kata-ra" },
  ], "Tiga huruf tegas Katakana yang mudah dikenali.", ["vocab-shashin", "vocab-hoteru", "vocab-chiketto"]),

  makeVocab("vocab-omiyage", "oleh-oleh", "Liburan & Perjalanan", "hiragana", "omiyage", [
    { char: "お", romaji: "o", kanaItemId: "hira-o" },
    { char: "み", romaji: "mi", kanaItemId: "hira-mi" },
    { char: "や", romaji: "ya", kanaItemId: "hira-ya" },
    { char: "げ", romaji: "ge", kanaItemId: "hira-ge" },
  ], "Budaya membawa buah tangan khas daerah di Jepang.", ["vocab-nihon", "vocab-chizu", "vocab-ryokou"]),
  makeVocab("vocab-chizu", "peta", "Liburan & Perjalanan", "hiragana", "chizu", [
    { char: "ち", romaji: "chi", kanaItemId: "hira-chi" },
    { char: "ず", romaji: "zu", kanaItemId: "hira-zu" },
  ], "Menggunakan ち dan dakuten ず.", ["vocab-omiyage", "vocab-nihon", "vocab-chiketto"]),
  makeVocab("vocab-nihon", "Jepang", "Liburan & Perjalanan", "hiragana", "nihon", [
    { char: "に", romaji: "ni", kanaItemId: "hira-ni" },
    { char: "ほ", romaji: "ho", kanaItemId: "hira-ho" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
  ], "Bisa juga dibaca にっぽん pada konteks resmi.", ["vocab-omiyage", "vocab-chizu", "vocab-resutoran"]),
  makeVocab("vocab-resutoran", "restoran", "Liburan & Perjalanan", "katakana", "resutoran", [
    { char: "レ", romaji: "re", kanaItemId: "kata-re" },
    { char: "ス", romaji: "su", kanaItemId: "kata-su" },
    { char: "ト", romaji: "to", kanaItemId: "kata-to" },
    { char: "ラ", romaji: "ra", kanaItemId: "kata-ra" },
    { char: "ン", romaji: "n", kanaItemId: "kata-n" },
  ], "Latihan membaca gabungan レ, ス, ト, ラ, dan ン sekaligus.", ["vocab-hoteru", "vocab-chiketto", "vocab-konbini"]),
  makeVocab("vocab-chiketto", "tiket (acara / pesawat)", "Liburan & Perjalanan", "katakana", "chiketto", [
    { char: "チ", romaji: "chi", kanaItemId: "kata-chi" },
    { char: "ケ", romaji: "ke", kanaItemId: "kata-ke" },
    { char: "ッ", romaji: "t", kanaItemId: "kata-sokuon" },
    { char: "ト", romaji: "to", kanaItemId: "kata-to" },
  ], "Mengandung sokuon ッ Katakana untuk konsonan ganda 'tt'.", ["vocab-kippu", "vocab-resutoran", "vocab-hoteru"]),

  // =========================================================================
  // Kosakata Dasar Hiragana I (vocab-h02..vocab-h05 — +20 kata bertahap)
  // =========================================================================
  // Baris K (hira-u02)
  makeVocab("vocab-aka", "merah", "Kosakata Dasar Hiragana I", "hiragana", "aka", [
    { char: "あ", romaji: "a", kanaItemId: "hira-a" },
    { char: "か", romaji: "ka", kanaItemId: "hira-ka" },
  ], "Nama warna dasar dari gabungan vokal dan baris K.", ["vocab-aki", "vocab-ao", "vocab-kao"]),
  makeVocab("vocab-aki", "musim gugur", "Kosakata Dasar Hiragana I", "hiragana", "aki", [
    { char: "あ", romaji: "a", kanaItemId: "hira-a" },
    { char: "き", romaji: "ki", kanaItemId: "hira-ki" },
  ], "Salah satu dari empat musim di Jepang.", ["vocab-aka", "vocab-ike", "vocab-eki"]),
  makeVocab("vocab-kao", "wajah", "Kosakata Dasar Hiragana I", "hiragana", "kao", [
    { char: "か", romaji: "ka", kanaItemId: "hira-ka" },
    { char: "お", romaji: "o", kanaItemId: "hira-o" },
  ], "Latih perpindahan dari か ke お tanpa tertukar dengan あ.", ["vocab-aka", "vocab-koe", "vocab-ao"]),
  makeVocab("vocab-ike", "kolam", "Kosakata Dasar Hiragana I", "hiragana", "ike", [
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
    { char: "け", romaji: "ke", kanaItemId: "hira-ke" },
  ], "Bandingkan いけ (kolam) dengan えき (stasiun).", ["vocab-aki", "vocab-eki", "vocab-ie"]),
  makeVocab("vocab-koe", "suara", "Kosakata Dasar Hiragana I", "hiragana", "koe", [
    { char: "こ", romaji: "ko", kanaItemId: "hira-ko" },
    { char: "え", romaji: "e", kanaItemId: "hira-e" },
  ], "Berarti suara manusia atau binatang.", ["vocab-kao", "vocab-ie", "vocab-ue"]),

  // Baris S (hira-u03)
  makeVocab("vocab-sushi", "sushi", "Kosakata Dasar Hiragana I", "hiragana", "sushi", [
    { char: "す", romaji: "su", kanaItemId: "hira-su" },
    { char: "し", romaji: "shi", kanaItemId: "hira-shi" },
  ], "Makanan khas Jepang dari nasi cuka dan lauk.", ["vocab-isu", "vocab-ushi", "vocab-ashi"]),
  makeVocab("vocab-isu", "kursi", "Kosakata Dasar Hiragana I", "hiragana", "isu", [
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
    { char: "す", romaji: "su", kanaItemId: "hira-su" },
  ], "Benda dasar di kelas atau ruang makan.", ["vocab-sushi", "vocab-ushi", "vocab-asa"]),
  makeVocab("vocab-kasa", "payung", "Kosakata Dasar Hiragana I", "hiragana", "kasa", [
    { char: "か", romaji: "ka", kanaItemId: "hira-ka" },
    { char: "さ", romaji: "sa", kanaItemId: "hira-sa" },
  ], "Sangat berguna dihafalkan bersama あめ (hujan).", ["vocab-asa", "vocab-aka", "vocab-ashi"]),
  makeVocab("vocab-ashi", "kaki", "Kosakata Dasar Hiragana I", "hiragana", "ashi", [
    { char: "あ", romaji: "a", kanaItemId: "hira-a" },
    { char: "し", romaji: "shi", kanaItemId: "hira-shi" },
  ], "Perhatikan bunyi し tetap dibaca lembut 'shi'.", ["vocab-ushi", "vocab-kasa", "vocab-aki"]),
  makeVocab("vocab-ushi", "sapi", "Kosakata Dasar Hiragana I", "hiragana", "ushi", [
    { char: "う", romaji: "u", kanaItemId: "hira-u" },
    { char: "し", romaji: "shi", kanaItemId: "hira-shi" },
  ], "Bandingkan うし (sapi) dengan あし (kaki).", ["vocab-ashi", "vocab-sushi", "vocab-isu"]),

  // Baris T (hira-u04)
  makeVocab("vocab-kuchi", "mulut", "Kosakata Dasar Hiragana I", "hiragana", "kuchi", [
    { char: "く", romaji: "ku", kanaItemId: "hira-ku" },
    { char: "ち", romaji: "chi", kanaItemId: "hira-chi" },
  ], "Bagian tubuh; perhatikan ち dibaca 'chi'.", ["vocab-kutsu", "vocab-te", "vocab-ichi"]),
  makeVocab("vocab-te", "tangan", "Kosakata Dasar Hiragana I", "hiragana", "te", [
    { char: "て", romaji: "te", kanaItemId: "hira-te" },
  ], "Kata satu huruf yang sangat sering dipakai sehari-hari.", ["vocab-kuchi", "vocab-uta", "vocab-me"]),
  makeVocab("vocab-tokei", "jam / arloji", "Kosakata Dasar Hiragana I", "hiragana", "tokei", [
    { char: "と", romaji: "to", kanaItemId: "hira-to" },
    { char: "け", romaji: "ke", kanaItemId: "hira-ke" },
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
  ], "Gabungan けい umumnya diucapkan panjang 'kē'.", ["vocab-ike", "vocab-koe", "vocab-kuchi"]),
  makeVocab("vocab-chikatetsu", "kereta bawah tanah", "Kosakata Dasar Hiragana I", "hiragana", "chikatetsu", [
    { char: "ち", romaji: "chi", kanaItemId: "hira-chi" },
    { char: "か", romaji: "ka", kanaItemId: "hira-ka" },
    { char: "て", romaji: "te", kanaItemId: "hira-te" },
    { char: "つ", romaji: "tsu", kanaItemId: "hira-tsu" },
  ], "Latihan membaca ち, て, dan つ dalam satu kata utuh.", ["vocab-densha", "vocab-kutsu", "vocab-tokei"]),
  makeVocab("vocab-uta", "lagu", "Kosakata Dasar Hiragana I", "hiragana", "uta", [
    { char: "う", romaji: "u", kanaItemId: "hira-u" },
    { char: "た", romaji: "ta", kanaItemId: "hira-ta" },
  ], "Kata dasar untuk nyanyian atau lagu.", ["vocab-te", "vocab-ashita", "vocab-ushi"]),

  // Baris N (hira-u05)
  makeVocab("vocab-neko", "kucing", "Kosakata Dasar Hiragana I", "hiragana", "neko", [
    { char: "ね", romaji: "ne", kanaItemId: "hira-ne" },
    { char: "こ", romaji: "ko", kanaItemId: "hira-ko" },
  ], "Kata favorit pemula untuk membedakan ね dan ぬ.", ["vocab-inu", "vocab-natsu", "vocab-niku"]),
  makeVocab("vocab-inu", "anjing", "Kosakata Dasar Hiragana I", "hiragana", "inu", [
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
    { char: "ぬ", romaji: "nu", kanaItemId: "hira-nu" },
  ], "Perhatikan simpul melingkar khas huruf ぬ.", ["vocab-neko", "vocab-isu", "vocab-niku"]),
  makeVocab("vocab-natsu", "musim panas", "Kosakata Dasar Hiragana I", "hiragana", "natsu", [
    { char: "な", romaji: "na", kanaItemId: "hira-na" },
    { char: "つ", romaji: "tsu", kanaItemId: "hira-tsu" },
  ], "Lengkapi pasangan musim bersama あき (gugur).", ["vocab-neko", "vocab-kuni", "vocab-fuyu"]),
  makeVocab("vocab-kuni", "negara", "Kosakata Dasar Hiragana I", "hiragana", "kuni", [
    { char: "く", romaji: "ku", kanaItemId: "hira-ku" },
    { char: "に", romaji: "ni", kanaItemId: "hira-ni" },
  ], "Dalam percakapan sopan sering dipakai おくに.", ["vocab-niku", "vocab-kuchi", "vocab-inu"]),
  makeVocab("vocab-niku", "daging", "Kosakata Dasar Hiragana I", "hiragana", "niku", [
    { char: "に", romaji: "ni", kanaItemId: "hira-ni" },
    { char: "く", romaji: "ku", kanaItemId: "hira-ku" },
  ], "Kebalikan urutan suku kata dari くに (negara).", ["vocab-kuni", "vocab-sakana", "vocab-neko"]),

  // =========================================================================
  // Kosakata Dasar Hiragana II (vocab-h06..vocab-h09 — +20 kata bertahap)
  // =========================================================================
  // Baris H (hira-u06)
  makeVocab("vocab-hana", "bunga", "Kosakata Dasar Hiragana II", "hiragana", "hana", [
    { char: "は", romaji: "ha", kanaItemId: "hira-ha" },
    { char: "な", romaji: "na", kanaItemId: "hira-na" },
  ], "Dapat juga berarti hidung tergantung konteks.", ["vocab-hashi", "vocab-hito", "vocab-natsu"]),
  makeVocab("vocab-hito", "orang", "Kosakata Dasar Hiragana II", "hiragana", "hito", [
    { char: "ひ", romaji: "hi", kanaItemId: "hira-hi" },
    { char: "と", romaji: "to", kanaItemId: "hira-to" },
  ], "Salah satu kata benda paling dasar dalam bahasa Jepang.", ["vocab-hoshi", "vocab-hana", "vocab-fune"]),
  makeVocab("vocab-fune", "kapal / perahu", "Kosakata Dasar Hiragana II", "hiragana", "fune", [
    { char: "ふ", romaji: "fu", kanaItemId: "hira-fu" },
    { char: "ね", romaji: "ne", kanaItemId: "hira-ne" },
  ], "Lafalkan ふ lembut antara 'f' dan 'h'.", ["vocab-neko", "vocab-hito", "vocab-fuyu"]),
  makeVocab("vocab-hoshi", "bintang", "Kosakata Dasar Hiragana II", "hiragana", "hoshi", [
    { char: "ほ", romaji: "ho", kanaItemId: "hira-ho" },
    { char: "し", romaji: "shi", kanaItemId: "hira-shi" },
  ], "Bandingkan ほ (dua garis datar) dengan は (satu garis datar).", ["vocab-hashi", "vocab-hito", "vocab-hana"]),
  makeVocab("vocab-hashi", "sumpit / jembatan", "Kosakata Dasar Hiragana II", "hiragana", "hashi", [
    { char: "は", romaji: "ha", kanaItemId: "hira-ha" },
    { char: "し", romaji: "shi", kanaItemId: "hira-shi" },
  ], "Sering dipakai di meja makan (sumpit) atau petunjuk jalan (jembatan).", ["vocab-hoshi", "vocab-hana", "vocab-ashi"]),

  // Baris M (hira-u07)
  makeVocab("vocab-umi", "laut", "Kosakata Dasar Hiragana II", "hiragana", "umi", [
    { char: "う", romaji: "u", kanaItemId: "hira-u" },
    { char: "み", romaji: "mi", kanaItemId: "hira-mi" },
  ], "Kata pendek dua huruf untuk alam laut.", ["vocab-mimi", "vocab-ame", "vocab-kami"]),
  makeVocab("vocab-mimi", "telinga", "Kosakata Dasar Hiragana II", "hiragana", "mimi", [
    { char: "み", romaji: "mi", kanaItemId: "hira-mi" },
    { char: "み", romaji: "mi", kanaItemId: "hira-mi" },
  ], "Pengulangan huruf み yang mudah diingat dan ditulis.", ["vocab-umi", "vocab-me", "vocab-kami"]),
  makeVocab("vocab-me", "mata", "Kosakata Dasar Hiragana II", "hiragana", "me", [
    { char: "め", romaji: "me", kanaItemId: "hira-me" },
  ], "Perhatikan め tidak memiliki simpul ekor seperti ぬ.", ["vocab-te", "vocab-mimi", "vocab-ame"]),
  makeVocab("vocab-kami", "kertas / rambut", "Kosakata Dasar Hiragana II", "hiragana", "kami", [
    { char: "か", romaji: "ka", kanaItemId: "hira-ka" },
    { char: "み", romaji: "mi", kanaItemId: "hira-mi" },
  ], "Kata umum di sekolah (kertas) atau penampilan (rambut).", ["vocab-umi", "vocab-mimi", "vocab-machi"]),
  makeVocab("vocab-machi", "kota", "Kosakata Dasar Hiragana II", "hiragana", "machi", [
    { char: "ま", romaji: "ma", kanaItemId: "hira-ma" },
    { char: "ち", romaji: "chi", kanaItemId: "hira-chi" },
  ], "Latih perbedaan bentuk ま dengan ほ.", ["vocab-kami", "vocab-kuchi", "vocab-mise"]),

  // Baris Y (hira-u08)
  makeVocab("vocab-fuyu", "musim dingin", "Kosakata Dasar Hiragana II", "hiragana", "fuyu", [
    { char: "ふ", romaji: "fu", kanaItemId: "hira-fu" },
    { char: "ゆ", romaji: "yu", kanaItemId: "hira-yu" },
  ], "Lawan musim dari なつ (musim panas).", ["vocab-fune", "vocab-yume", "vocab-yuka"]),
  makeVocab("vocab-yume", "mimpi", "Kosakata Dasar Hiragana II", "hiragana", "yume", [
    { char: "ゆ", romaji: "yu", kanaItemId: "hira-yu" },
    { char: "め", romaji: "me", kanaItemId: "hira-me" },
  ], "Gabungan huruf melengkung ゆ dan め.", ["vocab-fuyu", "vocab-yuka", "vocab-me"]),
  makeVocab("vocab-yasui", "murah", "Kosakata Dasar Hiragana II", "hiragana", "yasui", [
    { char: "や", romaji: "ya", kanaItemId: "hira-ya" },
    { char: "す", romaji: "su", kanaItemId: "hira-su" },
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
  ], "Kata sifat-i penting saat berbelanja.", ["vocab-yasai", "vocab-yasumi", "vocab-yomu"]),
  makeVocab("vocab-yomu", "membaca", "Kosakata Dasar Hiragana II", "hiragana", "yomu", [
    { char: "よ", romaji: "yo", kanaItemId: "hira-yo" },
    { char: "む", romaji: "mu", kanaItemId: "hira-mu" },
  ], "Kata kerja dasar saat belajar membaca buku.", ["vocab-nomu", "vocab-yume", "vocab-yasui"]),
  makeVocab("vocab-yuka", "lantai", "Kosakata Dasar Hiragana II", "hiragana", "yuka", [
    { char: "ゆ", romaji: "yu", kanaItemId: "hira-yu" },
    { char: "か", romaji: "ka", kanaItemId: "hira-ka" },
  ], "Bagian dalam rumah bersama いえ (rumah) dan へや (kamar).", ["vocab-fuyu", "vocab-yume", "vocab-yama"]),

  // Baris R (hira-u09)
  makeVocab("vocab-haru", "musim semi", "Kosakata Dasar Hiragana II", "hiragana", "haru", [
    { char: "は", romaji: "ha", kanaItemId: "hira-ha" },
    { char: "る", romaji: "ru", kanaItemId: "hira-ru" },
  ], "Musim bunga sakura; melengkapi 4 musim (はる・なつ・あき・ふゆ).", ["vocab-hana", "vocab-hiru", "vocab-yoru"]),
  makeVocab("vocab-tori", "burung", "Kosakata Dasar Hiragana II", "hiragana", "tori", [
    { char: "と", romaji: "to", kanaItemId: "hira-to" },
    { char: "り", romaji: "ri", kanaItemId: "hira-ri" },
  ], "Bandingkan huruf り dengan い agar tidak tertukar.", ["vocab-shiro", "vocab-kuro", "vocab-hito"]),
  makeVocab("vocab-shiro", "putih", "Kosakata Dasar Hiragana II", "hiragana", "shiro", [
    { char: "し", romaji: "shi", kanaItemId: "hira-shi" },
    { char: "ろ", romaji: "ro", kanaItemId: "hira-ro" },
  ], "Perhatikan ろ tidak memiliki simpul di ujung seperti る.", ["vocab-kuro", "vocab-sora", "vocab-tori"]),
  makeVocab("vocab-kuro", "hitam", "Kosakata Dasar Hiragana II", "hiragana", "kuro", [
    { char: "く", romaji: "ku", kanaItemId: "hira-ku" },
    { char: "ろ", romaji: "ro", kanaItemId: "hira-ro" },
  ], "Pasangan warna kontras dari しろ (putih).", ["vocab-shiro", "vocab-kuruma", "vocab-aka"]),
  makeVocab("vocab-aruku", "berjalan kaki", "Kosakata Dasar Hiragana II", "hiragana", "aruku", [
    { char: "あ", romaji: "a", kanaItemId: "hira-a" },
    { char: "る", romaji: "ru", kanaItemId: "hira-ru" },
    { char: "く", romaji: "ku", kanaItemId: "hira-ku" },
  ], "Kata kerja dasar dari kombinasi あ・る・く.", ["vocab-haru", "vocab-kuro", "vocab-neru"]),

  // =========================================================================
  // Tambahan Salam & Ungkapan Sopan (vocab-h10 — +5 kata)
  // =========================================================================
  makeVocab("vocab-iie", "tidak / bukan", "Salam & Ungkapan Dasar", "hiragana", "iie", [
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
    { char: "え", romaji: "e", kanaItemId: "hira-e" },
  ], "Lawan kata dari はい (ya). Perhatikan dua い berurutan.", ["vocab-hai", "vocab-ie", "vocab-onegai"]),
  makeVocab("vocab-onegai", "tolong / permohonan", "Salam & Ungkapan Dasar", "hiragana", "onegai", [
    { char: "お", romaji: "o", kanaItemId: "hira-o" },
    { char: "ね", romaji: "ne", kanaItemId: "hira-ne" },
    { char: "が", romaji: "ga", kanaItemId: "hira-ga" },
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
  ], "Bentuk sopannya おねがいします (mohon bantuannya / tolong).", ["vocab-gomennasai", "vocab-genki", "vocab-arigatou"]),
  makeVocab("vocab-gomennasai", "maaf (lebih akrab)", "Salam & Ungkapan Dasar", "hiragana", "gomennasai", [
    { char: "ご", romaji: "go", kanaItemId: "hira-go" },
    { char: "め", romaji: "me", kanaItemId: "hira-me" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
    { char: "な", romaji: "na", kanaItemId: "hira-na" },
    { char: "さ", romaji: "sa", kanaItemId: "hira-sa" },
    { char: "い", romaji: "i", kanaItemId: "hira-i" },
  ], "Biasanya digunakan kepada teman, keluarga, atau orang dekat.", ["vocab-sumimasen", "vocab-onegai", "vocab-sayounara"]),
  makeVocab("vocab-genki", "sehat / bersemangat", "Salam & Ungkapan Dasar", "hiragana", "genki", [
    { char: "げ", romaji: "ge", kanaItemId: "hira-ge" },
    { char: "ん", romaji: "n", kanaItemId: "hira-n" },
    { char: "き", romaji: "ki", kanaItemId: "hira-ki" },
  ], "Sering muncul pada sapaan おげんきですか (apa kabar?).", ["vocab-onegai", "vocab-wakarimasu", "vocab-hai"]),
  makeVocab("vocab-wakarimasu", "mengerti / paham", "Salam & Ungkapan Dasar", "hiragana", "wakarimasu", [
    { char: "わ", romaji: "wa", kanaItemId: "hira-wa" },
    { char: "か", romaji: "ka", kanaItemId: "hira-ka" },
    { char: "り", romaji: "ri", kanaItemId: "hira-ri" },
    { char: "ま", romaji: "ma", kanaItemId: "hira-ma" },
    { char: "す", romaji: "su", kanaItemId: "hira-su" },
  ], "Respons penting saat belajar atau menerima penjelasan.", ["vocab-genki", "vocab-sumimasen", "vocab-konnichiwa"]),

  // =========================================================================
  // Kosakata Dasar Katakana (vocab-k01..vocab-k05 — +25 kata bertahap)
  // =========================================================================
  // kata-u03
  makeVocab("vocab-aisu", "es krim", "Kosakata Dasar Katakana", "katakana", "aisu", [
    { char: "ア", romaji: "a", kanaItemId: "kata-a" },
    { char: "イ", romaji: "i", kanaItemId: "kata-i" },
    { char: "ス", romaji: "su", kanaItemId: "kata-su" },
  ], "Bentuk pendek dari アイスクリーム yang sangat umum di Jepang.", ["vocab-ika", "vocab-kokoa", "vocab-akusesu"]),
  makeVocab("vocab-ika", "cumi-cumi", "Kosakata Dasar Katakana", "katakana", "ika", [
    { char: "イ", romaji: "i", kanaItemId: "kata-i" },
    { char: "カ", romaji: "ka", kanaItemId: "kata-ka" },
  ], "Kata dua huruf Katakana yang tajam dan mudah diingat.", ["vocab-aisu", "vocab-kiui", "vocab-kokoa"]),
  makeVocab("vocab-kokoa", "cokelat panas (kakao)", "Kosakata Dasar Katakana", "katakana", "kokoa", [
    { char: "コ", romaji: "ko", kanaItemId: "kata-ko" },
    { char: "コ", romaji: "ko", kanaItemId: "kata-ko" },
    { char: "ア", romaji: "a", kanaItemId: "kata-a" },
  ], "Latih sudut siku tajam huruf コ secara berulang.", ["vocab-aisu", "vocab-ika", "vocab-koohii"]),
  makeVocab("vocab-kiui", "buah kiwi", "Kosakata Dasar Katakana", "katakana", "kiui", [
    { char: "キ", romaji: "ki", kanaItemId: "kata-ki" },
    { char: "ウ", romaji: "u", kanaItemId: "kata-u" },
    { char: "イ", romaji: "i", kanaItemId: "kata-i" },
  ], "Latihan membaca キ, ウ, dan イ sekaligus.", ["vocab-aisu", "vocab-ika", "vocab-akusesu"]),
  makeVocab("vocab-akusesu", "akses", "Kosakata Dasar Katakana", "katakana", "akusesu", [
    { char: "ア", romaji: "a", kanaItemId: "kata-a" },
    { char: "ク", romaji: "ku", kanaItemId: "kata-ku" },
    { char: "セ", romaji: "se", kanaItemId: "kata-se" },
    { char: "ス", romaji: "su", kanaItemId: "kata-su" },
  ], "Sering dijumpai di situs web dan peta stasiun.", ["vocab-aisu", "vocab-kurasu", "vocab-kiui"]),

  // kata-u05
  makeVocab("vocab-tesuto", "ujian / tes", "Kosakata Dasar Katakana", "katakana", "tesuto", [
    { char: "テ", romaji: "te", kanaItemId: "kata-te" },
    { char: "ス", romaji: "su", kanaItemId: "kata-su" },
    { char: "ト", romaji: "to", kanaItemId: "kata-to" },
  ], "Kata serapan dari 'test' dengan vokal penutup 'u' dan 'o'.", ["vocab-tenisu", "vocab-takosu", "vocab-tomato"]),
  makeVocab("vocab-tenisu", "tenis", "Kosakata Dasar Katakana", "katakana", "tenisu", [
    { char: "テ", romaji: "te", kanaItemId: "kata-te" },
    { char: "ニ", romaji: "ni", kanaItemId: "kata-ni" },
    { char: "ス", romaji: "su", kanaItemId: "kata-su" },
  ], "Bandingkan bentuk ニ (dua garis) dengan ミ (tiga garis).", ["vocab-tesuto", "vocab-nekutai", "vocab-takosu"]),
  makeVocab("vocab-nekutai", "dasi", "Kosakata Dasar Katakana", "katakana", "nekutai", [
    { char: "ネ", romaji: "ne", kanaItemId: "kata-ne" },
    { char: "ク", romaji: "ku", kanaItemId: "kata-ku" },
    { char: "タ", romaji: "ta", kanaItemId: "kata-ta" },
    { char: "イ", romaji: "i", kanaItemId: "kata-i" },
  ], "Berasal dari kata 'necktie'.", ["vocab-tenisu", "vocab-takosu", "vocab-tsuna"]),
  makeVocab("vocab-takosu", "taco", "Kosakata Dasar Katakana", "katakana", "takosu", [
    { char: "タ", romaji: "ta", kanaItemId: "kata-ta" },
    { char: "コ", romaji: "ko", kanaItemId: "kata-ko" },
    { char: "ス", romaji: "su", kanaItemId: "kata-su" },
  ], "Latih perbedaan sudut ク dan タ.", ["vocab-tesuto", "vocab-tsuna", "vocab-kokoa"]),
  makeVocab("vocab-tsuna", "tuna", "Kosakata Dasar Katakana", "katakana", "tsuna", [
    { char: "ツ", romaji: "tsu", kanaItemId: "kata-tsu" },
    { char: "ナ", romaji: "na", kanaItemId: "kata-na" },
  ], "Perhatikan goresan ツ turun ke bawah, berbeda dengan シ.", ["vocab-takosu", "vocab-nekutai", "vocab-tenisu"]),

  // kata-u07
  makeVocab("vocab-tomato", "tomat", "Kosakata Dasar Katakana", "katakana", "tomato", [
    { char: "ト", romaji: "to", kanaItemId: "kata-to" },
    { char: "マ", romaji: "ma", kanaItemId: "kata-ma" },
    { char: "ト", romaji: "to", kanaItemId: "kata-to" },
  ], "Pola simetris ト・マ・ト yang sangat mudah dibaca.", ["vocab-memo", "vocab-masuku", "vocab-tesuto"]),
  makeVocab("vocab-memo", "catatan singkat", "Kosakata Dasar Katakana", "katakana", "memo", [
    { char: "メ", romaji: "me", kanaItemId: "kata-me" },
    { char: "モ", romaji: "mo", kanaItemId: "kata-mo" },
  ], "Berasal dari kata 'memo' — dua huruf ringkas.", ["vocab-tomato", "vocab-anime", "vocab-nooto"]),
  makeVocab("vocab-masuku", "masker", "Kosakata Dasar Katakana", "katakana", "masuku", [
    { char: "マ", romaji: "ma", kanaItemId: "kata-ma" },
    { char: "ス", romaji: "su", kanaItemId: "kata-su" },
    { char: "ク", romaji: "ku", kanaItemId: "kata-ku" },
  ], "Sangat umum ditemui di apotek dan minimarket Jepang.", ["vocab-sumaho", "vocab-tomato", "vocab-tesuto"]),
  makeVocab("vocab-sumaho", "ponsel pintar", "Kosakata Dasar Katakana", "katakana", "sumaho", [
    { char: "ス", romaji: "su", kanaItemId: "kata-su" },
    { char: "マ", romaji: "ma", kanaItemId: "kata-ma" },
    { char: "ホ", romaji: "ho", kanaItemId: "kata-ho" },
  ], "Singkatan sehari-hari dari スマートフォン (smartphone).", ["vocab-masuku", "vocab-anime", "vocab-pasokon"]),
  makeVocab("vocab-anime", "anime", "Kosakata Dasar Katakana", "katakana", "anime", [
    { char: "ア", romaji: "a", kanaItemId: "kata-a" },
    { char: "ニ", romaji: "ni", kanaItemId: "kata-ni" },
    { char: "メ", romaji: "me", kanaItemId: "kata-me" },
  ], "Kata serapan dari 'animation' yang terkenal di seluruh dunia.", ["vocab-memo", "vocab-sumaho", "vocab-tomato"]),

  // kata-u10
  makeVocab("vocab-kurasu", "kelas", "Kosakata Dasar Katakana", "katakana", "kurasu", [
    { char: "ク", romaji: "ku", kanaItemId: "kata-ku" },
    { char: "ラ", romaji: "ra", kanaItemId: "kata-ra" },
    { char: "ス", romaji: "su", kanaItemId: "kata-su" },
  ], "Bandingkan huruf ク, ラ, dan ス agar tajam dan akurat.", ["vocab-taoru", "vocab-akusesu", "vocab-basu"]),
  makeVocab("vocab-remon", "lemon", "Kosakata Dasar Katakana", "katakana", "remon", [
    { char: "レ", romaji: "re", kanaItemId: "kata-re" },
    { char: "モ", romaji: "mo", kanaItemId: "kata-mo" },
    { char: "ン", romaji: "n", kanaItemId: "kata-n" },
  ], "Latih goresan miring ke atas pada ン (n).", ["vocab-meron", "vocab-eakon", "vocab-memo"]),
  makeVocab("vocab-meron", "melon", "Kosakata Dasar Katakana", "katakana", "meron", [
    { char: "メ", romaji: "me", kanaItemId: "kata-me" },
    { char: "ロ", romaji: "ro", kanaItemId: "kata-ro" },
    { char: "ン", romaji: "n", kanaItemId: "kata-n" },
  ], "Bandingkan ロ (kotak) dengan コ (terbuka di kiri).", ["vocab-remon", "vocab-eakon", "vocab-kokoa"]),
  makeVocab("vocab-taoru", "handuk", "Kosakata Dasar Katakana", "katakana", "taoru", [
    { char: "タ", romaji: "ta", kanaItemId: "kata-ta" },
    { char: "オ", romaji: "o", kanaItemId: "kata-o" },
    { char: "ル", romaji: "ru", kanaItemId: "kata-ru" },
  ], "Berasal dari kata 'towel'.", ["vocab-kurasu", "vocab-hoteru", "vocab-takosu"]),
  makeVocab("vocab-eakon", "pendingin ruangan (AC)", "Kosakata Dasar Katakana", "katakana", "eakon", [
    { char: "エ", romaji: "e", kanaItemId: "kata-e" },
    { char: "ア", romaji: "a", kanaItemId: "kata-a" },
    { char: "コ", romaji: "ko", kanaItemId: "kata-ko" },
    { char: "ン", romaji: "n", kanaItemId: "kata-n" },
  ], "Singkatan dari 'air conditioner'.", ["vocab-remon", "vocab-meron", "vocab-kokoa"]),

  // kata-u13
  makeVocab("vocab-banana", "pisang", "Kosakata Dasar Katakana", "katakana", "banana", [
    { char: "バ", romaji: "ba", kanaItemId: "kata-ba" },
    { char: "ナ", romaji: "na", kanaItemId: "kata-na" },
    { char: "ナ", romaji: "na", kanaItemId: "kata-na" },
  ], "Latih dakuten バ diikuti dua ナ.", ["vocab-sarada", "vocab-basu", "vocab-pan"]),
  makeVocab("vocab-terebi", "televisi", "Kosakata Dasar Katakana", "katakana", "terebi", [
    { char: "テ", romaji: "te", kanaItemId: "kata-te" },
    { char: "レ", romaji: "re", kanaItemId: "kata-re" },
    { char: "ビ", romaji: "bi", kanaItemId: "kata-bi" },
  ], "Latih dakuten ビ dengan tanda tenten.", ["vocab-tesuto", "vocab-pen", "vocab-konbini"]),
  makeVocab("vocab-pen", "pulpen / pena", "Kosakata Dasar Katakana", "katakana", "pen", [
    { char: "ペ", romaji: "pe", kanaItemId: "kata-pe" },
    { char: "ン", romaji: "n", kanaItemId: "kata-n" },
  ], "Handakuten ペ memakai lingkaran kecil (maru).", ["vocab-pan", "vocab-doa", "vocab-remon"]),
  makeVocab("vocab-doa", "pintu", "Kosakata Dasar Katakana", "katakana", "doa", [
    { char: "ド", romaji: "do", kanaItemId: "kata-do" },
    { char: "ア", romaji: "a", kanaItemId: "kata-a" },
  ], "Berasal dari kata 'door'.", ["vocab-pen", "vocab-sarada", "vocab-kokoa"]),
  makeVocab("vocab-sarada", "salad", "Kosakata Dasar Katakana", "katakana", "sarada", [
    { char: "サ", romaji: "sa", kanaItemId: "kata-sa" },
    { char: "ラ", romaji: "ra", kanaItemId: "kata-ra" },
    { char: "ダ", romaji: "da", kanaItemId: "kata-da" },
  ], "Latih dakuten ダ bersama サ dan ラ.", ["vocab-banana", "vocab-doa", "vocab-kurasu"]),
];
