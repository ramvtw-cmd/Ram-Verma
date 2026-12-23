# Blox Fruits Carry & Spawn Services Booking Site

A zero-dependency Node.js booking website and owner dashboard for your Blox Fruits carry & boss-spawn services.

## Features
- **Live Pricing Tiers:** Clients choose **Pay First (100%)**, **Pay Middle (150%)**, or **Pay Last (200%)**, and all 14 services update live.
- **Cart & Order Form:** Buyers select services/quantities, click fruit chips to build their offer, and submit their **Roblox Username**, **Discord Username**, **Sea**, **Fruits Offered**, and **Notes**.
- **Owner Dashboard (`/admin`):** Protected by an admin PIN (default `1234` — change it in Settings). View all bookings, filter by status, mark orders `In Progress` / `Completed` / `Cancelled`, and toggle shop status (`Open`, `Busy`, `Closed`).
- **Discord Webhook Alerts:** Paste a Discord channel webhook URL in `/admin` Settings to get an instant embed notification every time a player books a service.

## Run Locally
```bash
node server.js
```
Then open:
- Client Booking Page: `http://localhost:3000`
- Owner Dashboard: `http://localhost:3000/admin` (Default PIN: `1234`)

## Putting It Online for Players
To share a public link with Roblox/Discord players:
- **Free Cloud Hosting:** Deploy this folder as a Node Web Service (`node server.js`) on **Render**, **Railway**, or **Replit**, or
- **Quick Tunnel from Your PC:** Run `node server.js` and expose port `3000` with Cloudflare Tunnel (`cloudflared tunnel --url http://localhost:3000`) or ngrok.
