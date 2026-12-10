"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import Wordmark from "@/components/Wordmark";
import { buttonClass } from "@/components/ui/button-class";
import { DASHBOARD_PATH, NAV_LINKS } from "@/src/config/landing";

const CONTAINER = "mx-auto w-full max-w-[1200px] px-5 sm:px-8";
const NAV_LINK = "inline-flex min-h-11 items-center rounded-control px-2.5 text-body text-muted hover:text-ink";

export default function LandingHeader() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onResize = () => {
      if (window.matchMedia("(min-width: 1280px)").matches) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  return (
    <header className="dark sticky top-0 z-40 border-b border-line bg-bg/95 text-ink backdrop-blur">
      <div className={`${CONTAINER} flex h-16 items-center justify-between gap-3`}>
        <Wordmark href="/" />
        <nav aria-label="Sections" className="hidden items-center xl:flex">
          {NAV_LINKS.map((link) => (
            <a key={link.id} href={`#${link.id}`} className={NAV_LINK}>
              {link.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <ThemeToggle />
          <div className="hidden gap-2 sm:flex">
            <a href="#download" className={buttonClass("secondary", "md")}>
              Download APK
            </a>
            <Link href={DASHBOARD_PATH} className={buttonClass("primary", "md")}>
              Open Dashboard
            </Link>
          </div>
          <button
            type="button"
            className={`${buttonClass("ghost", "md")} px-3 xl:hidden`}
            aria-expanded={open}
            aria-controls="landing-mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>
      {open ? (
        <nav id="landing-mobile-nav" aria-label="Sections" className="border-t border-line xl:hidden">
          <ul className={`${CONTAINER} grid grid-cols-2 gap-x-4 py-3 sm:grid-cols-4`}>
            {NAV_LINKS.map((link) => (
              <li key={link.id}>
                <a href={`#${link.id}`} className={`${NAV_LINK} w-full`} onClick={() => setOpen(false)}>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          <div className={`${CONTAINER} flex flex-wrap gap-3 pb-4 sm:hidden`}>
            <a href="#download" className={buttonClass("secondary", "md")} onClick={() => setOpen(false)}>
              Download APK
            </a>
            <Link href={DASHBOARD_PATH} className={buttonClass("primary", "md")}>
              Open Dashboard
            </Link>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
