"use client";

import * as React from "react";
import EgressHelper from "@livekit/egress-sdk";
import {
  isTrackReference,
  LiveKitRoom,
  RoomAudioRenderer,
  useConnectionState,
  useRoomContext,
  useTracks,
} from "@livekit/components-react";
import { ConnectionState, Track } from "livekit-client";

import { Logo } from "@/assets/logo";
import { ROLE_ATTRIBUTE } from "@/lib/live-room";
import { Gallery, Spinner } from "./RoomStage";

/** Long enough for the people already in the call to show before the first frame. */
const START_DELAY_MS = 1_500;

const nothing = () => {};

/**
 * What a session's recording looks like. LiveKit's recorder opens this page
 * with the room's address and its own token, joins as a hidden participant
 * and records the page, so the video matches the call: everyone's tile, or a
 * shared screen with people beside it.
 */
export function RecorderView({ serverUrl, token }: { serverUrl?: string; token?: string }) {
  if (!serverUrl || !token) {
    return (
      <main className="flex h-dvh flex-col items-center justify-center gap-4 bg-room-canvas p-6 text-center font-work">
        <Logo variant="white" size="sm" />
        <p className="max-w-[400px] text-sm text-room-text-muted">
          This page is opened by the session recorder. It needs the room&apos;s address and a recorder token.
        </p>
      </main>
    );
  }

  return (
    <LiveKitRoom
      serverUrl={serverUrl}
      token={token}
      connect
      audio={false}
      video={false}
      // The recorder wants everyone at full quality, whatever size their tile is.
      options={{ adaptiveStream: false, dynacast: false }}
      className="flex h-dvh flex-col bg-room-canvas font-work"
    >
      <RecorderStage />
    </LiveKitRoom>
  );
}

function RecorderStage() {
  const room = useRoomContext();
  const connection = useConnectionState();
  const started = React.useRef(false);

  // Tell the recorder when to start. It stops on its own once the room closes.
  React.useEffect(() => {
    if (connection !== ConnectionState.Connected) return;
    EgressHelper.onLayoutChanged(nothing);
    EgressHelper.setRoom(room);
    if (started.current) return;
    const timer = setTimeout(() => {
      started.current = true;
      EgressHelper.startRecording();
    }, START_DELAY_MS);
    return () => clearTimeout(timer);
  }, [connection, room]);

  // The recorder is the local participant here; it's hidden from everyone else.
  const cameras = useTracks([{ source: Track.Source.Camera, withPlaceholder: true }], { onlySubscribed: false }).filter(
    (ref) => !ref.participant.isLocal,
  );
  const screen = useTracks([Track.Source.ScreenShare])
    .filter(isTrackReference)
    .find((ref) => !ref.participant.isLocal);
  const host = cameras.find((ref) => ref.participant.attributes[ROLE_ATTRIBUTE] === "host")?.participant;
  const connected = connection === ConnectionState.Connected || connection === ConnectionState.Reconnecting;

  return (
    <>
      <RoomAudioRenderer />
      <header className="flex shrink-0 items-center px-8 pt-6 pb-4">
        <Logo variant="white" size="sm" />
      </header>
      <div className="flex min-h-0 flex-1 flex-col px-8 pb-8">
        {connected && (cameras.length > 0 || screen) ? (
          <Gallery tiles={cameras} screen={screen} featured={host?.identity} onOthers={nothing} onStopShare={nothing} />
        ) : (
          <div role="status" className="flex flex-1 flex-col items-center justify-center gap-4 text-room-text">
            {connected ? (
              <p className="text-base">Waiting for people to join…</p>
            ) : (
              <>
                <Spinner className="size-8 text-room-active" />
                <p className="text-base">Connecting…</p>
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}
