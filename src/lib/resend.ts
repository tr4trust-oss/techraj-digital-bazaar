import { Resend } from "resend";

export const resend: Pick<Resend, "emails"> | { emails: { send: (payload: any) => Promise<{ data: { id: string }; error: null }> } } =
  process.env.RESEND_API_KEY
    ? new Resend(process.env.RESEND_API_KEY)
    : {
        emails: {
          send: async (payload: any) => {
            console.info("[mock-resend] Email skipped (no RESEND_API_KEY):", {
              to: payload?.to,
              subject: payload?.subject,
            });
            return { data: { id: "mock-email-id" }, error: null };
          },
        },
      };

const EMAIL_FROM = "TechRaj Digital <onboarding@resend.dev>";

// P9/P10: Escape all user-supplied values before interpolating into HTML.
// Prevents HTML injection in admin emails and stored XSS in customer emails.
function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

export const sendOrderEmail = async (
  email: string,
  orderNumber: string,
  amount: number,
  items: any[],
) => {
  if (!email) return;
  try {
    await resend.emails.send({
      from: EMAIL_FROM,
      to: email,
      subject: `Order Confirmed: ${orderNumber}`,
      html: `
        <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; padding: 20px;">
          <h1 style="color: #4f46e5; text-align: center; margin-bottom: 20px;">Order Confirmed!</h1>

          <p style="text-align: center; color: #666;">Thank you for your purchase. Your order <strong>${orderNumber}</strong> has been received.</p>

          <div style="background: #f9fafb; padding: 15px; border-radius: 8px; margin: 20px 0; border: 1px solid #e5e7eb; text-align: center;">
            <p style="margin: 0; font-size: 14px; color: #666;">Total Amount Paid</p>
            <p style="margin: 5px 0 0; font-size: 24px; font-weight: bold; color: #111;">Rs. ${amount.toFixed(2)}</p>
          </div>

          <h3 style="border-bottom: 2px solid #f3f4f6; padding-bottom: 10px;">Order Summary</h3>
          <ul style="list-style: none; padding: 0;">
            ${items
          .map(
            (item) => `
              <li style="border-bottom: 1px solid #f3f4f6; padding: 15px 0;">
                <div style="font-weight: bold; font-size: 16px;">
                  ${escapeHtml(item.productName || item.variant?.product?.name || "Product")}
                </div>
                <div style="color: #6b7280; font-size: 14px; margin-top: 4px;">
                  Variant: ${escapeHtml(item.variantName || item.variant?.variant_name || "Standard")} | Qty: ${escapeHtml(item.quantity)}
                </div>

                ${(() => {
                let parsedSelections: Record<string, any> = {};
                try {
                  parsedSelections = typeof item.optionSelections === 'string'
                    ? JSON.parse(item.optionSelections)
                    : (item.optionSelections || {});
                } catch (e) {
                  parsedSelections = {};
                }
                if (Object.keys(parsedSelections).length > 0) {
                  return `
                      <div style="margin-top: 8px; background: #f5f3ff; padding: 10px; border-radius: 6px; border: 1px solid #e9d5ff;">
                        <div style="font-size: 11px; text-transform: uppercase; color: #7c3aed; margin-bottom: 4px; font-weight: bold;">Customizations</div>
                        ${Object.entries(parsedSelections).map(([key, value]: [string, any]) =>
                    `<div style="font-size: 13px; color: #6d28d9; margin-top: 2px;">
                            <strong>${escapeHtml(key)}:</strong> ${escapeHtml(Array.isArray(value) ? value.join(", ") : String(value))}
                          </div>`
                  ).join("")}
                      </div>
                    `;
                }
                return "";
              })()}

                ${item.delivered_code
                ? `
                  <div style="margin-top: 12px; background: #ecfdf5; padding: 15px; border: 1px dashed #10b981; border-radius: 8px; text-align: center;">
                    <div style="font-size: 12px; text-transform: uppercase; color: #047857; margin-bottom: 6px; font-weight: bold;">Your Digital Code</div>
                    <div style="font-family: monospace; font-size: 20px; letter-spacing: 2px; font-weight: bold; color: #065f46; background: white; padding: 8px; border-radius: 4px;">
                      ${escapeHtml(item.delivered_code)}
                    </div>
                    <div style="font-size: 11px; color: #059669; margin-top: 6px;">
                      Please redeem this code on the respective platform.
                    </div>
                  </div>
                `
                : ""
              }
              </li>
            `,
          )
          .join("")}
          </ul>

          <div style="margin-top: 30px; text-align: center;">
            <a href="https://www.techrajshop.com/dashboard/orders" style="background: #111827; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 14px;">View Order in Dashboard</a>
          </div>

          <p style="margin-top: 30px; font-size: 12px; color: #9ca3af; text-align: center;">
            If you have any questions, reply to this email or contact support.
          </p>
        </div>
      `,
    });
  } catch (error) {
    console.error("Order Email Error:", error);
  }
};

