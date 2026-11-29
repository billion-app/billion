/**
 * The six theme colours the app offers, with a real capture of its home screen
 * in each. Values mirror `apps/expo/src/design/accent.ts`; change them there
 * first.
 */
import goldShot from "../../../../public/home/theme-gold.webp";
import ivoryShot from "../../../../public/home/theme-ivory.webp";
import leafShot from "../../../../public/home/theme-leaf.webp";
import limeShot from "../../../../public/home/theme-lime.webp";
import roseShot from "../../../../public/home/theme-rose.webp";
import tangerineShot from "../../../../public/home/theme-tangerine.webp";

export const ACCENTS = [
  {
    id: "gold",
    name: "Gold",
    main: "#FFD60A",
    partner: "#FF9F0A",
    shade: "#4A3300",
    shot: goldShot,
  },
  {
    id: "ivory",
    name: "Ivory",
    main: "#F2E6C9",
    partner: "#E0AE72",
    shade: "#3D321C",
    shot: ivoryShot,
  },
  {
    id: "tangerine",
    name: "Tangerine",
    main: "#FF9A3D",
    partner: "#FF6F4F",
    shade: "#4A2300",
    shot: tangerineShot,
  },
  {
    id: "rose",
    name: "Rose",
    main: "#FF8FB0",
    partner: "#FFB08A",
    shade: "#4A1225",
    shot: roseShot,
  },
  {
    id: "leaf",
    name: "Leaf",
    main: "#6FDD8B",
    partner: "#D5E45C",
    shade: "#0C3517",
    shot: leafShot,
  },
  {
    id: "lime",
    name: "Lime",
    main: "#CFEF4E",
    partner: "#6FDD8B",
    shade: "#2A3403",
    shot: limeShot,
  },
] as const;

export type Accent = (typeof ACCENTS)[number];
