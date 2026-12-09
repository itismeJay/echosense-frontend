import Image from "next/image";
import Link from "next/link";
import {
  Bell,
  BookOpen,
  Cpu,
  Download,
  FileBarChart,
  KeyRound,
  LockKeyhole,
  MailCheck,
  QrCode,
  ScrollText,
  Smartphone,
  Users,
  type LucideIcon,
} from "lucide-react";
import { LogoMark } from "@/components/Wordmark";
import DeviceIllustration from "@/components/landing/DeviceIllustration";
import LandingHeader from "@/components/landing/LandingHeader";
import PhoneNotification from "@/components/landing/PhoneNotification";
import ScreenshotGallery from "@/components/landing/ScreenshotGallery";
import {
  AlertsIllustration,
  ListensIllustration,
  PrivacyDiagram,
  UnderstandsIllustration,
} from "@/components/landing/Illustrations";
import { linkHost, toVideoEmbed } from "@/components/landing/media";
import { buttonClass } from "@/components/ui/button-class";
import {
  ADVISER,
  AFFILIATION,
  ANDROID_MINIMUM,
  APK_SIZE,
  APK_URL,
  APK_VERSION,
  CONTACT_EMAIL,
  DASHBOARD_PATH,
  DEMO_VIDEO_URL,
  GITHUB_REPOS,
  GROUP_NO,
  NAV_LINKS,
  PROJECT_TITLE,
  TEAM,
  USER_MANUAL_URL,
} from "@/src/config/landing";

// One container for the header, every section and the footer, so all edges line up.
const CONTAINER = "mx-auto w-full max-w-[1200px] px-5 sm:px-8";
const DISPLAY = "font-semibold tracking-[-0.03em] text-ink";
const H2 = `${DISPLAY} text-[clamp(2rem,4.2vw,3.25rem)] leading-[1.06]`;
const LEAD = "text-[1.0625rem] leading-7 text-muted sm:text-lg sm:leading-8";
// Sections sit under the sticky 4rem header when reached from an anchor link.
const SECTION = "scroll-mt-16 border-b border-line";
const SECTION_BODY = `${CONTAINER} py-20 sm:py-28`;
const EXTERNAL = { target: "_blank", rel: "noopener noreferrer" } as const;

const OBJECTIVES = [
  "Detect possible bullying and verbal aggression in classroom speech in Bisaya, Tagalog and English, from the words used and the tone of voice.",
  "Notify the right teacher, guidance counselor and school administrator within seconds, on the web dashboard and the mobile app.",
  "Give staff a review workflow and daily, weekly and monthly reports that support the school's anti-bullying records (RA 10627).",
  "Protect privacy: analyze audio on the device and never send or store recordings.",
];

const USERS = [
  { role: "Teachers", text: "Get alerts for the classrooms assigned to them and mark each one reviewed or handled." },
  { role: "Guidance counselors", text: "See every alert in the school, spot patterns by room and by word, and follow up." },
  { role: "School administrators", text: "Manage classrooms, EchoSense boxes, staff accounts, school hours and detection settings." },
];

const STEPS = [
  {
    title: "Listens",
    text: "The EchoSense box hears the classroom through its USB microphone, in Bisaya, Tagalog and English.",
    Illustration: ListensIllustration,
  },
  {
    title: "Understands",
    text: "It checks the words used, whether they are aimed at someone, and the tone of voice, and gives a reason for every alert.",
    Illustration: UnderstandsIllustration,
  },
  {
    title: "Alerts the right people",
    text: "Teachers, counselors and administrators get the alert on their phones and the dashboard within seconds.",
    Illustration: AlertsIllustration,
  },
];

