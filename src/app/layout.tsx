import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import { ReactScan } from "@/components/ReactScan";
import "./globals.css";

const SITE_URL = "https://md.built.systems";
const SITE_NAME = "Markdown Viewer";
const REPO_URL = "https://github.com/sasanktumpati/markdown-viewer-web";
const OG_IMAGE_URL = `${SITE_URL}/opengraph-image`;
const TWITTER_IMAGE_URL = `${SITE_URL}/twitter-image`;

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Markdown Editor Online with Live Preview and Mermaid Diagrams",
    template: "%s | Markdown Viewer",
  },
  description:
    "Write and preview Markdown instantly in your browser. Free online editor with Mermaid diagrams, syntax highlighting, and split, editor, or preview layouts.",
  applicationName: SITE_NAME,
  category: "developer tools",
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: "/",
  },
  authors: [
    {
      name: "Sasank Tumpati",
      url: REPO_URL,
    },
  ],
  creator: "Sasank Tumpati",
  publisher: "Markdown Viewer",
  referrer: "origin-when-cross-origin",
  keywords: [
    "markdown editor online",
    "markdown viewer",
    "live markdown preview",
    "mermaid markdown editor",
    "markdown with syntax highlighting",
    "split view markdown editor",
    "free markdown editor",
    "online markdown editor",
    "browser markdown editor",
    "github flavored markdown editor",
  ],
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    other: [
      {
        rel: "android-chrome-192x192",
        url: "/android-chrome-192x192.png",
      },
      {
        rel: "android-chrome-512x512",
        url: "/android-chrome-512x512.png",
      },
    ],
  },
  openGraph: {
    title: "Markdown Editor Online with Live Preview and Mermaid Diagrams",
    description:
      "Write and preview Markdown instantly in your browser with Mermaid diagrams and syntax highlighting.",
    url: SITE_URL,
    siteName: SITE_NAME,
    locale: "en_US",
    type: "website",
    images: [
      {
        url: OG_IMAGE_URL,
        width: 1200,
        height: 630,
        alt: "Markdown Viewer with live preview and Mermaid diagram support",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Markdown Editor Online with Live Preview and Mermaid",
    description:
      "Free browser-based Markdown editor with Mermaid diagrams, syntax highlighting, and split layout.",
    images: [TWITTER_IMAGE_URL],
    creator: "@sasanktumpati",
  },
  robots: {
    index: true,
    follow: true,
    nocache: false,
    "max-image-preview": "large",
    "max-snippet": -1,
    "max-video-preview": -1,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: SITE_NAME,
        url: SITE_URL,
        inLanguage: "en-US",
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_URL}/#software`,
        name: SITE_NAME,
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Any",
        url: SITE_URL,
        screenshot: OG_IMAGE_URL,
        softwareVersion: "1.0",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        description:
          "Free online markdown editor with real-time preview, Mermaid diagrams, syntax highlighting, and split-view editing.",
        featureList: [
          "Live markdown preview",
          "Mermaid diagram rendering",
          "Syntax highlighting",
          "Split, editor-only, and preview-only modes",
          "Resizable panels",
          "Browser persistence with IndexedDB",
        ],
      },
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "Markdown Viewer",
        url: SITE_URL,
        sameAs: [REPO_URL],
      },
    ],
  };

  return (
    <html lang="en">
      <ReactScan />
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Script id="gtm" strategy="beforeInteractive">
          {`
            (function(w,d,s,l,i){
              w[l]=w[l]||[];
              w[l].push({'gtm.start': new Date().getTime(), event:'gtm.js'});
              var f=d.getElementsByTagName(s)[0],
                j=d.createElement(s),
                dl=l!='dataLayer'?'&l='+l:'';
              j.async=true;
              j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;
              f.parentNode.insertBefore(j,f);
            })(window,document,'script','dataLayer','GTM-T4XXN5JB');
          `}
        </Script>
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-T4XXN5JB"
            height="0"
            width="0"
            title="Google Tag Manager"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-GC8VVL0NHE"
          strategy="beforeInteractive"
        />
        <Script id="gtag-init" strategy="beforeInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());

            gtag('config', 'G-GC8VVL0NHE');
          `}
        </Script>
        <Script
          id="ld-json"
          type="application/ld+json"
          strategy="beforeInteractive"
        >
          {JSON.stringify(jsonLd)}
        </Script>
        {children}
      </body>
    </html>
  );
}
