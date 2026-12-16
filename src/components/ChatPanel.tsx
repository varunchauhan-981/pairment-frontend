"use client";

import React, { useEffect, useRef, useState } from "react";
import { Send, MessageSquare } from "lucide-react";
import { ChatMessage } from "@/types/session";

interface ChatPanelProps {
  messages: ChatMessage[];
  currentUserName: string;
  onSendMessage: (content: string) => void;
}

export default function ChatPanel({
  messages,
  currentUserName,
  onSendMessage,
}: ChatPanelProps) {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onSendMessage(input.trim());
    setInput("");
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "";
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-2.5 bg-slate-800/70 border-b border-slate-800 flex items-center gap-2">
        <MessageSquare className="h-4 w-4 text-purple-400" />
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
          Session Chat
        </span>
      </div>

      {/* Message List */}
      <div className="flex-1 p-3 space-y-2.5 overflow-y-auto text-sm">
        {messages.length === 0 ? (
          <p className="text-xs text-slate-500 text-center mt-6">
            No messages yet. Say hello to start collaborating!
          </p>
        ) : (
          messages.map((msg) => {
            if (msg.senderRole === "system") {
              return (
                <div
                  key={msg.id}
                  className="text-center text-[11px] text-slate-400 bg-slate-950/70 border border-slate-800/80 rounded-lg py-1 px-2.5"
                >
                  {msg.content}
                </div>
              );
            }

            const isMe = msg.senderName === currentUserName;

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
              >
                <div className="flex items-center gap-1.5 mb-0.5 px-1">
                  <span className="text-[11px] font-medium text-slate-300">
                    {isMe ? "You" : msg.senderName}
                  </span>
                  <span className="text-[10px] uppercase px-1.5 py-0.2 rounded bg-slate-800 text-slate-400">
                    {msg.senderRole}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {formatTime(msg.timestamp)}
                  </span>
                </div>
                <div
                  className={`max-w-[85%] px-3 py-2 rounded-xl text-xs leading-relaxed break-words ${
                    isMe
                      ? "bg-emerald-600 text-white rounded-br-none"
                      : "bg-slate-800 text-slate-100 rounded-bl-none"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className="p-2.5 border-t border-slate-800 bg-slate-950/60 flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message or paste a link..."
          className="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
        />
        <button
          type="submit"
          className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition flex items-center justify-center"
          title="Send message"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}