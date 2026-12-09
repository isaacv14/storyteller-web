"use client";

import { useEffect, useState } from "react";

const KEY = "daily-reader-access";
const PASSWORD = "reader";

function isStandalone() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

export function PasswordGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [ok, setOk] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      // Installed web-app launches should open at Home, not a previously viewed story.
      const launched = sessionStorage.getItem("dr-launched");
      if (isStandalone() && !launched && window.location.pathname !== "/") {
        sessionStorage.setItem("dr-launched", "1");
        window.location.replace("/");
        return;
      }
      if (!launched) sessionStorage.setItem("dr-launched", "1");
    } catch {}

    try {
      setOk(localStorage.getItem(KEY) === "1");
    } catch {
      setOk(false);
    }
    setReady(true);
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value === PASSWORD) {
      try { localStorage.setItem(KEY, "1"); } catch {}
      setOk(true);
      setError(null);
      setValue("");
    } else {
      setError("Incorrect password.");
    }
  };

  if (!ready) return <div className="min-h-screen bg-paper" />;
  if (ok) return <>{children}</>;

  return (
    <div className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <p className="text-sm text-muted">Daily Reader</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Enter password</h1>
      <p className="mt-2 text-sm text-muted">This page is private.</p>
      <form onSubmit={submit} className="mt-6 space-y-3">
        <input
          type="password"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="min-h-[44px] w-full rounded-md border border-line bg-surface px-3 text-sm outline-none focus:border-accent"
          placeholder="Password"
          autoFocus
          autoComplete="current-password"
          aria-label="Password"
        />
        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
        <button type="submit" className="min-h-[44px] w-full rounded-md bg-accent px-4 text-sm font-medium text-white">
          Continue
        </button>
      </form>
    </div>
  );
}
