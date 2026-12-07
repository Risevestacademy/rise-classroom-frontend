/**
 * Contents of a `.landing-cta` button (Cuberto's main button): a fill that
 * rises from the bottom with a rounded top that flattens as it lands, and a
 * label that rolls up to a copy of itself in the button's own colour.
 */
export function CtaLabel({ children }: { children: string }) {
  return (
    <>
      <span aria-hidden className="landing-cta-ripple">
        <span />
      </span>
      <span className="landing-cta-title">
        <span data-text={children}>{children}</span>
      </span>
    </>
  );
}
