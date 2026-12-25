// Who the site is about, in both languages. The pages and the CV (scripts/build-cv.ts) read the same facts.

type Text = { en: string; id: string };

export const NAME = "Raenaldi Ardiansyah Sidik";
export const EMAIL = "raenaldi.ardiansyah30@gmail.com";
/** Where the contact form sends to. Made for the browser, so it is no secret: get one for the address above at web3forms.com.
 *  Until it is filled in, the form says that it could not send. */
export const WEB3FORMS_KEY = "";
/** Shown on the CV only, not on the site. */
export const PHONE = "089602788393";
export const GITHUB = "https://github.com/raenaldiardiansyah";
/** The portfolio itself, printed on the CV. */
export const WEBSITE = "https://raenaldiportofolio.vercel.app";
export const LINKEDIN = "https://www.linkedin.com/in/raenaldi-ardiansyah/";
export const PLACE: Text = { en: "Bandung, Indonesia", id: "Bandung, Indonesia" };

/** The CV files `npm run cv` writes to public/cv. */
export const CV = { en: "/cv/Raenaldi-Ardiansyah-CV-EN.pdf", id: "/cv/Raenaldi-Ardiansyah-CV-ID.pdf" };

/** The line above the name at the top of the home page. */
export const role: Text = {
  en: "Computer Engineering, Telkom University, Bandung",
  id: "Teknik Komputer, Telkom University, Bandung",
};

/** The sentence under the name at the top of the home page. */
export const lead: Text = {
  en: "I design the circuit boards, write the firmware, and build the web apps that control them. From a warehouse robot to web apps that are already live.",
  id: "Saya merancang papan sirkuit, menulis firmware, dan membangun web yang mengendalikannya. Dari robot gudang sampai aplikasi web yang sudah online.",
};

/** The CV's summary. */
export const intro: Text = {
  en: "Computer engineering student at Telkom University working in embedded systems, robotics and full-stack web development. Experience with STM32 and ESP32 firmware, ROS 2 on mobile robots, PCB design in KiCad, and web apps in Next.js, TypeScript and PostgreSQL.",
  id: "Mahasiswa Teknik Komputer di Telkom University yang bekerja di bidang sistem embedded, robotika, dan pengembangan web full-stack. Berpengalaman dengan firmware STM32 dan ESP32, ROS 2 pada robot bergerak, desain PCB di KiCad, serta aplikasi web dengan Next.js, TypeScript, dan PostgreSQL.",
};

export const about: Text[] = [
  {
    en: "I work on both sides of the wire. I write web apps and firmware, and I also handle the electrical side: the wiring, the power, and the PCB it all sits on. Some projects are pure web, some are robots, and the ones I enjoy most need both.",
    id: "Saya bekerja di dua sisi kabel. Saya menulis aplikasi web dan firmware, dan juga mengerjakan sisi elektronikanya: pengkabelan, daya, dan PCB tempat semuanya terpasang. Ada proyek yang murni web, ada yang robot, dan yang paling saya nikmati butuh keduanya.",
  },
  {
    en: "Lately that has meant ROS 2 on a Raspberry Pi 5 (and for a while a Jetson Orin Nano) and STM32 firmware for a mobile robot, KiCad boards for that robot and a line-following AGV, and competition projects in Next.js.",
    id: "Belakangan ini saya mengerjakan ROS 2 di Raspberry Pi 5 (sempat juga di Jetson Orin Nano) dan firmware STM32 untuk robot bergerak, PCB di KiCad untuk robot itu dan untuk AGV pengikut garis, serta proyek lomba dengan Next.js.",
  },
];

export const skills: { group: Text; items: (string | Text)[] }[] = [
  { group: { en: "Programming languages", id: "Bahasa pemrograman" }, items: ["TypeScript", "JavaScript", "C/C++", "Python", "Java"] },
  {
    group: { en: "Embedded & robotics", id: "Embedded & robotika" },
    items: [
      "ESP32",
      "STM32",
      "Arduino",
      "Raspberry Pi",
      "ROS 2",
      "MQTT",
      { en: "Sensors & actuators", id: "Sensor & aktuator" },
      { en: "PCB design", id: "Desain PCB" },
    ],
  },
  {
    group: { en: "Computer vision", id: "Computer vision" },
    items: ["OpenCV", "YOLO", { en: "Object detection", id: "Deteksi objek" }, { en: "ArUco & AprilTag markers", id: "Marker ArUco & AprilTag" }],
  },
  { group: { en: "Web", id: "Web" }, items: ["React", "Next.js", "Tailwind CSS", "Vite", "Supabase", "PostgreSQL"] },
  { group: { en: "Tools", id: "Alat" }, items: ["Git", "KiCad", "Figma", "VS Code", "Arduino IDE"] },
];

export const experience: { kind: "work" | "organisation" | "education"; period: Text; title: Text; org: Text; points?: Text[] }[] = [
  {
    kind: "work",
    period: { en: "2025 — now", id: "2025 — sekarang" },
    title: { en: "Laboratory Assistant", id: "Asisten Laboratorium" },
    org: { en: "INACOS Laboratory, Telkom University", id: "Laboratorium INACOS, Telkom University" },
    points: [
      { en: "Develop STM32 firmware and ROS 2 integration for the lab's autonomous mobile robot (AMR).", id: "Mengembangkan firmware STM32 dan integrasi ROS 2 untuk autonomous mobile robot (AMR) laboratorium." },
      {
        en: "PIC for the localisation of the lab's 3D LiDAR AGV in ROS 2: designed the pipeline (KISS-ICP LiDAR odometry, two EKFs fusing wheel, IMU and GPS data from a Pixhawk over MAVROS) and direct the team working out the EKFs (design stage).",
        id: "PIC lokalisasi AGV LiDAR 3D laboratorium di ROS 2: merancang alur sistemnya (odometri LiDAR KISS-ICP, dua EKF yang menggabungkan data roda, IMU, dan GPS dari Pixhawk lewat MAVROS) dan mengarahkan tim yang menghitung EKF (tahap desain).",
      },
      {
        en: "Lead recruitment for the Curriculum and Assessment Division.",
        id: "Memimpin rekrutmen Divisi Kurikulum dan Penilaian.",
      },
    ],
  },
  {
    kind: "organisation",
    period: { en: "2025 — 2026", id: "2025 — 2026" },
    title: { en: "Internal Relations Department", id: "Departemen Relasi Internal" },
    org: {
      en: "Computer Engineering Student Association, Telkom University",
      id: "Himpunan Mahasiswa Teknik Komputer, Telkom University",
    },
  },
  {
    kind: "education",
    period: { en: "2024 — 2028 (expected)", id: "2024 — 2028 (perkiraan)" },
    title: { en: "Computer Engineering", id: "Teknik Komputer" },
    org: { en: "Telkom University", id: "Telkom University" },
    points: [{ en: "GPA 3.65 / 4.00", id: "IPK 3,65 / 4,00" }],
  },
];

export const languages: Text[] = [
  { en: "Indonesian (native)", id: "Bahasa Indonesia (penutur asli)" },
  { en: "English (intermediate)", id: "Bahasa Inggris (menengah)" },
];
