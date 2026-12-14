import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import "bootstrap/dist/css/bootstrap.min.css"
import "../src/index.css"
import "../src/App.css"
import "../src/shell/web/web.css"
import "../src/shell/web/help.css"
import ClientRoot from "../src/shell/ClientRoot"
import { brandAsset } from "../src/shell/web/assets"

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? ""

export const metadata: Metadata = {
  title: "TyreMate ERP",
  description: "Tyre sales, purchasing, DAG, inventory and invoicing for TyreMate.",
  applicationName: "TyreMate",
  // Installable app (PWA): manifest, home-screen icons and iPhone/iPad settings.
  manifest: `${basePath}/manifest.webmanifest`,
  icons: {
    icon: brandAsset("favicon"),
    apple: `${basePath}/icons/apple-touch-icon.png`,
  },
  appleWebApp: { capable: true, title: "TyreMate", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  // Older iPhones (before iOS 16.4) only read the apple- prefixed tag.
  other: { "apple-mobile-web-app-capable": "yes" },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f172a",
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <ClientRoot>{children}</ClientRoot>
      </body>
    </html>
  )
}
