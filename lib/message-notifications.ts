import { PRIMARY_COLOR, SITE_URL } from '@/lib/constants'

export const DEFAULT_NOTIFY_FROM = 'Market Mohelnice <zpravy@marketmohelnice.cz>'
export const MESSAGE_PREVIEW_MAX = 300
export const NOTIFY_MAX_AGE_MS = 2 * 60 * 1000

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function isUuid(value: string): boolean {
  return UUID_RE.test(value)
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function previewMessageBody(body: string, max = MESSAGE_PREVIEW_MAX): string {
  const normalized = body.replace(/\r\n/g, '\n').trim()
  if (normalized.length <= max) return normalized
  return `${normalized.slice(0, max).trimEnd()}...`
}

export function conversationUrl(conversationId: string): string {
  return `${SITE_URL}/zpravy/${conversationId}`
}

export function profileUrl(): string {
  return `${SITE_URL}/profil`
}

export function buildMessageNotificationEmail(input: {
  senderName: string
  listingTitle: string
  messageBody: string
  conversationId: string
}): { subject: string; html: string; text: string } {
  const senderName = input.senderName.trim() || 'Uživatel'
  const listingTitle = input.listingTitle.trim() || 'Inzerát už není dostupný'
  const preview = previewMessageBody(input.messageBody)
  const openUrl = conversationUrl(input.conversationId)
  const settingsUrl = profileUrl()

  const subject = `Nová zpráva k inzerátu: ${listingTitle.replace(/\s+/g, ' ').trim()}`

  const text = [
    'Dobrý den,',
    '',
    `${senderName} ti posílá novou zprávu k inzerátu ${listingTitle}.`,
    '',
    preview,
    '',
    `Otevřít konverzaci: ${openUrl}`,
    '',
    'Upozornění e-mailem vypneš v profilu volbou Posílat upozornění na nové zprávy e-mailem.',
    `Profil: ${settingsUrl}`,
    '',
    'Toto je automatická zpráva z Market Mohelnice.',
  ].join('\n')

  const html = `<!DOCTYPE html>
<html lang="cs">
  <body style="margin:0;padding:0;background:#f9fafb;font-family:Arial,Helvetica,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:24px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #f3f4f6;">
            <tr>
              <td style="background:${PRIMARY_COLOR};color:#ffffff;padding:16px 24px;font-size:18px;font-weight:bold;">
                Market Mohelnice
              </td>
            </tr>
            <tr>
              <td style="padding:24px;font-size:15px;line-height:1.5;">
                <p style="margin:0 0 12px;">Dobrý den,</p>
                <p style="margin:0 0 16px;">
                  <strong>${escapeHtml(senderName)}</strong> ti posílá novou zprávu k inzerátu
                  <strong>${escapeHtml(listingTitle)}</strong>.
                </p>
                <p style="margin:0 0 20px;padding:12px 14px;background:#f3f4f6;border-radius:8px;white-space:pre-wrap;">${escapeHtml(preview)}</p>
                <p style="margin:0 0 8px;">
                  <a href="${escapeHtml(openUrl)}" style="display:inline-block;background:${PRIMARY_COLOR};color:#ffffff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:bold;">
                    Otevřít konverzaci
                  </a>
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 24px 24px;font-size:12px;line-height:1.5;color:#6b7280;">
                Upozornění e-mailem vypneš v profilu volbou Posílat upozornění na nové zprávy e-mailem.
                <br />
                <a href="${escapeHtml(settingsUrl)}" style="color:${PRIMARY_COLOR};">${escapeHtml(settingsUrl)}</a>
                <br /><br />
                Toto je automatická zpráva z Market Mohelnice.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`

  return { subject, html, text }
}

export async function sendResendEmail(input: {
  apiKey: string
  from: string
  to: string
  subject: string
  html: string
  text: string
}): Promise<void> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: input.from,
      to: [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`Resend ${response.status}${detail ? `: ${detail.slice(0, 300)}` : ''}`)
  }
}
