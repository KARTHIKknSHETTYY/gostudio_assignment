import Image from "next/image";
import { ArrowUpRight, Film, ImageIcon } from "lucide-react";

const examples = [
  {
    title: "Product campaign",
    image: "/examples/campaign.webp",
    alt: "An amber perfume bottle surrounded by orange silk",
    prompt: "An amber perfume bottle wrapped in orange silk.",
  },
  {
    title: "Concept art",
    image: "/examples/art.webp",
    eager: true,
    alt: "A futuristic street at night with violet lights reflected in the rain",
    prompt: "A futuristic city street after rain, lit by neon signs.",
  },
  {
    title: "Product photography",
    image: "/examples/product.webp",
    alt: "A cobalt-blue ceramic mug on a sandstone plinth",
    prompt: "A studio photo of a blue mug on a sandstone stand.",
  },
  {
    title: "Nature video",
    image: "/examples/motion.webp",
    alt: "An aerial view of a winding river through a misty evergreen forest",
    prompt: "Glide over a winding forest river at sunrise.",
    video: true,
  },
];

export function StarterGallery({ onSelect }: { onSelect: (prompt: string, mode: "image" | "video") => void }) {
  return (
    <div className="py-2 sm:py-4">
      <div className="mb-8 max-w-2xl">
        <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">Create images and short videos with AI</h1>
        <p className="mt-3 max-w-lg text-pretty leading-relaxed text-gray-300">
          Choose Image or Video, describe what you want in a few words, and select Create. Your result will appear here.
        </p>
      </div>
      <section aria-labelledby="examples-heading">
        <div className="mb-4">
          <h2 id="examples-heading" className="font-semibold">Try an example</h2>
          <p className="mt-1 text-sm text-gray-400">Select a card to fill in an idea you can edit before creating.</p>
        </div>
        <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 lg:grid-cols-4">
          {examples.map((example) => {
            const Icon = example.video ? Film : ImageIcon;
            return (
              <button key={example.title} type="button" onClick={() => onSelect(example.prompt, example.video ? "video" : "image")}
                className="group flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#181b22] text-left transition-colors hover:border-violet-400/70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-400">
                <div className="relative aspect-[3/2] w-full overflow-hidden bg-[#211c2d]">
                  <Image src={example.image} alt={example.alt} fill sizes="(min-width: 1024px) 250px, (min-width: 400px) 46vw, 90vw"
                    loading={example.eager ? "eager" : "lazy"}
                    className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105" />
                  <span className="absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded-full bg-[#0b0d10]/90 px-2.5 py-1 text-xs font-medium text-white">
                    <Icon aria-hidden="true" className="size-3.5" /> {example.video ? "Video still" : "Image"}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-1.5 p-3.5">
                  <span className="flex items-start justify-between gap-2 font-semibold">
                    {example.title}
                    <ArrowUpRight aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-violet-300" />
                  </span>
                  <span className="text-sm leading-snug text-gray-300">“{example.prompt}”</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
