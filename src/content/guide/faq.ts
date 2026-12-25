export interface GuideSection {
  id: string;
  title: string;
  description: string;
  points: readonly string[];
}

export interface BenchmarkReference {
  id: string;
  title: string;
  role: string;
  note: string;
}

export interface FaqItem {
  id: string;
  category: "Umum" | "Belajar" | "Latihan" | "Progres";
  question: string;
  answer: string;
}

export interface TermItem {
  id: string;
  term: string;
  reading?: string;
  definition: string;
  example?: string;
}

export const ABOUT_SECTIONS: readonly GuideSection[] = [
  {
    id: "about-purpose",
    title: "Tentang Benkyoushimasu",
    description:
      "Aplikasi belajar bahasa Jepang personal yang dirancang untuk membangun pemahaman huruf, bunyi, ingatan, dan tulisan secara bertahap tanpa tekanan target harian.",
    points: [
      "Seluruh antarmuka, penjelasan materi, dan umpan balik disajikan dalam Bahasa Indonesia.",
      "Dirancang responsif untuk desktop maupun ponsel dan dapat dipasang sebagai PWA.",
      "Tidak ada hukuman jika Anda melewatkan hari belajar — ritme sepenuhnya mengikuti kesiapan Anda.",
    ],
  },
  {
    id: "about-principles",
    title: "Prinsip Belajar Bertahap",
    description:
      "Menyelesaikan satu pelajaran tidak otomatis berarti materi langsung dikuasai. Kemampuan diukur lewat bukti latihan yang konsisten dari waktu ke waktu.",
    points: [
      "Setiap kemampuan (mengenal visual, mengenal suara, mengingat, dan menulis) dilacak terpisah agar titik lemah cepat terlihat.",
      "Bantuan romaji dan contoh bentuk dikurangi perlahan saat jawaban Anda mulai stabil.",
      "Kesulitan menulis tidak akan menghalangi Anda melanjutkan unit pengenalan dan membaca berikutnya.",
    ],
  },
] as const;

