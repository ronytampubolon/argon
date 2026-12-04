"use client";
import { Effect, Effects } from "@animate-ui/react/primitives/effects/effect";
import { Magnetic } from "@animate-ui/react/primitives/effects/magnetic";
import { Tilt, TiltContent } from "@animate-ui/react/primitives/effects/tilt";
import { ReducedMotionConfig } from "@animate-ui/react/utils/motion";
import type { ComponentProps, ReactNode } from "react";

// Every wrapper below keeps its children in the server HTML; only the entrance is client-side.
export function MotionRoot({ children }: { children: ReactNode }) {
  return <ReducedMotionConfig>{children}</ReducedMotionConfig>;
}

/** Fades, rises and un-blurs a block as it scrolls into view (once). */
export function Reveal({ children, delay, ...props }: { children: ReactNode; delay?: number } & Omit<ComponentProps<typeof Effect>, "children" | "asChild">) {
  return (
    <Effect inView fade slide={{ direction: "up", offset: 16 }} blur={{ initialBlur: 4 }} delay={delay} {...props}>
      {children}
    </Effect>
  );
}

/** Children enter one after the other. `asChild` keeps them as the parent grid/flex items. */
export function Stagger({ children, holdDelay = 90, ...props }: { children: ReactNode; holdDelay?: number } & Omit<ComponentProps<typeof Effects>, "children" | "holdDelay">) {
  return (
    <Effects inView asChild fade slide={{ direction: "up", offset: 16 }} blur={{ initialBlur: 4 }} holdDelay={holdDelay} {...props}>
      {children as ComponentProps<typeof Effects>["children"]}
    </Effects>
  );
}

/** Card that leans toward the pointer. */
export function TiltCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Tilt maxTilt={6} className="h-full">
      <TiltContent className={className}>{children}</TiltContent>
    </Tilt>
  );
}

/** Pulls its child slightly toward the pointer. */
export function Pull({ children }: { children: ReactNode }) {
  return <Magnetic strength={0.25} range={120} className="inline-flex">{children}</Magnetic>;
}
