import type { MetadataRoute } from "next";

/** Lets the site be installed to a home screen or desktop and opened in its own window. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Qook VQD | 한국 주식 리서치",
    short_name: "Qook VQD",
    description: "가격·주주환원·재무로 보는 한국 주식 리서치",
    lang: "ko",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f4f3ef",
    theme_color: "#f4f3ef",
    categories: ["finance"],
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512-maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "관찰 종목", url: "/stocks" },
      { name: "전 종목 선별", url: "/screen" },
      { name: "전체 종목 데이터", url: "/market" },
    ],
  };
}
