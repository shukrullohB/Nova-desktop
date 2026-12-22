import type { ReactNode } from "react";

interface IconButtonProps {
  label: string;
  onClick: () => void;
  children: ReactNode;
  variant?: "default" | "danger";
  ariaExpanded?: boolean;
}

export function IconButton({ label, onClick, children, variant = "default", ariaExpanded }: IconButtonProps) {
  const hover =
    variant === "danger"
      ? "hover:bg-[#a34b4b]/80 hover:text-white"
      : "hover:bg-white/[0.07] hover:text-nova-text";

  return (
    <button
      type="button"
      aria-label={label}
      aria-expanded={ariaExpanded}
      title={label}
      onClick={onClick}
      onMouseDown={(e) => e.stopPropagation()}
      className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-nova-muted transition-colors duration-150 ${hover} focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-nova-accent/60`}
    >
      {children}
    </button>
  );
}
