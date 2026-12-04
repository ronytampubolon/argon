"use client";
import { Effect } from "@animate-ui/react/primitives/effects/effect";
import { MotionRoot } from "@/components/motion";

// A template remounts on every navigation, so each page eases in.
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <MotionRoot>
      <Effect fade slide={{ direction: "up", offset: 8 }}>
        {children}
      </Effect>
    </MotionRoot>
  );
}
