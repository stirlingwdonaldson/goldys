import type { ComponentType } from "react";
import {
  Button,
  ButtonLink,
  type ButtonLinkProps,
  type ButtonProps,
} from "@/components/base/buttons/button";

type IconComponent = ComponentType<{
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
}>;

type IconOnlyProps = "iconOnly" | "leadingIcon" | "trailingIcon" | "children" | "size";

export interface IconButtonProps extends Omit<ButtonProps, IconOnlyProps> {
  icon: IconComponent;
  size?: "medium" | "small" | "xs";
  "aria-label": string;
}

export interface IconLinkButtonProps extends Omit<ButtonLinkProps, IconOnlyProps> {
  icon: IconComponent;
  size?: "medium" | "small" | "xs";
  "aria-label": string;
}

export function IconButton({ icon, variant = "secondary", ...props }: IconButtonProps) {
  return <Button {...props} variant={variant} iconOnly leadingIcon={icon} />;
}

export function IconLinkButton({ icon, variant = "secondary", ...props }: IconLinkButtonProps) {
  return <ButtonLink {...props} variant={variant} iconOnly leadingIcon={icon} />;
}
