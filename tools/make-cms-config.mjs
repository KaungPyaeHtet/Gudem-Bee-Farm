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
  poster: "Gambar awal video (Poster)", instagram: "Instagram", guide: "Pemandu: Pak Meldi (Guide)", points: "Poin (Points)",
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

export function buildConfig(C) {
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
  return { config, problems };
}

export function configText(C) { return JSON.stringify(buildConfig(C).config, null, 2) + "\n"; }

// Run as a script: write cms/config.yml.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const C = JSON.parse(readFileSync("content.json", "utf8"));
  const { problems } = buildConfig(C);
  if (problems.length) { problems.forEach((p) => console.log("PROBLEM: " + p)); process.exit(1); }
  writeFileSync("cms/config.yml", configText(C));
  console.log("cms/config.yml written (" + Math.round(configText(C).length / 1024) + " KB).");
}
