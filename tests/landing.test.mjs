import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import * as config from "../src/config/landing.ts";
import { linkHost, toVideoEmbed } from "../components/landing/media.ts";

const readSource = (relativePath) => readFile(new URL(`../${relativePath}`, import.meta.url), "utf8");
const page = await readSource("app/page.tsx");
const header = await readSource("components/landing/LandingHeader.tsx");
const gallery = await readSource("components/landing/ScreenshotGallery.tsx");

/** The JSX of one landing section, from its opening tag to the next section (or the footer). */
function section(id) {
  const start = page.indexOf(`<section id="${id}"`);
  assert.ok(start >= 0, `section #${id} is missing`);
  const next = page.indexOf("<section", start + 1);
  return page.slice(start, next > 0 ? next : page.indexOf("<footer"));
}

test("header, every section and the footer share one centered container", () => {
  assert.match(page, /const CONTAINER = "mx-auto w-full max-w-\[1200px\] px-5 sm:px-8";/);
  assert.match(header, /const CONTAINER = "mx-auto w-full max-w-\[1200px\] px-5 sm:px-8";/);
  assert.match(page, /const SECTION_BODY = `\$\{CONTAINER\}/);
});

test("sections appear in checklist order and every nav anchor resolves to one", () => {
  const ids = config.NAV_LINKS.map((link) => link.id);
  assert.deepEqual(ids, ["about", "features", "screenshots", "demo", "requirements", "download", "manual", "team"]);
  const positions = ids.map((id) => page.indexOf(`<section id="${id}"`));
  for (const [index, position] of positions.entries()) assert.ok(position > 0, `#${ids[index]} missing`);
  assert.deepEqual([...positions].sort((a, b) => a - b), positions);
  assert.ok(page.indexOf('aria-labelledby="hero-title"') < positions[0], "hero comes first");
  // Sections clear the sticky header when reached from an anchor.
  assert.match(page, /const SECTION = "scroll-mt-16/);
});

test("header: sticky, logo, anchor nav from config, Download APK, Open Dashboard and a labelled mobile menu", () => {
  assert.match(page, /<LandingHeader \/>/);
  assert.match(header, /"use client"/);
  assert.match(header, /sticky top-0/);
  assert.match(header, /<Wordmark href="\/" \/>/);
  assert.match(header, /NAV_LINKS\.map/);
  assert.match(header, /href=\{`#\$\{link\.id\}`\}/);
  assert.match(header, /href="#download"[\s\S]*Download APK/);
  assert.match(header, /href=\{DASHBOARD_PATH\}[\s\S]*Open Dashboard/);
  assert.match(header, /aria-expanded=\{open\}/);
  assert.match(header, /aria-controls="landing-mobile-nav"/);
  assert.match(header, /aria-label=\{open \? "Close menu" : "Open menu"\}/);
  assert.match(header, /event\.key === "Escape"/);
  assert.equal(config.DASHBOARD_PATH, "/login");
});

test("hero: dark in both themes, tagline, real screenshots (dashboard + phone) and both calls to action", () => {
  assert.match(page, /aria-labelledby="hero-title" className="dark /);
  assert.match(page, /Hears what cameras can&apos;t\./);
  assert.match(page, /src="\/landing\/dashboard-school\.webp"/);
  assert.match(page, /src="\/landing\/mobile-dashboard\.webp"/);
  assert.match(page, /fetchPriority="high"/);
  assert.doesNotMatch(page, /\spriority[\s=>]/, "priority is deprecated in Next.js 16");
  const hero = page.slice(page.indexOf('aria-labelledby="hero-title"'), page.indexOf('<section id="about"'));
  assert.match(hero, /<ApkButton \/>/);
  assert.match(hero, /href=\{DASHBOARD_PATH\}[\s\S]*Open Dashboard/);
});

test("about: overview, purpose, objectives, problem, users, beneficiaries and responsible use", () => {
  const about = section("about");
  for (const heading of ["The problem", "Purpose", "Objectives", "Who it is for", "Beneficiaries", "Responsible use"]) {
    assert.match(about, new RegExp(heading));
  }
  assert.match(page, /const OBJECTIVES = \[/);
  const objectives = page.slice(page.indexOf("const OBJECTIVES"), page.indexOf("];", page.indexOf("const OBJECTIVES")));
  const count = objectives.match(/^\s+"/gm).length;
  assert.ok(count >= 3 && count <= 4, `${count} objectives`);
  assert.match(page, /Teachers[\s\S]*Guidance counselors[\s\S]*School administrators/);
  assert.match(about, /Grade 6 learners/);
  assert.match(about, /unnoticed/);
  assert.match(about, /possible, unverified signal/);
  assert.match(about, /judgment/);
});

test("privacy copy says what an alert really carries: flagged speech text and a sound outline, never audio", async () => {
  const illustrations = await readSource("components/landing/Illustrations.tsx");
  assert.match(page, /the text of the flagged speech/);
  assert.match(page, /short sound outline, never a recording/);
  assert.match(illustrations, /text of the flagged speech and a short sound outline, never audio/);
});

test("features: an icon card for every required capability", () => {
  const features = section("features");
  assert.match(features, /FEATURES\.map/);
  assert.match(features, /<Icon className="h-5 w-5" aria-hidden="true" \/>/);
  for (const phrase of [
    /server-sent events/,
    /Raspberry Pi 5 with a USB microphone detects concerning Bisaya, Tagalog and English speech\. The tone of voice is context: it raises or lowers the alert's severity, and never triggers an alert on its own/,
    /Role-based views/,
    /Daily, weekly and monthly reports/,
    /QR box setup and Wi-Fi setup/,
    /Activity logs and audit trail/,
    /Email verification/,
    /must choose their own at first sign-in/,
    /Forgot and reset password/,
    /Mobile app/,
  ]) {
    assert.match(page, phrase);
  }
});

test("screenshots: tabbed gallery by module, accessible tabs, next/image with alt text, files exist", async () => {
  assert.match(section("screenshots"), /<ScreenshotGallery \/>/);
  assert.match(gallery, /role="tablist"/);
  assert.match(gallery, /role="tab"/);
  assert.match(gallery, /aria-selected=\{selected\}/);
  assert.match(gallery, /role="tabpanel"/);
  assert.match(gallery, /event\.key === "ArrowRight"/);
  assert.match(gallery, /import Image from "next\/image"/);
  assert.match(gallery, /alt=\{shot\.alt\}/);
  assert.deepEqual(
    config.SCREENSHOT_GROUPS.map((group) => group.label),
    ["Dashboard", "Alerts", "Reports", "Classrooms", "Activity logs", "Mobile"],
  );
  for (const group of config.SCREENSHOT_GROUPS) {
    assert.ok(group.shots.length > 0, `${group.label} has no screenshots`);
    for (const shot of group.shots) {
      assert.match(shot.src, /^\/landing\/[\w-]+\.webp$/);
      assert.ok(shot.width <= 1600, `${shot.src} is wider than 1600px`);
      assert.ok(shot.alt.length > 30, `${shot.src} needs descriptive alt text`);
      await access(new URL(`../public${shot.src}`, import.meta.url));
    }
  }
});

test("demo: embeds from DEMO_VIDEO_URL with a Watch on fallback link, or says it is coming", () => {
  const demo = page.slice(page.indexOf("function DemoVideo"), page.indexOf("export default function"));
  assert.match(demo, /if \(!DEMO_VIDEO_URL\)/);
  assert.match(demo, /toVideoEmbed\(DEMO_VIDEO_URL\)/);
  assert.match(demo, /<iframe[\s\S]*title="EchoSense demo video"/);
  assert.match(demo, /aspect-video/);
  assert.match(demo, /href=\{DEMO_VIDEO_URL\}[\s\S]*Watch on/);
  assert.match(section("demo"), /<DemoVideo \/>/);
});

test("toVideoEmbed handles YouTube and Google Drive links and rejects others", () => {
  const youtube = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ";
  assert.deepEqual(toVideoEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), { embedUrl: youtube, provider: "YouTube" });
  assert.equal(toVideoEmbed("https://youtu.be/dQw4w9WgXcQ").embedUrl, youtube);
  assert.equal(toVideoEmbed("https://youtube.com/shorts/dQw4w9WgXcQ").embedUrl, youtube);
  assert.deepEqual(toVideoEmbed("https://drive.google.com/file/d/1AbC-d_9/view?usp=sharing"), {
    embedUrl: "https://drive.google.com/file/d/1AbC-d_9/preview",
    provider: "Google Drive",
  });
  assert.equal(toVideoEmbed("http://youtu.be/dQw4w9WgXcQ"), null);
  assert.equal(toVideoEmbed("https://example.com/video.mp4"), null);
  assert.equal(toVideoEmbed("not a url"), null);
  assert.equal(linkHost("https://vimeo.com/1"), "vimeo.com");
});

test("requirements: Android minimum from config, storage, internet, browsers and box hardware", () => {
  const requirements = section("requirements");
  assert.match(requirements, /\{ANDROID_MINIMUM\}/);
  assert.equal(config.ANDROID_MINIMUM, "Android 7.0 (API 24) or later");
  assert.match(requirements, /APK_SIZE/);
  assert.match(requirements, /Internet connection required/);
  assert.match(requirements, /Latest Chrome, Edge, Firefox or Safari/);
  assert.match(requirements, /Raspberry Pi 5/);
  assert.match(requirements, /EMEET USB speaker and microphone/);
  assert.match(requirements, /Wi-Fi connection/);
});

test("download: APK button from config, version and size, install steps, dashboard link", () => {
  const download = section("download");
  assert.match(download, /<ApkButton \/>/);
  assert.match(download, /\{apkDetails\}/);
  assert.match(page, /`Version \$\{APK_VERSION\}`, APK_SIZE/);
  assert.match(page, /<a href=\{APK_URL\} download/);
  assert.match(page, /if \(!APK_URL\)[\s\S]*aria-disabled="true"[\s\S]*APK coming soon/);
  for (const step of [/Download the APK/, /unknown sources/, /tap Install, then Open/, /Log in with the school account/]) {
    assert.match(page, step);
  }
  assert.match(download, /open EchoSense from your home screen/);
  assert.match(download, /href=\{DASHBOARD_PATH\}[\s\S]*web dashboard/);
});

test("manual: download from USER_MANUAL_URL and troubleshooting for the four common problems", () => {
  const manual = section("manual");
  assert.match(manual, /USER_MANUAL_URL \?[\s\S]*href=\{USER_MANUAL_URL\}[\s\S]*Download user manual/);
  assert.match(manual, /User manual coming soon/);
  assert.match(manual, /TROUBLESHOOTING\.map/);
  for (const problem of [/I can't log in/, /check your Spam/i, /The box shows Offline/, /Notifications are not showing/]) {
    assert.match(page, problem);
  }
});

test("team: names, roles and affiliation from config, plus adviser", () => {
  const team = section("team");
  assert.match(team, /TEAM\.map/);
  assert.match(team, /lead=\{AFFILIATION\}/);
  assert.match(team, /ADVISER \|\| "To be announced"/);
  assert.deepEqual(config.TEAM, [
    { name: "RB Jay Salamanes", role: "System Developer" },
    { name: "Khirt A. Abapo", role: "Project Manager" },
    { name: "Dharel Khin C. Melegrito", role: "System Analyst" },
  ]);
  assert.equal(config.AFFILIATION, "BSIT 4B, Institute of Computing, Davao del Norte State College (DNSC)");
});

test("footer: logo, copyright, contact email, nav links and the dashboard link; no repo or phone links", () => {
  const footer = page.slice(page.indexOf("<footer"));
  assert.match(footer, /<LogoMark \/>/);
  assert.match(footer, /© 2026 EchoSense/);
  assert.match(footer, /mailto:\$\{CONTACT_EMAIL\}/);
  assert.equal(config.CONTACT_EMAIL, "itsmerbjaysalamanes@gmail.com");
  assert.match(footer, /NAV_LINKS\.map/);
  assert.match(footer, /href=\{DASHBOARD_PATH\}/);
  // The repos are private: links would 404. They live in the README only.
  assert.ok(!("GITHUB_REPOS" in config));
  for (const source of [page, header, gallery]) {
    assert.doesNotMatch(source, /github|tel:/i);
  }
});

test("voice tone is described as severity context, never as a detector of its own", () => {
  assert.doesNotMatch(page, /aggressive voice tone|and the tone of voice, and gives/i);
  assert.match(page, /tone of voice as context/);
  assert.match(page, /tone of voice then raises or lowers how serious the alert is/);
});

test("config holds every landing value and empty values never render as dead links", () => {
  for (const key of ["APK_URL", "APK_VERSION", "APK_SIZE", "DEMO_VIDEO_URL", "USER_MANUAL_URL", "CONTACT_EMAIL", "PROJECT_TITLE", "GROUP_NO", "ADVISER", "TEAM"]) {
    assert.ok(key in config, `${key} missing from src/config/landing.ts`);
  }
  // Links built from config values are each guarded by a check that the value is set.
  assert.match(page, /CONTACT_EMAIL \? \(/);
  assert.match(page, /USER_MANUAL_URL \? \(/);
  assert.match(page, /if \(!APK_URL\)/);
  assert.match(page, /if \(!DEMO_VIDEO_URL\)/);
  // No hard-coded links to downloads, videos or repos outside the config.
  assert.doesNotMatch(page, /https?:\/\//);
  assert.doesNotMatch(header, /https?:\/\//);
  // External links open safely.
  assert.match(page, /const EXTERNAL = \{ target: "_blank", rel: "noopener noreferrer" \} as const;/);
});

test("illustrations are labelled for assistive technology", async () => {
  const [device, illustrations, phone] = await Promise.all([
    readSource("components/landing/DeviceIllustration.tsx"),
    readSource("components/landing/Illustrations.tsx"),
    readSource("components/landing/PhoneNotification.tsx"),
  ]);
  assert.match(device, /role="img"[\s\S]*aria-labelledby="device-title device-desc"/);
  assert.match(device, /<title id="device-title">/);
  for (const match of illustrations.matchAll(/<svg[^>]*>/g)) {
    assert.match(match[0], /role="img"/);
    assert.match(match[0], /aria-label=|aria-labelledby=/);
  }
  assert.match(phone, /role="img"\s+aria-label="Example: a phone lock screen/);
});

test("motion respects reduced-motion; the notification is the one scroll-triggered moment", async () => {
  const [css, phone] = await Promise.all([readSource("app/globals.css"), readSource("components/landing/PhoneNotification.tsx")]);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.es-wave \{ animation: none;/);
  assert.match(phone, /new IntersectionObserver/);
  assert.match(phone, /observer\.disconnect\(\)/);
  assert.match(phone, /aspect-\[9\/19\]/);
});

test("copy makes no fake stats, testimonials or logos", () => {
  assert.doesNotMatch(page, /testimonial|trusted by|\d+% |\d+,\d{3}\+? (schools|students)|revolutionary|cutting-edge|AI-powered/i);
  assert.match(page, /A DNSC BSIT capstone project, 2026\./);
});
