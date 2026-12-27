import "@fontsource-variable/dm-sans";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./style.css";
export const metadata = {
  title: "CARE — Your health, your time.",
  description:
    "Explore hospital departments, find a specialist and manage appointments in CARE’s fictional hospital.",
  icons: { icon: "/mark.svg", apple: "/apple.png" },
  manifest: "/manifest.webmanifest",
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
