'use client';

/**
 * Next.js's last-resort error boundary — only fires if the ROOT layout
 * itself (fonts/providers) crashes, so `error.tsx` isn't mounted to catch it.
 * Must render its own <html>/<body> since it replaces the whole root layout;
 * kept intentionally plain (no Tailwind/provider dependency) since whatever
 * broke could be upstream of those too.
 */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="vi">
      <body
        style={{
          display: 'flex',
          minHeight: '100vh',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '16px',
          fontFamily: 'system-ui, sans-serif',
          textAlign: 'center',
          padding: '24px',
        }}
      >
        <h1 style={{ fontSize: '20px', fontWeight: 800 }}>Đã có lỗi xảy ra</h1>
        <p style={{ maxWidth: '380px', color: '#666', fontSize: '14px' }}>
          Ứng dụng gặp sự cố nghiêm trọng khi tải. Vui lòng thử lại hoặc tải lại trang.
        </p>
        <button
          onClick={() => reset()}
          style={{
            borderRadius: '10px',
            background: '#4f46e5',
            color: '#fff',
            fontWeight: 700,
            fontSize: '14px',
            padding: '10px 20px',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          Thử lại
        </button>
      </body>
    </html>
  );
}
