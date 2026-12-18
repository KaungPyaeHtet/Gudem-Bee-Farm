// Builds the content editor's form definition (cms/config.yml) from content.json, so the forms always match the content.
// Run from the project folder after changing the structure of content.json (new keys, new sections):
//   node tools/make-cms-config.mjs
// tools/check.mjs runs the same builder and fails if cms/config.yml is out of date.
// The file is written as JSON, which is also valid YAML (Sveltia CMS and Decap CMS both read it).
// No packages needed (plain Node.js 18+).
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const REPO = "KaungPyaeHtet/Gudem-Bee-Farm"; // owner/name on GitHub: change it if the repository moves
export const SITE = "https://gudem-bee-farm.vercel.app";

// Section order and names in the editor. Keys not listed here come after, with a generated label.
// Labels are "Bahasa Indonesia (English)": most editors (farm staff, Politeknik students) read Indonesian first.
// Hints are in Indonesian. The editor's own buttons (Save, Add, Expand All...) stay English: Sveltia CMS 5.1 has no Indonesian.
const SECTIONS = {
  products: ["Produk toko (Shop products)", "Apa yang bisa dibeli pengunjung. Harga dari daftar harga kebun. Madu: tulis rasa dan tekstur saja, jangan khasiat kesehatan."],
  bees: ["Lebah dan cerita (Bees and stories)", "Lebah dan halaman ceritanya. Spesies baru: tombol Add Bee (dapat papan QR sendiri di halaman Poster QR). Jangan ubah id atau nomor sarang lebah yang sudah ada: keduanya tercetak di papan QR. Menyembunyikan lebah: halaman staf (Lebah & toko)."],
  farm: ["Kebun (Farm)", "Nama kebun, tempat, Instagram dan sambutan Pak Meldi."],
  contact: ["Kontak (Contact)", "Nomor telepon kebun di halaman Bantuan."],
  faq: ["Pertanyaan (FAQ)", "Pertanyaan dan jawaban di halaman Bantuan."],
  funFacts: ["Tentang madu kami (About our honey)", "Fakta singkat di bawah toko. Hanya rasa dan fakta kebun, tanpa klaim kesehatan."],
  about: ["Kisah kami (Our story)", "Sejarah kebun di halaman Selamat datang."],
  passport: ["Paspor (Passport)", "Cara kerja, tips dan kartu keamanan lebah."],
  ranks: ["Peringkat (Ranks)", "Peringkat di halaman Selesai menurut jumlah lebah yang ditemukan."],
  tour: ["Tur kunjungan pertama (First-visit tour)", "Langkah-langkah tur singkat. Jangan ubah \"target\" (menunjuk ke sebuah tombol)."],
  posters: ["Poster QR (QR posters)", "Teks di poster START dan FINISH."],
  feedback: ["Pertanyaan halaman Selesai (Finish page questions)", "Dua pertanyaan sekali ketuk. Jangan ubah id-nya (itu jawaban yang disimpan)."],
  places: ["Tempat di peta (Map places)", "Nama dan catatan tempat di peta kebun."],
  ui: ["Tombol dan label (Buttons and labels)", "Semua tombol dan label di panduan. Nama kolom di sini teknis: kotak Inggris (English) menunjukkan teksnya. Tulis {bees}, bukan angka jumlah lebah; kata dalam {kurung kurawal} biarkan apa adanya."],
  credits: ["Kredit (Credits)", "Siapa yang membuat panduan (halaman Selamat datang dan Bantuan). Logo hanya dari file resmi."],
  languages: ["Bahasa (Languages)", "Bahasa panduan. Jangan diubah."],
};

// What one item of a list is called: the editor's button then says "Add Produk", "Add Halaman"...
const SINGULAR = { products: "Produk", "bees.*.story": "Halaman", faq: "Pertanyaan", funFacts: "Fakta", places: "Tempat",
  ranks: "Peringkat", tour: "Langkah", highlights: "Keistimewaan" };

