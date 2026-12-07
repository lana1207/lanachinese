import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HanyuClass - Lớp học Tiếng Trung Online",
  description: "Hệ thống ôn bài, giao bài tập và theo dõi tiến độ học tiếng Trung",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
