import { Slot } from "@radix-ui/react-slot";
import type { ComponentProps } from "react";

type ButtonProps = ComponentProps<"button"> & {
  variant?: "primary" | "secondary";
  asChild?: boolean;
};

export function Button({ variant = "primary", asChild, className = "", ...props }: ButtonProps) {
  const Component = asChild ? Slot : "button";
  return <Component className={`op-btn op-btn-${variant} ${className}`} {...props} />;
}