export const sendTopupApprovedEmail = async (
  email: string,
  amount: number,
  newBalance: number,
) => {
  if (!email) return;
  try {
    await resend.emails.send({
      from: EMAIL_FROM,
      to: email,
      subject: `Wallet Top-up Approved! (+Rs. ${amount})`,
      html: `
        <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #d1fae5; border-radius: 12px; padding: 20px;">
          <h1 style="color: #10b981; text-align: center;">Top-up Successful!</h1>

          <p style="text-align: center; color: #666;">Your wallet top-up request has been approved by the admin.</p>

          <div style="background: #ecfdf5; padding: 20px; border-radius: 8px; border: 1px solid #d1fae5; text-align: center; margin: 20px 0;">
            <p style="margin: 0; color: #047857; font-size: 14px; text-transform: uppercase;">Amount Added</p>
            <p style="margin: 5px 0 0; color: #047857; font-size: 32px; font-weight: bold;">+ Rs. ${amount.toFixed(2)}</p>
          </div>

          <div style="text-align: center; margin-bottom: 20px;">
            <p style="font-size: 16px;"><strong>New Wallet Balance:</strong> Rs. ${newBalance.toFixed(2)}</p>
            <p style="color: #666; font-size: 14px;">You can now use these funds to purchase products.</p>
          </div>

          <div style="text-align: center;">
            <a href="https://www.techrajshop.com/products" style="display: inline-block; background: #4f46e5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Shop Now</a>
          </div>
        </div>
      `,
    });
  } catch (error) {
    console.error("Topup Email Error:", error);
  }
};

export const sendCodesDeliveredEmail = async (
  email: string,
  orderNumber: string,
  amount: number,
  items: { productName: string; variantName: string; quantity: number; delivered_code: string | null }[],
) => {
  if (!email) return;
  try {
    await resend.emails.send({
      from: EMAIL_FROM,
      to: email,
      subject: `✅ Your digital codes are ready — Order ${orderNumber}`,
      html: `
        <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #d1fae5; border-radius: 12px; padding: 20px;">
          <h1 style="color: #10b981; text-align: center; margin-bottom: 8px;">Your Order is Complete!</h1>
          <p style="text-align: center; color: #666; margin-bottom: 20px;">Order <strong>${orderNumber}</strong> — Rs. ${amount.toFixed(2)}</p>

          ${items.map((item) => `
            <div style="border: 1px solid #e5e7eb; border-radius: 10px; padding: 16px; margin-bottom: 16px;">
              <div style="font-weight: bold; font-size: 16px; margin-bottom: 4px;">${escapeHtml(item.productName)}</div>
              <div style="color: #6b7280; font-size: 13px; margin-bottom: 12px;">${escapeHtml(item.variantName)} &times; ${escapeHtml(item.quantity)}</div>
              ${item.delivered_code ? `
                <div style="background: #ecfdf5; border: 1px dashed #10b981; border-radius: 8px; padding: 14px; text-align: center;">
                  <div style="font-size: 11px; text-transform: uppercase; color: #047857; margin-bottom: 6px; font-weight: bold;">Your Digital Code</div>
                  <div style="font-family: monospace; font-size: 22px; letter-spacing: 3px; font-weight: bold; color: #065f46; background: white; padding: 10px; border-radius: 6px;">
                    ${escapeHtml(item.delivered_code)}
                  </div>
                  <div style="font-size: 11px; color: #059669; margin-top: 8px;">Redeem this code on the respective platform.</div>
                </div>
              ` : `
                <div style="background: #fff7ed; border: 1px solid #fed7aa; border-radius: 8px; padding: 12px; text-align: center; color: #c2410c; font-size: 13px;">
                  Code will be delivered manually. Please contact support if not received within 24 hours.
                </div>
              `}
            </div>
          `).join("")}

          <div style="text-align: center; margin-top: 24px;">
            <a href="https://www.techrajshop.com/dashboard/orders" style="background: #111827; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 14px;">View Order Details</a>
          </div>
          <p style="margin-top: 24px; font-size: 12px; color: #9ca3af; text-align: center;">
            Questions? Contact us at techraj687yt@gmail.com
          </p>
        </div>
      `,
    });
  } catch (error) {
    console.error("Codes Delivered Email Error:", error);
  }
};

