import { connectDB } from "@/lib/mongodb";
import { getRichTextText, sanitizeRichText } from "@/lib/richText";
import Contact from "@/models/Contact";
import nodemailer from "nodemailer";

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

export async function POST(req) {
  try {
    let body;
    try {
      body = await req.json();
    } catch {
      return Response.json(
        { success: false, message: "Request body must be valid JSON." },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return Response.json(
        { success: false, message: "A contact form submission is required." },
        { status: 400 }
      );
    }

    const { name, email, company, subject, message } = body;

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof subject !== "string" ||
      typeof message !== "string" ||
      !name.trim() ||
      !email.trim() ||
      !subject.trim() ||
      !message.trim()
    ) {
      return Response.json(
        { success: false, message: "Please fill in all required fields." },
        { status: 400 }
      );
    }

    if (company !== undefined && typeof company !== "string") {
      return Response.json(
        { success: false, message: "Company or organization must be text." },
        { status: 400 }
      );
    }

    const contactName = name.trim();
    const contactEmail = email.trim();
    const companyName = typeof company === "string" ? company.trim() : "";
    const contactSubject = subject.trim();
    const rawContactMessage = message.trim();
    if (rawContactMessage.length > 50_000) {
      return Response.json(
        { success: false, message: "Message formatting is too large." },
        { status: 422 }
      );
    }
    const plainContactMessage = getRichTextText(rawContactMessage).trim();
    if (plainContactMessage.length < 10 || plainContactMessage.length > 10_000) {
      return Response.json(
        { success: false, message: "Message must be between 10 and 10000 characters." },
        { status: 422 }
      );
    }
    const contactMessage = sanitizeRichText(rawContactMessage);
    if (contactMessage.length > 50_000) {
      return Response.json(
        { success: false, message: "Message formatting is too large." },
        { status: 422 }
      );
    }

    if (companyName.length > 160) {
      return Response.json(
        { success: false, message: "Company or organization must be 160 characters or fewer." },
        { status: 400 }
      );
    }

    const safeName = escapeHtml(contactName);
    const safeEmail = escapeHtml(contactEmail);
    const safeCompany = escapeHtml(companyName);
    const safeSubject = escapeHtml(contactSubject);
    const safeMessage = contactMessage;

    await connectDB();

    // Configured for Titan Email (BigRock)
    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST, // e.g., smtp.titan.email
      port: process.env.EMAIL_PORT, // e.g., 465
      secure: true, // true for port 465 (SSL/TLS)
      auth: {
        user: process.env.EMAIL_USER, // e.g., info@sharmatechnologies.com
        pass: process.env.EMAIL_PASS, // Your Titan email password
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 10000,
    });

    const adminHtmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #334155; margin: 0; padding: 0; }
          .wrapper { width: 100%; table-layout: fixed; background-color: #f8fafc; padding: 40px 0; }
          .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; border: 1px solid #e2e8f0; }
          .header { background-color: #0f172a; color: #ffffff; padding: 24px; text-align: center; }
          .header h2 { margin: 0; font-size: 20px; font-weight: 600; letter-spacing: 0.5px; }
          .content { padding: 32px; }
          .info-box { background-color: #f1f5f9; border-left: 4px solid #3b82f6; padding: 16px; margin-bottom: 24px; border-radius: 4px; }
          .info-item { margin-bottom: 12px; font-size: 14px; }
          .info-item:last-child { margin-bottom: 0; }
          .info-label { font-weight: 600; color: #475569; width: 80px; display: inline-block; }
          .message-box { background-color: #ffffff; border: 1px solid #e2e8f0; padding: 16px; border-radius: 6px; margin-top: 8px; white-space: pre-wrap; font-size: 14px; color: #1e293b; line-height: 1.6; }
          .footer { background-color: #f8fafc; padding: 16px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
        </style>
      </head>
      <body>
        <div class="wrapper">
          <table class="container" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td>
                <div class="header">
                  <h2>🚀 New Client Inquiry</h2>
                </div>
                <div class="content">
                  <div class="info-box">
                    <div class="info-item"><span class="info-label">Name:</span> ${safeName}</div>
                    <div class="info-item"><span class="info-label">Email:</span> <a href="mailto:${safeEmail}" style="color: #3b82f6; text-decoration: none;">${safeEmail}</a></div>
                    ${companyName ? `<div class="info-item"><span class="info-label">Company:</span> ${safeCompany}</div>` : ""}
                    <div class="info-item"><span class="info-label">Subject:</span> ${safeSubject}</div>
                  </div>
                  <p style="font-size: 14px; font-weight: 600; color: #475569; margin-bottom: 8px;">Message Content:</p>
                  <div class="message-box">${safeMessage}</div>
                </div>
                <div class="footer">
                  <p style="margin: 0;">Sharma Technologies Internal Notifications &bull; Automated System</p>
                </div>
              </td>
            </tr>
          </table>
        </div>
      </body>
      </html>
    `;

    const clientHtmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #334155; margin: 0; padding: 0; }
          .wrapper { width: 100%; table-layout: fixed; background-color: #f8fafc; padding: 40px 0; }
          .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; border: 1px solid #e2e8f0; }
          .header { background-color: #0f172a; color: #ffffff; padding: 28px; text-align: center; }
          .header h2 { margin: 0; font-size: 20px; font-weight: 600; letter-spacing: 0.5px; }
          .content { padding: 36px 32px; }
          .greeting { font-size: 16px; font-weight: 600; color: #0f172a; margin-top: 0; margin-bottom: 16px; }
          .body-text { font-size: 15px; color: #475569; line-height: 1.6; margin-bottom: 24px; }
          .card { background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 20px; border-radius: 6px; margin-bottom: 24px; }
          .card-title { font-size: 13px; font-weight: 600; text-transform: uppercase; color: #64748b; letter-spacing: 0.5px; margin-bottom: 8px; }
          .card-text { font-size: 14px; color: #334155; margin: 0; font-style: italic; }
          .footer { background-color: #f8fafc; padding: 20px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
          .footer a { color: #3b82f6; text-decoration: none; }
        </style>
      </head>
      <body>
        <div class="wrapper">
          <table class="container" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td>
                <div class="header">
                  <h2>Sharma Technologies</h2>
                </div>
                <div class="content">
                  <p class="greeting">Hello ${safeName},</p>
                  <p class="body-text">Thank you for reaching out to <strong>Sharma Technologies</strong>. We have successfully received your inquiry and our team is reviewing your message.</p>
                  <p class="body-text">We strive to respond to all inquiries within 24 business hours.</p>
                  
                  <div class="card">
                    <div class="card-title">Summary of your message</div>
                    <div class="card-text">"${safeMessage}"</div>
                  </div>
                  
                  <p class="body-text" style="margin-bottom: 0;">Best regards,<br><strong>The Sharma Technologies Team</strong></p>
                </div>
                <div class="footer">
                  <p style="margin: 0 0 8px 0;">&copy; ${new Date().getFullYear()} Sharma Technologies. All rights reserved.</p>
                  <p style="margin: 0;"><a href="https://sharmatechnologies.com">sharmatechnologies.com</a></p>
                </div>
              </td>
            </tr>
          </table>
        </div>
      </body>
      </html>
    `;

    // Send emails concurrently
    await Promise.all([
      transporter.sendMail({
        from: `"Sharma Technologies Notifications" <${process.env.EMAIL_USER}>`,
        replyTo: contactEmail,
        to: process.env.EMAIL_USER, // Where admin notifications go
        subject: `[Inquiry] ${contactSubject} - ${contactName}`,
        html: adminHtmlContent,
      }),
      transporter.sendMail({
        from: `"Sharma Technologies Support" <${process.env.EMAIL_USER}>`,
        to: contactEmail,
        subject: `We've received your message - Sharma Technologies`,
        html: clientHtmlContent,
      }),
    ]);

    const contact = await Contact.create({
      name: contactName,
      email: contactEmail,
      company: companyName,
      subject: contactSubject,
      message: contactMessage,
    });

    return Response.json(
      { success: true, data: contact, message: "Message sent and saved successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error processing inquiry:", error);
    return Response.json(
      { success: false, message: error.message || "Failed to process request" },
      { status: 500 }
    );
  }
}