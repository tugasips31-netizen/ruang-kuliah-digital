import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ruang Kuliah Digital",
    short_name: "Ruang Kuliah",
    description:
      "Platform terpadu pengelolaan absensi, jadwal, tugas, presentasi, dan kegiatan perkuliahan.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f3fa",
    theme_color: "#8a6db0",
    orientation: "portrait-primary",
    lang: "id",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon-maskable.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
