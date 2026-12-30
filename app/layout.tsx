import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Quantum Playground",
  description:
    "Build quantum circuits. Hunt treasure with Grover's algorithm. Free, in your browser.",
  icons: { icon: "/favicon.svg" },
  openGraph: {
    title: "Quantum Playground",
    description:
      "Build quantum circuits. Hunt treasure with Grover's algorithm. Free, in your browser.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#fef4ec",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link
          rel="preconnect"
          href="https://fonts.googleapis.com"
          crossOrigin="anonymous"
        />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
        />
      </head>
      <body className="inter-font">{children}</body>
    </html>
  );
}
