import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/armada", "/tentang-kami", "/kontak"],
        disallow: ["/api/"],
      },
    ],
  };
}
