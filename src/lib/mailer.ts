import nodemailer from "nodemailer";

export async function sendSystemEmail(params: {
  to: string;
  subject: string;
  html: string;
}) {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT || 465);
  const from = process.env.SMTP_FROM || `Presidency University <${user || "noreply@pu.edu.bd"}>`;

  if (!user || !pass || user === "your-email@gmail.com") {
    console.log("==========================================");
    console.log("[DEV EMAIL PREVIEW - SMTP NOT CONFIGURED]");
    console.log("To:", params.to);
    console.log("Subject:", params.subject);
    console.log("Body:", params.html.replace(/<[^>]+>/g, " "));
    console.log("==========================================");
    return { delivered: false, previewMode: true };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to: params.to,
    subject: params.subject,
    html: params.html,
  });

  return { delivered: true, previewMode: false };
}
