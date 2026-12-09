export function LandingSectionNumber({
  number,
  onDark = false,
}: {
  number: number | string;
  onDark?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute top-3 left-4 select-none font-secondary text-[36px] leading-none font-bold opacity-60 sm:top-6 sm:left-8 sm:text-[64px] ${onDark ? "text-[#EFC778]" : "text-[#b17411]"}`}
    >
      {number}
    </div>
  );
}
