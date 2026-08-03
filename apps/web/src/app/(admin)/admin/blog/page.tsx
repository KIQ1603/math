'use client';

import type { BlogPost, BlogPostStatus } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PenLine, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { AdminBadge, AdminButton, AdminCard, AdminInput, AdminSelect, AdminTextarea } from '@/components/shared/admin-ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { apiClient } from '@/lib/api-client';

const dialogCls =
  'max-w-2xl border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-[#1e293b] dark:text-slate-100 max-h-[85vh] overflow-y-auto';

function ArticleDialog({
  post,
  onClose,
}: {
  post: BlogPost | { isNew: true } | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const isNew = post !== null && 'isNew' in post;
  const [title, setTitle] = useState(post && !isNew ? post.title : '');
  const [coverImageUrl, setCoverImageUrl] = useState(post && !isNew ? (post.coverImageUrl ?? '') : '');
  const [content, setContent] = useState(post && !isNew ? post.content : '');
  const [status, setStatus] = useState<BlogPostStatus>(post && !isNew ? post.status : 'draft');

  const save = useMutation({
    mutationFn: () => {
      const payload = { title, coverImageUrl: coverImageUrl || undefined, content, status };
      return isNew || !post
        ? apiClient.post('/admin/blog-posts', payload)
        : apiClient.patch(`/admin/blog-posts/${post.id}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'blog-posts'] });
      onClose();
    },
  });

  const remove = useMutation({
    mutationFn: () => apiClient.delete(`/admin/blog-posts/${(post as BlogPost).id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'blog-posts'] });
      onClose();
    },
  });

  return (
    <Dialog open={post !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={dialogCls}>
        <DialogHeader>
          <DialogTitle>{isNew ? 'Viết bài mới' : 'Chỉnh sửa bài viết'}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Tiêu đề bài viết</label>
            <AdminInput value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Ảnh bìa (URL)</label>
            <AdminInput value={coverImageUrl} onChange={(e) => setCoverImageUrl(e.target.value)} placeholder="https://..." />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Nội dung</label>
            <AdminTextarea rows={6} value={content} onChange={(e) => setContent(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Trạng thái</label>
            <AdminSelect value={status} onChange={(e) => setStatus(e.target.value as BlogPostStatus)}>
              <option value="draft">Bản nháp</option>
              <option value="published">Xuất bản</option>
            </AdminSelect>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
            <p className="mb-1 text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
              Chia sẻ mạng xã hội (chuẩn bị cho tích hợp sau này)
            </p>
            <p className="text-xs text-slate-400">
              Trường <code className="font-mono">social_share_status</code> (JSON) — chưa có logic thật, chỉ lưu trạng thái để dùng khi tích hợp Facebook/Zalo share sau này.
            </p>
          </div>
          <div className="flex items-center justify-between">
            {!isNew && post && (
              <button onClick={() => confirm('Xóa bài viết này?') && remove.mutate()} className="flex items-center gap-1.5 text-sm font-bold text-red-500">
                <Trash2 className="h-4 w-4" /> Xóa bài viết
              </button>
            )}
            <AdminButton className="ml-auto" onClick={() => save.mutate()} disabled={!title.trim() || !content.trim() || save.isPending}>
              Lưu bài viết
            </AdminButton>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminBlogPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState<BlogPost | { isNew: true } | null>(null);

  const posts = useQuery({ queryKey: ['admin', 'blog-posts'], queryFn: () => apiClient.get<BlogPost[]>('/admin/blog-posts') });

  const filtered = (posts.data ?? []).filter((p) => {
    if (search && !p.title.toLowerCase().includes(search.toLowerCase())) return false;
    if (status !== 'all' && p.status !== status) return false;
    return true;
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800 dark:text-white">Quản lý Bài viết Blog</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Đăng tải bài viết, hướng dẫn học tập chia sẻ tới học sinh, giáo viên.
          </p>
        </div>
        <AdminButton onClick={() => setEditing({ isNew: true })}>
          <PenLine className="h-4 w-4" /> Viết bài mới
        </AdminButton>
      </div>

      <AdminCard className="flex flex-col gap-3 p-3 lg:flex-row lg:items-center">
        <AdminInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm tiêu đề bài viết..." className="flex-1" />
        <AdminSelect value={status} onChange={(e) => setStatus(e.target.value)} className="lg:w-56">
          <option value="all">Mọi trạng thái</option>
          <option value="published">Đã xuất bản</option>
          <option value="draft">Bản nháp</option>
        </AdminSelect>
      </AdminCard>

      <AdminCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-400 dark:border-slate-700">
                <th className="p-4 font-bold">Tiêu đề</th>
                <th className="p-4 text-center font-bold">Lượt xem</th>
                <th className="p-4 text-center font-bold">Trạng thái</th>
                <th className="p-4 font-bold">Ngày đăng</th>
                <th className="p-4 text-right font-bold">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td className="p-4 font-bold text-slate-800 dark:text-white">{p.title}</td>
                  <td className="p-4 text-center font-mono text-slate-600 dark:text-slate-300">{p.viewCount.toLocaleString('vi-VN')}</td>
                  <td className="p-4 text-center">
                    <AdminBadge variant={p.status === 'published' ? 'success' : 'muted'}>{p.status === 'published' ? 'Xuất bản' : 'Bản nháp'}</AdminBadge>
                  </td>
                  <td className="p-4 font-mono text-xs text-slate-500 dark:text-slate-400">{p.publishedAt ? new Date(p.publishedAt).toLocaleDateString('vi-VN') : '—'}</td>
                  <td className="p-4 text-right">
                    <button onClick={() => setEditing(p)} className="text-xs font-bold text-indigo-600 dark:text-indigo-400">Sửa</button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-sm text-slate-400">Chưa có bài viết phù hợp.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </AdminCard>

      <ArticleDialog post={editing} onClose={() => setEditing(null)} />
    </div>
  );
}
