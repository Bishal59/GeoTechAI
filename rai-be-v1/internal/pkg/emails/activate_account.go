package emails

var ActivateEmail = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Verify Your {{COMPANY_NAME}} Account</title>
</head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Oxygen,Ubuntu,Cantarell,sans-serif;background-color:#f4f4f4;line-height:1.6;">
  <div style="max-width:600px;margin:0 auto;background-color:#ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.1);border-radius:8px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);color:#fff;text-align:center;padding:40px 20px;">
      <h1 style="margin:0;font-size:28px;font-weight:600;">Welcome to {{COMPANY_NAME}}</h1>
      <p style="margin:8px 0 0 0;opacity:0.9;">Verify your account to get started</p>
    </div>

    <div style="padding:40px 30px;">
      <h2 style="color:#333;font-size:22px;margin-bottom:16px;">Hi there,</h2>

      <p style="color:#555;font-size:16px;margin-bottom:8px;">
        You are signing up to <strong>{{COMPANY_NAME}}</strong> with this email address: <strong>{{EMAIL}}</strong>.
      </p>
      <p style="color:#555;font-size:16px;margin-bottom:24px;">
        To complete your registration, please verify your email address by clicking the button below.
      </p>

      <div style="text-align:center;margin:32px 0;">
        <a href="{{RESET_LINK}}" style="display:inline-block;background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);color:#fff;padding:16px 32px;text-decoration:none;border-radius:6px;font-size:16px;font-weight:600;box-shadow:0 4px 12px rgba(102,126,234,0.4);">
          Verify Your Email
        </a>
      </div>

      <p style="color:#555;font-size:14px;margin-bottom:8px;">
        Or copy and paste this link into your browser:
      </p>
      <p style="color:#666;font-size:14px;word-break:break-all;background:#f8f9fa;padding:12px;border-radius:4px;margin:0 0 24px 0;font-family:monospace;">
        {{RESET_LINK}}
      </p>

      <div style="background:#f8f9fa;border-left:4px solid #667eea;padding:20px;margin:24px 0;">
        <p style="color:#555;font-size:14px;margin:0;font-weight:500;">
          This verification link may expire after a limited time for security reasons.
        </p>
      </div>

      <p style="color:#777;font-size:14px;margin-bottom:0;">
        If you didn’t create an account with {{COMPANY_NAME}}, you can safely ignore this email.
      </p>
    </div>

    <div style="background-color:#f8f9fa;padding:30px;text-align:center;border-top:1px solid #e9ecef;">
      <p style="color:#6c757d;font-size:12px;margin:0;">
        © 2025 {{COMPANY_NAME}}. All rights reserved.
      </p>
    </div>
  </div>
</body>
</html>
`
