import type { SVGProps } from "react";

export type ArmorPart = "HEAD" | "CHEST" | "ARMS" | "TORSO" | "LEGS";

interface ArmorPartIconProps extends SVGProps<SVGSVGElement> {
  part: ArmorPart;
  label?: string;
}

const strokeProps = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 3,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export default function ArmorPartIcon({ part, label, ...props }: ArmorPartIconProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      role={label ? "img" : "presentation"}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      {...props}
    >
      {label && <title>{label}</title>}

      {part === "HEAD" && (
        <>
          <path {...strokeProps} d="M15 35V23C15 14 22 8 32 8s17 6 17 15v12" />
          <path {...strokeProps} d="M15 28h34M21 19v10M43 19v10" />
          <path {...strokeProps} d="M11 37h42l-8 9H19l-8-9Z" />
          <path {...strokeProps} d="M19 46v8h26v-8" />
          <path {...strokeProps} d="M24 54v4M31 54v4M38 54v4" />
        </>
      )}

      {part === "CHEST" && (
        <>
          <path {...strokeProps} d="M24 10 32 15l8-5 10 10-5 10v23H19V30l-5-10 10-10Z" />
          <path {...strokeProps} d="M32 15v38M18 28h28M20 39h24M23 10h18" />
        </>
      )}

      {part === "ARMS" && (
        <>
          <path {...strokeProps} d="M22 15 13 21l4 18 8-3-3-11 5-5" />
          <path {...strokeProps} d="M42 15 51 21l-4 18-8-3 3-11-5-5" />
          <path {...strokeProps} d="M17 39v11l7 4 4-8M47 39v11l-7 4-4-8M17 50h8M39 54h8" />
        </>
      )}

      {part === "TORSO" && (
        <>
          <path {...strokeProps} d="M13 18h38l-4 34H17l-4-34Z" />
          <path {...strokeProps} d="M14 27h36M16 38h32M21 18v-6h22v6" />
          <path {...strokeProps} d="M25 27v11M32 27v11M39 27v11M22 52v5M32 52v5M42 52v5" />
        </>
      )}

      {part === "LEGS" && (
        <>
          <path {...strokeProps} d="M17 10h12v25l-5 12 8 5v5H10v-5l7-7V10Z" />
          <path {...strokeProps} d="M35 10h12v25l-5 12 8 5v5H28v-5l7-7V10Z" />
          <path {...strokeProps} d="M17 10h12M35 10h12M17 35h15M35 35h15M17 47h12M35 47h12" />
        </>
      )}
    </svg>
  );
}
