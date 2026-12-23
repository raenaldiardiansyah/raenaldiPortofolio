// Single source of truth for the portfolio's projects, newest first.
// To add a project: append an entry here. The home index and /work/:slug pick it up.

export type ProjectStatus = "In development" | "Live" | "Prototype" | "Completed";
export type ProjectCategory = "Robotics & IoT" | "Web";
export type PartGroup = "power" | "controller" | "drive" | "sensing" | "interface";
/** Both languages inline: a parts list is too fine-grained to mirror in projects.id.ts. */
type Text = { en: string; id: string };

/** One hardware build of a project, shown as a tab with its schematic and parts. */
export interface ProjectVersion {
  id: string;
  name: Text;
  summary: Text;
  schematic: { src: string; alt: Text; width: number; height: number };
  /** `refs` are the designators on the schematic, so a part can be found on it. */
  parts: { group: PartGroup; refs: string; part: string; role: Text }[];
}

export interface Project {
  slug: string;
  title: string;
  summary: string;
  category: ProjectCategory;
  status: ProjectStatus;
  year: string;
  timeline: string;
  /** Year-month the work started and ended, for the timeline column. No end means still going. */
  start: string;
  end?: string;
  role: string;
  context: string;
  /** The CV's shorter context line, without how the project ended; the site keeps `context`. */
  cvContext?: string;
  stack: string[];
  links: { label: string; href: string }[];
  image?: { src: string; alt: string; caption: string; width: number; height: number };
  /** Shows the robot in 3D (components/robot-views.tsx); `label` describes it for screen readers. */
  model?: { label: string };
  overview: string[];
  highlights: string[];
  log?: { date: string; text: string }[];
  versions?: ProjectVersion[];
}

const GH = "https://github.com/raenaldiardiansyah";

