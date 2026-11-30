# Plan A Track (plannertech.in)

Multi-tenant SaaS for catering businesses in India: enquiries, quotations and bookings, menu, packages
and recipes, kitchen, purchase and stock, cutlery, staff, GST billing, reports, and client documents
(quotation, confirmation, menu card, invoice, menu on the caterer's letterhead) in English, Hindi and Gujarati.

- Live: https://plannertech.in (admin at `/admin`)
- Runs on a DigitalOcean droplet: Next.js 16 on Node 22, PostgreSQL 16 with row-level security per tenant,
  sign-in with bcrypt and signed tokens, uploaded files on the server, PDFs made with headless Chrome.

**Start with [CLAUDE.md](CLAUDE.md).** It has the server layout, the settings, how to run it locally
(Windows notes included), how to deploy, how the code fits together, every feature built so far, and the
rules for changing it. The product roadmap is in `docs/ROADMAP.md`.

```bash
npm ci
npm run build     # needs Node 22 and a .env.local (see CLAUDE.md, "Settings")
npm run start -- -p 3210
```
