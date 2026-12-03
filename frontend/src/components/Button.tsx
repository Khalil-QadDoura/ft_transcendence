import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Spinner } from "./Spinner";

export type ButtonVariant =
  "primary" | "secondary" | "outline" | "danger" | "ghost" | "lime";
// "xl" is the large touch action of Dynamic mode (56px tall); "icon" (44px) and "iconLg"
// (56px) are round icon-only buttons, which need an aria-label.
export type ButtonSize = "sm" | "md" | "lg" | "xl" | "icon" | "iconLg";

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Full width of the container. */
  block?: boolean;
}

/**
 * The class list of a Button, for elements that must look like one but are not a
 * <button>, such as a router <Link> (navigation keeps its href and open-in-new-tab).
 */
export function buttonClasses({
  variant = "primary",
  size = "md",
  block = false,
}: ButtonStyleOptions = {}) {
  const baseStyles =
    "inline-flex items-center justify-center font-medium transition-colors select-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-ink focus-visible:outline-hidden disabled:opacity-50 disabled:pointer-events-none cursor-pointer";

  const sizeStyles = {
    sm: "rounded-md text-xs px-2.5 py-1.5 gap-1.5",
    md: "rounded-md text-sm px-4 py-2 gap-2",
    lg: "rounded-md text-base px-5 py-2.5 gap-2.5",
    xl: "rounded-md text-base font-semibold px-6 py-3 gap-2.5 min-h-14",
    icon: "rounded-full size-11 shrink-0",
    iconLg: "rounded-full size-14 shrink-0",
  }[size];

  const variantStyles = {
    primary: "bg-ink text-paper hover:bg-ink/90 active:bg-ink/95",
    lime: "bg-lime text-ink font-semibold hover:bg-lime-dark active:bg-lime-dark/90",
    secondary:
      "bg-paper-subtle text-ink hover:bg-border active:bg-border/90 border border-border",
    outline:
      "border border-border bg-transparent text-ink hover:bg-paper-subtle active:bg-border-subtle",
    danger:
      "bg-danger text-white hover:bg-danger/90 active:bg-danger/95 focus-visible:ring-danger",
    ghost: "bg-transparent text-ink hover:bg-paper-subtle active:bg-border/60",
  }[variant];

  return `${baseStyles} ${sizeStyles} ${variantStyles}${block ? " w-full" : ""}`;
}

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonStyleOptions {
  isLoading?: boolean;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      block = false,
      isLoading = false,
      disabled = false,
      startIcon,
      endIcon,
      children,
      className = "",
      type = "button",
      ...props
    },
    ref,
  ) {
    const isDisabled = disabled || isLoading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={isLoading ? "true" : undefined}
        className={`${buttonClasses({ variant, size, block })} ${className}`}
        {...props}
      >
        {isLoading ? (
          <Spinner
            size={size === "lg" || size === "xl" ? "md" : "sm"}
            className="text-current me-1.5"
          />
        ) : startIcon ? (
          <span className="inline-flex shrink-0 me-1.5">{startIcon}</span>
        ) : null}
        <span>{children}</span>
        {!isLoading && endIcon ? (
          <span className="inline-flex shrink-0 ms-1.5">{endIcon}</span>
        ) : null}
      </button>
    );
  },
);
