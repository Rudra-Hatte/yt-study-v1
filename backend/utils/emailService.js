const nodemailer = require('nodemailer');

// Create transport with specific host, port, and secure options
const createTransporter = (customPort, customSecure) => {
  if (process.env.SMTP_HOST && process.env.SMTP_USER) {
    const port = customPort || Number(process.env.SMTP_PORT) || 587;
    const isSecure = customSecure !== undefined ? customSecure : (process.env.SMTP_SECURE === 'true' || port === 465);
    const user = (process.env.SMTP_USER || '').trim();
    const pass = (process.env.SMTP_PASS || '').trim().replace(/\s+/g, '');

    return nodemailer.createTransport({
      host: process.env.SMTP_HOST.trim(),
      port: port,
      secure: isSecure,
      auth: {
        user: user,
        pass: pass
      },
      family: 4,               // Force IPv4 (bypasses Render IPv6 error)
      connectionTimeout: 6000,  // 6s connection timeout
      greetingTimeout: 6000,    // 6s greeting timeout
      socketTimeout: 8000,      // 8s socket timeout
      tls: {
        rejectUnauthorized: false
      }
    });
  }
  return null;
};

/**
 * Send OTP Email to user via Resend HTTP API, Nodemailer SMTP, or SSL fallback
 */
const sendOTPEmail = async ({ email, otp, subject, title, message }) => {
  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
      <h2 style="color: #4f46e5; text-align: center;">YT Study Platform</h2>
      <hr style="border: 0; border-top: 1px solid #eee;" />
      <h3>${title || 'Verification Code'}</h3>
      <p style="color: #333; font-size: 16px;">${message || 'Your One-Time Password (OTP) is:'}</p>
      <div style="background-color: #f3f4f6; padding: 16px; text-align: center; border-radius: 6px; font-size: 28px; font-weight: bold; letter-spacing: 4px; color: #1f2937; margin: 20px 0;">
        ${otp}
      </div>
      <p style="color: #6b7280; font-size: 14px;">This code is valid for <strong>10 minutes</strong>. Do not share this code with anyone.</p>
      <hr style="border: 0; border-top: 1px solid #eee; margin-top: 30px;" />
      <p style="color: #9ca3af; font-size: 12px; text-align: center;">If you did not request this code, please ignore this email.</p>
    </div>
  `;

  // 1. OPTION 1: Resend HTTP API (Works 100% on Render/Vercel/Cloud over HTTPS Port 443)
  if (process.env.RESEND_API_KEY) {
    const apiKey = process.env.RESEND_API_KEY.trim();
    // Default Resend sender for testing accounts
    const sender = process.env.RESEND_FROM || 'YT Study <onboarding@resend.dev>';

    try {
      let res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: sender,
          to: [email.trim()],
          subject: subject || 'Your YT Study OTP Code',
          html: htmlContent
        })
      });
      let data = await res.json();

      if (res.ok) {
        console.log(`✉️ Email sent via Resend HTTP API to ${email} (ID: ${data.id})`);
        return { success: true, messageId: data.id };
      } else {
        console.error('❌ Resend API initial response error:', data);
        
        // Fallback retry with default onboarding@resend.dev if custom sender failed
        if (sender !== 'onboarding@resend.dev') {
          console.log('🔄 Retrying Resend with default sender: YT Study <onboarding@resend.dev>');
          res = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              from: 'YT Study <onboarding@resend.dev>',
              to: [email.trim()],
              subject: subject || 'Your YT Study OTP Code',
              html: htmlContent
            })
          });
          data = await res.json();
          if (res.ok) {
            console.log(`✉️ Email sent via Resend fallback to ${email} (ID: ${data.id})`);
            return { success: true, messageId: data.id };
          }
        }
      }
    } catch (err) {
      console.error('❌ Resend fetch error:', err.message);
    }
  }

  // 2. OPTION 2: Nodemailer SMTP
  const primaryPort = Number(process.env.SMTP_PORT) || 587;
  let transporter = createTransporter(primaryPort);

  if (transporter) {
    try {
      const info = await transporter.sendMail({
        from: `"${process.env.EMAIL_FROM_NAME || 'YT Study'}" <${(process.env.EMAIL_FROM || process.env.SMTP_USER || '').trim()}>`,
        to: email.trim(),
        subject: subject || 'Your YT Study OTP Code',
        html: htmlContent
      });
      console.log(`✉️ Email sent successfully via SMTP (port ${primaryPort}) to ${email}`);
      return { success: true, messageId: info.messageId };
    } catch (err) {
      console.error(`❌ SMTP port ${primaryPort} error:`, err.message);

      // If port 587 timed out or failed, auto-retry port 465 SSL
      if (primaryPort !== 465) {
        console.log('🔄 Attempting fallback retry on SMTP SSL Port 465...');
        const sslTransporter = createTransporter(465, true);
        if (sslTransporter) {
          try {
            const sslInfo = await sslTransporter.sendMail({
              from: `"${process.env.EMAIL_FROM_NAME || 'YT Study'}" <${(process.env.EMAIL_FROM || process.env.SMTP_USER || '').trim()}>`,
              to: email.trim(),
              subject: subject || 'Your YT Study OTP Code',
              html: htmlContent
            });
            console.log(`✉️ Email sent successfully via Fallback SSL Port 465 to ${email}`);
            return { success: true, messageId: sslInfo.messageId };
          } catch (sslErr) {
            console.error('❌ SMTP Port 465 SSL fallback error:', sslErr.message);
          }
        }
      }

      console.log(`🔑 [FALLBACK OTP LOG] To: ${email} | Code: ${otp}`);
      return { success: false, error: err.message, devOtp: otp };
    }
  } else {
    console.log(`⚠️ SMTP/Resend credentials not configured.`);
    console.log(`🔑 [SERVER OTP LOG] To: ${email} | Code: ${otp}`);
    return { success: true, devMode: true, devOtp: otp };
  }
};

module.exports = {
  sendOTPEmail
};
