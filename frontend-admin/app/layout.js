import Script from "next/script";
import { Plus_Jakarta_Sans } from "next/font/google";
import Providers from "./providers";
import { ThemeProvider } from "../components/ui/ThemeProvider";
import { themeScriptContent } from "../components/ui/ThemeScript";
import AppShell from "../components/layout/AppShell";
import AdminServiceWorkerRegister from "../components/pwa/AdminServiceWorkerRegister";
import RichToaster from "../components/ui/RichToaster";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-plus-jakarta",
});

export const metadata = {
  manifest: "/manifest.webmanifest",
  title: {
    default: "पेट Protocols — Restaurant Management & Kitchen OS",
    template: "%s | पेट Protocols Restaurant Portal",
  },
  description:
    "Enterprise restaurant operations, live kitchen display system, staff station workspace, and delivery logistics.",
  keywords: ["restaurant management", "kitchen display system", "pos billing", "cloud kitchen os", "food orders"],
  authors: [{ name: "पेट Protocols" }],
  openGraph: {
    title: "पेट Protocols — Restaurant Management & Kitchen OS",
    description: "Enterprise restaurant operations portal for पेट Protocols partnered kitchens.",
    type: "website",
    locale: "en_IN",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={plusJakartaSans.variable} suppressHydrationWarning>
      <body className="min-h-screen antialiased bg-[var(--bg-main)] text-[var(--text-main)] font-jakarta" suppressHydrationWarning>
        <Script id="admin-theme-initializer" strategy="beforeInteractive">
          {themeScriptContent}
        </Script>
        <ThemeProvider>
          <Providers>
            <AdminServiceWorkerRegister />
            <RichToaster />
            <AppShell>{children}</AppShell>
          </Providers>
        </ThemeProvider>
      </body>
    </html>
  );
}