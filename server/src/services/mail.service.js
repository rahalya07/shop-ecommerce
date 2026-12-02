
import { Resend } from 'resend';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const testOutbox = [];

const isTest = () =>
  process.env.NODE_ENV === 'test' ||
  Boolean(process.env.NODE_TEST_CONTEXT);

let resendClient;

function mailConfigurationError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function getResend() {
  const apiKey = process.env.RESEND_API_KEY?.trim();

  if (!apiKey) {
    throw mailConfigurationError(
      'RESEND_CONFIG_MISSING',
      'RESEND_API_KEY is missing'
    );
  }

  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }

  return resendClient;
}

function getFromEmail() {
  const from = process.env.RESEND_FROM_EMAIL?.trim();

  if (!from) {
    throw mailConfigurationError(
      'RESEND_CONFIG_MISSING',
      'RESEND_FROM_EMAIL is missing'
    );
  }

  return from;
}

async function sendEmail({ to, subject, text, html }) {
  const resend = getResend();

  const { data, error } = await resend.emails.send({
    from: getFromEmail(),
    to: Array.isArray(to) ? to : [to],
    subject,
    text,
    html,
  });

  if (error) {
    const sendError = mailConfigurationError(
      'RESEND_SEND_FAILED',
      error.message || 'Resend email delivery failed'
    );

    sendError.statusCode = error.statusCode;
    throw sendError;
  }

  if (!data?.id) {
    throw mailConfigurationError(
      'RESEND_SEND_FAILED',
      'Resend did not return an email ID'
    );
  }

  console.info('Email accepted by Resend:', data.id);
  return data;
}

const OTP_COPY = {
  register: {
    subject: 'Verify your Shop account',
    heading: 'Complete your registration',
    intro: 'Use this one-time code to verify your email address and activate your account.',
  },
  login: {
    subject: 'Your Shop sign-in code',
    heading: 'Two-step sign-in verification',
    intro: 'Use this one-time code to complete signing in to your account.',
  },
  reset: {
    subject: 'Reset your Shop password',
    heading: 'Password recovery request',
    intro: 'Use this one-time code to verify your identity and set a new password.',
  },
};

