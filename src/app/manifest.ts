import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Benkyoushimasu — Pembelajaran Bahasa Jepang",
    short_name: "Benkyoushimasu",
    description:
      "Sistem pembelajaran bahasa Jepang personal untuk membaca, menulis, dan mendengarkan.",
    id: "/",
    scope: "/",
    start_url: "/belajar",
    display: "standalone",
    orientation: "portrait-primary",
    lang: "id",
    background_color: "#f8f7f4",
    theme_color: "#ea580c",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
