import type { Metadata } from "next";
import { Suspense } from "react";
import { Calistoga, Inter, JetBrains_Mono } from "next/font/google";
import Sidebar from "@/components/Sidebar";
import JoinRequestNotifications from "@/components/JoinRequestNotifications";
import "./globals.css";

const calistoga = Calistoga({
  weight: "400",
  variable: "--font-display",
  subsets: ["latin"],
});

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TripSplit — Collaborative Trip Planner & Smart Settlement",
  description:
    "Plan multi-stop group trips, track shared expenses with late-joiner logic, and settle debts with minimal transactions.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${calistoga.variable} ${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-paper text-ink">
        <div className="flex min-h-screen flex-col lg:flex-row">
          <Suspense fallback={<div className="hidden w-64 shrink-0 border-r border-line bg-white lg:block" />}>
            <Sidebar />
          </Suspense>
          <div className="min-w-0 flex-1">{children}</div>
        </div>
        <JoinRequestNotifications />
      </body>
    </html>
  );
}
