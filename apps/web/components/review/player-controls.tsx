"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { formatTime } from "@lore/shared";
import { Button } from "@/components/ui/button";

type Props = {
  frame: number;
  totalFrames: number;
  fps: number;
  paused: boolean;
  onToggle: () => void;
  onStep: (delta: number) => void;
  onSeek: (frame: number) => void;
};

/** Play, one frame back/forward, a frame-by-frame slider, and where we are. Big enough to hit with a thumb. */
export function PlayerControls({ frame, totalFrames, fps, paused, onToggle, onStep, onSeek }: Props) {
  return (
    <div className="space-y-2">
      <input
        type="range"
        min={0}
        max={Math.max(0, totalFrames - 1)}
        step={1}
        value={frame}
        onChange={(e) => onSeek(Number(e.target.value))}
        aria-label="Position (frame by frame)"
        className="block h-6 w-full cursor-pointer accent-[var(--brand)]"
      />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button type="button" variant="outline" size="icon" onClick={() => onStep(-1)} aria-label="Back one frame (left arrow)" title="Back one frame (←)">
            <ChevronLeft />
          </Button>
          <Button type="button" size="icon" onClick={onToggle} aria-label={paused ? "Play (space)" : "Pause (space)"} title={paused ? "Play (space)" : "Pause (space)"}>
            {paused ? <Play /> : <Pause />}
          </Button>
          <Button type="button" variant="outline" size="icon" onClick={() => onStep(1)} aria-label="Forward one frame (right arrow)" title="Forward one frame (→)">
            <ChevronRight />
          </Button>
        </div>
        <p className="text-right text-sm tabular-nums">
          <span className="font-semibold">{formatTime(frame, fps)}</span>
          <span className="text-muted-foreground"> · frame {frame + 1}/{totalFrames}</span>
        </p>
      </div>
    </div>
  );
}
