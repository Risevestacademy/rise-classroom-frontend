import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";

import { SessionCountdown } from "@/components/live-room/SessionCountdown";
import { useRoomTabs } from "@/components/live-room/useRoomTabs";
import { GRACE_MS, localEnd, sessionClock } from "@/lib/live-room";

const end = Date.parse("2026-11-30T09:00:00Z");

afterEach(() => {
  vi.useRealTimers();
});

describe("the session clock", () => {
  it("runs until the scheduled end, then gives five minutes before the room closes", () => {
    expect(sessionClock(end, end - 1_000)).toEqual({ phase: "running", left: 1_000 });
    expect(sessionClock(end, end)).toEqual({ phase: "grace", left: GRACE_MS });
    expect(sessionClock(end, end + 4 * 60_000)).toEqual({ phase: "grace", left: 60_000 });
    expect(sessionClock(end, end + GRACE_MS)).toEqual({ phase: "over", left: 0 });
    expect(sessionClock(NaN, end).phase).toBe("running");
  });

  it("only corrects for a device clock that's clearly wrong", () => {
    const iso = new Date(end).toISOString();
    // A couple of seconds is just the page loading.
    expect(localEnd(iso, end, end + 2_000)).toBe(end);
    // Ten minutes fast: the end moves with the device's clock.
    expect(localEnd(iso, end, end + 600_000)).toBe(end + 600_000);
  });
});

describe("SessionCountdown", () => {
  it("counts down to the room closing and goes urgent for the last minute", () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(end + 60_000);
    render(<SessionCountdown endsAt={end} lingering={false} />);
    expect(screen.getByText("Room closes in")).toBeInTheDocument();
    expect(screen.getByText(/closes for everyone in 5 minutes/)).toBeInTheDocument();

    act(() => {
      vi.setSystemTime(end + 4 * 60_000 + 30_000);
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByText("The room closes in 1 minute.")).toBeInTheDocument();

    act(() => {
      vi.setSystemTime(end + GRACE_MS + 1_000);
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByText("Closing the room…")).toBeInTheDocument();
  });

  it("says when the room is running over", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(end + GRACE_MS + 72_000);
    render(<SessionCountdown endsAt={end} lingering />);
    expect(screen.getByText(/Running over by/)).toHaveTextContent("Running over by 1:12");
  });

  it("shrinks to its ring on a phone, opens on a tap, and opens again for the last minute", () => {
    vi.useFakeTimers();
    vi.setSystemTime(end + 60_000);
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: true,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    render(<SessionCountdown endsAt={end} lingering={false} />);
    const pill = screen.getByRole("button", { name: "Hide time left" });
    expect(pill).toHaveAttribute("aria-expanded", "true");

    act(() => vi.advanceTimersByTime(3_000));
    expect(pill).toHaveAttribute("aria-expanded", "false");
    expect(pill).toHaveAccessibleName("Show time left");

    act(() => pill.click());
    expect(pill).toHaveAttribute("aria-expanded", "true");
    act(() => vi.advanceTimersByTime(3_000));
    expect(pill).toHaveAttribute("aria-expanded", "false");

    act(() => {
      vi.setSystemTime(end + 4 * 60_000 + 30_000);
      vi.advanceTimersByTime(500);
    });
    expect(pill).toHaveAttribute("aria-expanded", "true");
    vi.unstubAllGlobals();
  });

  it("stays open on a wider screen", () => {
    vi.useFakeTimers();
    vi.setSystemTime(end + 60_000);
    render(<SessionCountdown endsAt={end} lingering={false} />);
    act(() => vi.advanceTimersByTime(5_000));
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText("Room closes in")).toBeVisible();
  });
});

describe("useRoomTabs", () => {
  it("lets a second tab see the call and move it over", async () => {
    const takenOver = vi.fn();
    const inCall = renderHook(() => useRoomTabs("s-1", true, takenOver));
    const other = renderHook(() => useRoomTabs("s-1", false, vi.fn()));

    await waitFor(() => expect(other.result.current.elsewhere).toBe(true));
    expect(inCall.result.current.elsewhere).toBe(false);

    act(() => other.result.current.take());
    await waitFor(() => expect(takenOver).toHaveBeenCalled());
    expect(other.result.current.elsewhere).toBe(false);
    inCall.unmount();
    other.unmount();
  });

  it("finds no other tab when the call isn't open anywhere", async () => {
    const alone = renderHook(() => useRoomTabs("s-2", false, vi.fn()));
    expect(alone.result.current.checking).toBe(true);
    await waitFor(() => expect(alone.result.current.checking).toBe(false));
    expect(alone.result.current.elsewhere).toBe(false);
    alone.unmount();
  });
});
