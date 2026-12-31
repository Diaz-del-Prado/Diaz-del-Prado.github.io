import type { Metadata, Viewport } from "next";
import "./globals.css";

const bp = process.env.NEXT_PUBLIC_BASE_PATH || "";

export const metadata: Metadata = {
  title: "MI AGENDA 2027",
  description: "Agenda de planificación mensual 2027",
  manifest: `${bp}/manifest.json`,
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "MI AGENDA 2027",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full antialiased">
      <head>
        <link rel="apple-touch-icon" href={`${bp}/app-icon.png`} />
      </head>
      <body className="min-h-full flex flex-col bg-white">
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html: `if("serviceWorker"in navigator)navigator.serviceWorker.register("${bp}/sw.js")`,
          }}
        />
      </body>
    </html>
  );
}
