import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from 'react-hot-toast';
import { PublicLanguageProvider } from "@/app/PublicLanguageContext";
import RouteDocumentTitle from "@/components/RouteDocumentTitle";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "Sharma Technologies | Home",
  description:
    "Sharma Technologies builds custom software, web applications, mobile products, and cloud solutions for growing businesses.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <RouteDocumentTitle />
        <Toaster position="top-center" reverseOrder={false} />
        <PublicLanguageProvider>{children}</PublicLanguageProvider>
      </body>
    </html>
  );
}
