import nodemailer from 'nodemailer';

let cachedTransporter = null;

function getSmtpTransporter() {
  if (cachedTransporter) return cachedTransporter;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const host = process.env.SMTP_HOST || (user && user.endsWith('@gmail.com') ? 'smtp.gmail.com' : '');
  const port = Number(process.env.SMTP_PORT || 587);

  if (!host || !user || !pass) return null;

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass }
  });
  return cachedTransporter;
}

export function isEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY || (process.env.SMTP_USER && process.env.SMTP_PASS));
}

export async function sendMail({ to, subject, text, html }) {
  const recipients = Array.isArray(to) ? to.filter(Boolean) : [to].filter(Boolean);
  if (recipients.length === 0) return { sent: false, reason: 'No recipient email' };

  const from = process.env.SMTP_FROM || process.env.SMTP_USER || 'Synchronous Ops <no-reply@synchronous.app>';

  if (process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ from, to: recipients, subject, html, text })
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Resend failed (${res.status}): ${errText}`);
    }
    return { sent: true, provider: 'resend' };
  }

  const transporter = getSmtpTransporter();
  if (!transporter) {
    return { sent: false, reason: 'SMTP / Resend credentials not configured in .env' };
  }

  await transporter.sendMail({
    from,
    to: recipients.join(', '),
    subject,
    text,
    html
  });
  return { sent: true, provider: 'smtp' };
}

export async function sendTaskDueReminderEmail({ toEmails, task, doneSummary, dueDate }) {
  const assigneesLabel = Array.isArray(task.assignees) && task.assignees.length > 0
    ? task.assignees.join(', ')
    : task.assignee || 'Team Member';

  const subject = `⏰ Reminder: Only 1 Day Left — ${task.title} (${task.code})`;
  const text = [
    `Hi ${assigneesLabel},`,
    ``,
    `This is an automated reminder that there is ONLY 1 DAY LEFT to complete your assigned task:`,
    ``,
    `• Task: ${task.title} (${task.code})`,
    `• Due Date: ${dueDate}`,
    `• Assigned To: ${assigneesLabel}`,
    `• Current Stage / Work Done So Far: ${doneSummary}`,
    task.adminNotes ? `• Notes: ${task.adminNotes}` : '',
    ``,
    `Please complete and mark the task as COMPLETED in the Synchronous Dashboard before the deadline.`
  ].filter(Boolean).join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #12131d; color: #f4f4f5; padding: 24px; border-radius: 16px; border: 1px solid #27273a;">
      <div style="display:inline-block; padding: 4px 12px; border-radius: 999px; background: rgba(245, 158, 11, 0.15); color: #fbbf24; font-size: 11px; font-weight: bold; margin-bottom: 12px;">
        ⏰ ONLY 1 DAY LEFT
      </div>
      <h2 style="margin: 0 0 8px 0; font-size: 18px; color: #ffffff;">${task.title}</h2>
      <p style="margin: 0 0 16px 0; font-size: 12px; color: #a1a1aa;">Task Code: <strong>${task.code}</strong> • Due Date: <strong style="color:#fbbf24;">${dueDate}</strong></p>
      <div style="background: #1a1b28; padding: 14px; border-radius: 12px; border: 1px solid #2d2e42; font-size: 13px; line-height: 1.6;">
        <div><strong>Assigned To:</strong> ${assigneesLabel}</div>
        <div><strong>Current Progress / Done So Far:</strong> ${doneSummary}</div>
        ${task.adminNotes ? `<div><strong>Notes:</strong> ${task.adminNotes}</div>` : ''}
      </div>
      <p style="margin: 16px 0 0 0; font-size: 12px; color: #a1a1aa;">
        Please update your progress and mark the task <strong>COMPLETED</strong> in Synchronous Dashboard.
      </p>
    </div>
  `;

  return sendMail({ to: toEmails, subject, text, html });
}
