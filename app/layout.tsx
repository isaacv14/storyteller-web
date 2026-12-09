import type { Metadata, Viewport } from "next";
import "./globals.css";
import { TabBar } from "@/components/TabBar";
import { PasswordGate } from "@/components/PasswordGate";

export const metadata: Metadata = {
  title: "Daily Reader",
  description: "Vocabulary training through daily reading",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf8f3" },
    { media: "(prefers-color-scheme: dark)", color: "#141413" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <PasswordGate>
          <div className="mx-auto min-h-screen max-w-3xl px-4 pb-28 pt-6">
            {children}
          </div>
          <TabBar />
        </PasswordGate>
      </body>
    </html>
  );
}