// Field names in Indonesian (English). Keys not listed (mostly the technical names in "Buttons and labels") keep an
// English label made from the key.
const NAMES = {
  name: "Nama (Name)", short: "Nama pendek (Short name)", scientific: "Nama ilmiah (Scientific name)", temper: "Label keamanan (Safety label)",
  product: "Produk (Product)", photo: "Foto (Photo)", credit: "Kredit foto (Credit)", license: "Lisensi (License)", link: "Tautan (Link)",
  src: "File (Source)", fit: "Tampilan foto (Fit)", story: "Halaman cerita (Story pages)", title: "Judul (Title)", text: "Teks (Text)",
  tag: "Label kecil (Tag)", suit: "Kartu baju lebah (Bee suit card)", voice: "Suara (Voice)", gif: "Animasi lebah (Animation)", id: "Id",
  sign: "Nomor sarang (Hive number)", group: "Kelompok (Group)", size: "Ukuran (Size)", price: "Harga (Price)",
  description: "Deskripsi (Description)", image: "Foto (Image)", q: "Pertanyaan (Question)", a: "Jawaban (Answer)", note: "Catatan (Note)",
  min: "Minimal lebah (Bees needed)", target: "Target (teknis)", items: "Daftar (Items)", label: "Label", steps: "Langkah (Steps)",
  tips: "Tips", quote: "Kutipan (Quote)", number: "Nomor (Number)", num: "Nomor (Number)", code: "Kode (Code)", host: "Tuan rumah (Host)",
  orgs: "Organisasi (Organisations)", logo: "Logo", with: "Bersama (Together with)", place: "Tempat (Place)", video: "Video",
  poster: "Gambar awal video (Poster)", instagram: "Instagram", reviewUrl: "Link ulasan Google (Google review link)", guide: "Pemandu: Pak Meldi (Guide)", points: "Poin (Points)",
  rate: "Penilaian (Rating)", from: "Asal pengunjung (Where from)", safety: "Keamanan lebah (Bee safety)", startTitle: "Judul START (Start title)",
  startBubble: "Teks START (Start text)", endTitle: "Judul FINISH (Finish title)", endBubble: "Teks FINISH (Finish text)",
};

