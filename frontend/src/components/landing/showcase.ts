import { http } from "../../api/http";
// Public demo files served from the configured API host. Profile records stay gated.
export const demo = (file: string) =>
  new URL(
    "/uploads/demo/" + file,
    new URL(http.defaults.baseURL || "/", window.location.origin),
  ).href;

// Editorial selection from the demo portfolio seed. File numbers are asset keys, not database IDs.
export const works = [
  {
    file: "14",
    title: "Compact apartment concept",
    description:
      "Designed furniture layouts, mood boards and 3D interior concepts.",
    category: "Spaces",
  },
  {
    file: "03",
    title: "Artisan coffee identity",
    description:
      "Designed a complete logo family, packaging, colors and print-ready guidelines.",
    category: "Design",
  },
  {
    file: "10",
    title: "Restaurant menu photography",
    description:
      "Photographed twenty dishes and edited consistent high-resolution images.",
    category: "Photography",
  },
  {
    file: "02",
    title: "Travel booking interface",
    description:
      "Created a responsive search and booking experience with reusable components.",
    category: "Design",
  },
  {
    file: "11",
    title: "Ceramics product shoot",
    description:
      "Created studio product photos with consistent light and white backgrounds.",
    category: "Photography",
  },
  {
    file: "15",
    title: "Retail showroom visualization",
    description: "Produced 3D interior renders from architectural plans.",
    category: "Spaces",
  },
  {
    file: "04",
    title: "Local festival visual kit",
    description: "Created event posters, signage and social media templates.",
    category: "Design",
  },
  {
    file: "06",
    title: "Travel guide editorial series",
    description:
      "Wrote destination guides, optimized headings and produced a keyword plan.",
    category: "Writing",
  },
  {
    file: "07",
    title: "Skincare launch copy",
    description:
      "Developed product descriptions and persuasive landing page copy.",
    category: "Writing",
  },
].map((work) => ({
  ...work,
  image_url: demo("portfolios/" + work.file + ".jpg"),
  path: "/showcase/" + work.file,
}));
