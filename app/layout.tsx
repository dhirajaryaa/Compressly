import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Image from "next/image";
import { IconBrandGithub } from "@tabler/icons-react";

const inter = Inter({
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Compressly - Image Compressor",
  description:
    "Fast, browser-based image compression. Files never leave your device — 100% client-side, no upload, no storage, no login.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.className} antialiased`}>
      <body className="min-h-screen bg-neutral-100 text-neutral-950">
        <header className="sticky inset-x-0 top-0 z-40 border-b border-neutral-200 bg-white/80 backdrop-blur-lg">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
            <div className="inline-flex items-center gap-2">
              <Image
                src="/logo.png"
                alt="Compressly Logo"
                className="h-9 w-auto object-cover"
                width={36}
                height={36}
              />
              <span className="text-xl font-bold tracking-tight">
                Compress<span className="text-blue-600">ly</span>
              </span>
            </div>
            <a
              href="https://github.com/dhirajaryaa"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2 text-sm font-medium text-neutral-700 transition hover:border-blue-300 hover:text-blue-600"
            >
              <IconBrandGithub stroke={2} size={18} />
              <span className="hidden sm:inline">Star on GitHub</span>
            </a>
          </div>
        </header>

        <main className="mx-auto min-h-[calc(100vh-8rem)] max-w-5xl px-6 py-8 md:py-12">
          {children}
        </main>

        <footer className="border-t border-neutral-200 py-6 text-center">
          <p className="text-sm text-neutral-500">
            Made with ❤️ by{" "}
            <a
              href="https://github.com/dhirajaryaa"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-neutral-700 hover:text-blue-600"
            >
              Dhiraj Arya
            </a>
          </p>
        </footer>
      </body>
    </html>
  );
}
