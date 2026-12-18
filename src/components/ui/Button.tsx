import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { Icon, type IconName } from "./Icon";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "onNavy";
type Size = "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-md font-sans font-semibold select-none " +
  "transition-[background-color,border-color,color,transform] duration-100 ease-out active:translate-y-px " +
  "disabled:active:translate-y-0";

const variants: Record<Variant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-strong disabled:bg-[#c4cde3] disabled:text-[#323c58]",
  secondary:
    "bg-surface text-on-surface border border-border-strong hover:bg-primary-soft hover:border-primary disabled:text-[#5f6984] disabled:border-border disabled:bg-background",
  ghost: "text-primary-strong hover:bg-primary-soft disabled:text-[#5f6984]",
  danger: "bg-danger-strong text-on-danger-strong hover:bg-[#9a1a17] disabled:bg-[#e7b9b6] disabled:text-[#4d1210]",
  onNavy: "bg-navy-muted text-on-navy border border-[#3a4a80] hover:bg-[#263870]",
};

const sizes: Record<Size, string> = {
  md: "min-h-12 px-4 text-label-lg",
  lg: "min-h-14 px-5 text-title-md",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: IconName;
  iconRight?: IconName;
  block?: boolean;
  children?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({ variant = "primary", size = "md", icon, iconRight, block, className = "", children, type = "button", ...rest }: ButtonProps) {
  return (
    <button type={type} className={`${base} ${variants[variant]} ${sizes[size]} ${block ? "w-full" : ""} ${className}`} {...rest}>
      {icon && <Icon name={icon} size={size === "lg" ? 22 : 20} />}
      {children}
      {iconRight && <Icon name={iconRight} size={20} />}
    </button>
  );
}

export function ButtonLink({
  href, variant = "primary", size = "md", icon, iconRight, block, className = "", children, ...rest
}: { href: string; variant?: Variant; size?: Size; icon?: IconName; iconRight?: IconName; block?: boolean; className?: string; children: ReactNode; "aria-label"?: string; target?: string; rel?: string }) {
  return (
    <Link href={href} className={`${base} ${variants[variant]} ${sizes[size]} ${block ? "w-full" : ""} ${className}`} {...rest}>
      {icon && <Icon name={icon} size={size === "lg" ? 22 : 20} />}
      {children}
      {iconRight && <Icon name={iconRight} size={20} />}
    </Link>
  );
}

export function IconButton({ icon, label, onClick, className = "", variant = "ghost", ...rest }: { icon: IconName; label: string; onClick?: () => void; className?: string; variant?: Variant } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children">) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={`${base} ${variants[variant]} h-12 w-12 ${className}`} {...rest}>
      <Icon name={icon} size={22} />
    </button>
  );
}
