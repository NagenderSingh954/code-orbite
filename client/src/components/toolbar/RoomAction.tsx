import { useState } from "react";
import {
  Share,
  MousePointer2,
  MousePointer2Off,
  Settings,
  LogOut,
} from "lucide-react";
import Tooltip from "../../utils/Tooltip";

interface RoomActionProps {
  name?: string;
  onShare?: () => void;
  onToggleCursor?: (enabled: boolean) => void;
  onOpenSettings?: () => void;
  onLeave?: () => void;
}

function getInitials(rawName: string): string {
  const parts = rawName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SD";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function RoomAction({
  name,
  onShare,
  onToggleCursor,
  onOpenSettings,
  onLeave,
}: RoomActionProps) {
  const [cursorEnabled, setCursorEnabled] = useState(false);

  const displayName =
    name ||
    (typeof window !== "undefined"
      ? sessionStorage.getItem("devmeet_name")
      : null) ||
    "SD";

  const handleCursorToggle = () => {
    const next = !cursorEnabled;
    setCursorEnabled(next);
    onToggleCursor?.(next);
  };

  return (
    <div className="flex h-full items-center gap-1 sm:gap-2">
      <Tooltip text={displayName} direction="bottom">
        <div className="flex size-7 select-none items-center justify-center rounded-full bg-[#c6f6b6] text-xs font-medium text-black">
          {getInitials(displayName)}
        </div>
      </Tooltip>

      <Tooltip text="Share room" direction="bottom">
        <button
          type="button"
          onClick={onShare}
          className="flex cursor-pointer items-center gap-1.5 rounded px-2 py-1 text-sm font-semibold text-white transition-colors hover:bg-white/10"
        >
          <Share className="size-4 stroke-[2]" />
          <span className="hidden sm:inline">Share</span>
        </button>
      </Tooltip>

      <Tooltip
        text={cursorEnabled ? "Hide live cursor" : "Show live cursor"}
        direction="bottom"
      >
        <button
          type="button"
          onClick={handleCursorToggle}
          aria-label={cursorEnabled ? "Hide live cursor" : "Show live cursor"}
          className="flex cursor-pointer items-center justify-center rounded p-1.5 text-white transition-colors hover:bg-white/10"
        >
          {cursorEnabled ? (
            <MousePointer2 className="size-4 stroke-[2]" />
          ) : (
            <MousePointer2Off className="size-4 stroke-[2]" />
          )}
        </button>
      </Tooltip>

      <Tooltip text="Settings" direction="bottom">
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Settings"
          className="flex cursor-pointer items-center justify-center rounded p-1.5 text-white transition-colors hover:bg-white/10"
        >
          <Settings className="size-4 stroke-[2]" />
        </button>
      </Tooltip>

      <Tooltip text="Leave room" direction="left">
        <button
          type="button"
          onClick={onLeave}
          aria-label="Leave room"
          className="flex cursor-pointer items-center justify-center rounded p-1.5 text-red-500 transition-colors hover:bg-red-500/15 hover:text-red-400"
        >
          <LogOut className="size-4 stroke-[2.25]" />
        </button>
      </Tooltip>
    </div>
  );
}

export default RoomAction;