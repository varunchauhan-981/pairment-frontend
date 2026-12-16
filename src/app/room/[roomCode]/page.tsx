"use client";

import React, { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Editor from "@monaco-editor/react";
import { io, Socket } from "socket.io-client";
import { Code2, Copy, Check, LogOut, Power } from "lucide-react";
import ChatPanel from "@/components/ChatPanel";
import VideoCallPanel from "@/components/VideoCallPanel";
import { ChatMessage, Participant, SessionUser } from "@/types/session";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:4000";

const LANGUAGES = [
  { label: "JavaScript", value: "javascript" },
  { label: "TypeScript", value: "typescript" },
  { label: "Python", value: "python" },
  { label: "Java", value: "java" },
  { label: "C++", value: "cpp" },
  { label: "HTML", value: "html" },
  { label: "CSS", value: "css" },
];

export default function MentorshipRoomPage() {
  const params = useParams<{ roomCode: string }>();
  const router = useRouter();
  const roomCode = (params.roomCode || "").toUpperCase();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [code, setCode] = useState("// Loading workspace...\n");
  const [language, setLanguage] = useState("javascript");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [copied, setCopied] = useState(false);

  const throttleTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isRemoteChangeRef = useRef(false);

  // Load user info from sessionStorage
  useEffect(() => {
    const raw = sessionStorage.getItem("pairment_user");
    if (!raw) {
      router.push("/");
      return;
    }
    setUser(JSON.parse(raw));
  }, [router]);

  // Connect Socket.io and bind room listeners
  useEffect(() => {
    if (!user || !roomCode) return;

    const s = io(BACKEND_URL, {
      transports: ["websocket", "polling"],
    });
    setSocket(s);

    s.on("connect", () => {
      s.emit("room:join", {
        roomCode,
        userName: user.name,
        role: user.role,
        sessionId: user.sessionId,
      });
    });

    s.on(
      "room:sync-state",
      (state: {
        code: string;
        language: string;
        messages: ChatMessage[];
        participants: Participant[];
      }) => {
        isRemoteChangeRef.current = true;
        setCode(state.code);
        setLanguage(state.language);
        setMessages(state.messages);
        setParticipants(state.participants);
      }
    );

    s.on("room:user-joined", (participant: Participant) => {
      setParticipants((prev) => {
        const filtered = prev.filter((p) => p.socketId !== participant.socketId);
        return [...filtered, participant];
      });
    });

    s.on("room:user-left", ({ socketId }: { socketId: string }) => {
      setParticipants((prev) => prev.filter((p) => p.socketId !== socketId));
    });

    s.on("code:update", ({ code: incomingCode }: { code: string }) => {
      isRemoteChangeRef.current = true;
      setCode(incomingCode);
    });

    s.on("code:language-change", ({ language: nextLang }: { language: string }) => {
      setLanguage(nextLang);
    });

    s.on("chat:message", (msg: ChatMessage) => {
      setMessages((prev) => [...prev, msg]);
    });

    s.on("session:ended", () => {
      alert("The mentor has ended this session.");
      sessionStorage.removeItem("pairment_user");
      router.push("/");
    });

    return () => {
      if (throttleTimerRef.current) clearTimeout(throttleTimerRef.current);
      s.disconnect();
    };
  }, [user, roomCode, router]);

  // Throttled code change emitter (last-write-wins)
  const handleCodeChange = (value: string | undefined) => {
    const nextCode = value ?? "";
    setCode(nextCode);

    if (isRemoteChangeRef.current) {
      isRemoteChangeRef.current = false;
      return;
    }

    if (!socket) return;
    if (throttleTimerRef.current) clearTimeout(throttleTimerRef.current);

    throttleTimerRef.current = setTimeout(() => {
      socket.emit("code:update", { roomCode, code: nextCode });
    }, 120);
  };

  const handleLanguageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextLang = e.target.value;
    setLanguage(nextLang);
    socket?.emit("code:language-change", { roomCode, language: nextLang });
  };

  const handleSendMessage = (content: string) => {
    if (!socket || !user) return;
    socket.emit("chat:message", {
      roomCode,
      senderName: user.name,
      senderRole: user.role,
      content,
    });
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLeaveRoom = () => {
    sessionStorage.removeItem("pairment_user");
    router.push("/");
  };

  const handleEndSession = async () => {
    try {
      await fetch(`${BACKEND_URL}/api/sessions/${roomCode}/end`, {
        method: "POST",
      });
    } catch (err) {
      console.error("Failed to end session:", err);
    }
    sessionStorage.removeItem("pairment_user");
    router.push("/");
  };

  if (!user) return null;

  const remotePeer = participants.find((p) => p.socketId !== socket?.id) || null;

  return (
    <div className="h-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      {/* Top Workspace Bar */}
      <header className="h-14 px-4 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-emerald-400 font-bold">
            <Code2 className="h-5 w-5" />
            <span>PairMent</span>
          </div>
          <span className="text-slate-700">|</span>
          <h1 className="text-sm font-medium text-slate-200 truncate max-w-[200px] sm:max-w-xs">
            {user.title || "Mentorship Session"}
          </h1>
          <button
            type="button"
            onClick={handleCopyCode}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-mono text-emerald-400 transition"
            title="Copy room code to invite student"
          >
            <span>Room: {roomCode}</span>
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden sm:inline-block text-xs px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 capitalize">
            {user.name} ({user.role})
          </span>

          {user.role === "mentor" ? (
            <button
              type="button"
              onClick={handleEndSession}
              className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-medium flex items-center gap-1.5 transition"
            >
              <Power className="h-3.5 w-3.5" />
              End Session
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLeaveRoom}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              Leave
            </button>
          )}
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 overflow-hidden">
        {/* Left: Shared Monaco Editor */}
        <section className="lg:col-span-8 flex flex-col rounded-xl border border-slate-800 bg-slate-900 overflow-hidden">
          <div className="px-4 py-2 bg-slate-800/70 border-b border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Shared Live Editor
            </span>
            <select
              value={language}
              onChange={handleLanguageChange}
              className="px-2.5 py-1 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.value} value={lang.value}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 min-h-[300px]">
            <Editor
              height="100%"
              language={language}
              theme="vs-dark"
              value={code}
              onChange={handleCodeChange}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                wordWrap: "on",
                automaticLayout: true,
                scrollBeyondLastLine: false,
              }}
            />
          </div>
        </section>

        {/* Right: Video Call + Session Chat */}
        <aside className="lg:col-span-4 flex flex-col gap-3 overflow-hidden">
          <VideoCallPanel
            socket={socket}
            roomCode={roomCode}
            userName={user.name}
            peerName={remotePeer ? remotePeer.userName : null}
          />
          <div className="flex-1 min-h-[220px] overflow-hidden">
            <ChatPanel
              messages={messages}
              currentUserName={user.name}
              onSendMessage={handleSendMessage}
            />
          </div>
        </aside>
      </main>
    </div>
  );
}