import type { MetadataRoute } from "next";
import { projects } from "@/content/projects";
import { siteUrl } from "@/content/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/overview", ...projects.map((p) => `/work/${p.slug}`)].map((path) => ({ url: `${siteUrl}${path}` }));
}
