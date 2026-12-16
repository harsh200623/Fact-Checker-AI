"use client";

import { useEffect, useRef } from "react";
import type { StreamEvent } from "@/lib/truth";

const TAG_STYLE: Record<StreamEvent["tag"], string> = {
  SYS: "text-[#6fa08c]",
  NET: "text-[#00e5ff]",
  WEB: "text-[#b967ff]",
  CPU: "text-[#ffb800]",
  ERR: "text-[#ff2d55]"
};

export default function TerminalLog({ events, loading }: { events: StreamEvent[]; loading: boolean }) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [events]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-2 flex items-center justify-between">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#6fa08c]">
          ops://event-stream
        </p>
        <span className="font-mono text-[10px] text-[#0a4d33]">{events.length} pkt</span>
      </div>
      <div
        ref={scrollRef}
        className="term-scroll min-h-[140px] flex-1 space-y-1 overflow-y-auto border border-[#12241d] bg-black/60 p-3 font-mono text-[11px] leading-5"
      >
        {events.length === 0 && (
          <p className="text-[#3a5a4c]">&gt;&gt; awaiting operator input&hellip;</p>
        )}
        {events.map((event, index) => (
          <div key={event.id} className="flex gap-2 break-words">
            <span className="shrink-0 text-[#28443a]">{event.at}</span>
            <span className={`shrink-0 font-bold ${TAG_STYLE[event.tag]}`}>[{event.tag}]</span>
            <span className="min-w-0 text-[#9ed3ba]">{event.text}</span>
            {index === events.length - 1 && loading && (
              <span className="caret-blink inline-block h-3 w-1.5 shrink-0 self-center bg-[#00ff9c]" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
