"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import type { PriceDetailModel } from "@/lib/price-detail";

type Props = {
  detail: PriceDetailModel;
  children: ReactNode;
  className?: string;
  /** Accessible name for the trigger; defaults to "Details for <title>". */
  label?: string;
  /** Render the trigger as a block (full width) instead of inline. */
  block?: boolean;
};

const OPEN_EVENT = "medsaver:detail-open";
const MARGIN = 8;
const GAP = 8;

/**
 * Rich detail popover for a price or saving.
 * Opens on mouse hover, on tap (touch), and on keyboard focus.
 * Closes on Esc, outside tap, blur, or when another detail opens.
 * Rendered in a portal with fixed positioning and clamped to the viewport.
 */
export default function PriceDetail({ detail, children, className = "", label, block = false }: Props) {
  const id = useId();
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const closeTimer = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [style, setStyle] = useState<CSSProperties>({ left: -9999, top: -9999 });

  const cancelClose = () => {
    if (closeTimer.current != null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const close = useCallback(() => {
    cancelClose();
    setOpen(false);
    setPinned(false);
  }, []);

  const show = useCallback(() => {
    cancelClose();
    setOpen(true);
    window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: id }));
  }, [id]);

  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => {
      setOpen((o) => (pinned ? o : false));
    }, 140);
  };

  // Close when another detail opens.
  useEffect(() => {
    const onOther = (e: Event) => {
      if ((e as CustomEvent).detail !== id) close();
    };
    window.addEventListener(OPEN_EVENT, onOther);
    return () => window.removeEventListener(OPEN_EVENT, onOther);
  }, [id, close]);

  // Esc and outside pointer close.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      const hadFocus = popRef.current?.contains(document.activeElement);
      close();
      if (hadFocus) triggerRef.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || popRef.current?.contains(t)) return;
      close();
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, [open, close]);

  // Position: below the trigger if it fits, otherwise above; clamped horizontally.
  const place = useCallback(() => {
    const trigger = triggerRef.current;
    const pop = popRef.current;
    if (!trigger || !pop) return;
    const r = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pw = pop.offsetWidth;
    const ph = pop.offsetHeight;
    let top = r.bottom + GAP;
    if (top + ph > vh - MARGIN) {
      const above = r.top - GAP - ph;
      top = above >= MARGIN ? above : Math.max(MARGIN, vh - MARGIN - ph);
    }
    let left = r.left + r.width / 2 - pw / 2;
    left = Math.max(MARGIN, Math.min(left, vw - MARGIN - pw));
    setStyle({ left: Math.round(left), top: Math.round(top) });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    const onMove = () => place();
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open, place, detail]);

  useEffect(() => () => cancelClose(), []);

  const toneClass = (tone?: string) =>
    tone === "brand"
      ? "text-[var(--thermal)]"
      : tone === "saving"
        ? "text-[var(--phosphor)]"
        : "text-[var(--ink-primary)]";

  const popover =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={popRef}
            id={id}
            role="dialog"
            aria-label={detail.title + " details"}
            data-price-detail=""
            className="detail-pop fixed z-[120] w-[min(320px,calc(100vw-16px))] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 text-left shadow-[var(--shadow-pop)]"
            style={style}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") cancelClose();
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse" && !pinned) scheduleClose();
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="font-display text-sm font-bold leading-snug text-[var(--ink-primary)]">
                {detail.title}
              </div>
              <button
                type="button"
                onClick={() => {
                  close();
                  triggerRef.current?.focus();
                }}
                aria-label="Close details"
                className="-mr-1 -mt-1 flex h-6 w-6 shrink-0 items-center justify-center text-base leading-none text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                ×
              </button>
            </div>
            <dl className="mt-2.5 divide-y divide-[var(--border-hairline)] text-[13px]">
              {detail.rows.map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-4 py-1.5">
                  <dt className="min-w-0 text-[var(--ink-secondary)]">{row.label}</dt>
                  <dd className={"shrink-0 text-right font-mono-tech font-semibold tabular-nums " + toneClass(row.tone)}>
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
            {detail.notes?.map((n) => (
              <p key={n} className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {n}
              </p>
            ))}
            <p className="mt-2.5 border-t border-[var(--border-hairline)] pt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
              <span className="font-semibold text-[var(--ink-secondary)]">How we calculate: </span>
              {detail.how}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-muted)]">
              <span className="font-semibold text-[var(--ink-secondary)]">Source: </span>
              {detail.source}
            </p>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <span
        ref={triggerRef}
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? id : undefined}
        aria-label={label ?? "Details for " + detail.title}
        data-detail-trigger=""
        className={(block ? "flex " : "inline-flex ") + "detail-trigger max-w-full items-baseline " + className}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") show();
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse" && !pinned) scheduleClose();
        }}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (open && pinned) {
            close();
          } else {
            show();
            setPinned(true);
          }
        }}
        onFocus={(e) => {
          // Only keyboard focus opens; pointer focus is handled by hover/tap.
          if (e.currentTarget.matches(":focus-visible")) show();
        }}
        onBlur={(e) => {
          const next = e.relatedTarget as Node | null;
          if (next && popRef.current?.contains(next)) return;
          if (!pinned) setOpen(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (open && pinned) close();
            else {
              show();
              setPinned(true);
            }
          }
        }}
      >
        {children}
      </span>
      {popover}
    </>
  );
}
