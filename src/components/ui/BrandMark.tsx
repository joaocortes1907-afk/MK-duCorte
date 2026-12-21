interface BrandMarkProps {
  size?: "sm" | "md" | "lg";
  subtitle?: string;
}

export function BrandMark({ size = "md", subtitle }: BrandMarkProps) {
  const boxSize =
    size === "sm"
      ? "h-9 w-9 rounded-lg"
      : size === "lg"
        ? "h-14 w-14 rounded-xl"
        : "h-11 w-11 rounded-xl";
  const textSize = size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg";

  return (
    <div className="flex items-center gap-2.5 sm:gap-3">
      <div
        className={`relative shrink-0 overflow-hidden border border-[#2A2A30] bg-black ${boxSize}`}
      >
        <img
          src="/logo-mk.jpg"
          alt="MK duCorte"
          className="h-full w-full object-cover"
        />
      </div>
      <div className="min-w-0">
        <div
          className={`whitespace-nowrap font-bold tracking-tight text-white leading-tight ${textSize}`}
        >
          MK <span className="font-medium text-zinc-300">duCorte</span>
        </div>
        {subtitle && <p className="truncate text-[11px] text-zinc-400">{subtitle}</p>}
      </div>
    </div>
  );
}
