import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as React from "react";

import { useRecordingStart, useRecordingTime } from "@/components/live-room/RoomStage";
import { envelope, mockApi, reply } from "@/test/utils";

vi.mock("@livekit/components-react", async (original) => ({
  ...(await original<typeof import("@livekit/components-react")>()),
  useIsRecording: () => true,
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function renderTimer(clockSkew = 0) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useRecordingTime(useRecordingStart("s-1", clockSkew)), { wrapper });
}

const recording = (startedAt: number, status = "RECORDING") =>
  envelope({ id: "r-1", status, durationSeconds: null, startedAt: new Date(startedAt).toISOString() });

describe("the recording timer", () => {
  it("counts from when the backend started recording, so someone joining late sees the real time", async () => {
    mockApi({ "GET /live-sessions/s-1/recording": recording(Date.now() - 57 * 60_000) });
    const { result } = renderTimer();
    await waitFor(() => expect(result.current).toBeGreaterThan(56 * 60_000));
    expect(result.current).toBeLessThan(58 * 60_000);
  });

  it("moves the backend's start onto a device whose clock is wrong", async () => {
    // The server is ten minutes ahead, so its start is ten minutes early here.
    mockApi({ "GET /live-sessions/s-1/recording": recording(Date.now() + 10 * 60_000 - 5 * 60_000) });
    const { result } = renderTimer(10 * 60_000);
    await waitFor(() => expect(result.current).toBeGreaterThan(4 * 60_000));
    expect(result.current).toBeLessThan(6 * 60_000);
  });

  it("counts from when this tab saw it start when the backend has nothing", async () => {
    const api = mockApi({ "GET /live-sessions/s-1/recording": reply(404, { message: "Recording not found" }) });
    const { result } = renderTimer();
    await waitFor(() => expect(api.urls("GET /live-sessions/s-1/recording")).toHaveLength(1));
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(result.current).toBeLessThan(2_000);
  });

  it("ignores an earlier recording that isn't running", async () => {
    mockApi({ "GET /live-sessions/s-1/recording": recording(Date.now() - 30 * 60_000, "FAILED") });
    const { result } = renderTimer();
    await waitFor(() => expect(result.current).not.toBeNull());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(result.current).toBeLessThan(2_000);
  });
});
