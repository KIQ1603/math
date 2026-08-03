export type BlogPostStatus = 'draft' | 'published';

export interface BlogPost {
  id: number;
  createdBy: number;
  title: string;
  coverImageUrl: string | null;
  content: string;
  status: BlogPostStatus;
  viewCount: number;
  socialShareStatus: Record<string, unknown> | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
