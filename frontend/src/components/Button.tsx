import type { ReactNode } from "react";

type Variant = "primary" | "secondary" | "danger" | "success" | "ghost";
type Size = "sm" | "md" | "lg" | "xl";

interface ButtonProps {
  children: ReactNode;
  onClick?: () => void;
  variant?: Variant;
  size?: Size;
  className?: string;
  disabled?: boolean;
  icon?: string;
}

export default function Button({ children, onClick, variant = "primary", size = "md", className = "", disabled = false, icon }: ButtonProps) {
  const base = "relative inline-flex items-center justify-center gap-3 font-body font-semibold tracking-wide transition-all duration-200 rounded-xl select-none overflow-hidden";

  const variants: Record<Variant, string> = {
    primary: "bg-gradient-to-r from-film-400 to-film-500 text-dark-300",
    secondary: "glass border border-white/10 text-white/80 hover:text-white hover:border-white/20 hover:bg-white/5 active:scale-95",
    danger: "bg-gradient-to-r from-red-600 to-red-700 text-white shadow-[0_0_30px_rgba(220,38,38,0.2)] hover:shadow-[0_0_50px_rgba(220,38,38,0.4)] active:scale-95",
    success: "bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-[0_0_30px_rgba(16,185,129,0.2)] hover:shadow-[0_0_50px_rgba(16,185,129,0.4)] active:scale-95",
    ghost: "text-film-300 hover:text-film-200 hover:bg-film-500/10 active:scale-95 border border-transparent hover:border-film-500/20",
  };

  const sizes: Record<Size, string> = {
    sm: "px-5 py-2.5 text-sm",
    md: "px-8 py-3.5 text-base",
    lg: "px-12 py-5 text-lg",
    xl: "px-16 py-6 text-xl",
  };

  return (
    <button onClick={onClick} disabled={disabled} className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}>
      {icon && <span className="text-xl leading-none">{icon}</span>}
      <span className="relative z-10">{children}</span>
    </button>
  );
}
