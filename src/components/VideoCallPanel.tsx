"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Socket } from "socket.io-client";
import { Video, VideoOff, Mic, MicOff, PhoneCall } from "lucide-react";

interface VideoCallPanelProps {
  socket: Socket | null;
  roomCode: string;
  userName: string;
  peerName: string | null;
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

export default function VideoCallPanel({
  socket,
  roomCode,
  userName,
  peerName,
}: VideoCallPanelProps) {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [remoteConnected, setRemoteConnected] = useState(false);

  const cleanupPeer = useCallback(() => {
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    setRemoteConnected(false);
  }, []);

  const createPeerConnection = useCallback(() => {
    if (!socket) return null;
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
    }

    const pc = new RTCPeerConnection(ICE_SERVERS);

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        if (localStreamRef.current) {
          pc.addTrack(track, localStreamRef.current);
        }
      });
    }

    pc.ontrack = (event) => {
      const [remoteStream] = event.streams;
      if (remoteVideoRef.current && remoteStream) {
        remoteVideoRef.current.srcObject = remoteStream;
        setRemoteConnected(true);
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit("webrtc:signal", {
          roomCode,
          signal: { type: "ice-candidate", candidate: event.candidate },
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (
        pc.connectionState === "disconnected" ||
        pc.connectionState === "failed" ||
        pc.connectionState === "closed"
      ) {
        setRemoteConnected(false);
      }
    };

    peerConnectionRef.current = pc;
    return pc;
  }, [socket, roomCode]);

  const startCallOffer = useCallback(async () => {
    if (!socket) return;
    const pc = createPeerConnection();
    if (!pc) return;

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socket.emit("webrtc:signal", {
      roomCode,
      signal: { type: "offer", sdp: offer },
    });
  }, [socket, roomCode, createPeerConnection]);

  // Initialize local camera and microphone
  useEffect(() => {
    let active = true;

    async function initMedia() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      } catch {
        setMediaError("Camera/Mic permission blocked or unavailable.");
      }
    }

    initMedia();

    return () => {
      active = false;
      cleanupPeer();
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
    };
  }, [cleanupPeer]);

  // Listen for WebRTC signaling and room participant events
  useEffect(() => {
    if (!socket) return;

    const handleUserJoined = async () => {
      await startCallOffer();
    };

    const handleUserLeft = () => {
      cleanupPeer();
    };

    const handleSignal = async ({
      signal,
    }: {
      from: string;
      signal: {
        type: "offer" | "answer" | "ice-candidate";
        sdp?: RTCSessionDescriptionInit;
        candidate?: RTCIceCandidateInit;
      };
    }) => {
      try {
        if (signal.type === "offer" && signal.sdp) {
          const pc = createPeerConnection();
          if (!pc) return;
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit("webrtc:signal", {
            roomCode,
            signal: { type: "answer", sdp: answer },
          });
        } else if (signal.type === "answer" && signal.sdp && peerConnectionRef.current) {
          await peerConnectionRef.current.setRemoteDescription(
            new RTCSessionDescription(signal.sdp)
          );
        } else if (
          signal.type === "ice-candidate" &&
          signal.candidate &&
          peerConnectionRef.current
        ) {
          await peerConnectionRef.current.addIceCandidate(
            new RTCIceCandidate(signal.candidate)
          );
        }
      } catch (err) {
        console.error("WebRTC signaling error:", err);
      }
    };

    socket.on("room:user-joined", handleUserJoined);
    socket.on("room:user-left", handleUserLeft);
    socket.on("webrtc:signal", handleSignal);

    return () => {
      socket.off("room:user-joined", handleUserJoined);
      socket.off("room:user-left", handleUserLeft);
      socket.off("webrtc:signal", handleSignal);
    };
  }, [socket, roomCode, startCallOffer, createPeerConnection, cleanupPeer]);

  const toggleMic = () => {
    if (!localStreamRef.current) return;
    localStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = !micOn;
    });
    setMicOn((prev) => !prev);
  };

  const toggleCam = () => {
    if (!localStreamRef.current) return;
    localStreamRef.current.getVideoTracks().forEach((track) => {
      track.enabled = !camOn;
    });
    setCamOn((prev) => !prev);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
          <Video className="h-3.5 w-3.5 text-blue-400" />
          1-on-1 Video Call
        </span>
        {peerName && !remoteConnected && (
          <button
            type="button"
            onClick={startCallOffer}
            className="text-[11px] px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1"
          >
            <PhoneCall className="h-3 w-3" />
            Reconnect Video
          </button>
        )}
      </div>

      {mediaError && (
        <p className="text-[11px] text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5">
          {mediaError}
        </p>
      )}

      {/* Dual Video Tiles */}
      <div className="grid grid-cols-2 gap-2.5">
        {/* Local Video */}
        <div className="relative aspect-video bg-slate-950 rounded-lg overflow-hidden border border-slate-800">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover scale-x-[-1]"
          />
          <span className="absolute bottom-1.5 left-1.5 text-[10px] bg-slate-950/80 text-slate-200 px-2 py-0.5 rounded">
            {userName} (You)
          </span>
        </div>

        {/* Remote Peer Video */}
        <div className="relative aspect-video bg-slate-950 rounded-lg overflow-hidden border border-slate-800 flex items-center justify-center">
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className={`w-full h-full object-cover ${remoteConnected ? "block" : "hidden"}`}
          />
          {!remoteConnected && (
            <span className="text-[11px] text-slate-500 px-2 text-center">
              {peerName ? `Connecting to ${peerName}...` : "Waiting for participant..."}
            </span>
          )}
          {peerName && (
            <span className="absolute bottom-1.5 left-1.5 text-[10px] bg-slate-950/80 text-slate-200 px-2 py-0.5 rounded">
              {peerName}
            </span>
          )}
        </div>
      </div>

      {/* Media Controls */}
      <div className="flex items-center justify-center gap-3 pt-0.5">
        <button
          type="button"
          onClick={toggleMic}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
            micOn
              ? "bg-slate-800 hover:bg-slate-700 text-slate-200"
              : "bg-red-600/90 hover:bg-red-600 text-white"
          }`}
        >
          {micOn ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
          {micOn ? "Mic On" : "Muted"}
        </button>

        <button
          type="button"
          onClick={toggleCam}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
            camOn
              ? "bg-slate-800 hover:bg-slate-700 text-slate-200"
              : "bg-red-600/90 hover:bg-red-600 text-white"
          }`}
        >
          {camOn ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5" />}
          {camOn ? "Cam On" : "Cam Off"}
        </button>
      </div>
    </div>
  );
}