// The projects in Indonesian, by slug. Only the prose is here; everything else (stack, links, dates, images) stays in
// projects.ts. Lists keep the same order and length as the English ones; scripts/data.check.ts verifies that.
import { projects, type Project } from "./projects.ts";
import type { Lang } from "../lib/lang";

interface ProjectText {
  title?: string;
  summary: string;
  role: string;
  context: string;
  cvContext?: string;
  overview: string[];
  highlights: string[];
  log?: string[];
  image?: { alt: string; caption: string };
  model?: { label: string };
}

export const indonesian: Record<string, ProjectText> = {
  amr: {
    summary:
      "Robot gudang yang memetakan ruangan dengan LiDAR 2D dan berjalan sendiri ke posisi rak. Sekarang sedang dipindahkan ke sasis yang lebih besar.",
    role: "Firmware dan integrasi ROS 2",
    context: "Proyek tim, Laboratorium INACOS, Telkom University",
    model: {
      label:
        "Model 3D robot: badan oranye dan hitam dengan empat roda, tiang abu-abu dengan dua penyangga, dan sensor Kinect di bagian atas",
    },
    image: {
      alt: "Peta occupancy grid hitam putih yang menampilkan dua koridor panjang bertemu di sudut, dengan ruangan di satu sisinya.",
      caption: "Occupancy grid koridor gedung, dibuat oleh SLAM LiDAR robot.",
    },
    overview: [
      "Robot membangun peta occupancy di sekitarnya dengan LiDAR 2D, menentukan posisinya dengan menggabungkan encoder roda, IMU, dan odometri laser lewat EKF, lalu bernavigasi ke tujuan dengan Nav2. STM32F407 menggerakkan motor, membaca encoder dan IMU, dan berkomunikasi lewat UART dengan otak robot, yaitu Raspberry Pi 5 yang menjalankan ROS 2. Panel kontrol web memungkinkan operator mengirim robot ke rak dari perangkat mana pun di jaringan.",
      "Navigation stack-nya pertama kali dibangun tim pada prototipe kecil. Bagian saya adalah memindahkannya ke robot yang lebih besar: roda dan gearing baru, driver motor berarus lebih tinggi, serta perubahan firmware dan bridge yang dibutuhkan perangkat keras baru. Sempat saya pindahkan komputer ROS 2-nya dari Raspberry Pi 5 ke Jetson Orin Nano; setelah Jetson mengalami error, robot kembali memakai Raspberry Pi 5.",
    ],
    highlights: [
      "Memindahkan firmware STM32 ke robot yang lebih besar: konstanta baru (roda 150 mm, wheelbase 456 mm), kalkulator gain PI, dan keluaran motor untuk dua driver BTS7960.",
      "Memperbaiki firmware STM32: penerimaan UART kini pulih setelah overrun, dan watchdog di-refresh selama IMU diinisialisasi.",
      "Menulis modul computer vision dengan Python dan OpenCV: deteksi objek YOLO11n beserta arah objek dan jaraknya dari depth Kinect v1, serta pose marker AprilTag lewat modul ArUco (sejauh ini diuji di laptop).",
      "Menyiapkan Jetson Orin Nano (JetPack 7.2.1, ROS 2 Jazzy); robot lalu kembali ke Raspberry Pi 5.",
      "Serial bridge dari ROS 2 ke STM32 yang menghentikan robot saat /cmd_vel tidak lagi masuk.",
      "Raspberry Pi 5 menyalakan STM32 lewat relay di pin GPIO, dinyalakan saat boot oleh service systemd.",
      "Menemukan penyebab teleop tersendat: Foxglove mengirim perintah sekali per detik, sedangkan timeout bridge 0,5 detik.",
    ],
    log: [
      "Kembali ke Raspberry Pi 5 setelah Jetson mengalami error.",
      "Pindah ke Jetson Orin Nano: JetPack 7.2.1 di-flash ke NVMe, lalu ROS 2 Jazzy dan workspace robot di-build di atasnya.",
      "STM32 dicatu lewat relay dari pin GPIO Raspberry Pi 5, dinyalakan saat boot.",
      "Serial bridge menskalakan kecepatan linear dan angular untuk firmware open-loop; teleop dibatasi 0,45 m/s.",
      "Modul vision ditulis dan diuji di laptop: deteksi YOLO11n, jarak dari depth Kinect v1, pose AprilTag.",
      "Firmware dipindahkan ke basis robot besar; keluaran motor untuk 2× BTS7960.",
      "Pemulihan UART RX setelah overrun; watchdog di-refresh saat inisialisasi IMU.",
      "Ukuran sasis baru: roda 150 mm, wheelbase 456 mm, 2400 tick/putaran.",
    ],
  },
  "kai-rams": {
    summary:
      "Dashboard pemeliharaan prediktif untuk armada kereta: alarm, skor kesehatan, dan telemetri dalam satu tampilan operator.",
    role: "Pengembangan full-stack dan IoT",
    context: "Tantangan KAI, proyek tim. Berlanjut ke rencana kerja sama dengan perusahaan, yang kemudian dibatalkan oleh pihak perusahaan.",
    cvContext: "Tantangan KAI, proyek tim",
    image: {
      alt: "Dashboard operasional KAI RAMS: deretan gerbong dengan penanda alarm, ringkasan prioritas dengan skor risiko 94 dari 100 untuk sistem rem, peta prioritas armada, jumlah armada, grafik alarm, dan insight prediktif dengan rekomendasi.",
      caption: "Dashboard operasional dengan data demo: insight prioritas dengan skor risiko, peta armada, alarm, dan insight prediktif.",
    },
    overview: [
      "RAMS (Rail Assets Monitoring System) mengumpulkan data sensor dari rangkaian kereta. Dashboard ini adalah bagian yang dilihat orang. Operator membuka halaman ringkasan untuk melihat apa yang perlu ditangani lebih dulu: alarm aktif, rangkaian dengan skor kesehatan rendah, dan tindakan yang disarankan. Teknisi membuka satu gerbong untuk memeriksa telemetri BP/BC terhadap ambang batasnya.",
      "Bagian saya: antarmuka, koneksi data IoT, backend, autentikasi, dan notifikasi. Saat operator menemukan kendala, satu klik di dashboard langsung mengirimkannya lewat bot Telegram dan Gmail.",
    ],
    highlights: [
      "Membangun halaman ringkasan yang menampilkan rangkaian yang perlu ditangani lebih dulu: skor risiko 0–100 beserta buktinya (deviasi tekanan rem, jeda respons katup, kemungkinan bocor), dengan tombol untuk membuka insight, meninjau bukti, atau membuat perintah kerja.",
      "Membangun login dengan layanan autentikasi FastAPI di PostgreSQL, access dan refresh token, serta hashing password Argon2.",
      "Menambahkan laporan kendala sekali klik: dashboard mengirim alarm ke bot Telegram dan email lewat Gmail, tanpa disalin manual.",
      "Peta prioritas armada, grafik alarm, dan insight prediktif buatan LLM dengan saran pemeriksaan, di samping jumlah armada aktif, gerbong online, dan kesehatan keseluruhan.",
      "Layar untuk ringkasan, pusat alarm, pemantauan langsung, detail rangkaian dan gerbong, pemeliharaan prediktif, perintah kerja, dan laporan.",
      "Lapisan layanan yang berpindah antara data dummy dan API backend lewat satu environment flag, sehingga antarmuka bisa dibangun sebelum API-nya ada.",
      "Peta armada dengan MapLibre GL dan grafik tren dengan Recharts, responsif sampai ukuran ponsel.",
    ],
  },
  gizantara: {
    summary: "Jejak audit berbasis blockchain untuk program Makan Bergizi Gratis, dibuat untuk GEMASTIK 2026 dan masuk 5 besar seleksi internal Telkom University.",
    role: "Pengembangan web",
    context: "GEMASTIK 2026, divisi pengembangan perangkat lunak, tim bertiga; 5 besar seleksi internal Telkom University",
    image: {
      alt: "Landing page Gizantara: bilah navigasi gelap berisi Home, Workflow, Security, Roles, dan Portal, serta bagian berjudul 5 fase operasional dari verifikasi dokumen sampai ulasan guru.",
      caption: "Landing page: lima fase operasional, masing-masing dikunci oleh satu bukti terdokumentasi.",
    },
    overview: [
      "Program Makan Bergizi Gratis mengalirkan anggaran yang sangat besar lewat ribuan unit dapur, dan penggelembungan harga pemasok adalah risiko yang sudah dikenal. Gizantara (awalnya bernama B.O.G.A, Blockchain Operasional Gizi Akuntabel) mencatat verifikasi pemasok, pembayaran, dan pengiriman, sehingga setiap langkah bisa diaudit oleh orang yang tidak perlu mempercayai pihak sebelumnya.",
      "Bagian saya di tim bertiga ini adalah aplikasi web.",
    ],
    highlights: [
      "Membangun portal terpisah untuk tiap peran: dashboard auditor pemerintah, verifikasi pemasok, verifikasi pembayaran, pemantauan distribusi, audit makanan, dan umpan balik dari sekolah.",
      "Membangun pemantauan pengiriman di peta, pemindaian QR code, dan dashboard reputasi pemasok.",
      "Smart contract registri vendor (Solidity, OpenZeppelin) yang di-deploy dengan Hardhat dan dipanggil dari API Express lewat ethers.js.",
      "Satu monorepo Turborepo untuk aplikasi web, API, kontrak, dan layanan Python kecil.",
    ],
  },
  tautin: {
    summary: "Prototipe jejaring profesional yang disusun di sekitar proyek, dengan bukti pada setiap kontribusi.",
    role: "Pengembangan, satu-satunya developer di tim",
    context: "Lomba BRIN, proyek tim; berhenti di tahap awal",
    cvContext: "Lomba BRIN, proyek tim",
    image: {
      alt: "Landing page TautIn: judul 'Bangun identitas profesional dari pekerjaan nyata', dua tombol, dan lima map berlabel Project, Contribution, Evidence, Matching, dan Collaboration.",
      caption: "Landing page: proyek, kontribusi, bukti, pencocokan, dan kolaborasi dalam satu alur.",
    },
    overview: [
      "TautIn adalah jejaring yang disusun menurut proyek, bukan jabatan. Orang menunjukkan apa yang mereka kerjakan, melampirkan buktinya, dan menemukan kolaborator lewat pencocokan yang bisa mereka periksa sendiri.",
      "Saya satu-satunya developer di tim dan membangun prototipenya.",
    ],
    highlights: [
      "Membangun satu pusat AI yang bisa dibuka dari proyek, profil, atau organisasi: pencocokan kolaborasi, pemeriksa kebaruan, celah riset, dan rekomendasi pendanaan.",
      "Membuat setiap hasil AI menampilkan alasan, bukti, tingkat keyakinan, kekurangan data, dan batasannya, sehingga klaim tanpa bukti tidak pernah bisa ditandai terverifikasi.",
      "Paket Gratis, Pro, dan Organisasi disimulasikan di prototipe, dengan pemberitahuan batas dan ajakan upgrade, bukan halaman mati.",
      "Monorepo dengan frontend Next.js, API terpisah, dan kontrak tipe bersama.",
    ],
  },
  "rw25-cimahi": {
    summary:
      "Layanan kependudukan untuk RW 25 Pharmindo di Cimahi Selatan: warga mendaftar, mengecek bantuan sosial, kelayakan pemilu, dan jadwal, sementara pengurus mengelola datanya.",
    role: "Pengembangan frontend",
    context: "Program pengabdian masyarakat, proyek tim; sudah dipakai di RW 25",
    image: {
      alt: "Tampilan ponsel halaman awal RW 25 Pharmindo: logo RW 25 Pharmindo, judul Manajemen Kependudukan RW 25 Pharmindo, ilustrasi bangunan setempat, serta tombol masuk dan daftar akun warga.",
      caption: "Halaman awal di ponsel: masuk, atau daftar akun warga yang diverifikasi dulu sebelum aktif.",
    },
    overview: [
      "Dibuat sebagai proyek pengabdian masyarakat (Abdimas) untuk RW 25 di Cimahi. Pengurus mengelola data warga, kartu keluarga, mutasi masuk dan keluar, bantuan sosial, kegiatan, dan permohonan dokumen. Warga mendapat portal sendiri untuk layanan, jadwal, dan menyampaikan aspirasi.",
      "Bagian saya adalah frontend: area admin dan portal warga. Sistemnya sudah dipakai di RW 25.",
    ],
    highlights: [
      "Tercatat di DJKI sebagai hak cipta program komputer \"Portal RW 25\", nomor pencatatan 001345590. Pemegang hak ciptanya Telkom University; saya salah satu dari enam penciptanya.",
      "Membangun area admin yang mencakup data warga, kartu keluarga, mutasi, bantuan sosial, data pemilu, kegiatan, permohonan, laporan, dan hak akses.",
      "Portal warga: mendaftar, menunggu verifikasi, lalu mengelola data keluarga, mengajukan layanan, dan mengikuti jadwal.",
      "API Hono dengan kontrak Zod yang dipakai bersama frontend dan backend, serta ekspor PDF dan Excel untuk laporan.",
      "Autentikasi dengan better-auth dan Drizzle di Postgres serverless.",
      "Berjalan di domain sendiri: backend di VPS dengan Docker Compose dan Nginx, frontend web di Vercel.",
    ],
  },
  "bojong-travel": {
    summary: "Jadwal bus, simulasi rute di peta satelit, dan panduan makanan serta tempat berdasarkan lokasi.",
    role: "Pengembangan",
    context: "Proposal PKM (Program Kreativitas Mahasiswa), proyek tim; tidak lolos pendanaan",
    cvContext: "Proposal PKM (Program Kreativitas Mahasiswa), proyek tim",
    image: {
      alt: "Halaman peta Bojongsoang Travel: panel samping dengan pencarian rute dan simulasi pelacakan langsung, peta OpenStreetMap wilayah tersebut, dan panel obrolan BojongBot dengan saran wisata, makanan, dan transportasi.",
      caption: "Peta rute dengan simulasi pelacakan langsung, dan BojongBot menjawab pertanyaan tentang makanan, tempat, dan transportasi.",
    },
    overview: [
      "Untuk orang di sekitar Bojongsoang yang kesulitan mencari bus yang tepat atau tempat yang layak dikunjungi. Situs ini menampilkan jadwal dan rute bus di peta satelit, menyimulasikan posisi tiap bus, dan punya chatbot yang menjawab pertanyaan tentang objek wisata dan cara menuju suatu tujuan.",
      "Dibuat sebagai proposal PKM (Program Kreativitas Mahasiswa) yang tidak lolos pendanaan. Saya developer di timnya.",
    ],
    highlights: [
      "Membangun satu tampilan berisi data rute, simulasi kedatangan bus, dan peta satelit, sehingga pengguna bisa mengikuti bus dan melihat apa saja di dekat tiap halte.",
      "BojongBot, chatbot berbasis aturan yang menjawab pertanyaan tentang objek wisata dan tujuan, serta merekomendasikan makanan dan tempat dari lokasi pengguna.",
    ],
  },
  "agv-line-follower": {
    title: "Mini AGV",
    summary:
      "Automated guided vehicle ringkas yang mengikuti garis dan membawa beban sampai 5 kg, dengan dashboard web yang menampilkan muatan, baterai, dan statusnya.",
    role: "Ketua tim, sekaligus membangun sistemnya",
    context: "Proyek tim: saya membangun elektronika, firmware, dan dashboard, dan teman satu tim membuat sasis dan bodinya",
    image: {
      alt: "Dashboard pemantauan gelap dengan pengukur berat muatan dan intensitas cahaya, indikator level baterai, dan tombol mulai.",
      caption: "Dashboard pemantauan: berat muatan, intensitas cahaya, baterai, dan kendali mesin lewat MQTT.",
    },
    overview: [
      "Automated guided vehicle ringkas yang dirancang untuk mengangkut muatan sampai 5 kg, dengan penekanan pada kestabilan mekanis, efisiensi ruang, dan operasi yang andal. Sudah diuji dengan beban 5 kg dan kendaraan mengikuti garis.",
      "Dashboard menampilkan level baterai, status sistem, dan muatan secara real-time. Operasinya sebagian besar otomatis, jadi interaksi terbatas pada memantau serta menjalankan atau menghentikan kendaraan.",
    ],
    highlights: [
      "Menulis firmware pengikut garis di ESP32 dengan driver motor TB6612FNG.",
      "Load cell HX711 untuk berat muatan dan LCD I2C di kendaraan.",
      "PCB khusus yang dirancang di KiCad.",
      "Dashboard web yang terhubung ke kendaraan lewat broker MQTT.",
    ],
  },
  "rc-iot": {
    title: "Mobil RC IoT",
    summary:
      "Mobil empat roda yang dikendalikan seperti mobil RC, tetapi remotenya berupa dashboard web di HP atau laptop. ESP32 menjaga kecepatan roda dengan PID dari encoder.",
    role: "Ketua tim, sekaligus membangun sistemnya",
    context: "Proyek tim: saya membangun elektronika, firmware, dan dashboard, dan tim melakukan pengujian dan menulis laporan",
    image: {
      alt: "Dashboard kendali mobil RC IoT bertema gelap: sidebar dengan tombol daya, menu, dan status koneksi, tombol arah besar dengan maju ditekan, serta kartu setpoint RPM, jarak HC-SR04, RPM kiri dan kanan, dan tes per roda.",
      caption: "Dashboard kendali, di sini dalam mode simulasinya: tombol arah, setpoint RPM, RPM kiri dan kanan, jarak HC-SR04, dan tes per roda.",
    },
    overview: [
      "Mobil empat roda yang dikendalikan seperti mobil RC, tetapi remotenya berupa dashboard web yang berjalan di HP atau laptop dan terhubung ke mobil lewat MQTT.",
      "ESP32 membaca encoder di tiap sisi dan menjaga kecepatan roda dengan PID. Dashboard bisa merekam satu percobaan ke CSV, dengan atau tanpa PID, sehingga keduanya bisa dibandingkan saat pengujian.",
    ],
    highlights: [
      "Membangun penggerak dan sensornya: empat motor TT pada dua driver TB6612FNG, encoder LM393 di kiri dan kanan, dan sensor HC-SR04 untuk menghindari halangan.",
      "Kendali kecepatan PID di ESP32, dan pembaruan firmware lewat Wi-Fi (OTA).",
      "Dashboard React dan Vite: mengendalikan mobil, menjalankannya lewat waypoint, merekam percobaan open-loop dan closed-loop ke CSV, dan punya serial monitor.",
      "Skema digambar di KiCad.",
    ],
  },
};