const FEATURES: { title: string; text: string; Icon: LucideIcon }[] = [
  { Icon: Bell, title: "Real-time alerts and notifications", text: "Alerts stream to the dashboard over server-sent events, with a live bell, toasts and a notifications page." },
  { Icon: Cpu, title: "EchoSense box", text: "A Raspberry Pi 5 with a USB microphone detects concerning Bisaya, Tagalog and English speech and an aggressive voice tone." },
  { Icon: Users, title: "Role-based views", text: "Teachers see their own rooms; counselors and administrators see the whole school; a super admin manages every school." },
  { Icon: FileBarChart, title: "Daily, weekly and monthly reports", text: "Preview a report for any period and classroom, then download it as PDF or Excel, or print it." },
  { Icon: QrCode, title: "QR box setup and Wi-Fi setup", text: "Add a box by scanning its QR label with the laptop camera, then connect it to the school Wi-Fi." },
  { Icon: ScrollText, title: "Activity logs and audit trail", text: "Every account action and setting change is recorded, with filters and a CSV download." },
  { Icon: MailCheck, title: "Email verification", text: "New accounts confirm their email address through an activation link before they are trusted." },
  { Icon: KeyRound, title: "Admin-created accounts", text: "Only administrators add people. Everyone gets a temporary password and must choose their own at first sign-in." },
  { Icon: LockKeyhole, title: "Forgot and reset password", text: "Request a reset link by email, or have an administrator issue a one-time temporary password." },
  { Icon: Smartphone, title: "Mobile app", text: "The Android app pushes alerts to staff phones and shows the same alerts and reviews as the dashboard." },
];

const INSTALL_STEPS = [
  "Download the APK on your Android phone.",
  "When Android asks, allow installs from unknown sources: tap Settings and turn on Allow from this source for your browser or Files app.",
  "Open the downloaded file, tap Install, then Open.",
  "Log in with the school account your administrator created for you, and allow notifications when asked.",
];

const TROUBLESHOOTING = [
  {
    q: "I can't log in",
    a: "Check the email and password your administrator gave you. On first sign-in you must choose a new password. Use Forgot password, or ask your administrator to reset it.",
  },
  {
    q: "I didn't get the activation or reset email",
    a: "Check your Spam or Promotions folder and wait a few minutes. Your administrator can send the welcome email again from People.",
  },
  {
    q: "The box shows Offline",
    a: "Check that the box has power and is connected to Wi-Fi. A box shows Online once it has checked in within the last two minutes. Restart it, or run Wi-Fi setup again from Classrooms.",
  },
  {
    q: "Notifications are not showing",
    a: "Allow notifications for EchoSense in your phone settings and turn off battery optimization for the app. Teachers only get alerts for the classrooms assigned to them.",
  },
];

function SectionHeading({ id, title, lead }: { id: string; title: string; lead?: string }) {
  return (
    <div className="max-w-[40rem]">
      <h2 id={`${id}-title`} className={H2}>
        {title}
      </h2>
      {lead ? <p className={`mt-5 ${LEAD}`}>{lead}</p> : null}
    </div>
  );
}

function ApkButton({ className = "" }: { className?: string }) {
  if (!APK_URL) {
    return (
      <span aria-disabled="true" className={`${buttonClass("primary", "md")} cursor-not-allowed opacity-60 ${className}`}>
        <Download className="h-4 w-4" aria-hidden="true" />
        APK coming soon
      </span>
    );
  }
  return (
    <a href={APK_URL} download className={`${buttonClass("primary", "md")} ${className}`}>
      <Download className="h-4 w-4" aria-hidden="true" />
      Download APK
    </a>
  );
}

function DemoVideo() {
  if (!DEMO_VIDEO_URL) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-panel border border-dashed border-line-strong bg-surface p-6 text-center text-body-lg text-muted">
        The demo video will appear here once it is published.
      </div>
    );
  }
  const embed = toVideoEmbed(DEMO_VIDEO_URL);
  return (
    <div>
      {embed ? (
        <div className="aspect-video w-full overflow-hidden rounded-panel border border-line bg-surface">
          <iframe
            src={embed.embedUrl}
            title="EchoSense demo video"
            className="h-full w-full"
            loading="lazy"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      ) : null}
      <a href={DEMO_VIDEO_URL} {...EXTERNAL} className="mt-4 inline-flex min-h-11 items-center text-body-lg text-link underline underline-offset-4">
        Watch on {embed?.provider ?? linkHost(DEMO_VIDEO_URL)}
      </a>
    </div>
  );
}

