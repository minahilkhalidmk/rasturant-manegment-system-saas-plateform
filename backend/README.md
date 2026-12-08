# Top Wok — API

Express + Prisma backend for the Top Wok ordering site.

See the root [README](../README.md) for environment variables, Revolut keys, database seeding and cPanel (domain.pk) deployment.

```bash
cp .env.example .env
npm install
npx prisma db push
npx prisma db seed
npm run dev        # http://localhost:5000
```

cPanel starts the compiled server through `app.js` (Phusion Passenger).