// Per-field settings by path ("bees.*.id" = the id of every bee). Anything not listed is inferred from the content.
const LIST_SUMMARY = {
  products: "{{name.en}} · {{price}}", bees: "Hive {{sign}}: {{short}}", "bees.*.story": "{{title.en}} {{text.en}}",
  faq: "{{q.en}}", funFacts: "{{text.en}}", places: "{{name.en}}", ranks: "{{title.en}}", tour: "{{text.en}}",
};
const OVERRIDES = {
  bees: { allow_add: true, allow_remove: true, allow_reorder: false, label_singular: "Bee",
    hint: "Menghapus lebah (✕ di kanan atas lebah, lalu OK): hanya untuk lebah baru yang papan QR-nya belum dicetak. Lebah yang papannya sudah dicetak tidak bisa dihapus (publikasi diblokir); sembunyikan dengan saklar di halaman staf." },
  "bees.*.id": { required: true, pattern: ["^[a-z0-9-]+$", "Hanya huruf kecil, angka dan - (Lowercase letters, numbers and - only)"],
    hint: "Lebah baru: id pendek huruf kecil, mis. tetragonula-x (masuk ke kode QR). Lebah yang sudah ada: jangan pernah diubah (papan QR-nya tidak akan berfungsi; publikasi diblokir)." },
  "bees.*.sign": { required: true, pattern: ["^[0-9]+$", "Hanya angka, mis. 8 (Numbers only)"], hint: "Nomor sarang di peta, paspor dan poster QR. Lebah baru: nomor berikutnya yang kosong (8, 9, ...). Lebah yang sudah ada: jangan diubah." },
  "bees.*.name": { required: true, hint: "Nama lengkap dalam 3 bahasa, mis. Itama bee / Lebah Itama / Itama 蜂." },
  "bees.*.short": { required: true, hint: "Nama pendek yang tampil di mana-mana, mis. Itama." },
  "bees.*.scientific": { hint: "Nama ilmiah, mis. Heterotrigona itama." },
  "bees.*.temper": { widget: "select", options: [{ label: "Rendah (gentle)", value: "gentle" }, { label: "Sedang (careful)", value: "careful" }, { label: "Tinggi (danger)", value: "danger" }], default: "gentle", required: true, hint: "Tingkat agresi lebah terhadap orang: rendah, sedang atau tinggi (dikonfirmasi pemilik)." },
  "bees.*.product": { hint: "Id produk toko dari madu lebah ini (mis. itama), atau kosong." },
  "bees.*.photo": { hint: "Hanya foto berlisensi bebas (iNaturalist, Wikimedia Commons). Kredit dan lisensi wajib diisi." },
  "bees.*.photo.credit": { required: true }, "bees.*.photo.license": { required: true },
  "bees.*.story": { hint: "5-6 halaman. Lebah bercerita sendiri: orang pertama, 2-3 kalimat pendek. Madu: rasa dan tekstur saja, tanpa klaim kesehatan." },
  "bees.*.story.*.photo": { hint: "Tulis bee di \"src\" untuk menampilkan foto utama lebah. Foto sendiri wajib ada kredit dan lisensi (tanpa itu publikasi berhenti)." },
  "bees.*.story.*.voice": { hint: "MP3 yang sudah diolah (mono, 20 kbps). Rekaman pengganti: unggah dengan nama file BARU agar ponsel mengambilnya." },
  "farm.reviewUrl": { hint: "Tautan ke halaman Google Maps resmi kebun untuk menulis ulasan (tombol di halaman Selesai). Kosong = tidak ada tombol." },
  highlights: { label: "Keistimewaan Gudem (Why Gudem is special)", hint: "Tiga keunggulan kebun di halaman Selamat datang, dengan kata-kata pemilik." },
  products: { hint: "Urutan di sini = urutan di toko. Menghapus: ✕ lalu OK. Produk habis hari ini? Pakai saklar di halaman staf, jangan dihapus." },
  "products.*.id": { hint: "Id pendek, huruf kecil, tanpa spasi (mis. honey-jar). Jangan diubah nanti (dipakai saklar staf)." , pattern: ["^[a-z0-9-]+$", "Hanya huruf kecil, angka dan - (Lowercase letters, numbers and - only)"] },
  "products.*.group": { widget: "select", options: [{ label: "Madu kami (Our honey)", value: "honey" }, { label: "Lainnya dari kebun (More from the farm)", value: "more" }] },
  "products.*.price": { required: false, hint: "Seperti Rp250,000. Kosong = \"Tanya di resepsionis\" (Ask at reception)." },
  "products.*.description": { hint: "Rasa, tekstur atau kegunaan saja. Jangan tulis bahwa madu mengobati atau mencegah penyakit." },
  "products.*.image": { hint: "Foto produk (tegak, produk di tengah). Otomatis dibuat kecil." },
  "ranks.*.min": { hint: "Jumlah lebah yang diperlukan untuk peringkat ini. Angka negatif dihitung dari total: -1 = semua lebah kecuali satu (\"Tinggal satu lagi!\"). Peringkat terakhir = semua lebah." },
  "tour.*.target": { hint: "Teknis: tombol yang ditunjuk langkah ini. Biarkan apa adanya." },
  "feedback.rate.*.id": { readonly: true }, "feedback.from.*.id": { readonly: true },
  languages: { readonly: true },
  "credits.orgs.*.logo": { readonly: true },
};
const HIDDEN_KEYS = new Set(["color", "look", "spots", "mapX", "mapY", "art", "icon", "anim", "levels", "siteUrl"]);
const IMAGE_KEYS = new Set(["src", "image", "gif", "poster", "logo"]);
const FOLDERS = { gif: "assets/gif", voice: "assets/audio", video: "assets/gif", default: "assets/photos" };

