/** The Joy Guru wordmark, set like a vehicle number plate. */
export function Plate({ label = "Joy Guru", className = "" }: { label?: string; className?: string }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-[0.2em] border-[0.09em] border-navy bg-canvas px-[0.4em] py-[0.2em] font-bold uppercase leading-none text-navy ${className}`}
    >
      {label}
    </span>
  );
}
