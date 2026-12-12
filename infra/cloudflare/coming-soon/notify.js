/* global crypto, console, btoa, TextEncoder */
// Emails the team when someone new joins the Android test list, so they can be
// added to Play Console's closed testing list. Sent with Cloudflare Email
// Routing's send_email binding (NOTIFY), which only delivers to addresses
// verified in Email Routing. The recipient is the NOTIFY_TO secret, so no
// personal address sits in the repo. Without both, nothing is sent. Each email
// carries the whole list as a CSV attachment, ready to upload to Play Console.

/** Play Console → Stylists Center → Closed testing (Alpha) → Testers, where testers are added. */
export const PLAY_TESTERS_URL =
  'https://play.google.com/console/u/0/developers/6890568026206656324/app/4973397028013909800/tracks/4699488715866231086?tab=testers';

const FROM = 'testers@stylistscenter.com';
const CSV_NAME = 'stylists-center-testers.csv';

/** One address per line, no header: the format Play Console's tester email lists accept. */
export function testersCsv(emails) {
  return emails.join('\n') + (emails.length ? '\n' : '');
}

/** Base64 of the UTF-8 text, wrapped at 76 characters as MIME requires. */
function base64Lines(text) {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return (btoa(binary).match(/.{1,76}/g) || ['']).join('\r\n');
}

/**
 * A plain-text RFC 5322 message. `testerEmail` has already passed the sign-up
 * check, which allows no whitespace, so it can't smuggle extra header lines;
 * the check here is a second guard in case that ever changes.
 */
export function buildNotification({ to, testerEmail, emails, now = new Date(), id }) {
  if (/[\r\n]/.test(testerEmail) || /[\r\n]/.test(to)) {
    throw new Error('Line breaks are not allowed in addresses');
  }
  const boundary = `sc-${id}`;
  const body = [
    `${testerEmail} just joined the Stylists Center Android test list.`,
    '',
    `People on the list: ${String(emails.length)}. The full list is attached as ${CSV_NAME}.`,
    '',
    'To let them install the app, add them in Play Console:',
    'Testing > Closed testing > Alpha > Testers > your email list. Either type the',
    'new address, or upload the attached file to replace the list in one go.',
    PLAY_TESTERS_URL,
    '',
    'Once added, they tap Become a tester on the opt-in page (linked from stylistscenter.com).',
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
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    body,
    `--${boundary}`,
    `Content-Type: text/csv; charset=utf-8; name="${CSV_NAME}"`,
    `Content-Disposition: attachment; filename="${CSV_NAME}"`,
    'Content-Transfer-Encoding: base64',
    '',
    base64Lines(testersCsv(emails)),
    `--${boundary}--`,
    '',
  ].join('\r\n');
}

/**
 * Sends the notification. Never throws: a sign-up is already saved by the time
 * this runs, and a mail problem must not turn it into an error for the person.
 * `EmailMessage` comes from `cloudflare:email`, passed in so this module stays
 * importable outside Workers (for tests).
 */
export async function notifyNewTester(env, EmailMessage, testerEmail, emails) {
  if (!env.NOTIFY || !env.NOTIFY_TO) return 'skipped';
  try {
    const raw = buildNotification({
      to: env.NOTIFY_TO,
      testerEmail,
      emails,
      id: crypto.randomUUID(),
    });
    await env.NOTIFY.send(new EmailMessage(FROM, env.NOTIFY_TO, raw));
    return 'sent';
  } catch (error) {
    console.error('Tester notification failed:', error);
    return 'failed';
  }
}
