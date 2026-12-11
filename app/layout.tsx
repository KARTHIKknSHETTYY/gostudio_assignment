import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Imagine Studio",
  description: "Create images and videos in conversation with Imagine Studio.",
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
