import { forwardRef, type ComponentPropsWithoutRef } from "react";
import Style from "./SectionContainer.module.css";

type SectionContainerProps = ComponentPropsWithoutRef<"section">;

export const SectionContainer = forwardRef<HTMLElement, SectionContainerProps>(
  ({ children, className, ...rest }, ref) => {
    const classes = [Style.section_container, className]
      .filter(Boolean)
      .join(" ");

    return (
      <section ref={ref} className={classes} {...rest}>
        {children}
      </section>
    );
  }
);

SectionContainer.displayName = "SectionContainer";