export const BENCHMARK_REFERENCES: readonly BenchmarkReference[] = [
  {
    id: "ref-jf-standard",
    title: "JF Standard A1 (Can-do)",
    role: "Acuan tujuan belajar",
    note: "Menentukan sasaran praktis apa yang mampu dilakukan pembelajar pada setiap unit.",
  },
  {
    id: "ref-minato",
    title: "JF e-Learning Minato (A1)",
    role: "Acuan urutan huruf",
    note: "Dasar pengelompokan Hiragana dan Katakana mulai dari Gojūon hingga karakter turunan.",
  },
  {
    id: "ref-irodori",
    title: "Irodori Starter A1 (Edisi Bahasa Indonesia)",
    role: "Acuan konteks pemula",
    note: "Menjadi patokan pilihan kosakata dasar dan penjelasan ramah pembelajar Indonesia.",
  },
  {
    id: "ref-marugoto-jlpt",
    title: "Marugoto Starter A1 & JLPT N5",
    role: "Acuan cakupan materi",
    note: "Menjaga keselarasan kosakata tematik dan target dasar untuk tahap lanjut.",
  },
  {
    id: "ref-animcjk",
    title: "AnimCJK (parsimonhi/animCJK)",
    role: "Acuan urutan goresan",
    note: "Referensi arah, jumlah, dan bentuk goresan pada latihan menulis tangan berbasis aturan.",
  },
] as const;

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "faq-belajar-vs-latihan",
    category: "Umum",
    question: "Apa bedanya halaman Belajar dan halaman Latihan?",
    answer:
      "Halaman Belajar berjalan terstruktur per unit (mengulas materi lama, mengenalkan huruf baru, lalu latihan campuran). Halaman Latihan dipakai untuk memperkuat kemampuan tertentu secara fleksibel sesuai kebutuhan Anda — baik berdasarkan kemampuan maupun berdasarkan kelompok huruf.",
  },
  {
    id: "faq-selesai-bukan-dikuasai",
    category: "Progres",
    question:
      "Kenapa unit yang sudah selesai di Belajar belum otomatis berstatus Dikuasai?",
    answer:
      "Karena sekali berhasil dalam satu sesi belum menjamin ingatan jangka panjang. Status Dikuasai baru diberikan setelah Anda menunjukkan jawaban akurat, mandiri tanpa petunjuk berlebih, dan konsisten di beberapa kali latihan maupun variasi soal.",
  },
  {
    id: "faq-status-kemampuan",
    category: "Progres",
    question:
      "Apa arti angka pada Belum Dikuasai, Berkembang, dan Dikuasai?",
    answer:
      "Setiap huruf memiliki catatan terpisah untuk tiap kemampuan yang sudah dilatih (pengenalan visual, pengenalan suara, ingatan, dan menulis tangan). Belum Dikuasai berarti masih tahap awal atau sering keliru; Berkembang berarti sudah mulai konsisten namun masih butuh penguatan; Dikuasai berarti sudah stabil dan hanya perlu diulang ringan saat jadwalnya tiba.",
  },
  {
    id: "faq-keluar-tengah-sesi",
    category: "Belajar",
    question:
      "Kenapa keluar di tengah sesi Belajar menghapus progres sesi tersebut?",
    answer:
      "Satu unit Belajar dianggap sebagai satu paket utuh: ulas ulang, materi baru, dan latihan campuran. Jika Anda berhenti di tengah, hasil sementara tidak disimpan agar data kemampuan tetap akurat mencerminkan unit yang benar-benar tuntas. Sebaliknya, pada mode Latihan, setiap soal yang selesai langsung tersimpan otomatis.",
  },
  {
    id: "faq-mode-menulis",
    category: "Latihan",
    question:
      "Apa bedanya mode Menjiplak, Menyalin, dan Tulis Mandiri?",
    answer:
      "Menjiplak menampilkan garis panduan dan titik awal bernomor untuk mengenali alur goresan (dicatat sebagai pengenalan awal). Menyalin menampilkan contoh di luar kotak gambar agar Anda melatih proporsi tangan tanpa jiplakan. Tulis Mandiri hanya memberi bunyi/romaji sehingga benar-benar menguji ingatan bentuk huruf.",
  },
  {
    id: "faq-default-materi-terpelajari",
    category: "Latihan",
    question:
      "Kenapa halaman Latihan secara default hanya menampilkan huruf yang sudah dipelajari?",
    answer:
      "Agar latihan tetap selaras dengan progres Belajar Anda dan tidak membingungkan dengan huruf baru yang belum diperkenalkan. Jika belum menyelesaikan unit apa pun, sistem membatasi pratinjau ke Unit 1 (あいうえお). Anda tetap bisa mengaktifkan opsi 'Sertakan materi belum dipelajari' kapan saja untuk mencoba huruf lain.",
  },
  {
    id: "faq-pengulangan",
    category: "Latihan",
    question: "Bagaimana cara kerja jadwal pengulangan materi?",
    answer:
      "Sistem memantau huruf yang mulai jarang dilatih, memiliki riwayat salah berulang, atau sudah mendekati jadwal ulang. Materi tersebut akan diprioritaskan pada Rekomendasi Latihan maupun bagian ulas ulang di awal unit Belajar berikutnya.",
  },
  {
    id: "faq-materi-berikutnya",
    category: "Umum",
    question: "Materi dan fitur apa saja yang sudah aktif saat ini?",
    answer:
      "Hiragana (105 karakter), Katakana (106 karakter termasuk ッ dan ー), Kosakata Pemula (90 kata dalam 9 topik harian), 5 kemampuan latihan (Pengenalan, Ingatan, Menulis Tangan, Membaca Dasar, Mendengarkan Dasar), halaman Progres lengkap dengan grafik tren 14 hari serta kalender konsistensi, dan halaman Riwayat untuk memantau pola kesalahan serta perkembangan mastery.",
  },
  {
    id: "faq-progres-riwayat-pwa",
    category: "Progres",
    question: "Bagaimana cara membaca halaman Progres, Riwayat, dan memasang aplikasi sebagai PWA?",
    answer:
      "Halaman Progres menampilkan perkembangan per materi, ringkasan keenam kemampuan, tren 14 hari, dan kalender konsistensi 12 minggu tanpa penalti absen. Halaman Riwayat merangkum pola kesalahan berulang serta alasan naik/turunnya status mastery lengkap dengan tombol Latih langsung. Untuk memasang PWA, buka menu browser Anda (Install App / Tambah ke Layar Utama).",
  },
  {
    id: "faq-romaji-progresif",
    category: "Belajar",
    question: "Bagaimana cara kerja Romaji Progresif per karakter?",
    answer:
      "Saat membaca kosakata, setiap huruf dicek tingkat penguasaannya secara terpisah. Huruf yang masih baru atau sedang dikuatkan tetap menampilkan romaji, huruf yang mulai akrab menampilkan tanda titik yang dapat diketuk untuk mengintip, dan huruf yang sudah mandiri menyembunyikan romaji secara otomatis.",
  },
  {
    id: "faq-buka-katakana-kosakata",
    category: "Belajar",
    question: "Apakah saya harus menuntaskan semua Hiragana dulu sebelum belajar Katakana atau Kosakata?",
    answer:
      "Tidak perlu. Jalur Katakana dapat dimulai kapan saja dari Unit 1. Sementara itu, Unit 1 Kosakata Pemula sudah langsung terbuka begitu Anda menyelesaikan Unit 1 Hiragana (あいうえお), dan unit kosakata berikutnya terbuka bertahap sesuai huruf yang dipakai di dalamnya.",
  },
] as const;