export const projects: Project[] = [
  {
    slug: "amr",
    title: "Autonomous Mobile Robot",
    summary:
      "A warehouse robot that maps with 2D LiDAR and drives itself to rack positions. Now being scaled up to a larger chassis.",
    category: "Robotics & IoT",
    status: "In development",
    year: "2026",
    timeline: "Sep 2026 — now",
    start: "2026-09",
    role: "Firmware and ROS 2 integration",
    context: "Team project, INACOS Laboratory, Telkom University",
    stack: ["ROS 2 Jazzy", "Nav2", "SLAM Toolbox", "Raspberry Pi 5", "Jetson Orin Nano", "STM32F407", "FreeRTOS", "RPLIDAR", "OpenCV", "YOLO11n", "KiCad", "C", "Python"],
    links: [{ label: "Source", href: `${GH}/AMR-orange/tree/dimensi-baru` }],
    model: {
      label: "3D model of the robot: an orange and black base with four wheels, a grey mast braced by two struts, and a Kinect sensor at the top",
    },
    image: {
      src: "/images/amr-map.webp",
      alt: "Black and white occupancy grid map showing two long corridors meeting at a corner, with rooms along one side.",
      caption: "Occupancy grid of a building corridor, built by the robot's LiDAR SLAM.",
      width: 1000,
      height: 775,
    },
    overview: [
      "The robot builds an occupancy map of its surroundings with a 2D LiDAR, localises by fusing wheel encoders, an IMU and laser odometry through an EKF, and navigates to goals with Nav2. An STM32F407 drives the motors, reads the encoders and the IMU, and talks over UART to the robot's brain, a Raspberry Pi 5 that runs ROS 2. A web control panel lets an operator send the robot to a rack from any device on the network.",
      "The navigation stack was first built by the team on a small prototype. My part is moving it onto a larger robot: new wheels and gearing, higher-current motor drivers, and the firmware and bridge changes the new hardware needs. For a while I moved its ROS 2 computer from the Raspberry Pi 5 to a Jetson Orin Nano; after the Jetson developed a fault, the robot went back to the Raspberry Pi 5.",
    ],
    highlights: [
      "Moved the STM32 firmware to the larger robot: new constants (150 mm wheels, 456 mm wheelbase), a PI gain calculator, and motor output for two BTS7960 drivers.",
      "Fixed the STM32 firmware: UART receive now recovers after an overrun, and the watchdog is refreshed while the IMU initialises.",
      "Wrote the computer vision modules in Python with OpenCV: YOLO11n object detection with each object's bearing and its distance from Kinect v1 depth, and AprilTag marker pose through the ArUco module (tested on a laptop so far).",
      "Set up a Jetson Orin Nano (JetPack 7.2.1, ROS 2 Jazzy); the robot later went back to a Raspberry Pi 5.",
      "Serial bridge from ROS 2 to the STM32 that stops the robot when /cmd_vel stops arriving.",
      "The Raspberry Pi 5 powers the STM32 through a relay on a GPIO pin, switched on at boot by a systemd service.",
      "Found why teleop stuttered: Foxglove published once a second, against the bridge's 0.5 s timeout.",
    ],
    log: [
      { date: "Dec 2026", text: "Back on the Raspberry Pi 5 after the Jetson developed a fault." },
      { date: "Nov 2026", text: "Moved to a Jetson Orin Nano: JetPack 7.2.1 flashed to NVMe, then ROS 2 Jazzy and the robot workspace built on it." },
      { date: "Nov 2026", text: "STM32 powered through a relay from a Raspberry Pi 5 GPIO pin, switched on at boot." },
      { date: "Nov 2026", text: "Serial bridge scales linear and angular velocity for the open-loop firmware; teleop capped at 0.45 m/s." },
      { date: "Nov 2026", text: "Vision modules written and tested on a laptop: YOLO11n detection, distance from Kinect v1 depth, AprilTag pose." },
      { date: "Oct 2026", text: "Firmware moved to the large-robot base; motor output for 2× BTS7960." },
      { date: "Oct 2026", text: "UART RX recovery after overrun; watchdog refresh during IMU init." },
      { date: "Oct 2026", text: "New chassis dimensions: 150 mm wheels, 456 mm wheelbase, 2400 ticks/rev." },
    ],
  },
  {
    slug: "kai-rams",
    title: "KAI RAMS Insight Dashboard",
    summary:
      "Predictive-maintenance dashboard for train fleets: alarms, health scores and telemetry in one operator view.",
    category: "Web",
    status: "Live",
    year: "2026",
    timeline: "Jul — Sep 2026",
    start: "2026-07",
    end: "2026-09",
    role: "Full-stack and IoT development",
    context: "KAI challenge, team project. It led to a planned collaboration with the company, which the company later cancelled.",
    cvContext: "KAI challenge, team project",
    stack: ["Next.js", "TypeScript", "MapLibre GL", "Recharts", "Zustand", "FastAPI", "PostgreSQL"],
    links: [
      { label: "Live site", href: "https://kai-challange-frontend.vercel.app" },
      { label: "Source", href: `${GH}/KAI-challange` },
    ],
    image: {
      src: "/images/kai-rams.webp",
      alt: "KAI RAMS operations dashboard: a row of train cars with alarm markers, a priority summary showing a risk score of 94 out of 100 for the brake system, a priority map of the fleet, fleet counts, an alarm chart and a predictive insight with a recommendation.",
      caption: "Operations dashboard, running on demo data: priority insight with risk score, fleet map, alarms and predictive insight.",
      width: 1600,
      height: 796,
    },
    overview: [
      "RAMS (Rail Assets Monitoring System) collects sensor data from trainsets. This dashboard is the part people look at. An operator opens the overview to see what needs attention first: active alarms, trainsets with a low health score, and the recommended action. A technician opens a single car to inspect its BP/BC telemetry against thresholds.",
      "My part: the interface, the IoT data link, the backend, authentication, and the alerts. When an operator finds a problem, one click in the dashboard sends it automatically through a Telegram bot and by Gmail.",
    ],
    highlights: [
      "Built the overview that shows the trainset needing attention first: a 0–100 risk score with the evidence behind it (brake pressure deviation, valve response delay, leak probability), plus actions to open the insight, review evidence or create a work order.",
      "Built login on a FastAPI authentication service with PostgreSQL, access and refresh tokens, and Argon2 password hashing.",
      "Added one-click problem reports: the dashboard sends the alarm to a Telegram bot and by email through Gmail, with no copying by hand.",
      "A priority map of the fleet, an alarm chart and an LLM-generated predictive insight with a recommended check, alongside live counts of active fleet, online cars and global health.",
      "Screens for overview, alarm centre, live monitoring, trainset and car detail, predictive maintenance, work orders and reports.",
      "A service layer that switches between dummy data and the backend API with one environment flag, so the interface could be built before the API existed.",
      "Fleet map with MapLibre GL and trend charts with Recharts, responsive down to mobile.",
    ],
  },
  {
    slug: "gizantara",
    title: "Gizantara",
    summary:
      "A blockchain-backed audit trail for Indonesia's free school meals programme, built for GEMASTIK 2026, where it placed in the top 5 of Telkom University's internal selection.",
    category: "Web",
    status: "Live",
    year: "2026",
    timeline: "Apr — Aug 2026",
    start: "2026-04",
    end: "2026-08",
    role: "Web development",
    context: "GEMASTIK 2026, software development division, team of three; top 5 in the Telkom University internal selection",
    stack: ["Next.js", "Express", "Solidity", "Hardhat", "ethers.js", "MapLibre GL", "Turborepo"],
    links: [
      { label: "Live site", href: "https://gemastik-2026-ai-service.vercel.app" },
      { label: "Source", href: `${GH}/GEMASTIK-2026` },
    ],
    image: {
      src: "/images/gizantara-landing.webp",
      alt: "Gizantara landing page: dark navigation bar with Home, Workflow, Security, Roles and Portal, and a section titled 5 operational phases from document verification to teacher review.",
      caption: "Landing page: the five operational phases, each locked by one documented piece of evidence.",
      width: 1600,
      height: 800,
    },
    overview: [
      "The Makan Bergizi Gratis programme moves very large budgets through thousands of kitchen units, and supplier price mark-ups are a known risk. Gizantara (first named B.O.G.A, Blockchain Operasional Gizi Akuntabel) records supplier verification, payments and deliveries so each step can be audited by someone who does not have to trust the party before them.",
      "My part in the team of three was the web app.",
    ],
    highlights: [
      "Built separate portals for each role: government auditor dashboard, supplier verification, payment verification, distribution monitoring, food audit and feedback from schools.",
      "Built delivery monitoring on a map, QR code scanning, and a supplier reputation dashboard.",
      "A vendor registry smart contract (Solidity, OpenZeppelin) deployed with Hardhat and called from an Express API through ethers.js.",
      "One Turborepo monorepo for the web app, API, contracts and a small Python service.",
    ],
  },
  {
    slug: "tautin",
    title: "TautIn",
    summary:
      "Prototype of a professional network built around projects, where every contribution carries its evidence.",
    category: "Web",
    status: "Prototype",
    year: "2026",
    timeline: "Jul 2026",
    start: "2026-07",
    end: "2026-07",
    role: "Development, as the team's only developer",
    context: "BRIN competition, team project; stopped at the first stage",
    cvContext: "BRIN competition, team project",
    stack: ["Next.js", "TypeScript", "GSAP", "Motion", "pnpm workspaces"],
    links: [
      { label: "Live site", href: "https://tautin-web.vercel.app" },
      { label: "Source", href: `${GH}/BRIN-Competition` },
    ],
    image: {
      src: "/images/tautin-landing.webp",
      alt: "TautIn landing page: headline 'Bangun identitas profesional dari pekerjaan nyata', two buttons, and five folders labelled Project, Contribution, Evidence, Matching and Collaboration.",
      caption: "Landing page: project, contribution, evidence, matching and collaboration as one flow.",
      width: 1600,
      height: 791,
    },
    overview: [
      "TautIn is a network organised around projects rather than job titles. People show what they contributed, attach evidence for it, and find collaborators through matching they can inspect instead of having to take on faith.",
      "I was the team's only developer and built the prototype.",
    ],
    highlights: [
      "Built one AI hub with entry points from a project, a profile or an organisation: collaboration matching, novelty checker, research gap and funding recommendations.",
      "Made every AI result show its reason, evidence, confidence, data gaps and limitations, so a claim without evidence can never be marked verified.",
      "Free, Pro and Organisation tiers simulated in the prototype, with limitation notices and upgrade prompts instead of dead pages.",
      "Monorepo with a Next.js frontend, a separate API and shared type contracts.",
    ],
  },
  {
    slug: "rw25-cimahi",
    title: "RW 25 Pharmindo",
    summary:
      "Population and civil-records service for RW 25 Pharmindo in Cimahi Selatan: residents register, check social aid, election eligibility and schedules, and administrators keep the records.",
    category: "Web",
    status: "Live",
    year: "2026",
    timeline: "Apr — Jul 2026",
    start: "2026-04",
    end: "2026-07",
    role: "Frontend development",
    context: "Community service programme, team project; in use in RW 25",
    stack: ["Next.js", "Hono", "Drizzle ORM", "PostgreSQL", "better-auth", "Zod"],
    links: [
      { label: "Live site", href: "https://www.rw25pharmindo.my.id" },
      { label: "Source", href: "https://github.com/Rydhlnst/pharmindo" },
    ],
    image: {
      src: "/images/pharmindo.webp",
      alt: "Phone view of the RW 25 Pharmindo start page: the RW 25 Pharmindo logo, the title Manajemen Kependudukan RW 25 Pharmindo, an illustration of local landmarks, and buttons to sign in or register a resident account.",
      caption: "Start page on a phone: sign in, or register a resident account that is verified before it is active.",
      width: 586,
      height: 1049,
    },
    overview: [
      "Built as a community service (Abdimas) project for RW 25 in Cimahi. Administrators manage residents, family cards, move-in and move-out records, social aid, activities and document requests. Residents get their own portal for services, schedules and submitting aspirations.",
      "My part was the front end: the admin area and the resident portal. The system is in use in RW 25.",
    ],
    highlights: [
      "Registered with Indonesia's copyright office (DJKI) as a computer program, \"Portal RW 25\", record no. 001345590. Telkom University holds the copyright; I am one of its six named creators.",
      "Built the admin area covering resident data, family cards, mutations, social aid, election data, activities, requests, reports and access rights.",
      "Resident portal: register, wait for verification, then manage the household, request services and follow schedules.",
      "Hono API with Zod contracts shared between frontend and backend, plus PDF and Excel export for reports.",
      "Authentication with better-auth and Drizzle on serverless Postgres.",
      "Deployed on its own domain: the backend runs on a VPS with Docker Compose and Nginx, the web front end on Vercel.",
    ],
  },
  {
    slug: "bojong-travel",
    title: "Bojong Travel",
    summary: "Bus schedules, route simulation on a satellite map, and a location-based guide for food and places.",
    category: "Web",
    status: "Live",
    year: "2026",
    timeline: "Feb — Mar 2026",
    start: "2026-02",
    end: "2026-03",
    role: "Development",
    context: "PKM (Student Creativity Programme) proposal, team project; not selected for funding",
    cvContext: "PKM (Student Creativity Programme) proposal, team project",
    stack: ["React", "TypeScript", "Leaflet", "Mapbox", "Supabase"],
    links: [
      { label: "Live site", href: "https://bojong-travel.vercel.app" },
      { label: "Source", href: `${GH}/Bojong-Travel` },
    ],
    image: {
      src: "/images/bojong-travel.webp",
      alt: "Bojongsoang Travel map page: a sidebar with route search and a live tracking simulation, an OpenStreetMap view of the area, and the BojongBot chat panel open with suggestions for tourism, food and transport.",
      caption: "Route map with live-tracking simulation, and BojongBot answering questions about food, places and transport.",
      width: 1600,
      height: 794,
    },
    overview: [
      "For people around Bojongsoang who struggle to find the right bus or the places worth visiting. The site shows bus schedules and routes on a satellite map, simulates where each bus is, and has a chatbot that answers questions about tourist spots and how to get to a destination.",
      "Built as a PKM (Student Creativity Programme) proposal, which was not selected for funding. I was the team's developer.",
    ],
    highlights: [
      "Built one view with route data, bus arrival simulation and a satellite map, so a user can follow a bus and see what is near each stop.",
      "BojongBot, a rule-based chatbot that answers questions about tourist spots and destinations, and recommends food and places from the user's location.",
    ],
  },
  {
    slug: "agv-line-follower",
    title: "Mini AGV",
    summary:
      "A compact automated guided vehicle that follows a line and carries up to 5 kg, with a web dashboard that shows its load, battery and status.",
    category: "Robotics & IoT",
    status: "Completed",
    year: "2025–26",
    timeline: "2025 — 2026",
    start: "2025-01",
    end: "2026-03",
    role: "Team lead, and built the system",
    context: "Team project: I built the electronics, firmware and dashboard, and a teammate built the chassis and body",
    stack: ["ESP32", "MQTT", "C/C++", "KiCad", "React"],
    links: [
      { label: "Dashboard", href: "https://agv-iot-dashboard.vercel.app" },
      { label: "Firmware", href: `${GH}/AGV-IDE` },
      { label: "Dashboard source", href: `${GH}/agv-iot-dashboard` },
    ],
    image: {
      src: "/images/agv-dashboard.webp",
      alt: "Dark monitoring dashboard with gauges for load weight and light intensity, a battery level indicator and a start button.",
      caption: "Monitoring dashboard: load weight, light intensity, battery and engine control over MQTT.",
      width: 1600,
      height: 737,
    },
    overview: [
      "A compact automated guided vehicle designed to transport payloads of up to 5 kg, with an emphasis on mechanical stability, space efficiency and reliable operation. Tested with a 5 kg load, it follows the line.",
      "The dashboard presents battery level, system status and load in real time. Operation is largely automated, so interaction is limited to monitoring and starting or stopping the vehicle.",
    ],
    highlights: [
      "Wrote line-following firmware on an ESP32 with a TB6612FNG motor driver.",
      "HX711 load cell for payload weight and an I2C LCD on the vehicle.",
      "Custom PCB designed in KiCad.",
      "Web dashboard connected to the vehicle through an MQTT broker.",
    ],
    versions: [
      {
        id: "line-follower",
        name: { en: "Line follower", id: "Pengikut garis" },
        summary: {
          en: "Follows a line with three TCRT5000 sensors and weighs its load with an HX711 load cell. Runs on a 3S pack.",
          id: "Mengikuti garis dengan tiga sensor TCRT5000 dan menimbang muatan dengan load cell HX711. Memakai baterai 3S.",
        },
        schematic: {
          src: "/images/mini-agv-line-follower.webp",
          alt: {
            en: "KiCad schematic of the line-follower Mini AGV in labelled blocks: 3S battery and BMS, LM2596 5 V regulator, ESP32, TB6612FNG with two gear motors, three TCRT5000 sensors, HX711 load cell, LDR module, buzzer, LED and I2C LCD.",
            id: "Skema KiCad Mini AGV pengikut garis per blok berlabel: baterai 3S dan BMS, regulator 5 V LM2596, ESP32, TB6612FNG dengan dua motor gearbox, tiga sensor TCRT5000, load cell HX711, modul LDR, buzzer, LED, dan LCD I2C.",
          },
          width: 2339,
          height: 1654,
        },
        parts: [
          { group: "power", refs: "BT1–BT3", part: "3.7 V Li-ion cell ×3", role: { en: "Battery pack, three cells in series (3S)", id: "Paket baterai, tiga sel seri (3S)" } },
          { group: "power", refs: "U7", part: "BMS 3S", role: { en: "Charge and discharge protection for the pack", id: "Proteksi pengisian dan pengosongan baterai" } },
          { group: "power", refs: "U8, L1, 1N5824, C_IN1, C_OUT1", part: "LM2596S-5 buck regulator", role: { en: "5 V supply: 33 µH inductor, 1N5824 Schottky, 680 µF in, 220 µF out", id: "Catu 5 V: induktor 33 µH, Schottky 1N5824, 680 µF masuk, 220 µF keluar" } },
          { group: "controller", refs: "U1", part: "ESP32-DevKitC-32D", role: { en: "Runs the firmware and the MQTT link to the dashboard", id: "Menjalankan firmware dan koneksi MQTT ke dashboard" } },
          { group: "drive", refs: "U6", part: "TB6612FNG", role: { en: "Dual H-bridge for the two drive motors", id: "H-bridge ganda untuk dua motor penggerak" } },
          { group: "drive", refs: "M1, M2", part: "25GA310 DC gear motor ×2", role: { en: "Left and right drive wheels", id: "Roda penggerak kiri dan kanan" } },
          { group: "sensing", refs: "U5, U9, U10", part: "TCRT5000 reflective sensor ×3", role: { en: "Reads the line; each with a 220 Ω LED resistor and a 10 kΩ pull-up", id: "Membaca garis; masing-masing dengan resistor LED 220 Ω dan pull-up 10 kΩ" } },
          { group: "sensing", refs: "U2, LC1", part: "HX711 with 4-wire load cell", role: { en: "Weighs the payload", id: "Menimbang muatan" } },
          { group: "sensing", refs: "Q1, R5–R8, C1–C4", part: "SS8550, 20 kΩ, 8.2 kΩ, 100 Ω ×2, 10 µF ×2, 0.1 µF ×2", role: { en: "Analog supply and input filter for the HX711", id: "Catu analog dan filter masukan untuk HX711" } },
          { group: "sensing", refs: "U3", part: "LDR module", role: { en: "Light level", id: "Intensitas cahaya" } },
          { group: "interface", refs: "U4", part: "LCD 16×2 I2C", role: { en: "Status on the vehicle", id: "Status di kendaraan" } },
          { group: "interface", refs: "BZ1", part: "Buzzer", role: { en: "Audible alerts", id: "Peringatan suara" } },
          { group: "interface", refs: "D1, R4", part: "LED with 220 Ω resistor", role: { en: "Status light", id: "Lampu status" } },
        ],
      },
    ],
  },
  {
    slug: "rc-iot",
    title: "RC IoT Car",
    summary:
      "A four-wheel car driven like an RC car, except the remote is a web dashboard on a phone or laptop. The ESP32 holds the wheel speed with PID from the encoders.",
    category: "Robotics & IoT",
    status: "In development",
    year: "2025–26",
    timeline: "2025 — now",
    start: "2025-01",
    role: "Team lead, and built the system",
    context: "Team project: I built the electronics, firmware and dashboard, and the team ran the tests and wrote the report",
    stack: ["ESP32", "MQTT", "PID", "C/C++", "React", "Vite", "KiCad"],
    links: [{ label: "Source", href: "https://github.com/Yosafatadventio/RC-IoT" }],
    image: {
      src: "/images/rc-iot-dashboard.webp",
      alt: "Dark control dashboard of the RC IoT car: a sidebar with power, menu and connection status, a large four-way pad with forward pressed, and cards for the RPM setpoint, the HC-SR04 distance, the left and right RPM and a test for each wheel.",
      caption: "Control dashboard, shown here in its simulation mode: four-way pad, RPM setpoint, left and right RPM, HC-SR04 distance and a test for each wheel.",
      width: 1600,
      height: 1000,
    },
    overview: [
      "A four-wheel car driven like an RC car, except the remote is a web dashboard that runs on a phone or a laptop and talks to the car over MQTT.",
      "The ESP32 reads an encoder on each side and holds the wheel speed with PID. The dashboard can record a run to CSV, with or without the PID loop, so the two can be compared in testing.",
    ],
    highlights: [
      "Built the drive and sensing: four TT motors on two TB6612FNG drivers, LM393 encoders on the left and right, and an HC-SR04 sensor to avoid obstacles.",
      "PID speed control on the ESP32, and firmware updates over Wi-Fi (OTA).",
      "React and Vite dashboard: drives the car, sends it along waypoints, logs open-loop and closed-loop runs to CSV, and has a serial monitor.",
      "Schematic drawn in KiCad.",
    ],
    versions: [
      {
        id: "remote-control",
        name: { en: "Remote control", id: "Kendali jarak jauh" },
        summary: {
          en: "Driven like an RC car from a web dashboard on a phone or laptop. Four TT motors on two TB6612FNG drivers, with LM393 encoders on the left and right. Runs on a 3S pack, stepped down to 5 V for both the ESP32 and the motors.",
          id: "Dikendalikan seperti mobil RC lewat dashboard web di HP atau laptop. Empat motor TT pada dua driver TB6612FNG, dengan encoder LM393 di kiri dan kanan. Memakai baterai 3S yang diturunkan ke 5 V untuk ESP32 sekaligus motor.",
        },
        schematic: {
          src: "/images/mini-agv-rc.webp",
          alt: {
            en: "KiCad schematic of the remote-control Mini AGV in labelled blocks: 3S battery with BMS and on/off switch, LM2596 5 V regulator feeding the ESP32 and the motor drivers, two TB6612FNG drivers with four TT motors, two LM393 encoder modules and an I2C LCD.",
            id: "Skema KiCad Mini AGV kendali jarak jauh per blok berlabel: baterai 3S dengan BMS dan saklar, regulator 5 V LM2596 yang mencatu ESP32 dan driver motor, dua driver TB6612FNG dengan empat motor TT, dua modul encoder LM393, dan LCD I2C.",
          },
          width: 2339,
          height: 1654,
        },
        parts: [
          { group: "power", refs: "BT1–BT3", part: "3.7 V Li-ion cell ×3", role: { en: "Battery pack, three cells in series (3S)", id: "Paket baterai, tiga sel seri (3S)" } },
          { group: "power", refs: "U7", part: "BMS 3S", role: { en: "Charge and discharge protection for the pack", id: "Proteksi pengisian dan pengosongan baterai" } },
          { group: "power", refs: "SW1", part: "On/off switch", role: { en: "Main power switch after the BMS output", id: "Saklar daya utama setelah keluaran BMS" } },
          { group: "power", refs: "U8, L1, 1N5824, C_IN1, C_OUT1", part: "LM2596S-5 buck regulator", role: { en: "5 V rail for the ESP32 and the motors: 33 µH inductor, 1N5824 Schottky, 680 µF in, 220 µF out", id: "Jalur 5 V untuk ESP32 dan motor: induktor 33 µH, Schottky 1N5824, 680 µF masuk, 220 µF keluar" } },
          { group: "controller", refs: "U1", part: "ESP32-DevKitC-32D", role: { en: "Takes drive commands from the dashboard", id: "Menerima perintah gerak dari dashboard" } },
          { group: "drive", refs: "U6, U3", part: "TB6612FNG ×2", role: { en: "Motor supply from the 5 V rail; U6 drives M1 and M2, U3 drives M3 and M4", id: "Catu motor dari jalur 5 V; U6 menggerakkan M1 dan M2, U3 menggerakkan M3 dan M4" } },
          { group: "drive", refs: "M1–M4", part: "TT motor 3–6 V, 1:48 ×4", role: { en: "Four-wheel drive", id: "Penggerak empat roda" } },
          { group: "sensing", refs: "U5, U9", part: "LM393 encoder module ×2", role: { en: "Wheel speed, left and right", id: "Kecepatan roda kiri dan kanan" } },
          { group: "interface", refs: "U4", part: "LCD 16×2 I2C", role: { en: "Status on the vehicle", id: "Status di kendaraan" } },
        ],
      },
    ],
  },
];

export const categories: ProjectCategory[] = ["Robotics & IoT", "Web"];
