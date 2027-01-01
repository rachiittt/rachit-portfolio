"use client";
import { site } from "@/content/site";

/** Last resort, when the layout itself fails. It cannot rely on the site's styles or components. */
export default function GlobalError() {
  const link = { color: "inherit", marginRight: "1.5rem" };
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", alignContent: "center", padding: "2rem", background: "#030508", color: "#e8edf7", font: "1.1rem/1.5 system-ui, sans-serif" }}>
        <h1 style={{ fontSize: "2.5rem", lineHeight: 1.05, margin: 0 }}>Something broke.</h1>
        <p>The page could not be shown. These still work:</p>
        <p><a style={link} href="/overview">One-page overview</a><a style={link} href={`mailto:${site.email}`}>Email</a><a style={link} href={site.github}>GitHub</a></p>
      </body>
    </html>
  );
}
