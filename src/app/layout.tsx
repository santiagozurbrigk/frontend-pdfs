import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Header } from "@/components/header";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Impresiones Low Cost", template: "%s · Impresiones Low Cost" },
  description: "Subí tus PDFs, pagá online y retirá tus impresiones en el local.",
};
export const viewport: Viewport = { themeColor: "#1d4ed8" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full bg-slate-50 font-sans text-slate-900">
        <Providers>
          <Header />
          <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 print:max-w-none print:p-0">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
