import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DataSentry — Intelligent Data Quality & Anomaly Detection Platform",
  description:
    "Turning Messy Data into Reliable Intelligence. Automated profiling, quality scoring, Z-score/IQR/Isolation Forest anomaly detection, PSI/KS/JSD drift monitoring, and exportable reports.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
