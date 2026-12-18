import { Scissors } from "lucide-react";

interface BrandMarkProps {
  size?: "sm" | "md" | "lg";
  subtitle?: string;
}

export function BrandMark({ size = "md", subtitle }: BrandMarkProps) {
  const boxSize =
    size === "sm" ? "h-9 w-9 rounded-xl" : size === "lg" ? "h-14 w-14 rounded-2xl" : "h-11 w-11 rounded-xl";
  const textSize = size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg";

  return (
    <div className="flex items-center gap-3">
      <div
        className={`relative flex shrink-0 items-center justify-center border border-[#E5A93B]/40 bg-[#141418] shadow-lg shadow-black/40 ${boxSize}`}
      >
        <span className="font-extrabold tracking-tight text-[#E5A93B] text-sm">MK</span>
        <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#8B5CF6] text-white shadow">
          <Scissors className="h-2.5 w-2.5" />
        </span>
      </div>
      <div className="min-w-0">
        <div className={`whitespace-nowrap font-bold tracking-tight text-white leading-tight ${textSize}`}>
          MK <span className="text-[#E5A93B]">duCorte</span>
        </div>
        {subtitle && <p className="truncate text-xs text-zinc-400">{subtitle}</p>}
      </div>
    </div>
  );
}
