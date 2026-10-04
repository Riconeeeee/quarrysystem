# Quarry Truck Monitoring – Standalone (no database server)

Same system, but **no Supabase and no online database**. Everything is saved in the browser (localStorage).

## Run it
Install Node.js 18+ from https://nodejs.org, then in this folder:
```bash
npm install
npm run dev        # open http://localhost:5173
```
No `.env` file is needed.

## First login (starter accounts – change the passwords in Users)
| Role | Email | Password |
|---|---|---|
| Admin | admin@quarry.test | Admin#12345 |
| Staff | staff@quarry.test | Staff#12345 |
| Viewer | viewer@quarry.test | Viewer#12345 |

Admin → **Users** to add accounts, change roles and reset passwords.
Admin → **Backup & Settings** to set the business name (printed on reports), load sample data to try things out, and download/restore backups.

## Important limits of a no-database version
- Data exists **only in the browser on the computer you use**. Staff and family on other phones/computers will NOT see it.
- Clearing browser data, or using a different browser/profile, loses the records → **download a backup regularly**.
- Logins protect the screens but are not real security: anyone who can open this browser's developer tools can read the data.
- For multi-user, multi-device use (family monitoring from their own phones) you need a shared database (the Supabase version, or a small server).

## Build for hosting on one computer
`npm run build`, then serve `dist/` (e.g. `npx serve dist`) and open it from that same computer.
