import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NexusAI - Production-Ready AI SaaS Boilerplate",
  description: "Launch your AI product in days, not months. Multi-model AI support, team collaboration, role-based access, billing, and more.",
  keywords: ["AI", "SaaS", "boilerplate", "Next.js", "TypeScript", "TailwindCSS", "React", "open source", "AI chat", "LLM"],
  authors: [{ name: "NexusAI Team" }],
  icons: {
    icon: "/logo.png",
  },
  openGraph: {
    title: "NexusAI - AI SaaS Boilerplate",
    description: "Production-ready open source AI SaaS boilerplate with multi-model support, auth, billing, and admin dashboard.",
    siteName: "NexusAI",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
