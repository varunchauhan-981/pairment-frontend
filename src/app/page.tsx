"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Code2, Video, MessageSquare, Users, ArrowRight } from "lucide-react";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:4000";

export default function HomePage() {
  const router = useRouter();
  const [mode, setMode] = useState<"create" | "join">("create");
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim() || !title.trim()) {
      setError("Please enter your name and session topic.");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(`${BACKEND_URL}/api/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          mentorName: name.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create session");

      sessionStorage.setItem(
        "pairment_user",
        JSON.stringify({
          sessionId: data.session.id,
          name: name.trim(),
          role: "mentor",
          title: data.session.title,
        })
      );
      router.push(`/room/${data.session.room_code}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleJoinSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim() || !roomCode.trim()) {
      setError("Please enter your name and room code.");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(`${BACKEND_URL}/api/sessions/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomCode: roomCode.trim().toUpperCase(),
          userName: name.trim(),
          role: "student",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not join session");

      sessionStorage.setItem(
        "pairment_user",
        JSON.stringify({
          sessionId: data.session.id,
          name: name.trim(),
          role: "student",
          title: data.session.title,
        })
      );
      router.push(`/room/${data.session.room_code}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between">
      {/* Top Navbar */}
      <header className="border-b border-slate-800/80 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Code2 className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight">PairMent</span>
          </div>
          <span className="text-xs text-slate-400 bg-slate-900 border border-slate-800 px-3 py-1 rounded-full">
            1-on-1 Live Mentorship Workspace
          </span>
        </div>
      </header>

      {/* Main Content */}
      <section className="max-w-6xl mx-auto w-full px-6 py-12 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        {/* Left Pitch */}
        <div className="space-y-6">
          <h1 className="text-4xl sm:text-5xl font-bold leading-tight tracking-tight">
            Code, talk, and debug <span className="text-emerald-400">1-on-1 in real time.</span>
          </h1>
          <p className="text-slate-400 text-base leading-relaxed">
            Private mentorship rooms built for focused pair programming—combining a shared VS Code editor, low-latency WebRTC video calls, and instant session chat.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center gap-3">
              <Code2 className="h-5 w-5 text-emerald-400 shrink-0" />
              <span className="text-xs font-medium text-slate-300">Shared Monaco Editor</span>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center gap-3">
              <Video className="h-5 w-5 text-blue-400 shrink-0" />
              <span className="text-xs font-medium text-slate-300">1-on-1 WebRTC Video</span>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center gap-3">
              <MessageSquare className="h-5 w-5 text-purple-400 shrink-0" />
              <span className="text-xs font-medium text-slate-300">Real-Time Room Chat</span>
            </div>
          </div>
        </div>

        {/* Right Card: Create or Join */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 sm:p-8 shadow-xl space-y-6">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode("create");
                setError("");
              }}
              className={`py-2.5 text-sm font-medium rounded-lg transition ${
                mode === "create"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Start as Mentor
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("join");
                setError("");
              }}
              className={`py-2.5 text-sm font-medium rounded-lg transition ${
                mode === "join"
                  ? "bg-blue-600 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Join as Student
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
              {error}
            </div>
          )}

          {mode === "create" ? (
            <form onSubmit={handleCreateSession} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Mentor Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Varun Singh"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Session Topic
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. React Hooks & API Debugging"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 font-medium text-sm flex items-center justify-center gap-2 transition"
              >
                {loading ? "Creating Room..." : "Create Private Session"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleJoinSession} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Student Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Session Room Code
                </label>
                <input
                  type="text"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  placeholder="e.g. A4F91C"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-sm uppercase tracking-widest focus:outline-none focus:border-blue-500"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 font-medium text-sm flex items-center justify-center gap-2 transition"
              >
                <Users className="h-4 w-4" />
                {loading ? "Joining Room..." : "Join Session Room"}
              </button>
            </form>
          )}
        </div>
      </section>

      <footer className="border-t border-slate-900 py-4 text-center text-xs text-slate-500">
        PairMent • Built with Next.js, Express, Socket.io, WebRTC & Supabase
      </footer>
    </main>
  );
}