export const sendAdminTopupNotificationEmail = async (opts: {
  userEmail: string;
  userName: string;
  amount: number;
  paymentMethod: string;
  transactionId: string;
  screenshotUrl?: string;
  requestId: string;
}) => {
  const adminEmail = process.env.ADMIN_EMAIL || "techraj687yt@gmail.com";
  try {
    await resend.emails.send({
      from: EMAIL_FROM,
      to: adminEmail,
      subject: `New Top-up Request — Rs. ${opts.amount} via ${opts.paymentMethod}`,
      html: `
        <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; padding: 20px;">
          <h2 style="color: #4f46e5; margin-bottom: 16px;">New Wallet Top-up Request</h2>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr><td style="padding: 8px 0; color: #6b7280;">User</td><td style="padding: 8px 0; font-weight: bold;">${escapeHtml(opts.userName)} (${escapeHtml(opts.userEmail)})</td></tr>
            <tr><td style="padding: 8px 0; color: #6b7280;">Amount</td><td style="padding: 8px 0; font-weight: bold; color: #059669;">Rs. ${opts.amount.toFixed(2)}</td></tr>
            <tr><td style="padding: 8px 0; color: #6b7280;">Payment Method</td><td style="padding: 8px 0;">${escapeHtml(opts.paymentMethod)}</td></tr>
            <tr><td style="padding: 8px 0; color: #6b7280;">Transaction ID</td><td style="padding: 8px 0; font-family: monospace;">${escapeHtml(opts.transactionId || "N/A")}</td></tr>
            ${opts.screenshotUrl ? `<tr><td style="padding: 8px 0; color: #6b7280;">Screenshot</td><td style="padding: 8px 0;"><a href="${escapeHtml(opts.screenshotUrl)}" style="color: #4f46e5;">View Screenshot</a></td></tr>` : ""}
          </table>
          <div style="margin-top: 24px; text-align: center;">
            <a href="https://www.techrajshop.com/admin/topup-requests" style="background: #4f46e5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 14px;">Review Request in Admin Panel</a>
          </div>
        </div>
      `,
    });
  } catch (error) {
    console.error("Admin Topup Notification Email Error:", error);
  }
};

export const sendOrderStatusEmail = async (
  email: string,
  orderNumber: string,
  status: string,
  amount: number,
) => {
  if (!email) return;

  const statusConfig: Record<string, { title: string; color: string; message: string; icon: string }> = {
    completed: {
      title: "Order Completed!",
      color: "#10b981",
      message: "Great news! Your order has been completed and delivered.",
      icon: "✅",
    },
    processing: {
      title: "Order Being Processed",
      color: "#3b82f6",
      message: "Your order is now being processed. We'll notify you once it's ready.",
      icon: "⏳",
    },
    cancelled: {
      title: "Order Cancelled",
      color: "#ef4444",
      message: "Your order has been cancelled. If you didn't request this, please contact support.",
      icon: "❌",
    },
  };

  const config = statusConfig[status];
  if (!config) return; // Don't send email for unknown statuses

  try {
    await resend.emails.send({
      from: EMAIL_FROM,
      to: email,
      subject: `${config.icon} ${config.title} — ${orderNumber}`,
      html: `
        <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; padding: 20px;">
          <h1 style="color: ${config.color}; text-align: center; margin-bottom: 10px;">${config.title}</h1>

          <p style="text-align: center; color: #666; margin-bottom: 20px;">${config.message}</p>

          <div style="background: #f9fafb; padding: 20px; border-radius: 8px; border: 1px solid #e5e7eb; margin: 20px 0;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Order Number</td>
                <td style="padding: 8px 0; text-align: right; font-weight: bold; color: #111;">${orderNumber}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Amount</td>
                <td style="padding: 8px 0; text-align: right; font-weight: bold; color: #111;">Rs. ${amount}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Status</td>
                <td style="padding: 8px 0; text-align: right;">
                  <span style="background: ${config.color}; color: white; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: bold; text-transform: uppercase;">${status}</span>
                </td>
              </tr>
            </table>
          </div>

          <div style="text-align: center; margin-top: 30px;">
            <a href="https://www.techrajshop.com/dashboard/orders" style="background: #111827; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 14px;">View Order Details</a>
          </div>

          <p style="margin-top: 30px; font-size: 12px; color: #9ca3af; text-align: center;">
            If you have any questions, reply to this email or contact support.
          </p>
        </div>
      `,
    });
  } catch (error) {
    console.error("Order Status Email Error:", error);
  }
};

