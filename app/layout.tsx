import type { Metadata, Viewport } from "next";
import { Poppins, Lora, Fira_Code } from "next/font/google";
import "./globals.css";
import Providers from "@/providers/Providers";
import { AppToaster } from "@/components/shared/AppToaster";
import ServiceWorkerRegister from "@/components/shared/ServiceWorkerRegister";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin"],
});

const firaCode = Fira_Code({
  variable: "--font-fira-code",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Adaloker",
  description: "Job application tracker for you and your friends",
  applicationName: "Adaloker",
  appleWebApp: {
    capable: true,
    title: "Adaloker",
    statusBarStyle: "default",
  },
  icons: {
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Lets the app draw under the notch/home indicator when installed; the shell
  // pads itself back with env(safe-area-inset-*) (see pt-safe/pb-safe).
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eff2f6" },
    { media: "(prefers-color-scheme: dark)", color: "#1d2027" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      // next-themes sets class/color-scheme on <html> before hydration.
      suppressHydrationWarning
      className={`${poppins.variable} ${lora.variable} ${firaCode.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>
          {children}
          <AppToaster />
        </Providers>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
