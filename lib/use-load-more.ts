import * as React from "react";

/**
 * Ref for a marker at the end of a scrolling list: once it's within reach of
 * the bottom, the next page loads.
 */
export function useLoadMore({
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
}: {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => unknown;
}) {
  const [marker, setMarker] = React.useState<HTMLElement | null>(null);

  React.useEffect(() => {
    if (!marker || !hasNextPage || isFetchingNextPage) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) fetchNextPage();
      },
      { root: marker.parentElement, rootMargin: "0px 0px 120px 0px" },
    );
    observer.observe(marker);
    return () => observer.disconnect();
  }, [marker, hasNextPage, isFetchingNextPage, fetchNextPage]);

  return setMarker;
}
