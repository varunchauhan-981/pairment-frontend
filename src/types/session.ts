export type UserRole = "mentor" | "student";

export interface SessionUser {
  sessionId?: string;
  name: string;
  role: UserRole;
  title?: string;
}

export interface ChatMessage {
  id: string;
  senderName: string;
  senderRole: "mentor" | "student" | "system";
  content: string;
  timestamp: string;
}

export interface Participant {
  socketId: string;
  userName: string;
  role: UserRole;
}