export default function LandingPage() {
  const apkDetails = [`Version ${APK_VERSION}`, APK_SIZE ? APK_SIZE : null].filter(Boolean).join(" · ");

  return (
    <div className="min-h-dvh overflow-x-clip bg-bg text-ink">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <LandingHeader />

      <main id="main-content" tabIndex={-1}>
        {/* Hero: always dark (true black), in light and dark mode. */}
        <section aria-labelledby="hero-title" className="dark border-b border-line bg-bg text-ink">
          <div className={`${CONTAINER} grid items-center gap-12 pb-16 pt-12 sm:pb-20 sm:pt-16 lg:grid-cols-[1fr_1.25fr] lg:gap-12 lg:pb-24`}>
            <div className="max-w-[34rem]">
              <p className="text-body-lg font-medium text-brand">{PROJECT_TITLE || "EchoSense"}</p>
              <h1 id="hero-title" className={`mt-3 ${DISPLAY} text-[clamp(2.75rem,7vw,5rem)] leading-[0.98]`}>
                Hears what cameras can&apos;t.
              </h1>
              <p className={`mt-6 ${LEAD}`}>
                A classroom box that notices possible bullying and verbal aggression, keeps the audio in the room, and
                alerts the right teacher, counselor and administrator within seconds on the web and on their phones.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <ApkButton />
                <Link href={DASHBOARD_PATH} className={buttonClass("secondary", "md")}>
                  Open Dashboard
                </Link>
              </div>
            </div>
            <div className="relative pb-8 pr-6 sm:pr-10">
              <Image
                src="/landing/dashboard-school.webp"
                alt="EchoSense web dashboard showing the alerts that need action across a school and this week's alert counts"
                width={1375}
                height={752}
                sizes="(min-width: 1024px) 640px, 100vw"
                loading="eager"
                fetchPriority="high"
                className="h-auto w-full rounded-panel border border-line"
              />
              <Image
                src="/landing/mobile-dashboard.webp"
                alt="EchoSense on a phone showing a classroom's status and alert counts"
                width={362}
                height={701}
                sizes="(min-width: 1024px) 160px, 28vw"
                className="absolute bottom-0 right-0 h-auto w-[28%] max-w-[170px] rounded-[1.25rem] border-4 border-line-strong"
              />
            </div>
          </div>
        </section>

        {/* About */}
        <section id="about" aria-labelledby="about-title" className={SECTION}>
          <div className={SECTION_BODY}>
            <SectionHeading
              id="about"
              title="About EchoSense"
              lead="EchoSense is a classroom monitoring system made of a small listening box, a web dashboard and a mobile app. It points school staff to moments in a classroom that may need a closer look."
            />
            <div className="mt-14 grid gap-12 lg:grid-cols-2 lg:gap-16">
              <div className="space-y-8">
                <div>
                  <h3 className="text-title font-semibold text-ink">The problem</h3>
                  <p className="mt-2 text-body-lg text-muted">
                    Bullying and verbal aggression in the classroom often go unnoticed. They happen in words, in a
                    language or tone adults may miss, and when no teacher is close enough to hear. Cameras cannot
                    capture what is said.
                  </p>
                </div>
                <div>
                  <h3 className="text-title font-semibold text-ink">Purpose</h3>
                  <p className="mt-2 text-body-lg text-muted">
                    To help schools notice possible bullying sooner and respond, by turning classroom speech into
                    timely, reviewable alerts for the people responsible for learners.
                  </p>
                </div>
              </div>
              <div>
                <h3 className="text-title font-semibold text-ink">Objectives</h3>
                <ul className="mt-4 space-y-3 text-body-lg text-ink">
                  {OBJECTIVES.map((objective) => (
                    <li key={objective} className="flex gap-3">
                      <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                      {objective}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <h3 className="mt-20 text-title font-semibold text-ink">Who it is for</h3>
            <div className="mt-6 grid gap-6 md:grid-cols-4">
              {USERS.map((user) => (
                <div key={user.role} className="rounded-panel border border-line p-5">
                  <h4 className="text-body-lg font-semibold text-ink">{user.role}</h4>
                  <p className="mt-2 text-body text-muted">{user.text}</p>
                </div>
              ))}
              <div className="rounded-panel border border-line bg-surface p-5">
                <h4 className="text-body-lg font-semibold text-ink">Beneficiaries</h4>
                <p className="mt-2 text-body text-muted">Grade 6 learners, who get a safer classroom and faster help.</p>
              </div>
            </div>

            <h3 className="mt-20 text-title font-semibold text-ink">How it works</h3>
            <ol className="mt-8 grid gap-12 md:grid-cols-3 md:gap-10">
              {STEPS.map(({ title, text, Illustration }, index) => (
                <li key={title} className="border-t border-line pt-6">
                  <div className="text-ink">
                    <Illustration />
                  </div>
                  <p className="num mt-6 text-body text-muted">Step {index + 1}</p>
                  <h4 className="mt-1 text-title font-semibold text-ink">{title}</h4>
                  <p className="mt-2 max-w-[22rem] text-body-lg text-muted">{text}</p>
                </li>
              ))}
            </ol>

            <div className="mt-20 grid items-center gap-12 rounded-panel bg-surface p-6 sm:p-10 lg:grid-cols-2">
              <div>
                <h3 className="text-title font-semibold text-ink">Responsible use</h3>
                <p className="mt-3 text-body-lg text-muted">
                  An alert is a possible, unverified signal, not proof that bullying happened. Every alert says what
                  was heard and why it was flagged, and a teacher or counselor uses their own judgment to decide what
                  happened and what to do. EchoSense never acts on its own.
                </p>
                <p className="mt-4 text-body-lg text-muted">
                  Audio is analyzed on the box and then discarded. An alert carries the text of the flagged speech and
                  a short sound outline, never a recording. Each school sees only its own data, built with the Data
                  Privacy Act of 2012 in mind.
                </p>
              </div>
              <div className="w-full max-w-[520px] text-ink lg:justify-self-end">
                <PrivacyDiagram />
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" aria-labelledby="features-title" className={`${SECTION} bg-surface`}>
          <div className={SECTION_BODY}>
            <SectionHeading id="features" title="Features" lead="Everything a school needs to go from a word heard in class to a reviewed, reported alert." />
            <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ Icon, title, text }) => (
                <li key={title} className="rounded-panel border border-line bg-bg p-6">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-control bg-brand text-brand-ink">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-body-lg font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-body text-muted">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Screenshots */}
        <section id="screenshots" aria-labelledby="screenshots-title" className={SECTION}>
          <div className={SECTION_BODY}>
            <SectionHeading id="screenshots" title="Screenshots" lead="Real screens from the dashboard, grouped by module. Choose a tab to see each part." />
            <ScreenshotGallery />
          </div>
        </section>

        {/* Demo video */}
        <section id="demo" aria-labelledby="demo-title" className={`${SECTION} bg-surface`}>
          <div className={SECTION_BODY}>
            <SectionHeading id="demo" title="Demo video" lead="See an alert travel from the classroom box to the dashboard and a phone." />
            <div className="mt-10 max-w-[960px]">
              <DemoVideo />
            </div>
          </div>
        </section>

        {/* System requirements */}
        <section id="requirements" aria-labelledby="requirements-title" className={SECTION}>
          <div className={SECTION_BODY}>
            <SectionHeading id="requirements" title="System requirements" />
            <div className="mt-14 grid items-start gap-12 lg:grid-cols-[1.4fr_1fr]">
              <div className="grid gap-6 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                <div className="rounded-panel border border-line p-5">
                  <h3 className="text-body-lg font-semibold text-ink">Mobile app</h3>
                  <ul className="mt-3 space-y-2 text-body text-muted">
                    <li>{ANDROID_MINIMUM}</li>
                    <li>{APK_SIZE ? `About ${APK_SIZE} of free storage` : "Free storage for the app"}</li>
                    <li>Internet connection required</li>
                  </ul>
                </div>
                <div className="rounded-panel border border-line p-5">
                  <h3 className="text-body-lg font-semibold text-ink">Web dashboard</h3>
                  <ul className="mt-3 space-y-2 text-body text-muted">
                    <li>Latest Chrome, Edge, Firefox or Safari</li>
                    <li>Internet connection required</li>
                    <li>A camera for QR box setup (optional)</li>
                  </ul>
                </div>
                <div className="rounded-panel border border-line p-5">
                  <h3 className="text-body-lg font-semibold text-ink">EchoSense box</h3>
                  <ul className="mt-3 space-y-2 text-body text-muted">
                    <li>Raspberry Pi 5</li>
                    <li>EMEET USB speaker and microphone</li>
                    <li>Wi-Fi connection</li>
                  </ul>
                </div>
              </div>
              <DeviceIllustration className="mx-auto h-auto w-full max-w-[420px]" />
            </div>
          </div>
        </section>

        {/* Download and install */}
        <section id="download" aria-labelledby="download-title" className={`${SECTION} bg-surface`}>
          <div className={`${SECTION_BODY} grid items-center gap-12 lg:grid-cols-[1fr_auto] lg:gap-24`}>
            <div className="max-w-[40rem]">
              <SectionHeading id="download" title="Download and install" />
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <ApkButton />
                <span className="num text-body text-muted">{apkDetails}</span>
              </div>
              <ol className="mt-10 space-y-4">
                {INSTALL_STEPS.map((step, index) => (
                  <li key={step} className="flex gap-4 text-body-lg text-ink">
                    <span className="num inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line-strong text-body">
                      {index + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
              <p className="mt-8 text-body-lg text-muted">
                After installing, open EchoSense from your home screen. You stay signed in, and new alerts arrive as
                notifications. The same account works on the{" "}
                <Link href={DASHBOARD_PATH} className="text-link underline underline-offset-4">
                  web dashboard
                </Link>
                .
              </p>
            </div>
            <PhoneNotification />
          </div>
        </section>

        {/* User manual */}
        <section id="manual" aria-labelledby="manual-title" className={SECTION}>
          <div className={SECTION_BODY}>
            <SectionHeading id="manual" title="User manual and help" lead="The user manual covers every role, from setting up a box to reviewing alerts and making reports." />
            <div className="mt-8">
              {USER_MANUAL_URL ? (
                <a href={USER_MANUAL_URL} {...EXTERNAL} className={buttonClass("primary", "md")}>
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  Download user manual
                </a>
              ) : (
                <span aria-disabled="true" className={`${buttonClass("primary", "md")} cursor-not-allowed opacity-60`}>
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  User manual coming soon
                </span>
              )}
            </div>
            <h3 className="mt-16 text-title font-semibold text-ink">Troubleshooting</h3>
            <dl className="mt-6 grid gap-6 md:grid-cols-2">
              {TROUBLESHOOTING.map((item) => (
                <div key={item.q} className="rounded-panel border border-line p-5">
                  <dt className="text-body-lg font-semibold text-ink">{item.q}</dt>
                  <dd className="mt-2 text-body text-muted">{item.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Team */}
        <section id="team" aria-labelledby="team-title" className={`${SECTION} bg-surface`}>
          <div className={SECTION_BODY}>
            <SectionHeading id="team" title="Team" lead={AFFILIATION} />
            <ul className="mt-12 grid gap-5 md:grid-cols-3">
              {TEAM.map((member) => (
                <li key={member.name} className="rounded-panel border border-line bg-bg p-6">
                  <p className="text-body-lg font-semibold text-ink">{member.name}</p>
                  <p className="mt-1 text-body text-muted">{member.role}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-10 grid gap-6 text-body-lg sm:grid-cols-3">
              <div>
                <dt className="text-body text-muted">Adviser</dt>
                <dd className="mt-1 text-ink">{ADVISER || "To be announced"}</dd>
              </div>
              <div>
                <dt className="text-body text-muted">Group</dt>
                <dd className="mt-1 text-ink">{GROUP_NO || "To be announced"}</dd>
              </div>
              <div>
                <dt className="text-body text-muted">Project</dt>
                <dd className="mt-1 text-ink">{PROJECT_TITLE || "EchoSense"}</dd>
              </div>
            </dl>
          </div>
        </section>
      </main>

      <footer className="dark bg-bg text-ink">
        <div className={`${CONTAINER} grid gap-10 py-14 md:grid-cols-[1.2fr_1fr_1fr]`}>
          <div>
            <p className="flex items-center gap-2.5">
              <LogoMark />
              <span className="text-body-lg font-semibold">EchoSense</span>
            </p>
            <p className="mt-3 text-body text-muted">A DNSC BSIT capstone project, 2026.</p>
            <p className="mt-2 text-body text-muted">
              {CONTACT_EMAIL ? (
                <a href={`mailto:${CONTACT_EMAIL}`} className="text-link underline underline-offset-4">
                  {CONTACT_EMAIL}
                </a>
              ) : (
                "Contact email coming soon"
              )}
            </p>
            <Link href={DASHBOARD_PATH} className={`${buttonClass("primary", "md")} mt-5`}>
              Open Dashboard
            </Link>
          </div>
          <nav aria-label="Footer">
            <h2 className="text-body font-semibold text-ink">On this page</h2>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 text-body">
              {NAV_LINKS.map((link) => (
                <li key={link.id}>
                  <a href={`#${link.id}`} className="inline-flex min-h-9 items-center text-muted hover:text-ink">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <h2 className="text-body font-semibold text-ink">Source code</h2>
            <ul className="mt-3 text-body">
              {GITHUB_REPOS.map((repo) => (
                <li key={repo.name}>
                  <a href={repo.url} {...EXTERNAL} className="inline-flex min-h-9 items-center text-muted hover:text-ink">
                    {repo.label} on GitHub
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className={`${CONTAINER} border-t border-line py-6 text-body text-muted`}>
          <p>© 2026 EchoSense. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
