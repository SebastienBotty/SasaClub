import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Sasaoupa",
    short_name: "Sasaoupa",
    description: "Le journal de muscu entre amis.",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#131621",
    theme_color: "#101722",
    icons: [192, 512].map((size) => ({
      src: `/pwa-${size}.png`, sizes: `${size}x${size}`, type: "image/png", purpose: "any",
    })),
  };
}