export const GLOSSARY_TERMS: readonly TermItem[] = [
  {
    id: "term-gojuon",
    term: "Gojūon",
    reading: "ごじゅうおん",
    definition:
      "Susunan 46 huruf dasar Hiragana atau Katakana yang menjadi fondasi bunyi bahasa Jepang.",
    example: "あ, い, う, え, お, か, き, く, け, こ",
  },
  {
    id: "term-dakuten",
    term: "Dakuten",
    reading: "だくてん (゛)",
    definition:
      "Dua garis kecil di kanan atas huruf untuk mengubah bunyi konsonan menjadi lebih bersuara (seperti k → g, s → z, t → d, h → b).",
    example: "か (ka) → が (ga), さ (sa) → ざ (za)",
  },
  {
    id: "term-handakuten",
    term: "Handakuten",
    reading: "はんだくてん (゜)",
    definition:
      "Tanda lingkaran kecil di kanan atas huruf baris 'h' untuk menghasilkan bunyi 'p'.",
    example: "は (ha) → ぱ (pa), ひ (hi) → ぴ (pi)",
  },
  {
    id: "term-yoon",
    term: "Yōon",
    reading: "ようおん",
    definition:
      "Bunyi gabungan yang dibentuk dengan menempelkan huruf や, ゆ, atau よ berukuran kecil setelah huruf berakhiran 'i'.",
    example: "きゃ (kya), しゅ (shu), ちょ (cho)",
  },
  {
    id: "term-sokuon",
    term: "Sokuon",
    reading: "そくおん (っ)",
    definition:
      "Huruf つ kecil yang menandai jeda singkat atau konsonan ganda pada bunyi berikutnya.",
    example: "きって (kitte — perangko)",
  },
  {
    id: "term-mora",
    term: "Mora",
    reading: "拍 (haku)",
    definition:
      "Satuan ketukan bunyi dalam bahasa Jepang yang durasinya relatif setara. Satu huruf dasar maupun Sokuon biasanya dihitung satu ketukan.",
    example: "きって terdiri dari 3 ketukan: き · っ · て (ki-t-te).",
  },
  {
    id: "term-mastery-vs-readiness",
    term: "Mastery vs Kesiapan",
    definition:
      "Mastery mengukur seberapa mantap Anda menguasai suatu kemampuan tertentu. Kesiapan menentukan apakah Anda sudah siap membuka unit Belajar berikutnya — jadi unit baru tetap bisa dibuka walau kemampuan menulis masih berkembang.",
  },
  {
    id: "term-choonpu",
    term: "Chōonpu",
    reading: "ちょうおんぷ (ー)",
    definition:
      "Tanda garis panjang mendatar pada Katakana untuk memanjangkan bunyi vokal karakter sebelumnya selama satu ketukan.",
    example: "コーヒー (kōhī — kopi), ケーキ (kēki — kue)",
  },
  {
    id: "term-progressive-romaji",
    term: "Romaji Progresif",
    definition:
      "Sistem bantuan bunyi yang tampil atau menghilang per karakter di dalam sebuah kata sesuai penguasaan masing-masing huruf, bukan sekaligus seluruh kata.",
    example: "Pada さくら, bila さ sudah mandiri namun く masih baru, romaji hanya tampil di atas く.",
  },
  {
    id: "term-cross-competency",
    term: "Penguatan Lintas Kompetensi",
    definition:
      "Di dalam satu sesi Latihan, sebagian besar soal fokus pada kemampuan pilihan Anda dan sisanya menyelipkan sedikit latihan kemampuan terkait agar ingatan tetap saling terhubung.",
    example: "Saat melatih Ingatan, sesekali muncul pengenalan suara singkat untuk huruf yang sama.",
  },
] as const;
