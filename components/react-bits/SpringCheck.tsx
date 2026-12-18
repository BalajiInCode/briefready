"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { animate, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";
import { Tick02Icon } from "@hugeicons/core-free-icons";
import "./SpringCheck.css";

const VISUAL_DURATION = 0.24;
const RULE_END = 0.84;
const SWELL = 0.35;
const TICK_PATH = String((Tick02Icon[0][1] as { d?: string }).d ?? "M5 14L8.5 17.5L19 6.5");
const POSITION: Record<"left" | "center" | "right", string> = {
  left: "left 54%",
  center: "center 54%",
  right: "right 54%",
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const zetaOf = (bounce: number) =>
  bounce <= 0 ? 1 : -Math.log(bounce) / Math.sqrt(Math.PI ** 2 + Math.log(bounce) ** 2);

const readings = (t: number, doneOpacity: number, strikeLag: number, strike: "left" | "center" | "right" | "none") => {
  const held = clamp01(t);
  const strikeProgress = clamp01((held - strikeLag) / Math.max(0.01, RULE_END - strikeLag));
  return {
    fill: `scale(${Math.max(t, 0)})`,
    box: `scale(${1 + SWELL * Math.max(0, t - 1)})`,
    tick: 1 - clamp01((held - 0.26) / 0.74),
    word: 1 - (1 - doneOpacity) * held,
    // Drive per-line linear-gradient width so wrapped multi-line labels strike through every line cleanly
    ruleSize: strike === "none" ? "0% 0px" : `${(strikeProgress * 100).toFixed(2)}% var(--sc-rule)`,
  };
};

export interface SpringCheckProps {
  label?: ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  color?: string;
  fillColor?: string;
  checkColor?: string;
  boxSize?: number;
  boxRadius?: number;
  fontSize?: number;
  bounce?: number;
  strikeLag?: number;
  doneOpacity?: number;
  strike?: "left" | "center" | "right" | "none";
  ariaLabel?: string;
  className?: string;
}

export default function SpringCheck({
  label = "Ship the build",
  checked,
  defaultChecked = false,
  onChange,
  disabled = false,
  color = "#ffffff",
  fillColor = "#ffffff",
  checkColor = "#101011",
  boxSize = 28,
  boxRadius = 9,
  fontSize = 18,
  bounce = 0.2,
  strikeLag = 0.12,
  doneOpacity = 0.55,
  strike = "left",
  ariaLabel,
  className = "",
}: SpringCheckProps) {
  const controlled = checked !== undefined;
  const [inner, setInner] = useState(defaultChecked);
  const on = controlled ? checked : inner;
  const reduce = useReducedMotion();

  const t = useMotionValue(on ? 1 : 0);
  const viaPointer = useRef(false);
  const instant = useRef(false);
  const rowRef = useRef<HTMLButtonElement | null>(null);
  const boxRef = useRef<HTMLSpanElement | null>(null);
  const fillRef = useRef<HTMLSpanElement | null>(null);
  const tickRef = useRef<SVGPathElement | null>(null);
  const wordRef = useRef<HTMLSpanElement | null>(null);
  const cfg = useRef({ doneOpacity, strikeLag, strike });

  const write = (value: number) => {
    const r = readings(value, cfg.current.doneOpacity, cfg.current.strikeLag, cfg.current.strike);
    if (fillRef.current) fillRef.current.style.transform = r.fill;
    if (boxRef.current) boxRef.current.style.transform = r.box;
    if (tickRef.current) tickRef.current.style.strokeDashoffset = String(r.tick);
    if (wordRef.current) {
      wordRef.current.style.opacity = String(r.word);
      wordRef.current.style.backgroundSize = r.ruleSize;
    }
  };

  useMotionValueEvent(t, "change", write);
  useLayoutEffect(() => {
    cfg.current = { doneOpacity, strikeLag, strike };
    write(t.get());
  });

  useEffect(() => {
    const target = on ? 1 : 0;
    if (reduce || instant.current) {
      instant.current = false;
      t.jump(target);
      return undefined;
    }
    if (t.get() === target && t.getVelocity() === 0) return undefined;
    const controls = animate(t, target, {
      type: "spring",
      visualDuration: VISUAL_DURATION,
      bounce: 1 - zetaOf(bounce),
    });
    return () => controls.stop();
  }, [on, reduce, bounce, t]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || disabled) return;
    viaPointer.current = true;
    if (!reduce && rowRef.current) rowRef.current.dataset.pressed = "";
  };
  const handlePointerUp = () => {
    if (rowRef.current) delete rowRef.current.dataset.pressed;
  };
  const handlePointerCancel = () => {
    viaPointer.current = false;
    handlePointerUp();
  };
  const toggle = () => {
    if (disabled) return;
    instant.current = !viaPointer.current;
    viaPointer.current = false;
    const next = !on;
    if (!controlled) setInner(next);
    onChange?.(next);
  };

  const r = readings(on ? 1 : 0, doneOpacity, strikeLag, strike);
  const ring = boxSize >= 24 ? 1.5 : 1;
  const gap = Math.min(16, Math.max(8, Math.round(boxSize * 0.43)));
  const ruleHeight = Math.max(1.5, Math.round(fontSize / 6) / 2);
  const hasLabel = label !== "" && label !== null && label !== undefined;

  return (
    <button
      ref={rowRef}
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={ariaLabel}
      disabled={disabled}
      className={`spring-check${hasLabel ? " spring-check--with-label" : ""}${className ? ` ${className}` : ""}`}
      style={
        {
          "--sc-ink": color,
          "--sc-fill": fillColor,
          "--sc-check": checkColor,
          "--sc-box": `${boxSize}px`,
          "--sc-radius": `${boxRadius}px`,
          "--sc-font": `${fontSize}px`,
          "--sc-ring": `${ring}px`,
          "--sc-gap": `${gap}px`,
          "--sc-row": `${Math.max(36, boxSize + 12)}px`,
          "--sc-rule": `${ruleHeight}px`,
          "--sc-pos": strike === "none" ? "left 54%" : POSITION[strike],
        } as CSSProperties
      }
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onPointerLeave={handlePointerCancel}
      onClick={toggle}
    >
      <span className="spring-check__press">
        <span ref={boxRef} className="spring-check__box" style={{ transform: r.box }}>
          <span className="spring-check__ring" aria-hidden="true" />
          <span ref={fillRef} className="spring-check__fill" style={{ transform: r.fill }} />
          <svg className="spring-check__tick" viewBox="0 0 24 24" aria-hidden="true">
            <path ref={tickRef} d={TICK_PATH} pathLength={1} strokeDasharray={1} style={{ strokeDashoffset: r.tick }} />
          </svg>
        </span>
      </span>
      {hasLabel ? (
        <span className="spring-check__label">
          <span
            ref={wordRef}
            className={`spring-check__word${strike !== "none" ? " spring-check__word--strike" : ""}`}
            style={{ opacity: r.word, backgroundSize: r.ruleSize }}
          >
            {label}
          </span>
        </span>
      ) : null}
    </button>
  );
}
