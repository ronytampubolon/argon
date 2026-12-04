import { Resend } from 'resend'
import { env } from '../config/env'

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null

// Plain text only: workspace names are user input, so no HTML to escape.
export async function sendInvitation(to: string, workspaceName: string, link: string) {
  const text = `You were invited to join "${workspaceName}" on Argon.\n\nAccept the invitation: ${link}\n\nThe link expires in 7 days.`
  if (!resend || !env.MAIL_FROM) {
    // shortcut: no Resend config → log the link so local dev works, configure RESEND_API_KEY + MAIL_FROM for real mail.
    console.warn(`[mail disabled] invitation for ${to}: ${link}`)
    return
  }
  const { error } = await resend.emails.send({ from: env.MAIL_FROM, to, subject: `Invitation to join ${workspaceName} on Argon`, text })
  if (error) throw new Error(`Resend: ${error.message}`)
}

// Notification emails: plain text, sent only for assigned/mention and only if the recipient left the profile setting on.
export async function sendNotification(to: string, subject: string, text: string) {
  if (!resend || !env.MAIL_FROM) {
    console.warn(`[mail disabled] notification for ${to}: ${subject}`)
    return
  }
  const { error } = await resend.emails.send({ from: env.MAIL_FROM, to, subject, text })
  if (error) throw new Error(`Resend: ${error.message}`)
}
