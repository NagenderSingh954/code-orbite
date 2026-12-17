
import { createPortal } from "react-dom";

import {
    useState,
    useRef,
    useEffect,
    useCallback,
    type ReactNode,
} from "react";

export type TooltipDirection = "top" | "bottom" | "left" | "right";

interface TooltipProp {
    text: string;
    direction?: TooltipDirection;
    children: ReactNode;
}

const DIRECTION_ANIMATION: Record<
    TooltipDirection,
    { visible: string; hidden: string }
> = {
    top: {
        visible: "opacity-100 -translate-x-1/2 -translate-y-full",
        hidden: "opacity-0 -translate-x-1/2 translate-y-0",
    },
    bottom: {
        visible: "opacity-100 -translate-x-1/2 translate-y-0",
        hidden: "opacity-0 -translate-x-1/2 -translate-y-full",
    },
    left: {
        visible: "opacity-100 -translate-x-full -translate-y-1/2",
        hidden: "opacity-0 translate-x-0 -translate-y-1/2",
    },
    right: {
        visible: "opacity-100 translate-x-0 -translate-y-1/2",
        hidden: "opacity-0 -translate-x-full -translate-y-1/2",
    },
};

const TOOLTIP_OFFSET = 8;

function getTooltipPosition(rect: DOMRect, direction: TooltipDirection) {
    switch (direction) {
        case "bottom":
            return {
                top: rect.bottom + TOOLTIP_OFFSET,
                left: rect.left + rect.width / 2,
            };
        case "left":
            return {
                top: rect.top + rect.height / 2,
                left: rect.left - TOOLTIP_OFFSET,
            };
        case "right":
            return {
                top: rect.top + rect.height / 2,
                left: rect.right + TOOLTIP_OFFSET,
            };
        case "top":
        default:
            return {
                top: rect.top - TOOLTIP_OFFSET,
                left: rect.left + rect.width / 2,
            };
    }
}

function Tooltip({ text, direction = "top", children }: TooltipProp) {
    const [visible, setVisible] = useState(false);
    const [position, setPosition] = useState({ top: 0, left: 0 });

    // Reference to the DOM element
    const triggerRef = useRef<HTMLDivElement>(null);

    // Reference to the timeout
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const updatePosition = useCallback(() => {
        if (!triggerRef.current) return;

        const rect = triggerRef.current.getBoundingClientRect();
        setPosition(getTooltipPosition(rect, direction));
    }, [direction]);

    useEffect(() => {
        if (!visible) return;

        updatePosition();

        window.addEventListener("resize", updatePosition);
        window.addEventListener("scroll", updatePosition, true);

        return () => {
            window.removeEventListener("resize", updatePosition);
            window.removeEventListener("scroll", updatePosition, true);
        };
    }, [visible, updatePosition]);

    // Clear timeout on unmount
    useEffect(() => {
        return () => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
        };
    }, []);

    return (
        <>
            <div
                ref={triggerRef}
                className="inline-flex"
                onMouseEnter={() => {
                    updatePosition();
                    timeoutRef.current = setTimeout(() => {
                        updatePosition();
                        setVisible(true);
                    }, 1000);
                }}
                onMouseLeave={() => {
                    if (timeoutRef.current) {
                        clearTimeout(timeoutRef.current);
                        timeoutRef.current = null;
                    }

                    setVisible(false);
                }}
            >
                {children}
            </div>

         {createPortal(
  <span
    className={`
      fixed z-[99999]
      text-white border border-gray-700
      text-xs px-3 py-1.5
      rounded-md whitespace-nowrap
      pointer-events-none font-bold bg-black

      transition-[opacity,translate,transform] duration-500 ease-in-out

      ${visible
        ? DIRECTION_ANIMATION[direction].visible
        : DIRECTION_ANIMATION[direction].hidden
      }
    `}
    style={{
      top: position.top,
      left: position.left,
    }}
  >
    {text}
  </span>,
  document.body
)}
    </>
  );
}

export default Tooltip;
