import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
  {
    variants: {
      variant: {
        default: "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]",
        success: "border-[#A7F3D0] bg-[#ECFDF5] text-[#10B981] font-semibold",
        warning: "border-[#FDE68A] bg-[#FFFBEB] text-[#F59E0B] font-semibold",
        danger: "border-[#FECACA] bg-[#FEF2F2] text-[#EF4444] font-semibold",
        info: "border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB] font-semibold",
        pop: "border-[#FECDD3] bg-[#FFF1F2] text-[#FF5A5F] font-semibold",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
