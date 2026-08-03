export interface AiConversation {
  id: number;
  userId: number;
  title: string | null;
  contextType: string | null;
  contextId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface AiMessage {
  id: number;
  conversationId: number;
  role: 'user' | 'assistant';
  content: string;
  imageUrl: string | null;
  feedback: 'helpful' | 'not_helpful' | null;
  createdAt: string;
}

/** Whether the current user can use the AI Assistant — teachers always can;
 * students need an active Premium membership. */
export interface AiAccess {
  allowed: boolean;
}
