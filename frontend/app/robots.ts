import type { MetadataRoute } from "next";
import { SITE } from "./layout";

export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/datasets", "/incidents", "/team", "/login"] }], sitemap: `${SITE}/sitemap.xml` };
}
