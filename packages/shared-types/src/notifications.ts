export interface NotificationItem {
  id: number;
  userId: number;
  type: string;
  title: string;
  body: string | null;
  linkUrl: string | null;
  relatedType: string | null;
  relatedId: number | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationBroadcast {
  id: number;
  createdBy: number;
  title: string;
  body: string | null;
  targetLabel: string;
  recipientCount: number;
  createdAt: string;
  readCount: number;
  unreadCount: number;
}