// Registration, login and password-reset OTP emails.
export async function sendOtpEmail({
  to,
  name,
  otp,
  purpose = 'register',
}) {
  const copy = OTP_COPY[purpose] || OTP_COPY.register;

  if (isTest()) {
    testOutbox.push({ type: 'otp', to, name, otp, purpose });
    return;
  }

  const safeName = escapeHtml(name || 'there');
  const safeOtp = escapeHtml(otp);

  return sendEmail({
    to,
    subject: `${otp} — ${copy.subject}`,
    text: `Hi ${name || 'there'},

${copy.intro}

Your code: ${otp}

It expires in 5 minutes and can only be used once. If you did not request this, ignore this email.`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:460px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px">
        <h2 style="margin:0 0 8px;color:#0f172a;font-size:20px">${copy.heading}</h2>
        <p style="margin:0 0 16px;color:#475569;font-size:14px">Hi ${safeName}, ${copy.intro}</p>
        <div style="background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;padding:16px;text-align:center;margin:20px 0">
          <span style="font-size:32px;font-weight:800;letter-spacing:10px;color:#0f172a">${safeOtp}</span>
        </div>
        <p style="margin:0;color:#64748b;font-size:12px">This code expires in <strong>5 minutes</strong> and is single-use. If you did not request this, you can safely ignore this email.</p>
      </div>
    `,
  });
}

// Order confirmation email after successful checkout.
export async function sendOrderConfirmationEmail({
  to,
  name,
  orderId,
  total,
  items,
  paymentMethod,
  shippingAddress,
}) {
  if (isTest()) {
    testOutbox.push({
      type: 'order',
      to,
      orderId,
      total,
      paymentMethod,
    });
    return;
  }

  const safeName = escapeHtml(name || 'Customer');
  const safeOrderId = escapeHtml(orderId);
  const safePaymentMethod = escapeHtml(paymentMethod);
  const safeAddress = escapeHtml(shippingAddress);

  const itemLines = (items || [])
    .map(
      (item) =>
        `- ${item.product.name} x ${item.quantity} = ₹${Number(
          item.product.price * item.quantity
        ).toFixed(2)}`
    )
    .join('\n');

  const itemRows = (items || [])
    .map(
      (item) => `
        <tr>
          <td style="padding:8px 0;border-bottom:1px solid #e2e8f0">
            ${escapeHtml(item.product.name)} × ${item.quantity}
          </td>
          <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;text-align:right">
            ₹${Number(item.product.price * item.quantity).toFixed(2)}
          </td>
        </tr>
      `
    )
    .join('');

  const addressBlock = shippingAddress
    ? `<p style="margin:12px 0 0;color:#475569;font-size:13px"><strong>Delivery address:</strong> ${safeAddress}</p>`
    : '';

  return sendEmail({
    to,
    subject: `Order #${orderId} confirmed — Thank you for shopping with us`,
    text: `Hi ${name || 'Customer'},

Your order #${orderId} is confirmed.

Items:
${itemLines}

Total: ₹${Number(total).toFixed(2)}
Payment: ${paymentMethod}
${shippingAddress ? `Delivery: ${shippingAddress}\n` : ''}
Thank you for your purchase!`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px">
        <h2 style="margin:0 0 8px;color:#0f172a">Order #${safeOrderId} Confirmed</h2>
        <p style="margin:0 0 16px;color:#475569;font-size:14px">Hi ${safeName}, thank you for your order! We are preparing your items for dispatch.</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;color:#0f172a">
          ${itemRows}
          <tr>
            <td style="padding:12px 0;font-weight:700">Total (${safePaymentMethod})</td>
            <td style="padding:12px 0;text-align:right;font-weight:700">₹${Number(total).toFixed(2)}</td>
          </tr>
        </table>
        ${addressBlock}
      </div>
    `,
  });
}





// import nodemailer from 'nodemailer';

// function escapeHtml(value) {
//   return String(value ?? '')
//     .replace(/&/g, '&amp;')
//     .replace(/</g, '&lt;')
//     .replace(/>/g, '&gt;')
//     .replace(/"/g, '&quot;')
//     .replace(/'/g, '&#39;');
// }

// export const testOutbox = [];
// const isTest = () => process.env.NODE_ENV === 'test' || Boolean(process.env.NODE_TEST_CONTEXT);

// let transporter;

// function getTransporter() {
//   if (process.env.NODE_ENV === 'test') {
//     return null;
//   }

//   if (transporter) {
//     return transporter;
//   }

//   const {
//     SMTP_HOST,
//     SMTP_PORT,
//     SMTP_USER,
//     SMTP_PASS
//   } = process.env;

//   if (!SMTP_USER || !SMTP_PASS) {
//     if (process.env.NODE_ENV === 'production') {
//       throw new Error('SMTP credentials missing!');
//     }

//     return null;
//   }

//   const port = Number(SMTP_PORT) || 465;

//   transporter = nodemailer.createTransport({
//     host: SMTP_HOST || 'smtp.gmail.com',
//     port,
//     secure: port === 465,
//     auth: {
//       user: SMTP_USER,
//       pass: SMTP_PASS.replace(/\s/g, '')
//     },
//     connectionTimeout: 15000,
//     greetingTimeout: 15000,
//     socketTimeout: 20000
//   });

//   return transporter;
// }


// const OTP_COPY = {
//   register: {
//     subject: 'Verify your Shop account',
//     heading: 'Complete your registration',
//     intro: 'Use this one-time code to verify your email address and activate your account.',
//   },
//   login: {
//     subject: 'Your Shop sign-in code',
//     heading: 'Two-step sign-in verification',
//     intro: 'Use this one-time code to complete signing in to your account.',
//   },
//   reset: {
//     subject: 'Reset your Shop password',
//     heading: 'Password recovery request',
//     intro: 'Use this one-time code to verify your identity and set a new password.',
//   },
// };

// // Sends an OTP email for registration, login verification, or password recovery.
// // If SMTP_USER / SMTP_PASS are not set in .env, logs to server console for local development.

// export async function sendOtpEmail({
//   to,
//   name,
//   otp,
//   purpose = 'register'
// }) {
//   const copy = OTP_COPY[purpose] || OTP_COPY.register;
//   const transporter = getTransporter();

//   if (!transporter) {
//     if (isTest()) {
//       testOutbox.push({ type: 'otp', to, name, otp, purpose });
//       return;
//     }

//     if (process.env.NODE_ENV === 'production') {
//       throw new Error('SMTP credentials are not configured');
//     }

//     console.log(
//       `[DEV MODE] ${purpose.toUpperCase()} OTP for ${to}: ${otp}`
//     );
//     return;
//   }

//   // Keep your existing sendMail() implementation below.

//   const { SMTP_USER, MAIL_FROM } = process.env;
//   const safeName = escapeHtml(name || 'there');

//   await transporter.sendMail({
//     from: MAIL_FROM || `Shop <${SMTP_USER}>`,
//     to,
//     subject: `${otp} — ${copy.subject}`,
//     text: `Hi ${name || 'there'},\n\n${copy.intro}\n\nYour code: ${otp}\n\nIt expires in 5 minutes and can only be used once. If you did not request this, ignore this email.`,
//     html: `<div style="font-family:Inter,Arial,sans-serif;max-width:460px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px">
//       <h2 style="margin:0 0 8px;color:#0f172a;font-size:20px">${copy.heading}</h2>
//       <p style="margin:0 0 16px;color:#475569;font-size:14px">Hi ${safeName}, ${copy.intro}</p>
//       <div style="background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;padding:16px;text-align:center;margin:20px 0">
//         <span style="font-size:32px;font-weight:800;letter-spacing:10px;color:#0f172a">${otp}</span>
//       </div>
//       <p style="margin:0;color:#64748b;font-size:12px">This code expires in <strong>5 minutes</strong> and is single-use. If you did not request this, you can safely ignore this email.</p>
//     </div>`,
//   });
// if (process.env.NODE_ENV !== 'production' && isTest()) {
//   console.log(`[DEV MODE] ${purpose.toUpperCase()} OTP for ${to}: ${otp}`);
// }
// }


// // Sends order confirmation email after successful checkout.
// export async function sendOrderConfirmationEmail({ to, name, orderId, total, items, paymentMethod, shippingAddress }) {
//   const transporter = getTransporter();

//   if (!transporter) {
//     if (isTest()) {
//       testOutbox.push({ type: 'order', to, orderId, total, paymentMethod });
//       return;
//     }
//     console.log(`\n[DEV MODE] Order confirmation #${orderId} emailed to ${to} — Total: ${total} (${paymentMethod})\n`);
//     return;
//   }

//   const { SMTP_USER, MAIL_FROM } = process.env;
//   const safeName = escapeHtml(name || 'Customer');
//   const itemLines = items
//     .map((i) => `- ${i.product.name} x ${i.quantity} = ${Number(i.product.price * i.quantity).toFixed(2)}`)
//     .join('\n');
//   const itemRows = items
//     .map(
//       (i) =>
//         `<tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0">${escapeHtml(i.product.name)} × ${i.quantity}</td><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;text-align:right">₹${Number(i.product.price * i.quantity).toFixed(2)}</td></tr>`
//     )
//     .join('');

//   const addressBlock = shippingAddress
//     ? `<p style="margin:12px 0 0;color:#475569;font-size:13px"><strong>Delivery address:</strong> ${escapeHtml(shippingAddress)}</p>`
//     : '';

//   await transporter.sendMail({
//     from: MAIL_FROM || `Shop <${SMTP_USER}>`,
//     to,
//     subject: `Order #${orderId} confirmed — Thank you for shopping with us`,
//     text: `Hi ${name},\n\nYour order #${orderId} is confirmed.\n\nItems:\n${itemLines}\n\nTotal: ₹${Number(total).toFixed(2)}\nPayment: ${paymentMethod}\n${shippingAddress ? `Delivery: ${shippingAddress}\n` : ''}\nThank you for your purchase!`,
//     html: `<div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px">
//       <h2 style="margin:0 0 8px;color:#0f172a">Order #${orderId} Confirmed</h2>
//       <p style="margin:0 0 16px;color:#475569;font-size:14px">Hi ${safeName}, thank you for your order! We are preparing your items for dispatch.</p>
//       <table style="width:100%;border-collapse:collapse;font-size:14px;color:#0f172a">
//         ${itemRows}
//         <tr><td style="padding:12px 0;font-weight:700">Total (${escapeHtml(paymentMethod)})</td><td style="padding:12px 0;text-align:right;font-weight:700">₹${Number(total).toFixed(2)}</td></tr>
//       </table>
//       ${addressBlock}
//     </div>`,
//   });
// }
