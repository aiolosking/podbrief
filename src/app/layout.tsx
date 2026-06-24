import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#FAFAF8",
};

export const metadata: Metadata = {
  title: "PodBrief 播客速读工作台",
  description: "粘贴一期播客，几分钟读完一小时内容。",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "PodBrief",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}