const isText = (v) => v && typeof v === "object" && !Array.isArray(v) && "en" in v && Object.keys(v).every((k) => ["en", "id", "zh"].includes(k));
const label = (k) => k.replace(/^_/, "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());

// Merge the shapes of several values (the items of a list) into one, so every item gets the same fields.
function merge(values) {
  const objs = values.filter((v) => v && typeof v === "object" && !Array.isArray(v) && !isText(v));
  if (!objs.length) return values.find((v) => v !== undefined && v !== null && v !== "") ?? values[0];
  const out = {};
  objs.forEach((o) => Object.keys(o).forEach((k) => { if (!(k in out)) out[k] = []; out[k].push(o[k]); }));
  Object.keys(out).forEach((k) => { out[k] = { __merged: out[k] }; });
  return out;
}

function field(key, value, path, problems) {
  const o = OVERRIDES[path] || {};
  const base = { name: key, label: SECTIONS[path] ? SECTIONS[path][0] : (!path.startsWith("ui.") && NAMES[key]) || label(key) };
  if (SECTIONS[path]) base.hint = SECTIONS[path][1];
  if (key.startsWith("_") || HIDDEN_KEYS.has(key)) return { name: key, widget: "hidden" };
  let samples = value && value.__merged ? value.__merged : [value];
  const kinds = new Set(samples.filter((v) => v !== undefined && v !== null).map((v) => (isText(v) ? "text" : Array.isArray(v) ? "list" : typeof v)));
  if (kinds.size > 1) problems.push(`${path}: mixed types (${[...kinds].join(", ")}); make them all the same in content.json`);
  const kind = [...kinds][0] || "string";
  let f;
  if (kind === "text") {
    const voice = /(^|\.)voice$/.test(path);
    const media = voice ? { widget: "file", accept: "audio/mpeg,.mp3", media_folder: FOLDERS.voice, public_folder: FOLDERS.voice, media_libraries: { default: { config: { max_file_size: 512000 } } } } : null;
    const long = samples.some((v) => v && String(v.en || "").length > 70);
    const sub = (l, req) => Object.assign({ name: l, label: { en: "Inggris (English)", id: "Indonesia (Indonesian)", zh: "Mandarin (Chinese)" }[l], required: req }, media || { widget: long ? "text" : "string" });
    f = Object.assign(base, { widget: "object", required: false, fields: [sub("en", !voice), sub("id", false), sub("zh", false)] }); // optional group; English required once it is used
  } else if (kind === "list") {
    const items = samples.flat();
    const shape = merge(items);
    f = Object.assign(base, { widget: "list", collapsed: true, required: false, label_singular: SINGULAR[path] || "Item" });
    if (shape && typeof shape === "object" && !isText(shape)) {
      f.fields = Object.keys(shape).map((k) => field(k, shape[k], `${path}.*.${k}`, problems));
      if (LIST_SUMMARY[path]) f.summary = LIST_SUMMARY[path];
    } else if (isText(shape)) {
      f.field = field("text", { __merged: items }, `${path}.*`, problems);
    } else {
      return { name: key, widget: "hidden" }; // lists of numbers or plain strings are technical data
    }
  } else if (kind === "object") {
    const shape = merge(samples);
    f = Object.assign(base, { widget: "object", collapsed: !!SECTIONS[path] || path.split(".").length > 1, required: false,
      fields: Object.keys(shape).map((k) => field(k, shape[k], `${path}.${k}`, problems)) });
  } else if (kind === "number") {
    f = Object.assign(base, { widget: "number", value_type: samples.every((v) => v == null || Number.isInteger(v)) ? "int" : "float", required: false });
  } else if (kind === "boolean") {
    f = Object.assign(base, { widget: "boolean", required: false });
  } else {
    const str = samples.filter((v) => typeof v === "string");
    const isMedia = IMAGE_KEYS.has(key) || str.some((v) => /^assets\/.+\.(webp|png|jpe?g|gif|svg|mp4|mp3)(\?.*)?$/.test(v));
    if (isMedia && key !== "video" && !/\.(mp3|mp4)/.test(str.join(" "))) {
      const folder = FOLDERS[key] || FOLDERS.default;
      f = Object.assign(base, { widget: "image", choose_url: true, media_folder: folder, public_folder: folder, required: false });
      // Bee animations are animated WebP made with tools/optimize.sh: no conversion (it would make them still), max 200 KB.
      if (key === "gif") Object.assign(f, { hint: "WebP animasi dibuat dengan  sh tools/optimize.sh  (sekitar 30 KB). Di sini tidak diubah.",
        media_libraries: { default: { config: { max_file_size: 200000, transformations: {} } } } });
    } else if (isMedia) {
      const folder = FOLDERS[key] || FOLDERS.voice;
      f = Object.assign(base, { widget: "file", media_folder: folder, public_folder: folder, required: false });
    } else {
      f = Object.assign(base, { widget: str.some((v) => v.length > 70) ? "text" : "string", required: false });
    }
  }
  return Object.assign(f, o);
}

// The editor shows one screen per part of the guide (easier on a phone). Every screen edits the same content.json and
// lists ALL top-level sections, the ones it does not edit as hidden fields: then saving one screen keeps every other part
// and the order of the file unchanged (tested: two screens saved one after the other keep both changes).
const SCREENS = [
  ["shop", "Toko (Shop)", "storefront", "Produk, harga dan fakta madu.", ["products", "funFacts"]],
  ["bees", "Lebah dan cerita (Bees and stories)", "emoji_nature", "Lebah, halaman cerita, foto dan suara. Tambah spesies baru di sini.", ["bees"]],
  ["welcome", "Halaman Selamat datang (Welcome page)", "home", "Keistimewaan Gudem, Kisah kami, nama kebun dan Pak Meldi.", ["highlights", "about", "farm"]],
  ["help", "Bantuan dan peta (Help and map)", "help", "Pertanyaan (FAQ), nomor telepon dan tempat di peta.", ["faq", "contact", "places"]],
  ["passport", "Paspor dan selesai (Passport and finish)", "badge", "Cara kerja, tips, kartu keamanan, peringkat, tur, poster dan pertanyaan selesai.", ["passport", "ranks", "tour", "posters", "feedback"]],
  ["labels", "Tombol dan label (Buttons and labels)", "translate", "Semua tombol dan label di panduan, dalam 3 bahasa.", ["ui"]],
];
function screens(fields) {
  const used = new Set(SCREENS.flatMap((x) => x[4]));
  const rest = fields.filter((f) => f.widget !== "hidden" && !used.has(f.name)).map((f) => f.name); // credits, languages, new sections
  const list = SCREENS.concat([["more", "Kredit dan lainnya (Credits and other)", "info", "Kredit, bahasa dan bagian lain.", rest]]);
  return list.filter((x) => x[4].length).map(([name, label, icon, description, keys]) => ({
    name, label, icon, description, file: "content.json", format: "json",
    fields: fields.map((f) => (keys.includes(f.name) ? f : { name: f.name, widget: "hidden" })),
  }));
}

// English view of the editor (cms/config-en.yml, the "English" button in cms/index.html). Labels "Bahasa (English)"
// become the English part; every Indonesian hint below has its English here (tools/check.mjs reports a missing one).
const EN_LABEL = { "Target (teknis)": "Target (technical)", "Pemandu: Pak Meldi (Guide)": "Guide: Mr Meldi",
  "Rendah (gentle)": "Low (gentle)", "Sedang (careful)": "Medium (careful)", "Tinggi (danger)": "High (danger)",
  "Halaman": "Page", "Pertanyaan": "Question", "Fakta": "Fact", "Tempat": "Place", "Peringkat": "Rank", "Langkah": "Step",
  "Keistimewaan": "Highlight", "Produk": "Product" };
const EN_TEXT = {
  "Tautan ke halaman Google Maps resmi kebun untuk menulis ulasan (tombol di halaman Selesai). Kosong = tidak ada tombol.": "Link to the farm's official Google Maps page for writing a review (button on the Finish page). Empty = no button.",
  "Pilih bagian panduan. Setiap teks punya Inggris (wajib), Indonesia dan Mandarin. Save langsung tayang untuk pengunjung dalam sekitar 1 menit, jadi jangan menulis percobaan di sini. Setiap simpanan bisa dibatalkan (riwayat GitHub).": "Choose a part of the guide. Each text has English (required), Indonesian and Chinese. Save is live for visitors in about a minute, so never type test entries here. Every save can be undone (GitHub history).",
  "Produk, harga dan fakta madu.": "Products, prices and honey facts.",
  "Urutan di sini = urutan di toko. Menghapus: ✕ lalu OK. Produk habis hari ini? Pakai saklar di halaman staf, jangan dihapus.": "Order here = order in the shop. To delete: ✕, then OK. Sold out today? Use the switch on the staff page, don't delete it.",
  "Id pendek, huruf kecil, tanpa spasi (mis. honey-jar). Jangan diubah nanti (dipakai saklar staf).": "Short id, lowercase, no spaces (e.g. honey-jar). Do not change it later (used by the staff switches).",
  "Hanya huruf kecil, angka dan - (Lowercase letters, numbers and - only)": "Lowercase letters, numbers and - only",
  "Seperti Rp250,000. Kosong = \"Tanya di resepsionis\" (Ask at reception).": "Like Rp250,000. Empty = \"Ask at reception\".",
  "Foto produk (tegak, produk di tengah). Otomatis dibuat kecil.": "The product photo (upright, product in the middle). It is made small automatically.",
  "Rasa, tekstur atau kegunaan saja. Jangan tulis bahwa madu mengobati atau mencegah penyakit.": "Taste, texture or use only. Never say it treats or prevents illness.",
  "Fakta singkat di bawah toko. Hanya rasa dan fakta kebun, tanpa klaim kesehatan.": "Short facts under the shop. Taste and farm facts only, no health claims.",
  "Lebah, halaman cerita, foto dan suara. Tambah spesies baru di sini.": "Bees, their story pages, photos and voices. Add a new species here.",
  "Menghapus lebah (✕ di kanan atas lebah, lalu OK): hanya untuk lebah baru yang papan QR-nya belum dicetak. Lebah yang papannya sudah dicetak tidak bisa dihapus (publikasi diblokir); sembunyikan dengan saklar di halaman staf.": "Delete a bee (✕ at the top right of the bee, then OK): only a new bee whose QR sign is not printed yet. A printed bee cannot be deleted (publishing is blocked); hide it with the switch on the staff page.",
  "Lebah baru: id pendek huruf kecil, mis. tetragonula-x (masuk ke kode QR). Lebah yang sudah ada: jangan pernah diubah (papan QR-nya tidak akan berfungsi; publikasi diblokir).": "New bee: a short lowercase id, e.g. tetragonula-x (it goes into the QR code). Existing bee: never change it (its printed QR sign would stop working; publishing is blocked).",
  "Hanya angka, mis. 8 (Numbers only)": "Numbers only, e.g. 8",
  "Nomor sarang di peta, paspor dan poster QR. Lebah baru: nomor berikutnya yang kosong (8, 9, ...). Lebah yang sudah ada: jangan diubah.": "Hive number shown on the map, passport and QR poster. New bee: the next free number (8, 9, ...). Existing bee: never change it.",
  "Id produk toko dari madu lebah ini (mis. itama), atau kosong.": "Id of the shop product made from this bee's honey (e.g. itama), or empty.",
  "Nama lengkap dalam 3 bahasa, mis. Itama bee / Lebah Itama / Itama 蜂.": "Full name in 3 languages, e.g. Itama bee / Lebah Itama / Itama 蜂.",
  "Nama pendek yang tampil di mana-mana, mis. Itama.": "Short name shown everywhere, e.g. Itama.",
  "Nama ilmiah, mis. Heterotrigona itama.": "Scientific name, e.g. Heterotrigona itama.",
  "Tingkat agresi lebah terhadap orang: rendah, sedang atau tinggi (dikonfirmasi pemilik).": "How the bee behaves towards people: low, medium or high aggression (the owner confirms).",
  "Hanya foto berlisensi bebas (iNaturalist, Wikimedia Commons). Kredit dan lisensi wajib diisi.": "Free-licence photo only (iNaturalist, Wikimedia Commons). Credit and licence are required.",
  "WebP animasi dibuat dengan  sh tools/optimize.sh  (sekitar 30 KB). Di sini tidak diubah.": "Animated WebP made with  sh tools/optimize.sh  (about 30 KB). It is not converted here.",
  "Tulis bee di \"src\" untuk menampilkan foto utama lebah. Foto sendiri wajib ada kredit dan lisensi (tanpa itu publikasi berhenti).": "Write bee in \"src\" to show the bee's main photo. Your own photo needs credit and licence (publishing stops without them).",
  "MP3 yang sudah diolah (mono, 20 kbps). Rekaman pengganti: unggah dengan nama file BARU agar ponsel mengambilnya.": "Processed MP3 (mono, 20 kbps). Upload a replaced recording under a NEW file name so phones fetch it.",
  "5-6 halaman. Lebah bercerita sendiri: orang pertama, 2-3 kalimat pendek. Madu: rasa dan tekstur saja, tanpa klaim kesehatan.": "5-6 pages. The bee speaks: first person, 2-3 short sentences. Honey: taste and texture only, no health claims.",
  "Keistimewaan Gudem, Kisah kami, nama kebun dan Pak Meldi.": "Why Gudem is special, Our story, farm name and Mr Meldi.",
  "Nama kebun, tempat, Instagram dan sambutan Pak Meldi.": "Farm name, place, Instagram and Mr Meldi's welcome.",
  "Sejarah kebun di halaman Selamat datang.": "The farm's history on the Welcome page.",
  "Tiga keunggulan kebun di halaman Selamat datang, dengan kata-kata pemilik.": "The farm's three highlights on the Welcome page, in the owner's words.",
  "Pertanyaan (FAQ), nomor telepon dan tempat di peta.": "Questions (FAQ), phone number and the places on the map.",
  "Nomor telepon kebun di halaman Bantuan.": "The farm's phone number on the Help page.",
  "Pertanyaan dan jawaban di halaman Bantuan.": "Questions and answers on the Help page.",
  "Nama dan catatan tempat di peta kebun.": "Names and notes of the places on the farm map.",
  "Cara kerja, tips, kartu keamanan, peringkat, tur, poster dan pertanyaan selesai.": "How it works, tips, safety card, ranks, tour, posters and finish questions.",
  "Cara kerja, tips dan kartu keamanan lebah.": "How it works, tips and the bee safety card.",
  "Peringkat di halaman Selesai menurut jumlah lebah yang ditemukan.": "Finish page ranks by number of bees found.",
  "Jumlah lebah yang diperlukan untuk peringkat ini. Angka negatif dihitung dari total: -1 = semua lebah kecuali satu (\"Tinggal satu lagi!\"). Peringkat terakhir = semua lebah.": "Bees needed for this rank. A negative number counts from the total: -1 = all bees but one (\"Just one bee left!\"). The last rank = every bee.",
  "Langkah-langkah tur singkat. Jangan ubah \"target\" (menunjuk ke sebuah tombol).": "Steps of the short tour. Do not change \"target\" (it points at a button).",
  "Teknis: tombol yang ditunjuk langkah ini. Biarkan apa adanya.": "Technical: which button the step points at. Leave as it is.",
  "Teks di poster START dan FINISH.": "Texts on the START and FINISH posters.",
  "Dua pertanyaan sekali ketuk. Jangan ubah id-nya (itu jawaban yang disimpan).": "The two one-tap questions. Do not change the ids (they are the stored answers).",
  "Semua tombol dan label di panduan, dalam 3 bahasa.": "Every button and label in the guide, in 3 languages.",
  "Semua tombol dan label di panduan. Nama kolom di sini teknis: kotak Inggris (English) menunjukkan teksnya. Tulis {bees}, bukan angka jumlah lebah; kata dalam {kurung kurawal} biarkan apa adanya.": "Every button and label in the guide. The field names here are technical: the English box shows the text. Write {bees} instead of a number of bees; keep words in {curly brackets} as they are.",
  "Kredit, bahasa dan bagian lain.": "Credits, languages and anything else.",
  "Siapa yang membuat panduan (halaman Selamat datang dan Bantuan). Logo hanya dari file resmi.": "Who made the guide (Welcome and Help pages). Logos only from official files.",
  "Bahasa panduan. Jangan diubah.": "The guide's languages. Do not change.",
};
// Turns the Bahasa config into the English one. Returns the list of Indonesian texts that have no English yet.
function toEnglish(cfg) {
  const missing = new Set();
  const lab = (v) => EN_LABEL[v] || (v.match(/^.+ \((.+)\)$/) || [])[1] || v;
  const txt = (v) => { if (EN_TEXT[v]) return EN_TEXT[v]; missing.add(v); return v; };
  (function walk(o) {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== "object") return;
    Object.keys(o).forEach((k) => {
      const v = o[k];
      if ((k === "label" || k === "label_singular") && typeof v === "string") o[k] = lab(v);
      else if ((k === "hint" || k === "description") && typeof v === "string") o[k] = txt(v);
      else if (k === "pattern" && Array.isArray(v)) o[k] = [v[0], txt(v[1])];
      else walk(v);
    });
  })(cfg);
  return [...missing];
}

