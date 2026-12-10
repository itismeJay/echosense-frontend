"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import { SCREENSHOT_GROUPS } from "@/src/config/landing";

export default function ScreenshotGallery() {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const group = SCREENSHOT_GROUPS[active];

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = SCREENSHOT_GROUPS.length - 1;
    const next =
      event.key === "ArrowRight" ? (active === last ? 0 : active + 1)
      : event.key === "ArrowLeft" ? (active === 0 ? last : active - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (next === null) return;
    event.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  };

  return (
    <div className="mt-10">
      <div role="tablist" aria-label="Screenshots by module" onKeyDown={onKeyDown} className="flex flex-wrap gap-2">
        {SCREENSHOT_GROUPS.map((item, index) => {
          const selected = index === active;
          return (
            <button
              key={item.id}
              ref={(node) => {
                tabs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`shots-tab-${item.id}`}
              aria-selected={selected}
              aria-controls={`shots-panel-${item.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(index)}
              className={`min-h-11 rounded-control border px-4 text-body font-medium transition-colors ${
                selected ? "border-ink bg-ink text-bg" : "border-line-strong text-ink hover:bg-surface"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`shots-panel-${group.id}`}
        aria-labelledby={`shots-tab-${group.id}`}
        tabIndex={0}
        className={`mt-8 grid gap-8 ${group.shots.every((shot) => shot.phone) ? "grid-cols-2 sm:max-w-[560px]" : "md:grid-cols-2"}`}
      >
        {group.shots.map((shot) => (
          <figure key={shot.src}>
            <Image
              src={shot.src}
              alt={shot.alt}
              width={shot.width}
              height={shot.height}
              sizes={shot.phone ? "(min-width: 640px) 260px, 45vw" : "(min-width: 768px) 560px, 100vw"}
              className="h-auto w-full rounded-panel border border-line"
            />
            <figcaption className="mt-3 text-body text-muted">{shot.caption}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