export interface DigitalKeyEmailItem {
  productName: string;
  variantName: string;
  quantity: number;
  keys: string[];
  instructions?: string | null;
}

export interface DigitalDownloadEmailItem {
  productName: string;
  variantName: string;
  title: string;
  assetType: "file" | "external_url";
  downloadUrl?: string | null;
  externalUrl?: string | null;
  fileName?: string | null;
  instructions?: string | null;
}

export interface EmailSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

function sanitizeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/")) {
    return trimmed;
  }
  return null;
}

export const sendDigitalKeyDeliveryEmail = async (opts: {
  email: string;
  customerName?: string | null;
  orderId: string;
  orderNumber: string;
  amount: number;
  items: DigitalKeyEmailItem[];
  baseUrl?: string;
}): Promise<EmailSendResult> => {
  if (!opts.email) return { success: false, error: "Missing recipient email" };
  const appUrl = (opts.baseUrl || process.env.NEXT_PUBLIC_APP_URL || "https://www.techrajshop.com").replace(/\/$/, "");
  const orderLink = `${appUrl}/dashboard/orders/${encodeURIComponent(opts.orderId)}`;
  const keysLink = `${appUrl}/dashboard/digital-keys`;

  try {
    const res = await resend.emails.send({
      from: EMAIL_FROM,
      to: opts.email,
      subject: `Your Digital Gift Card / Product Has Been Delivered! (${opts.orderNumber})`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; max-width: 620px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; background: #ffffff;">
          <div style="background: linear-gradient(135deg, #4f46e5, #7c3aed); padding: 24px 28px; color: #ffffff;">
            <p style="margin: 0 0 6px; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.85;">Instant Digital Delivery</p>
            <h1 style="margin: 0; font-size: 22px; font-weight: 700;">Your Digital Keys Are Ready</h1>
          </div>
          <div style="padding: 24px 28px;">
            <p style="margin: 0 0 16px; color: #475569; font-size: 15px;">
              Hi ${escapeHtml(opts.customerName || "Customer")}, thank you for ordering with TechRaj Digital Shop. Your order <strong>#${escapeHtml(opts.orderNumber)}</strong> (Rs. ${opts.amount.toFixed(2)}) has been fulfilled.
            </p>
            ${opts.items
              .map(
                (item) => `
              <div style="border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 16px; background: #f8fafc;">
                <div style="font-weight: 700; font-size: 16px; color: #0f172a;">${escapeHtml(item.productName)}</div>
                <div style="color: #64748b; font-size: 13px; margin: 4px 0 12px;">${escapeHtml(item.variantName)} &times; ${escapeHtml(item.quantity)}</div>
                ${item.keys
                  .map(
                    (k, idx) => `
                  <div style="background: #ecfdf5; border: 1px dashed #10b981; border-radius: 8px; padding: 10px 14px; margin-bottom: 8px;">
                    <div style="font-size: 11px; text-transform: uppercase; color: #047857; font-weight: 700; margin-bottom: 4px;">Key #${idx + 1}</div>
                    <div style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 16px; font-weight: 700; color: #065f46; word-break: break-all;">${escapeHtml(k)}</div>
                  </div>
                `,
                  )
                  .join("")}
                ${
                  item.instructions
                    ? `<div style="margin-top: 10px; font-size: 13px; color: #334155; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;"><strong>Redemption Instructions:</strong> ${escapeHtml(item.instructions)}</div>`
                    : ""
                }
              </div>
            `,
              )
              .join("")}
            <div style="text-align: center; margin-top: 24px;">
              <a href="${escapeHtml(orderLink)}" style="display: inline-block; background: #4f46e5; color: #ffffff; padding: 12px 22px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px; margin-right: 8px;">View Order Details</a>
              <a href="${escapeHtml(keysLink)}" style="display: inline-block; background: #0f172a; color: #ffffff; padding: 12px 22px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px;">My Digital Keys</a>
            </div>
            <p style="margin-top: 24px; font-size: 12px; color: #94a3b8; text-align: center;">
              Keep your digital keys private. Contact techraj687yt@gmail.com if you need assistance.
            </p>
          </div>
        </div>
      `,
    });

    if ((res as any)?.error) {
      return { success: false, error: (res as any).error?.message || "Resend error" };
    }
    return { success: true, messageId: (res as any)?.data?.id };
  } catch (error: any) {
    return { success: false, error: error?.message || "Failed to send email" };
  }
};

export const sendDigitalDownloadDeliveryEmail = async (opts: {
  email: string;
  customerName?: string | null;
  orderId: string;
  orderNumber: string;
  amount: number;
  items: DigitalDownloadEmailItem[];
  baseUrl?: string;
}): Promise<EmailSendResult> => {
  if (!opts.email) return { success: false, error: "Missing recipient email" };
  const appUrl = (opts.baseUrl || process.env.NEXT_PUBLIC_APP_URL || "https://www.techrajshop.com").replace(/\/$/, "");
  const orderLink = `${appUrl}/dashboard/orders/${encodeURIComponent(opts.orderId)}`;
  const downloadsLink = `${appUrl}/dashboard/downloads`;

  try {
    const res = await resend.emails.send({
      from: EMAIL_FROM,
      to: opts.email,
      subject: `Your Digital Product Is Ready to Download! (${opts.orderNumber})`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; max-width: 620px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; background: #ffffff;">
          <div style="background: linear-gradient(135deg, #0ea5e9, #4f46e5); padding: 24px 28px; color: #ffffff;">
            <p style="margin: 0 0 6px; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.85;">Digital Downloads &amp; Courses</p>
            <h1 style="margin: 0; font-size: 22px; font-weight: 700;">Your Digital Product Is Ready!</h1>
          </div>
          <div style="padding: 24px 28px;">
            <p style="margin: 0 0 16px; color: #475569; font-size: 15px;">
              Hi ${escapeHtml(opts.customerName || "Customer")}, thank you for your purchase. Order <strong>#${escapeHtml(opts.orderNumber)}</strong> (Rs. ${opts.amount.toFixed(2)}) is now unlocked in your account.
            </p>
            ${opts.items
              .map((item) => {
                const safeDownload = sanitizeHttpUrl(item.downloadUrl);
                const safeExternal = sanitizeHttpUrl(item.externalUrl);
                return `
              <div style="border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 16px; background: #f8fafc;">
                <div style="font-weight: 700; font-size: 16px; color: #0f172a;">${escapeHtml(item.productName)}</div>
                <div style="color: #64748b; font-size: 13px; margin: 4px 0 12px;">${escapeHtml(item.title)} (${escapeHtml(item.variantName)})</div>
                ${
                  safeDownload
                    ? `<div style="margin-bottom: 10px;"><a href="${escapeHtml(safeDownload)}" style="display: inline-block; background: #059669; color: #ffffff; padding: 10px 18px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 13px;">Download ${escapeHtml(item.fileName || "File")}</a></div>`
                    : ""
                }
                ${
                  safeExternal
                    ? `<div style="margin-bottom: 10px;"><a href="${escapeHtml(safeExternal)}" style="display: inline-block; background: #4f46e5; color: #ffffff; padding: 10px 18px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 13px;">Open Access Link</a></div>`
                    : ""
                }
                ${
                  item.instructions
                    ? `<div style="margin-top: 8px; font-size: 13px; color: #334155; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;"><strong>Access Instructions:</strong> ${escapeHtml(item.instructions)}</div>`
                    : ""
                }
              </div>
            `;
              })
              .join("")}
            <div style="text-align: center; margin-top: 24px;">
              <a href="${escapeHtml(downloadsLink)}" style="display: inline-block; background: #0f172a; color: #ffffff; padding: 12px 22px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px; margin-right: 8px;">Go to My Downloads</a>
              <a href="${escapeHtml(orderLink)}" style="display: inline-block; background: #e2e8f0; color: #0f172a; padding: 12px 22px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px;">View Order</a>
            </div>
          </div>
        </div>
      `,
    });

    if ((res as any)?.error) {
      return { success: false, error: (res as any).error?.message || "Resend error" };
    }
    return { success: true, messageId: (res as any)?.data?.id };
  } catch (error: any) {
    return { success: false, error: error?.message || "Failed to send email" };
  }
};

