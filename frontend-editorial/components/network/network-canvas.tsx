"use client";

import dynamic from "next/dynamic";
import type { DisplaySettings, ForceSettings } from "./graph-settings";
import type { NetworkGraph, NetworkNode } from "./types";

const SigmaGraph = dynamic(() => import("./sigma-graph"), { ssr: false });

export interface NetworkCanvasProps {
  graph: NetworkGraph;

  graphKey: string;
  ariaLabel: string;
  height: number;
  focusId?: string;
  onFocus?: (id: string | undefined) => void;

  colourFor: (node: NetworkNode) => string | undefined;

  emphasisIds?: ReadonlySet<string>;
  display: DisplaySettings;
  forces: ForceSettings;

  animateTick?: number;
}

export function NetworkCanvas(props: NetworkCanvasProps) {
  return (
    <div role="region" aria-label={props.ariaLabel} className="absolute inset-0">
      <SigmaGraph {...props} />
    </div>
  );
}
