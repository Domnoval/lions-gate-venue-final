# Move lionsgatevenue.com from Netlify to Vercel (Dec 2026)

Netlify suspends the team's projects around Dec 20, 2026 (billing). The site
now also runs on the Vercel project `lionsgate-photos` (team Quantum Tonic),
which already builds this repo from `main`.

## What changed in the code
- `api/contact.js`: Vercel function that replaces Netlify Forms. Each inquiry is
  saved as a private JSON file in the Vercel Blob store `lionsgate-inquiries`
  (Vercel -> Storage -> lionsgate-inquiries -> Browser, folder `inquiries/`).
  Optional email notice: set `RESEND_API_KEY` + `INQUIRY_TO` (+ `INQUIRY_FROM`).
- `index.html`: the form posts JSON to `/api/contact`; on Netlify (no `/api`)
  it falls back to Netlify Forms, so merging before the DNS switch is safe.
- `vercel.json`: same headers as `netlify.toml`.
- `package.json`: `@vercel/blob` for the function.
- Supabase CMS is unchanged (browser-side, works on any host).

## DNS switch (operator, at Hostinger)
Today `lionsgatevenue.com` uses Netlify DNS (NS1 nameservers). No MX records,
so no mail on the domain. Before switching, open Netlify -> Domains ->
lionsgatevenue.com -> DNS records and note anything besides the Netlify site
records (e.g. TXT verifications) to recreate on Vercel.

1. Vercel project has `lionsgatevenue.com` and `www.lionsgatevenue.com`
   (www redirects to the apex).
2. Hostinger -> Domains -> lionsgatevenue.com -> DNS / Nameservers ->
   "Change nameservers" -> `ns1.vercel-dns.com`, `ns2.vercel-dns.com`.
   (Alternative: Hostinger's own nameservers with `A @ 76.76.21.21` and
   `CNAME www cname.vercel-dns.com`.)
3. Wait for propagation, then check https://lionsgatevenue.com loads, the
   padlock is valid, and a test inquiry lands in the Blob store.
4. Supabase Auth: if admin login uses redirects, keep `https://lionsgatevenue.com`
   in Authentication -> URL Configuration (unchanged domain, so usually nothing to do).

## Rollback
Put the four NS1 nameservers back at Hostinger while Netlify is still up.
