// Contact form endpoint for Vercel. Replaces Netlify Forms.
// Each inquiry is saved as a private JSON file in the "lionsgate-inquiries"
// Vercel Blob store (Vercel -> Storage -> lionsgate-inquiries -> Browser).
// Optional email notice: set RESEND_API_KEY and INQUIRY_TO (and optionally
// INQUIRY_FROM) in the Vercel project's environment variables.
import { put } from '@vercel/blob';

const FIELDS = { name: 200, email: 320, interest: 40, size: 120, date: 200, message: 5000 };

function clean(v, max) {
  return String(v == null ? '' : v).trim().slice(0, max);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method' });
  }
  let body = req.body || {};
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = Object.fromEntries(new URLSearchParams(body)); }
  }
  // Honeypot: bots fill the hidden field. Pretend success, store nothing.
  if (body['bot-field']) return res.status(200).json({ ok: true });

  const entry = {};
  for (const [k, max] of Object.entries(FIELDS)) entry[k] = clean(body[k], max);
  if (!entry.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry.email)) {
    return res.status(400).json({ ok: false, error: 'name and a valid email are required' });
  }
  const receivedAt = new Date().toISOString();
  const record = { ...entry, receivedAt, source: 'lionsgatevenue.com contact form' };

  try {
    const stamp = receivedAt.replace(/[:.]/g, '-');
    await put(`inquiries/${stamp}.json`, JSON.stringify(record, null, 2), {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: true,
    });
  } catch (err) {
    console.error('inquiry store failed', err);
    return res.status(500).json({ ok: false, error: 'store' });
  }

  const { RESEND_API_KEY, INQUIRY_TO, INQUIRY_FROM } = process.env;
  if (RESEND_API_KEY && INQUIRY_TO) {
    try {
      const text = Object.entries(entry).map(([k, v]) => `${k}: ${v || '-'}`).join('\n');
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: INQUIRY_FROM || 'Lionsgate <onboarding@resend.dev>',
          to: INQUIRY_TO.split(',').map(s => s.trim()),
          reply_to: entry.email,
          subject: `New Lionsgate inquiry from ${entry.name}`,
          text,
        }),
      });
      if (!r.ok) {
        console.error('inquiry email failed (inquiry was still saved)', r.status, await r.text().catch(() => ''));
      }
    } catch (err) {
      console.error('inquiry email failed (inquiry was still saved)', err);
    }
  }
  return res.status(200).json({ ok: true });
}
