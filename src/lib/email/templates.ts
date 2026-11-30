import { isValidHttpUrl } from "../domain/dates";
import { CURRENCY_META, type CurrencyCode } from "../domain/types";

export interface RenderedReminderEmail {
  subject: string;
  html: string;
  text: string;
}

export interface SubscriptionEmailParams {
  serviceName: string;
  amount: number;
  currency: CurrencyCode;
  billingCycle: string;
  targetDate: string;
  daysRemaining: number;
  isFreeTrial: boolean;
  cancelUrl: string | null;
  appUrl: string;
}

export interface WarrantyEmailParams {
  productName: string;
  retailer: string;
  purchaseDate: string;
  expiryDate: string;
  daysRemaining: number;
  price: number | null;
  currency: CurrencyCode;
  serialNumber: string;
  appUrl: string;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatPlainAmount(amount: number, currency: CurrencyCode): string {
  const meta = CURRENCY_META[currency];
  return `${currency} ${amount.toFixed(meta.decimals)}`;
}

function formatCountdownPhrase(daysRemaining: number): string {
  if (daysRemaining <= 0) return "today";
  if (daysRemaining === 1) return "tomorrow";
  return `in ${daysRemaining} days`;
}

export function buildSubscriptionReminderEmail(
  params: SubscriptionEmailParams,
): RenderedReminderEmail {
  const safeName = escapeHtml(params.serviceName);
  const amountText = formatPlainAmount(params.amount, params.currency);
  const whenPhrase = formatCountdownPhrase(params.daysRemaining);
  const kindLabel = params.isFreeTrial ? "Free Trial Ending" : "Upcoming Renewal";
  const hasCancelUrl = isValidHttpUrl(params.cancelUrl);
  const safeAppUrl = escapeHtml(params.appUrl);

  const subject = params.isFreeTrial
    ? `[Trial Ends ${whenPhrase}] ${params.serviceName} (${amountText})`
    : `[Renews ${whenPhrase}] ${params.serviceName} (${amountText})`;

  const cancelButtonHtml =
    hasCancelUrl && params.cancelUrl
      ? `<p style="margin:24px 0 12px;">
          <a href="${escapeHtml(params.cancelUrl)}"
             style="display:inline-block;background-color:#e11d48;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:10px;">
            Cancel Now
          </a>
        </p>`
      : "";

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="background:#064e3b;padding:20px 24px;color:#ffffff;">
          <strong style="font-size:16px;letter-spacing:-0.01em;">SubGuard Alert</strong>
          <span style="display:block;font-size:12px;color:#a7f3d0;margin-top:4px;">${kindLabel}</span>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">
            ${safeName} ${params.isFreeTrial ? "trial ends" : "renews"} ${whenPhrase}
          </h1>
          <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#475569;">
            Heads up: your ${params.isFreeTrial ? "free trial" : "subscription"} for <strong>${safeName}</strong> is scheduled for <strong>${escapeHtml(params.targetDate)}</strong>.
          </p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="background:#f1f5f9;border-radius:12px;font-size:14px;">
            <tr>
              <td style="color:#64748b;">Amount</td>
              <td align="right" style="font-weight:700;color:#0f172a;">${escapeHtml(amountText)} (${escapeHtml(params.billingCycle)})</td>
            </tr>
            <tr>
              <td style="color:#64748b;">Target Date</td>
              <td align="right" style="font-weight:600;color:#0f172a;">${escapeHtml(params.targetDate)}</td>
            </tr>
          </table>
          ${cancelButtonHtml}
          <p style="margin:20px 0 0;font-size:12px;color:#64748b;">
            Manage your alerts in <a href="${safeAppUrl}/settings" style="color:#059669;text-decoration:underline;">SubGuard Settings</a>.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const textLines = [
    `SubGuard Alert — ${kindLabel}`,
    `${params.serviceName} ${params.isFreeTrial ? "trial ends" : "renews"} ${whenPhrase} on ${params.targetDate}.`,
    `Amount: ${amountText} (${params.billingCycle})`,
  ];
  if (hasCancelUrl && params.cancelUrl) {
    textLines.push(`Cancel Now: ${params.cancelUrl}`);
  }
  textLines.push(`Manage alerts: ${params.appUrl}/settings`);

  return {
    subject,
    html,
    text: textLines.join("\n"),
  };
}

export function buildWarrantyReminderEmail(
  params: WarrantyEmailParams,
): RenderedReminderEmail {
  const safeProduct = escapeHtml(params.productName);
  const whenPhrase = formatCountdownPhrase(params.daysRemaining);
  const subject = `[Warranty Expiring ${whenPhrase}] ${params.productName}`;

  const priceRow =
    params.price !== null
      ? `<tr>
          <td style="color:#64748b;">Purchase Price</td>
          <td align="right" style="font-weight:600;color:#0f172a;">${escapeHtml(formatPlainAmount(params.price, params.currency))}</td>
        </tr>`
      : "";

  const serialRow = params.serialNumber
    ? `<tr>
        <td style="color:#64748b;">Serial Number</td>
        <td align="right" style="font-family:monospace;color:#0f172a;">${escapeHtml(params.serialNumber)}</td>
      </tr>`
    : "";

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="background:#92400e;padding:20px 24px;color:#ffffff;">
          <strong style="font-size:16px;">SubGuard Warranty Alert</strong>
          <span style="display:block;font-size:12px;color:#fde68a;margin-top:4px;">14-Day Claim Window Notice</span>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">
            ${safeProduct} warranty expires ${whenPhrase}
          </h1>
          <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#475569;">
            Your coverage for <strong>${safeProduct}</strong>${params.retailer ? ` (${escapeHtml(params.retailer)})` : ""} expires on <strong>${escapeHtml(params.expiryDate)}</strong>. Inspect your device now if you need to file a warranty claim.
          </p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="background:#f1f5f9;border-radius:12px;font-size:14px;">
            <tr>
              <td style="color:#64748b;">Purchased</td>
              <td align="right" style="font-weight:600;color:#0f172a;">${escapeHtml(params.purchaseDate)}</td>
            </tr>
            <tr>
              <td style="color:#64748b;">Expires</td>
              <td align="right" style="font-weight:700;color:#92400e;">${escapeHtml(params.expiryDate)}</td>
            </tr>
            ${priceRow}
            ${serialRow}
          </table>
          <p style="margin:20px 0 0;">
            <a href="${escapeHtml(params.appUrl)}/warranties"
               style="display:inline-block;background-color:#059669;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:10px;">
              Open Warranty Vault
            </a>
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `SubGuard Warranty Alert`,
    `Your warranty for ${params.productName} expires ${whenPhrase} (${params.expiryDate}).`,
    `Purchased: ${params.purchaseDate}`,
    params.serialNumber ? `Serial: ${params.serialNumber}` : "",
    `View receipt & details: ${params.appUrl}/warranties`,
  ]
    .filter(Boolean)
    .join("\n");

  return { subject, html, text };
}
