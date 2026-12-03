import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { ConnectionState } from "livekit-client";

import { RecorderView } from "@/components/live-room/RecorderView";

const egress = vi.hoisted(() => ({
  startRecording: vi.fn(),
  setRoom: vi.fn(),
  onLayoutChanged: vi.fn(),
}));
vi.mock("@livekit/egress-sdk", () => ({ default: egress }));

const room = vi.hoisted(() => ({ connection: "connecting" as string }));
vi.mock("@livekit/components-react", async (original) => ({
  ...(await original<typeof import("@livekit/components-react")>()),
  LiveKitRoom: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  RoomAudioRenderer: () => null,
  useConnectionState: () => room.connection,
  useRoomContext: () => ({}),
  useTracks: () => [],
}));

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  room.connection = ConnectionState.Connecting;
});

describe("the recorder page", () => {
  it("explains itself when it's opened without the recorder's details", () => {
    render(<RecorderView />);
    expect(screen.getByText(/opened by the session recorder/)).toBeInTheDocument();
  });

  it("tells the recorder to start once it's in the room, and only once", () => {
    vi.useFakeTimers();
    const view = render(<RecorderView serverUrl="wss://example.livekit.cloud" token="t" />);
    expect(screen.getByText("Connecting…")).toBeInTheDocument();

    room.connection = ConnectionState.Connected;
    view.rerender(<RecorderView serverUrl="wss://example.livekit.cloud" token="t" />);
    expect(egress.setRoom).toHaveBeenCalled();
    expect(egress.startRecording).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1_500));
    expect(egress.startRecording).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Waiting for people to join…")).toBeInTheDocument();

    // A dropped connection that comes back doesn't start a second recording.
    room.connection = ConnectionState.Reconnecting;
    view.rerender(<RecorderView serverUrl="wss://example.livekit.cloud" token="t" />);
    room.connection = ConnectionState.Connected;
    view.rerender(<RecorderView serverUrl="wss://example.livekit.cloud" token="t" />);
    act(() => vi.advanceTimersByTime(5_000));
    expect(egress.startRecording).toHaveBeenCalledTimes(1);
  });
});
