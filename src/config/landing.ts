// Every value the landing page shows that may change lives here. Leave a value as "" until it is known:
// the page then shows a plain "coming soon" state instead of a broken link.

/** Direct link to the Android APK (GitHub release asset, Google Drive file, etc.). */
export const APK_URL = "https://github.com/itismeJay/echosense-releases/releases/download/v1.0.1/EchoSense-v1.0.1.apk";
/** From the mobile app's app.json "version". */
export const APK_VERSION = "1.0.1";
/** e.g. "85 MB". */
export const APK_SIZE = "110.6 MB";
/** YouTube (watch, youtu.be, shorts) or Google Drive file link. */
export const DEMO_VIDEO_URL = "https://drive.google.com/file/d/1K3DTvzuMK0QFVE66HvPOGyP44YHHg4Nh/view?usp=sharing";
/** Link to the user manual PDF. */
export const USER_MANUAL_URL = "https://drive.google.com/file/d/15BxJevurYltSCH3SV7NP_uHf7-tbjv5D/view?usp=sharing";
export const CONTACT_EMAIL = "itsmerbjaysalamanes@gmail.com";

export const PROJECT_TITLE = "EchoSense: An IoT-Based Edge AI System for Detecting Verbal Classroom Aggression";
export const GROUP_NO = "XX";
export const ADVISER = "Reban Cliff Fajardo (IT415 faculty)";

export const TEAM = [
  { name: "RB Jay Salamanes", role: "System Developer" },
  { name: "Khirt A. Abapo", role: "Project Manager" },
  { name: "Dharel Khin C. Melegrito", role: "System Analyst" },
] as const;

export const AFFILIATION = "BSIT 4B, Institute of Computing, Davao del Norte State College (DNSC)";

/** Expo SDK 54 / React Native 0.81 build with minSdk 24. */
export const ANDROID_MINIMUM = "Android 7.0 (API 24) or later";

export const DASHBOARD_PATH = "/login";
export const SITE_URL = "https://echosense-frontend.vercel.app";

/** Anchor nav, in page order. Each id is a section on the landing page. */
export const NAV_LINKS = [
  { id: "about", label: "About" },
  { id: "features", label: "Features" },
  { id: "screenshots", label: "Screenshots" },
  { id: "demo", label: "Demo" },
  { id: "requirements", label: "Requirements" },
  { id: "download", label: "Download" },
  { id: "manual", label: "Manual" },
  { id: "team", label: "Team" },
] as const;

export type Screenshot = { src: string; alt: string; caption: string; width: number; height: number; phone?: boolean };

/** Real screenshots, copied to public/landing/ as webp (at most 1600px wide). */
export const SCREENSHOT_GROUPS: { id: string; label: string; shots: Screenshot[] }[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    shots: [
      { src: "/landing/dashboard-school.webp", width: 1375, height: 752, caption: "Counselor: whole-school dashboard", alt: "Counselor dashboard for the whole school, listing alerts that need action and counts of high, medium and low alerts this week" },
      { src: "/landing/dashboard-teacher.webp", width: 1375, height: 752, caption: "Teacher: my classroom", alt: "Teacher dashboard for one classroom with the alerts that need action and the room status" },
      { src: "/landing/dashboard-principal-dark.webp", width: 825, height: 451, caption: "School administrator, dark theme", alt: "School administrator dashboard in dark theme with alerts needing action and weekly alert counts" },
    ],
  },
  {
    id: "alerts",
    label: "Alerts",
    shots: [
      { src: "/landing/alerts-list.webp", width: 825, height: 451, caption: "Needs review list with filters", alt: "Alerts list with search, severity, classroom and date filters, each alert showing its level, room and the words heard" },
      { src: "/landing/alert-detail.webp", width: 825, height: 451, caption: "Alert detail and what to do", alt: "Alert detail showing what was said, the language, the severity, suggested next steps and review buttons" },
    ],
  },
  {
    id: "reports",
    label: "Reports",
    shots: [
      { src: "/landing/report-preview.webp", width: 825, height: 451, caption: "Weekly report with PDF, Excel and print", alt: "Weekly classroom report preview with alert counts by level and buttons to download PDF, download Excel or print" },
    ],
  },
  {
    id: "classrooms",
    label: "Classrooms",
    shots: [
      { src: "/landing/rooms-by-risk.webp", width: 1375, height: 752, caption: "Rooms by risk and words heard most", alt: "Classrooms ranked by risk level with the words heard most often across the school" },
      { src: "/landing/room-view.webp", width: 825, height: 451, caption: "One classroom, viewed by a counselor", alt: "Single classroom view as a counselor, with the alerts needing action and the room status" },
    ],
  },
  {
    id: "activity",
    label: "Activity logs",
    shots: [
      { src: "/landing/activity-log.webp", width: 825, height: 451, caption: "Account actions audit trail", alt: "Activity log of account actions with search, role, result and date filters and a CSV download" },
    ],
  },
  {
    id: "mobile",
    label: "Mobile",
    shots: [
      { src: "/landing/mobile-dashboard.webp", width: 362, height: 701, caption: "Dashboard on a phone", alt: "Teacher dashboard on a phone screen showing the room status and alert counts", phone: true },
      { src: "/landing/mobile-notifications.webp", width: 362, height: 701, caption: "Live notifications on a phone", alt: "Notification list on a phone with high and medium alert notifications and account messages", phone: true },
    ],
  },
];
