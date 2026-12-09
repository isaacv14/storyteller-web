"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/", label: "Home" },
  { href: "/practice", label: "Practice" },
  { href: "/progress", label: "Progress" },
];

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="safe-bottom fixed bottom-0 left-0 right-0 z-40 border-t border-line bg-paper/95 backdrop-blur">
      <div className="mx-auto flex max-w-3xl">
        {tabs.map((t) => {
          const active = t.href === "/" ? path === "/" : path.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              className={`flex-1 py-3 text-center text-sm font-medium ${active ? "text-accent" : "text-muted"}`}
            >
              <span className="inline-block min-h-[44px] leading-[44px]">{t.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
