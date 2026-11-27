"use client";

import * as React from "react";

const INTERACTIVE_CONTAINER =
  'button:not(:disabled), a[href], [role="button"]:not([aria-disabled="true"]), [data-icon-hover], .group, div:has(> input)';

export function splitIconClassName(className?: string) {
  const layoutClasses: string[] = [];
  const iconClasses: string[] = [];

  for (const token of className?.split(/\s+/) ?? []) {
    const utility = token.split(":").at(-1) ?? token;
    if (
      /^(?:-)?(?:static|fixed|absolute|relative|sticky)$/.test(utility) ||
      /^(?:-)?(?:inset(?:-x|-y)?|start|end|top|right|bottom|left|translate-x|translate-y|z)-/.test(
        utility
      )
    ) {
      layoutClasses.push(token);
    } else if (token) {
      iconClasses.push(token);
    }
  }

  return {
    containerClassName: layoutClasses.length
      ? `${layoutClasses.join(" ")} inline-grid place-items-center`
      : "contents",
    iconClassName: iconClasses.join(" "),
  };
}

export function useIconContainerHover<T extends Element>() {
  const ref = React.useRef<T>(null);
  const [hovered, setHovered] = React.useState(false);

  React.useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const container = element.closest(INTERACTIVE_CONTAINER);
    const target = container ?? element;
    const onPointerEnter: EventListener = (event) => {
      if (!(event instanceof PointerEvent) || event.pointerType !== "touch") {
        setHovered(true);
      }
    };
    const onPointerLeave = () => setHovered(false);
    const onFocusIn = () => setHovered(true);
    const onFocusOut: EventListener = (event) => {
      if (
        event instanceof FocusEvent &&
        !target.contains(event.relatedTarget as Node | null)
      ) {
        setHovered(false);
      }
    };

    target.addEventListener("pointerenter", onPointerEnter);
    target.addEventListener("pointerleave", onPointerLeave);
    target.addEventListener("focusin", onFocusIn);
    target.addEventListener("focusout", onFocusOut);

    if (target.matches(":hover") || target.contains(document.activeElement)) {
      setHovered(true);
    }

    return () => {
      target.removeEventListener("pointerenter", onPointerEnter);
      target.removeEventListener("pointerleave", onPointerLeave);
      target.removeEventListener("focusin", onFocusIn);
      target.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  return { ref, hovered };
}
