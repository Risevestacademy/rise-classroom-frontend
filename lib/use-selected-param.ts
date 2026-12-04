"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";

/* The id of the row whose details panel is open, kept in `?<key>=` so a
   search result or a shared link can open it. The URL changes in place,
   without a server render or a new history entry. A new value in the URL,
   e.g. from picking another search result on the same page, opens that row. */
export function useSelectedParam(key: string) {
  const fromUrl = useSearchParams().get(key);
  const [selected, setSelectedState] = React.useState(fromUrl);
  const [synced, setSynced] = React.useState(fromUrl);
  if (fromUrl !== synced) {
    setSynced(fromUrl);
    setSelectedState(fromUrl);
  }

  const setSelected = React.useCallback(
    (id: string | null) => {
      setSelectedState(id);
      const params = new URLSearchParams(window.location.search);
      if (id) params.set(key, id);
      else params.delete(key);
      const query = params.toString();
      window.history.replaceState(
        null,
        "",
        query ? `?${query}` : window.location.pathname,
      );
    },
    [key],
  );

  return [selected, setSelected] as const;
}
