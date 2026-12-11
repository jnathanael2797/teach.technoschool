import "@fontsource-variable/lexend";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
export const metadata: Metadata = { title: { default: "TechnoSchool", template: "%s | TechnoSchool" }, description: "ICT and STEAM teaching materials for schools", robots: { index: false }, icons: { icon: "/icon-192.png", apple: "/icon-180.png" }, appleWebApp: { title: "TechnoSchool" } };
export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };
export const dynamic = "force-dynamic";
export default function Root({ children }: { children: ReactNode }) { return <html lang="en"><body>{children}</body></html>; }