export function buildConfig(C, lang) {
  const problems = [];
  const keys = Object.keys(C);
  const order = Object.keys(SECTIONS).filter((k) => keys.includes(k)).concat(keys.filter((k) => !(k in SECTIONS)));
  const fields = order.map((k) => field(k, C[k], k, problems));
  const config = {
    backend: { name: "github", repo: REPO, branch: "main", base_url: SITE, auth_endpoint: "api/cms-auth",
      commit_messages: { update: "Content: edited {{slug}} in the editor (by {{author-name}})", uploadMedia: "Content: uploaded {{path}}" } },
    site_url: SITE, display_url: SITE, logo: { src: "/assets/logo-192.png" },
    publish_mode: "simple",
    output: { omit_empty_optional_fields: true, json: { indent_style: "space", indent_size: 2 } }, // keep content.json as clean as hand-written
    media_folder: FOLDERS.default, public_folder: FOLDERS.default,
    media_libraries: { default: { config: { max_file_size: 15000000, slugify_filename: true,
      transformations: { raster_image: { format: "webp", quality: 65, width: 800, height: 1200 } } } } },
    collections: [{ name: "guide", label: "Isi panduan (Guide content)", icon: "edit_note",
      description: "Pilih bagian panduan. Setiap teks punya Inggris (wajib), Indonesia dan Mandarin. Save langsung tayang untuk pengunjung dalam sekitar 1 menit, jadi jangan menulis percobaan di sini. Setiap simpanan bisa dibatalkan (riwayat GitHub).",
      editor: { preview: false },
      files: screens(fields) }],
  };
  if (lang !== "en") return { config, problems };
  const en = JSON.parse(JSON.stringify(config)); // a separate copy: OVERRIDES objects are shared with the Bahasa view
  toEnglish(en).forEach((t) => problems.push(`English text missing in EN_TEXT (tools/make-cms-config.mjs): "${t}"`));
  return { config: en, problems };
}

// lang "en" = the English view (cms/config-en.yml); otherwise the Bahasa view (cms/config.yml).
export function configText(C, lang) { return JSON.stringify(buildConfig(C, lang).config, null, 2) + "\n"; }
export const CONFIG_FILES = { id: "cms/config.yml", en: "cms/config-en.yml" };

// Run as a script: write cms/config.yml.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const C = JSON.parse(readFileSync("content.json", "utf8"));
  const problems = buildConfig(C).problems.concat(buildConfig(C, "en").problems);
  if (problems.length) { problems.forEach((p) => console.log("PROBLEM: " + p)); process.exit(1); }
  Object.entries(CONFIG_FILES).forEach(([lang, file]) => {
    writeFileSync(file, configText(C, lang));
    console.log(file + " written (" + Math.round(configText(C, lang).length / 1024) + " KB).");
  });
}
