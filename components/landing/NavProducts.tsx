"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { RollText } from "@/components/landing/RollText";
import { BRAND_PALETTE, Mascot } from "@/components/mascot/Mascot";
import { cn } from "@/lib/utils";

type Product = {
  title: string;
  body: string;
  icon: "web" | "mobile" | "leafy";
  href?: string;
  soon?: boolean;
};

const PRODUCTS: Product[] = [
  {
    title: "Web Platform",
    body: "Manage programs, deliver learning, and track progress across your academy.",
    icon: "web",
    href: "/#product",
  },
  { title: "Mobile App", body: "Teach, learn, and stay connected on the go.", icon: "mobile", href: "/#app", soon: true },
  { title: "Leafy AI", body: "Get instant explanations, summaries, and personalized learning support.", icon: "leafy", soon: true },
];

/** How long the pointer may be away before the panel closes, so it can cross the gap. */
const CLOSE_DELAY = 160;

/**
 * The nav's Products item: a panel listing the products, opened by hovering
 * or by clicking/keyboard. Escape, clicking elsewhere or choosing an item
 * closes it.
 */
export function NavProducts() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLLIElement>(null);
  const timer = useRef(0);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      root.current?.querySelector("button")?.focus();
    };
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const show = () => {
    window.clearTimeout(timer.current);
    setOpen(true);
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(false), CLOSE_DELAY);
  };
  const hover = (e: React.PointerEvent, fn: () => void) => {
    if (e.pointerType === "mouse") fn();
  };

  return (
    <li
      ref={root}
      className="relative"
      onPointerEnter={(e) => hover(e, show)}
      onPointerLeave={(e) => hover(e, hide)}
      onBlur={(e) => {
        if (!root.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        type="button"
        data-section="product"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "relative z-1 flex h-10 items-center rounded-full px-4 text-[14px] leading-5 font-medium text-text-primary transition-colors duration-300",
          open && "bg-[#f1f4f4]",
        )}
      >
        <RollText>Products</RollText>
      </button>

      {/* Starts at the nav's bottom edge (20px below the button); the padding
          keeps the pointer inside while it crosses that gap. */}
      <div
        id={panelId}
        data-open={open}
        inert={!open}
        className="group/products absolute top-full left-0 pt-[20px] data-[open=false]:pointer-events-none"
      >
        <div
          className={cn(
            "flex w-[760px] origin-[64px_0] justify-between rounded-[12px] bg-white pt-8 pr-8 pb-9 pl-8 font-landing shadow-[0_0_10px_rgb(0_0_0/0.15)]",
            "transition-[opacity,translate,scale] duration-[450ms] ease-[cubic-bezier(0.16,1,0.3,1)]",
            "group-data-[open=false]/products:-translate-y-2 group-data-[open=false]/products:scale-[0.97] group-data-[open=false]/products:opacity-0 group-data-[open=false]/products:duration-200",
          )}
        >
          <ul className="flex w-[337px] flex-col gap-[44px]">
            {PRODUCTS.map((product, i) => (
              <li
                key={product.title}
                style={{ transitionDelay: open ? `${80 + i * 50}ms` : "0ms" }}
                className="transition-[opacity,translate] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-data-[open=false]/products:translate-y-2 group-data-[open=false]/products:opacity-0"
              >
                <ProductRow product={product} open={open} onPick={() => setOpen(false)} />
              </li>
            ))}
          </ul>
          <div className="relative mt-[10px] h-[302px] w-[265px] overflow-hidden rounded-[8px]">
            <Image
              src="/landing/v2/nav-products-art.webp"
              alt=""
              fill
              sizes="265px"
              unoptimized
              className="object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-data-[open=false]/products:scale-110"
            />
          </div>
        </div>
      </div>
    </li>
  );
}

function ProductRow({ product, open, onPick }: { product: Product; open: boolean; onPick: () => void }) {
  const body = (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-[8px] bg-white transition-colors duration-300 group-hover/row:bg-[#f1f4f4]">
        <ProductIcon icon={product.icon} animated={open} />
      </span>
      <span className="flex flex-col gap-2">
        <span className="flex items-center gap-3">
          <span className="text-[20px] leading-7 font-semibold text-text-primary">{product.title}</span>
          {product.soon && (
            <span className="flex h-6 items-center rounded-full bg-[#e8f1ff] px-1.5 font-tomato text-[12px] leading-4 font-medium text-[#2563a8]">
              Coming soon
            </span>
          )}
        </span>
        <span className="text-[16px] leading-5 text-text-secondary">{product.body}</span>
      </span>
    </>
  );
  const className = "group/row flex gap-4";
  return product.href ? (
    <Link href={product.href} onClick={onPick} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

function ProductIcon({ icon, animated }: { icon: Product["icon"]; animated: boolean }) {
  if (icon === "leafy") {
    return <Mascot closeUp size={24} palette={BRAND_PALETTE} animated={animated} paused={!animated} label="" />;
  }
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden className="text-text-primary">
      {icon === "web" ? (
        <>
          <rect x="2.5" y="3.3" width="15" height="10.9" rx="1.6" stroke="currentColor" strokeWidth="1.4" />
          <path d="M7.5 17h5M10 14.2V17" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </>
      ) : (
        <>
          <rect x="5" y="2" width="10" height="16" rx="2.2" stroke="currentColor" strokeWidth="1.4" />
          <path d="M8.7 4.6h2.6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