const LINKS: Record<string, string> = {
  "Live site": "Situs",
  Source: "Kode sumber",
  "Dashboard source": "Kode dashboard",
};
const DATES: Record<string, string> = { May: "Mei", Aug: "Agu", Oct: "Okt", Dec: "Des", now: "sekarang" };
const date = (text: string) => text.replace(/\b(May|Aug|Oct|Dec|now)\b/g, (m) => DATES[m]);

// Same order and slugs as `projects`. A project without a translation yet shows in English.
const inIndonesian: Project[] = projects.map((p) => {
  const { log, image, model, ...text }: Partial<ProjectText> = indonesian[p.slug] ?? {};
  return {
    ...p,
    ...text,
    timeline: date(p.timeline),
    links: p.links.map((l) => ({ ...l, label: LINKS[l.label] ?? l.label })),
    image: p.image && { ...p.image, ...image },
    model: p.model && { ...p.model, ...model },
    log: p.log?.map((entry, i) => ({ date: date(entry.date), text: log?.[i] ?? entry.text })),
  };
});

/** The projects in one language. `status` and `category` keep their English values: code compares them. */
export const projectsIn = (lang: Lang) => (lang === "id" ? inIndonesian : projects);

export const STATUS: Record<Project["status"], string> = {
  "In development": "Dalam pengembangan",
  Live: "Sudah online",
  Prototype: "Prototipe",
  Completed: "Selesai",
};
export const CATEGORY: Record<Project["category"], string> = { "Robotics & IoT": "Robotika & IoT", Web: "Web" };
