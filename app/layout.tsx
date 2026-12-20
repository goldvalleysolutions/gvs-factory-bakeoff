import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Potluck",
  description: "A sign-up sheet for shared meals.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <nav className="nav">
          <Link href="/" className="nav-brand">
            Pot<span>luck</span>
          </Link>
        </nav>
        <main className="page">{children}</main>
      </body>
    </html>
  );
}
