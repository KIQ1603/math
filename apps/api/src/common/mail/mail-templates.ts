const BRAND_NAME = 'SpeedUp';
const BRAND_COLOR = '#4f46e5';

/** Shared HTML shell every outgoing email is wrapped in — kept intentionally
 * simple (table-free, inline styles only) since email clients strip <style>
 * blocks and mangle modern CSS unpredictably. */
function renderShell(preheader: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="vi">
  <body style="margin:0;padding:0;background-color:#f4f4f7;font-family:'Segoe UI',Helvetica,Arial,sans-serif;">
    <span style="display:none;font-size:1px;color:#f4f4f7;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${preheader}</span>
    <div style="max-width:520px;margin:0 auto;padding:32px 16px;">
      <div style="text-align:center;margin-bottom:24px;">
        <span style="font-size:20px;font-weight:800;color:${BRAND_COLOR};">${BRAND_NAME}</span>
        <div style="font-size:12px;color:#6b7280;margin-top:2px;">Hệ thống toán học số</div>
      </div>
      <div style="background:#ffffff;border-radius:16px;padding:32px;box-shadow:0 1px 3px rgba(0,0,0,0.08);">
        ${bodyHtml}
      </div>
      <p style="text-align:center;font-size:12px;color:#9ca3af;margin-top:24px;">
        Đây là email tự động từ ${BRAND_NAME}, vui lòng không trả lời email này.
      </p>
    </div>
  </body>
</html>`;
}

const OTP_PURPOSE_COPY: Record<string, { subject: string; heading: string; body: string }> = {
  email_verification: {
    subject: 'Mã xác thực email của bạn',
    heading: 'Xác thực địa chỉ email',
    body: 'Nhập mã bên dưới để xác thực email cho tài khoản SpeedUp của bạn.',
  },
  password_reset: {
    subject: 'Mã đặt lại mật khẩu',
    heading: 'Đặt lại mật khẩu',
    body: 'Nhập mã bên dưới để đặt lại mật khẩu. Nếu bạn không yêu cầu việc này, hãy bỏ qua email này.',
  },
};

export function otpEmail(purpose: 'email_verification' | 'password_reset', code: string) {
  const copy = OTP_PURPOSE_COPY[purpose];
  const html = renderShell(
    `Mã của bạn là ${code}`,
    `
      <h1 style="font-size:18px;color:#111827;margin:0 0 12px;">${copy.heading}</h1>
      <p style="font-size:14px;color:#4b5563;line-height:1.6;margin:0 0 24px;">${copy.body}</p>
      <div style="text-align:center;background:#f4f4f7;border-radius:12px;padding:20px;margin-bottom:16px;">
        <span style="font-size:32px;font-weight:800;letter-spacing:8px;color:${BRAND_COLOR};">${code}</span>
      </div>
      <p style="font-size:13px;color:#9ca3af;margin:0;">Mã có hiệu lực trong 10 phút.</p>
    `,
  );
  return { subject: copy.subject, html };
}

export function tempPasswordEmail(email: string, tempPassword: string) {
  const html = renderShell(
    'Tài khoản SpeedUp của bạn đã được tạo',
    `
      <h1 style="font-size:18px;color:#111827;margin:0 0 12px;">Tài khoản của bạn đã sẵn sàng</h1>
      <p style="font-size:14px;color:#4b5563;line-height:1.6;margin:0 0 20px;">
        Quản trị viên đã tạo một tài khoản SpeedUp cho bạn với địa chỉ email <b>${email}</b>.
        Đây là mật khẩu tạm thời — hãy đăng nhập và đổi mật khẩu ngay sau đó.
      </p>
      <div style="text-align:center;background:#f4f4f7;border-radius:12px;padding:20px;margin-bottom:16px;">
        <span style="font-size:20px;font-weight:800;letter-spacing:2px;color:${BRAND_COLOR};font-family:monospace;">${tempPassword}</span>
      </div>
    `,
  );
  return { subject: 'Tài khoản SpeedUp của bạn đã được tạo', html };
}

export function welcomeGoogleEmail(email: string) {
  const html = renderShell(
    'Tài khoản SpeedUp của bạn đã sẵn sàng',
    `
      <h1 style="font-size:18px;color:#111827;margin:0 0 12px;">Chào mừng bạn đến với SpeedUp 🎉</h1>
      <p style="font-size:14px;color:#4b5563;line-height:1.6;margin:0 0 20px;">
        Bạn vừa tạo tài khoản SpeedUp bằng Google với địa chỉ <b>${email}</b>.
        Lần sau chỉ cần bấm "Đăng nhập bằng Google" là vào lại ngay, không cần nhớ mật khẩu.
      </p>
    `,
  );
  return { subject: 'Chào mừng bạn đến với SpeedUp!', html };
}

export function notificationEmail(title: string, body: string | undefined, linkUrl: string | undefined) {
  const html = renderShell(
    title,
    `
      <h1 style="font-size:18px;color:#111827;margin:0 0 12px;">${title}</h1>
      ${body ? `<p style="font-size:14px;color:#4b5563;line-height:1.6;margin:0 0 20px;">${body}</p>` : ''}
      ${
        linkUrl
          ? `<a href="${linkUrl}" style="display:inline-block;background:${BRAND_COLOR};color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;padding:10px 20px;border-radius:10px;">Xem chi tiết</a>`
          : ''
      }
    `,
  );
  return { subject: title, html };
}
