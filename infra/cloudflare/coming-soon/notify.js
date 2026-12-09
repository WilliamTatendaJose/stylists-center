/* global crypto, console */
// Emails the team when someone new joins the Android test list, so they can be
// added to Play Console's internal testing list. Sent with Cloudflare Email
// Routing's send_email binding (NOTIFY), which only delivers to addresses
// verified in Email Routing. The recipient is the NOTIFY_TO secret, so no
// personal address sits in the repo. Without both, nothing is sent.

/** Play Console → Stylists Center → Internal testing, where testers are added. */
export const PLAY_TESTERS_URL =
  'https://play.google.com/console/u/0/developers/6890568026206656324/app/4973397028013909800/tracks/internal-testing';

const FROM = 'testers@stylistscenter.com';

/**
 * A plain-text RFC 5322 message. `testerEmail` has already passed the sign-up
 * check, which allows no whitespace, so it can't smuggle extra header lines;
 * the check here is a second guard in case that ever changes.
 */
export function buildNotification({ to, testerEmail, total, now = new Date(), id }) {
  if (/[\r\n]/.test(testerEmail) || /[\r\n]/.test(to)) {
    throw new Error('Line breaks are not allowed in addresses');
  }
  const body = [
    `${testerEmail} just joined the Stylists Center Android test list.`,
    '',
    `People on the list: ${String(total)}.`,
    '',
    'To let them install the app, add the address in Play Console:',
    'Testing > Internal testing > Testers > your email list.',
    PLAY_TESTERS_URL,
    '',
    'Once added, they can join with the opt-in link on stylistscenter.com.',
    '',
    '(Sent automatically by the stylistscenter.com sign-up form.)',
  ].join('\r\n');
  return [
    `From: Stylists Center <${FROM}>`,
    `To: ${to}`,
    `Subject: New Android tester: ${testerEmail}`,
    `Date: ${now.toUTCString()}`,
    `Message-ID: <${id}@stylistscenter.com>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    body,
    '',
  ].join('\r\n');
}

/**
 * Sends the notification. Never throws: a sign-up is already saved by the time
 * this runs, and a mail problem must not turn it into an error for the person.
 * `EmailMessage` comes from `cloudflare:email`, passed in so this module stays
 * importable outside Workers (for tests).
 */
export async function notifyNewTester(env, EmailMessage, testerEmail, total) {
  if (!env.NOTIFY || !env.NOTIFY_TO) return 'skipped';
  try {
    const raw = buildNotification({
      to: env.NOTIFY_TO,
      testerEmail,
      total,
      id: crypto.randomUUID(),
    });
    await env.NOTIFY.send(new EmailMessage(FROM, env.NOTIFY_TO, raw));
    return 'sent';
  } catch (error) {
    console.error('Tester notification failed:', error);
    return 'failed';
  }
}
