const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const PUBLIC_DIR = path.join(__dirname, "public");
const CONFIG_PATH = path.join(DATA_DIR, "config.json");
const BOOKINGS_PATH = path.join(DATA_DIR, "bookings.json");
const VOUCHES_PATH = path.join(DATA_DIR, "vouches.json");
const MESSAGES_PATH = path.join(DATA_DIR, "messages.json");
const SERVICES_PATH = path.join(DATA_DIR, "services.json");

const DEFAULT_SERVICES = [
  {
    id: "normal-raid",
    name: "1 Normal Raid",
    category: "Raids",
    description: "Flame, Ice, Dark, Quake, Light, Magma, Rumble, etc. Full carry.",
    baseMin: 2,
    baseMax: 2,
    sea: "2nd / 3rd Sea"
  },
  {
    id: "law-raid",
    name: "Law (Order) Raid",
    category: "Raids",
    description: "Order microchip raid carry for Cyborg / Core Brain / fragments.",
    baseMin: 2.5,
    baseMax: 5,
    sea: "2nd Sea"
  },
  {
    id: "advanced-raid",
    name: "1 Advanced Raid (Dough / Phoenix)",
    category: "Raids",
    description: "Includes 1,000-fragment / 1M+ fruit chip + full solo carry.",
    baseMin: 5,
    baseMax: 5,
    sea: "2nd / 3rd Sea"
  },
  {
    id: "buddha-raid",
    name: "Buddha Raid Carry (2–3 Raids)",
    category: "Raids",
    description: "2 to 3 Buddha raids hosted and solo-carried for awakening.",
    baseMin: 10,
    baseMax: 10,
    sea: "2nd / 3rd Sea"
  },
  {
    id: "sea-beasts-small",
    name: "1–5 Sea Beasts (SB) Farming",
    category: "Sea Events",
    description: "Danger 4–6 Sea Beast hunt for Beli, fragments, and drops.",
    baseMin: 10,
    baseMax: 10,
    sea: "2nd / 3rd Sea"
  },
  {
    id: "rip-indra",
    name: "rip_indra (True Form) Spawn + Kill",
    category: "Boss Spawns",
    description: "God's Chalice + 3 Legendary Haki colors + kill carry (Tushita/portal unlock).",
    baseMin: 10,
    baseMax: 10,
    sea: "3rd Sea"
  },
  {
    id: "dough-king",
    name: "Dough King Spawn + Kill",
    category: "Boss Spawns",
    description: "Sweet Chalice + 500 Sea of Treats kills + Dough King kill (Mirror Fractal).",
    baseMin: 10,
    baseMax: 10,
    sea: "3rd Sea"
  },
  {
    id: "full-dough-awakening",
    name: "Full Dough Awakening (5–6 Raids)",
    category: "Raids",
    description: "Complete Dough raid sweep with chips provided to awaken all moves.",
    baseMin: 20,
    baseMax: 20,
    sea: "2nd / 3rd Sea"
  },
  {
    id: "v4-single-trial",
    name: "1 Race V4 Trial Win / 1 Gear",
    category: "Race V4",
    description: "Full Moon + Temple trial coordination so you win your trial gear.",
    baseMin: 30,
    baseMax: 30,
    sea: "3rd Sea"
  },
  {
    id: "bulk-normal-raids",
    name: "20+ Normal Raids (Bulk Bundle)",
    category: "Raids",
    description: "Massive fragment farm bundle (~20,000+ fragments) across 20+ raids.",
    baseMin: 40,
    baseMax: 40,
    sea: "2nd / 3rd Sea"
  },
  {
    id: "mirage-kitsune",
    name: "Mirage Island / Kitsune Shrine Hunt",
    category: "Sea Events",
    description: "Guided hunt for Mirage Island (Blue Gear) or Kitsune Shrine embers.",
    baseMin: 50,
    baseMax: 50,
    sea: "3rd Sea",
    gamepassAccepted: true
  },
  {
    id: "sea-beasts-bulk",
    name: "15 Sea Beasts (Bulk SB Farm)",
    category: "Sea Events",
    description: "Extended Sea Beast hunting session for heavy Beli & fragment farming.",
    baseMin: 60,
    baseMax: 60,
    sea: "2nd / 3rd Sea",
    gamepassAccepted: true
  },
  {
    id: "v4-full-max",
    name: "Full Race V4 Maxing (All Gears)",
    category: "Race V4",
    description: "Multiple trials & training sessions to fully max out your Race V4.",
    baseMin: 110,
    baseMax: 110,
    sea: "3rd Sea",
    gamepassAccepted: true
  },
  {
    id: "leviathan-hunt",
    name: "Leviathan Hunt (Spawn + Kill + Heart)",
    category: "Sea Events",
    description: "Beast Hunter crew + Spy bribe + Frozen Dimension + harpoon Heart to Tiki.",
    baseMin: 200,
    baseMax: 200,
    sea: "3rd Sea",
    gamepassAccepted: true
  }
];

const PAYMENT_TIERS = {
  first: { id: "first", label: "Pay First", multiplier: 1.0, percent: 100 },
  last: { id: "last", label: "Pay After Service", multiplier: 2.0, percent: 200 }
};

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png"
};

function defaultChannels() {
  return {
    description: "Official channels & videos uploaded by the owner.",
    youtubeUrl: "",
    discordUrl: "",
    robloxUrl: "",
    tiktokUrl: "",
    videos: []
  };
}

function ensureDataFiles() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(CONFIG_PATH)) {
    fs.writeFileSync(
      CONFIG_PATH,
      JSON.stringify(
        {
          shopName: "Blox Fruits Carry & Spawn Services",
          shopStatus: "open",
          adminPin: "1234",
          staffPin: "5678",
          staffAccounts: [],
          discordWebhookUrl: "",
          notice: "0-Vouch Starter Rates! Pay First (100%) or Pay After Service (200%).",
          channels: defaultChannels()
        },
        null,
        2
      )
    );
  }
  if (!fs.existsSync(BOOKINGS_PATH)) fs.writeFileSync(BOOKINGS_PATH, "[]");
  if (!fs.existsSync(VOUCHES_PATH)) fs.writeFileSync(VOUCHES_PATH, "[]");
  if (!fs.existsSync(MESSAGES_PATH)) fs.writeFileSync(MESSAGES_PATH, "[]");
  if (!fs.existsSync(SERVICES_PATH)) fs.writeFileSync(SERVICES_PATH, JSON.stringify(DEFAULT_SERVICES, null, 2));
}

const PATH_TO_KEY = new Map([
  [CONFIG_PATH, "config"],
  [BOOKINGS_PATH, "bookings"],
  [VOUCHES_PATH, "vouches"],
  [MESSAGES_PATH, "messages"],
  [SERVICES_PATH, "services"]
]);

const memoryStore = new Map();
let dbPool = null;

async function initDatabase() {
  ensureDataFiles();
  for (const [filePath, key] of PATH_TO_KEY.entries()) {
    try {
      memoryStore.set(key, JSON.parse(fs.readFileSync(filePath, "utf8")));
    } catch {
      memoryStore.set(key, key === "config" ? {} : []);
    }
  }

  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.log("Storage mode: local-disk (set DATABASE_URL for permanent PostgreSQL storage)");
    return;
  }

  const useSsl = !/localhost|127\.0\.0\.1/i.test(dbUrl);
  dbPool = new Pool({
    connectionString: dbUrl,
    ssl: useSsl ? { rejectUnauthorized: false } : false
  });

  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS app_store (
      key TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const res = await dbPool.query("SELECT key, data FROM app_store;");
  const existingKeys = new Set();
  for (const row of res.rows) {
    existingKeys.add(row.key);
    memoryStore.set(row.key, row.data);
  }

  for (const key of PATH_TO_KEY.values()) {
    if (!existingKeys.has(key)) {
      await dbPool.query(
        "INSERT INTO app_store (key, data, updated_at) VALUES ($1, $2::jsonb, NOW()) ON CONFLICT (key) DO NOTHING;",
        [key, JSON.stringify(memoryStore.get(key))]
      );
    }
  }

  console.log("Storage mode: PostgreSQL database connected (permanent)");
}

const dbReady = initDatabase().catch((err) => {
  console.error("Database initialization failed, falling back to local disk:", err.message);
  dbPool = null;
});

function getServices() {
  const list = readJson(SERVICES_PATH, DEFAULT_SERVICES);
  return Array.isArray(list) ? [...list].sort((a, b) => Number(a.baseMin) - Number(b.baseMin)) : DEFAULT_SERVICES;
}

function readJson(filePath, fallback) {
  const key = PATH_TO_KEY.get(filePath);
  if (key && memoryStore.has(key)) {
    return JSON.parse(JSON.stringify(memoryStore.get(key)));
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

async function writeJson(filePath, data) {
  const key = PATH_TO_KEY.get(filePath);
  if (key) {
    memoryStore.set(key, JSON.parse(JSON.stringify(data)));
  }
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // Ignore local filesystem write errors on read-only containers
  }
  if (dbPool && key) {
    await dbPool.query(
      "INSERT INTO app_store (key, data, updated_at) VALUES ($1, $2::jsonb, NOW()) ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW();",
      [key, JSON.stringify(data)]
    );
  }
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function readRequestBody(req, limitBytes = 1024 * 100) {
  return new Promise((resolve, reject) => {
    let data = "";
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      data += chunk;
    });
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function formatMillion(val) {
  const rounded = Math.round(val * 100) / 100;
  return `${rounded}M`;
}

function formatRange(min, max) {
  if (min === max) return formatMillion(min);
  return `${formatMillion(min)} – ${formatMillion(max)}`;
}

function isAuthorized(req, config) {
  const pin = req.headers["x-admin-pin"];
  const expectedPin = process.env.ADMIN_PIN || config.adminPin;
  return typeof pin === "string" && pin === String(expectedPin);
}

function getAuthInfo(req, config) {
  if (isAuthorized(req, config)) return { role: "owner", staffUser: "Owner" };
  const staffPin = req.headers["x-staff-pin"];
  const staffUser = String(req.headers["x-staff-user"] || "").trim();
  const accounts = Array.isArray(config.staffAccounts) ? config.staffAccounts : [];

  if (typeof staffPin === "string" && staffPin && staffUser) {
    const matched = accounts.find(
      (a) => a.username.toLowerCase() === staffUser.toLowerCase() && String(a.pin) === staffPin
    );
    if (matched) {
      return { role: "staff", staffUser: matched.username };
    }
    if (accounts.length === 0) {
      const fallbackPin =
        process.env.STAFF_PIN !== undefined
          ? process.env.STAFF_PIN
          : config.staffPin !== undefined
            ? config.staffPin
            : "5678";
      if (fallbackPin && staffPin === String(fallbackPin)) {
        return { role: "staff", staffUser };
      }
    }
  }
  return null;
}

function getAuthRole(req, config) {
  const info = getAuthInfo(req, config);
  return info ? info.role : null;
}

function getWebhookUrl(config) {
  return process.env.DISCORD_WEBHOOK_URL || config.discordWebhookUrl || "";
}

async function postWebhook(webhookUrl, payload) {
  if (!webhookUrl || !/^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\//i.test(webhookUrl)) {
    return { sent: false, reason: "No valid webhook URL configured" };
  }
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    return { sent: response.ok, status: response.status };
  } catch (err) {
    return { sent: false, reason: err.message };
  }
}

async function sendDiscordBookingAlert(webhookUrl, booking) {
  const itemsText = booking.items
    .map((item) => `• **${item.quantity}x ${item.name}** (${formatRange(item.lineMin, item.lineMax)})`)
    .join("\n");

  return postWebhook(webhookUrl, {
    username: "Blox Fruits Booking Bot",
    embeds: [
      {
        title: `⚡ New Checkout Request — ${booking.id}`,
        color: 0x0284c7,
        fields: [
          { name: "Roblox User", value: booking.robloxUsername, inline: true },
          { name: "Discord User", value: booking.discordUsername || "—", inline: true },
          { name: "Payment Timing", value: `${booking.paymentTierLabel} (${booking.paymentPercent}%)`, inline: true },
          { name: "Order Total", value: formatRange(booking.totalMin, booking.totalMax), inline: true },
          { name: "Selected Payment Value", value: formatMillion(booking.selectedPaymentValue || 0), inline: true },
          { name: "Payment Method", value: booking.paymentMethod || "Physical Fruits", inline: true },
          { name: "Items Offered", value: booking.fruitsOffered || "Not specified", inline: false },
          { name: "Checked-Out Services", value: itemsText || "None" },
          { name: "Client Notes", value: booking.notes || "No extra notes" }
        ],
        timestamp: booking.createdAt
      }
    ]
  });
}

async function sendDiscordChatAlert(webhookUrl, thread, msg) {
  return postWebhook(webhookUrl, {
    username: "Blox Fruits Chat Bot",
    embeds: [
      {
        title: `💬 New Message from ${thread.customerName}`,
        description: msg.text,
        color: 0x059669,
        fields: [
          { name: "Thread ID", value: thread.threadId, inline: true },
          { name: "Contact", value: thread.contact || "Not provided", inline: true }
        ],
        timestamp: msg.createdAt
      }
    ]
  });
}

function serveStatic(req, res, pathname) {
  let target = pathname === "/" ? "/index.html" : pathname;
  if (target === "/admin" || target === "/owner") target = "/admin.html";
  if (target === "/staff") target = "/staff.html";

  const safePath = path.normalize(target).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(PUBLIC_DIR, safePath);

  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(fullPath, (err, content) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  await dbReady;
  const urlObj = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = urlObj.pathname;

  try {
    if (pathname === "/api/health" && req.method === "GET") {
      return sendJson(res, 200, { ok: true, storage: dbPool ? "postgresql" : "local-disk" });
    }
    // Public catalog & channels
    if (pathname === "/api/services" && req.method === "GET") {
      const config = readJson(CONFIG_PATH, {});
      const channels = { ...defaultChannels(), ...(config.channels || {}) };
      if (!Array.isArray(channels.videos)) channels.videos = [];
      return sendJson(res, 200, {
        shopName: config.shopName || "Blox Fruits Carry & Spawn Services",
        shopStatus: config.shopStatus || "open",
        notice: config.notice || "",
        channels,
        paymentTiers: PAYMENT_TIERS,
        services: getServices()
      });
    }

    // Public order progress lookup (by Roblox username or Booking ID)
    if (pathname === "/api/progress" && req.method === "GET") {
      const roblox = String(urlObj.searchParams.get("robloxUsername") || "").trim().toLowerCase();
      const id = String(urlObj.searchParams.get("id") || "").trim().toUpperCase();
      const idsParam = String(urlObj.searchParams.get("ids") || "").trim();
      const idSet = new Set(
        idsParam
          .split(",")
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
      );
      if (id) idSet.add(id);

      const bookings = readJson(BOOKINGS_PATH, []);
      const matches = bookings
        .filter((b) => {
          if (roblox && b.robloxUsername.toLowerCase() === roblox) return true;
          if (idSet.size > 0 && idSet.has(b.id)) return true;
          return false;
        })
        .map((b) => ({
          id: b.id,
          createdAt: b.createdAt,
          status: b.status,
          robloxUsername: b.robloxUsername,
          paymentTierLabel: b.paymentTierLabel,
          paymentPercent: b.paymentPercent,
          totalMin: b.totalMin,
          totalMax: b.totalMax,
          selectedPaymentValue: b.selectedPaymentValue || 0,
          fruitsOffered: b.fruitsOffered,
          items: b.items.map((i) => ({ name: i.name, quantity: i.quantity, lineMin: i.lineMin, lineMax: i.lineMax })),
          assignedTo: b.assignedTo || "",
          ownerNotes: b.ownerNotes || ""
        }));

      return sendJson(res, 200, { orders: matches });
    }

    // Checkout / Create booking
    if (pathname === "/api/bookings" && req.method === "POST") {
      const config = readJson(CONFIG_PATH, {});
      if (config.shopStatus === "closed") {
        return sendJson(res, 400, { error: "Shop is currently closed for new bookings." });
      }

      const body = await readRequestBody(req);
      const robloxUsername = String(body.robloxUsername || "").trim().slice(0, 50);
      const discordUsername = String(body.discordUsername || "").trim().slice(0, 50);
      const sea = String(body.sea || "Third Sea").trim().slice(0, 30);
      const playerLevel = String(body.playerLevel || "").trim().slice(0, 15);
      const paymentMethod = String(body.paymentMethod || "Physical Fruits").trim().slice(0, 50);
      const fruitsOffered = String(body.fruitsOffered || "").trim().slice(0, 250);
      const selectedPaymentValue = Math.max(0, Number(body.selectedPaymentValue) || 0);
      const notes = String(body.notes || "").trim().slice(0, 500);
      const paymentTiming = PAYMENT_TIERS[body.paymentTiming] ? body.paymentTiming : "first";
      const tier = PAYMENT_TIERS[paymentTiming];

      if (!robloxUsername) {
        return sendJson(res, 400, { error: "Roblox username is required." });
      }
      if (!Array.isArray(body.items) || body.items.length === 0) {
        return sendJson(res, 400, { error: "Please tick at least one service to checkout." });
      }

      const serviceMap = new Map(getServices().map((s) => [s.id, s]));
      const calculatedItems = [];
      let totalMin = 0;
      let totalMax = 0;

      for (const rawItem of body.items) {
        const svc = serviceMap.get(rawItem.id);
        if (!svc) continue;
        const itemTier = PAYMENT_TIERS[rawItem.paymentTiming] ? PAYMENT_TIERS[rawItem.paymentTiming] : tier;
        const qty = Math.max(1, Math.min(50, parseInt(rawItem.quantity, 10) || 1));
        const unitMin = svc.baseMin * itemTier.multiplier;
        const unitMax = svc.baseMax * itemTier.multiplier;
        const lineMin = Math.round(unitMin * qty * 100) / 100;
        const lineMax = Math.round(unitMax * qty * 100) / 100;
        totalMin += lineMin;
        totalMax += lineMax;
        calculatedItems.push({
          id: svc.id,
          name: svc.name,
          quantity: qty,
          paymentTiming: itemTier.id,
          paymentLabel: itemTier.label,
          unitMin,
          unitMax,
          lineMin,
          lineMax
        });
      }

      if (calculatedItems.length === 0) {
        return sendJson(res, 400, { error: "No valid services were selected." });
      }

      const booking = {
        id: "BF-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
        createdAt: new Date().toISOString(),
        status: "pending",
        robloxUsername,
        discordUsername,
        sea,
        playerLevel,
        paymentTiming: tier.id,
        paymentTierLabel: tier.label,
        paymentPercent: tier.percent,
        paymentMethod,
        selectedPaymentValue: Math.round(selectedPaymentValue * 100) / 100,
        items: calculatedItems,
        totalMin: Math.round(totalMin * 100) / 100,
        totalMax: Math.round(totalMax * 100) / 100,
        fruitsOffered,
        notes,
        assignedTo: "",
        ownerNotes: ""
      };

      const bookings = readJson(BOOKINGS_PATH, []);
      bookings.unshift(booking);
      await writeJson(BOOKINGS_PATH, bookings);

      const webhookResult = await sendDiscordBookingAlert(getWebhookUrl(config), booking);
      return sendJson(res, 201, { booking, webhookSent: webhookResult.sent });
    }

    // Owner & Staff Bookings (list & update; delete stays owner-only)
    if (pathname === "/api/bookings" && req.method === "GET") {
      const config = readJson(CONFIG_PATH, {});
      if (!getAuthRole(req, config)) return sendJson(res, 401, { error: "Invalid PIN." });
      return sendJson(res, 200, { bookings: readJson(BOOKINGS_PATH, []) });
    }

    if (pathname.startsWith("/api/bookings/") && req.method === "PATCH") {
      const config = readJson(CONFIG_PATH, {});
      const auth = getAuthInfo(req, config);
      if (!auth) return sendJson(res, 401, { error: "Invalid username or PIN." });
      const id = decodeURIComponent(pathname.slice("/api/bookings/".length));
      const body = await readRequestBody(req);
      const bookings = readJson(BOOKINGS_PATH, []);
      const idx = bookings.findIndex((b) => b.id === id);
      if (idx === -1) return sendJson(res, 404, { error: "Booking not found." });
      const allowedStatuses = new Set(["pending", "approved", "next_is_you", "in_progress", "completed", "cancelled"]);
      if (body.status && allowedStatuses.has(body.status)) bookings[idx].status = body.status;
      if (typeof body.ownerNotes === "string") bookings[idx].ownerNotes = body.ownerNotes.slice(0, 500);
      if (auth.role === "staff" && body.assignedTo !== undefined) {
        bookings[idx].assignedTo = auth.staffUser;
      } else if (typeof body.assignedTo === "string") {
        bookings[idx].assignedTo = body.assignedTo.trim().slice(0, 50);
      }
      await writeJson(BOOKINGS_PATH, bookings);
      return sendJson(res, 200, { booking: bookings[idx] });
    }

    if (pathname.startsWith("/api/bookings/") && req.method === "DELETE") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      const id = decodeURIComponent(pathname.slice("/api/bookings/".length));
      const bookings = readJson(BOOKINGS_PATH, []);
      const next = bookings.filter((b) => b.id !== id);
      if (next.length === bookings.length) return sendJson(res, 404, { error: "Booking not found." });
      await writeJson(BOOKINGS_PATH, next);
      return sendJson(res, 200, { deleted: id });
    }

    // Vouches (public visible + count of services purchased)
    if (pathname === "/api/vouches" && req.method === "GET") {
      const vouches = readJson(VOUCHES_PATH, []).filter((v) => v.approved !== false);
      return sendJson(res, 200, { vouches });
    }

    if (pathname === "/api/vouches" && req.method === "POST") {
      const body = await readRequestBody(req);
      const customerName = String(body.customerName || "").trim().slice(0, 50);
      const serviceName = String(body.serviceName || "").trim().slice(0, 80);
      const servicesPurchasedCount = Math.max(1, Math.min(999, parseInt(body.servicesPurchasedCount, 10) || 1));
      const comment = String(body.comment || "").trim().slice(0, 300);
      const rating = Math.max(1, Math.min(5, parseInt(body.rating, 10) || 5));

      if (!customerName || !serviceName || !comment) {
        return sendJson(res, 400, { error: "Name, service, and review comment are required." });
      }

      const vouch = {
        id: "V-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
        createdAt: new Date().toISOString(),
        customerName,
        servicesPurchasedCount,
        serviceName,
        rating,
        comment,
        approved: true
      };

      const vouches = readJson(VOUCHES_PATH, []);
      vouches.unshift(vouch);
      await writeJson(VOUCHES_PATH, vouches);
      return sendJson(res, 201, { vouch });
    }

    if (pathname === "/api/admin/vouches" && req.method === "GET") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      return sendJson(res, 200, { vouches: readJson(VOUCHES_PATH, []) });
    }

    if (pathname === "/api/admin/vouches" && req.method === "POST") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      const body = await readRequestBody(req);
      const customerName = String(body.customerName || "").trim().slice(0, 50);
      const serviceName = String(body.serviceName || "").trim().slice(0, 80);
      const servicesPurchasedCount = Math.max(1, Math.min(999, parseInt(body.servicesPurchasedCount, 10) || 1));
      const comment = String(body.comment || "").trim().slice(0, 300);
      const rating = Math.max(1, Math.min(5, parseInt(body.rating, 10) || 5));

      if (!customerName || !serviceName || !comment) {
        return sendJson(res, 400, { error: "Customer name, service, and comment are required." });
      }
      const vouch = {
        id: "V-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
        createdAt: new Date().toISOString(),
        customerName,
        servicesPurchasedCount,
        serviceName,
        rating,
        comment,
        approved: true
      };
      const vouches = readJson(VOUCHES_PATH, []);
      vouches.unshift(vouch);
      await writeJson(VOUCHES_PATH, vouches);
      return sendJson(res, 201, { vouch });
    }

    if (pathname.startsWith("/api/admin/vouches/") && req.method === "PATCH") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      const id = decodeURIComponent(pathname.slice("/api/admin/vouches/".length));
      const body = await readRequestBody(req);
      const vouches = readJson(VOUCHES_PATH, []);
      const idx = vouches.findIndex((v) => v.id === id);
      if (idx === -1) return sendJson(res, 404, { error: "Vouch not found." });
      if (typeof body.approved === "boolean") vouches[idx].approved = body.approved;
      await writeJson(VOUCHES_PATH, vouches);
      return sendJson(res, 200, { vouch: vouches[idx] });
    }

    if (pathname.startsWith("/api/admin/vouches/") && req.method === "DELETE") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      const id = decodeURIComponent(pathname.slice("/api/admin/vouches/".length));
      const vouches = readJson(VOUCHES_PATH, []);
      const next = vouches.filter((v) => v.id !== id);
      if (next.length === vouches.length) return sendJson(res, 404, { error: "Vouch not found." });
      await writeJson(VOUCHES_PATH, next);
      return sendJson(res, 200, { deleted: id });
    }

    // Chat with Owner (strictly 1 chat per player/username)
    if (pathname === "/api/chat" && req.method === "GET") {
      const threadId = String(urlObj.searchParams.get("threadId") || "").trim();
      const customerName = String(urlObj.searchParams.get("customerName") || "").trim().toLowerCase();
      const threads = readJson(MESSAGES_PATH, []);
      let thread = null;
      if (threadId) thread = threads.find((t) => t.threadId === threadId) || null;
      if (!thread && customerName) {
        thread = threads.find((t) => t.customerName.toLowerCase() === customerName) || null;
      }
      return sendJson(res, 200, { thread });
    }

    if (pathname === "/api/chat" && req.method === "POST") {
      const config = readJson(CONFIG_PATH, {});
      const body = await readRequestBody(req);
      const rawThreadId = String(body.threadId || "").trim().slice(0, 40);
      const customerName = String(body.customerName || "").trim().slice(0, 50);
      const contact = String(body.contact || "").trim().slice(0, 60);
      const text = String(body.text || "").trim().slice(0, 600);

      if (!customerName || !text) {
        return sendJson(res, 400, { error: "Your name or Roblox username and message are required." });
      }

      const threads = readJson(MESSAGES_PATH, []);
      // Enforce 1 chat per person (match by threadId or existing customerName)
      let thread = rawThreadId ? threads.find((t) => t.threadId === rawThreadId) : null;
      if (!thread) {
        thread = threads.find((t) => t.customerName.toLowerCase() === customerName.toLowerCase()) || null;
      }
      const now = new Date().toISOString();

      if (!thread) {
        thread = {
          threadId: "CHAT-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
          customerName,
          contact,
          createdAt: now,
          updatedAt: now,
          unreadByOwner: true,
          messages: []
        };
        threads.unshift(thread);
      } else {
        if (contact) thread.contact = contact;
        thread.updatedAt = now;
        thread.unreadByOwner = true;
      }

      const msg = {
        id: "M-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
        sender: "customer",
        senderName: thread.customerName,
        text,
        createdAt: now
      };
      thread.messages.push(msg);

      threads.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      await writeJson(MESSAGES_PATH, threads);

      await sendDiscordChatAlert(getWebhookUrl(config), thread, msg);
      return sendJson(res, 201, { thread });
    }

    if (pathname === "/api/admin/chats" && req.method === "GET") {
      const config = readJson(CONFIG_PATH, {});
      if (!getAuthRole(req, config)) return sendJson(res, 401, { error: "Invalid PIN." });
      return sendJson(res, 200, { threads: readJson(MESSAGES_PATH, []) });
    }

    if (pathname.startsWith("/api/admin/chats/") && pathname.endsWith("/reply") && req.method === "POST") {
      const config = readJson(CONFIG_PATH, {});
      const auth = getAuthInfo(req, config);
      if (!auth) return sendJson(res, 401, { error: "Invalid username or PIN." });
      const threadId = decodeURIComponent(pathname.slice("/api/admin/chats/".length, -"/reply".length));
      const body = await readRequestBody(req);
      const text = String(body.text || "").trim().slice(0, 600);
      if (!text) return sendJson(res, 400, { error: "Reply message cannot be empty." });

      const threads = readJson(MESSAGES_PATH, []);
      const thread = threads.find((t) => t.threadId === threadId);
      if (!thread) return sendJson(res, 404, { error: "Chat thread not found." });

      const senderLabel = auth.role === "owner" ? "Owner" : `Staff (${auth.staffUser})`;

      const now = new Date().toISOString();
      thread.messages.push({
        id: "M-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
        sender: "owner",
        senderName: senderLabel,
        text,
        createdAt: now
      });
      thread.updatedAt = now;
      thread.unreadByOwner = false;
      threads.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      await writeJson(MESSAGES_PATH, threads);
      return sendJson(res, 201, { thread });
    }

    if (pathname.startsWith("/api/admin/chats/") && req.method === "DELETE") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      const threadId = decodeURIComponent(pathname.slice("/api/admin/chats/".length));
      const threads = readJson(MESSAGES_PATH, []);
      const next = threads.filter((t) => t.threadId !== threadId);
      if (next.length === threads.length) return sendJson(res, 404, { error: "Thread not found." });
      await writeJson(MESSAGES_PATH, next);
      return sendJson(res, 200, { deleted: threadId });
    }

    // Owner-only Staff accounts management (username + PIN)
    if (pathname === "/api/admin/staff" && req.method === "GET") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      return sendJson(res, 200, { staffAccounts: Array.isArray(config.staffAccounts) ? config.staffAccounts : [] });
    }

    if (pathname === "/api/admin/staff" && req.method === "POST") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      const body = await readRequestBody(req);
      const username = String(body.username || "").trim().slice(0, 40);
      const pin = String(body.pin || "").trim().slice(0, 30);
      if (!username || pin.length < 4) {
        return sendJson(res, 400, { error: "Staff username and PIN (at least 4 characters) are required." });
      }
      if (!Array.isArray(config.staffAccounts)) config.staffAccounts = [];
      if (config.staffAccounts.some((a) => a.username.toLowerCase() === username.toLowerCase())) {
        return sendJson(res, 400, { error: "A staff member with that username already exists." });
      }
      const staff = {
        id: "STF-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
        username,
        pin,
        createdAt: new Date().toISOString()
      };
      config.staffAccounts.unshift(staff);
      await writeJson(CONFIG_PATH, config);
      return sendJson(res, 201, { staff, staffAccounts: config.staffAccounts });
    }

    if (pathname.startsWith("/api/admin/staff/") && req.method === "DELETE") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      const id = decodeURIComponent(pathname.slice("/api/admin/staff/".length));
      if (!Array.isArray(config.staffAccounts)) config.staffAccounts = [];
      const next = config.staffAccounts.filter((a) => a.id !== id);
      if (next.length === config.staffAccounts.length) return sendJson(res, 404, { error: "Staff member not found." });
      config.staffAccounts = next;
      await writeJson(CONFIG_PATH, config);
      return sendJson(res, 200, { deleted: id, staffAccounts: next });
    }

    // Owner-only Services CRUD (upload, update, delete)
    if (pathname === "/api/admin/services" && req.method === "GET") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      return sendJson(res, 200, { services: getServices() });
    }

    if (pathname === "/api/admin/services" && req.method === "POST") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      const body = await readRequestBody(req);
      const name = String(body.name || "").trim().slice(0, 90);
      const category = String(body.category || "Raids").trim().slice(0, 40) || "Raids";
      const description = String(body.description || "").trim().slice(0, 240);
      const sea = String(body.sea || "2nd / 3rd Sea").trim().slice(0, 30) || "2nd / 3rd Sea";
      const baseMin = Number(body.baseMin);
      const rawMax = body.baseMax === "" || body.baseMax == null ? baseMin : Number(body.baseMax);
      const baseMax = Number.isFinite(rawMax) && rawMax >= baseMin ? rawMax : baseMin;
      const gamepassAccepted = Boolean(body.gamepassAccepted);

      if (!name || !Number.isFinite(baseMin) || baseMin <= 0) {
        return sendJson(res, 400, { error: "Valid service name and Pay First price (> 0) are required." });
      }

      const list = readJson(SERVICES_PATH, DEFAULT_SERVICES);
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 28) || "service";
      const service = {
        id: `${slug}-${crypto.randomBytes(2).toString("hex")}`,
        name,
        category,
        description,
        baseMin: Math.round(baseMin * 100) / 100,
        baseMax: Math.round(baseMax * 100) / 100,
        sea,
        gamepassAccepted
      };
      list.push(service);
      await writeJson(SERVICES_PATH, list);
      return sendJson(res, 201, { service, services: getServices() });
    }

    if (pathname.startsWith("/api/admin/services/") && req.method === "PATCH") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      const id = decodeURIComponent(pathname.slice("/api/admin/services/".length));
      const body = await readRequestBody(req);
      const list = readJson(SERVICES_PATH, DEFAULT_SERVICES);
      const idx = list.findIndex((s) => s.id === id);
      if (idx === -1) return sendJson(res, 404, { error: "Service not found." });

      if (typeof body.name === "string" && body.name.trim()) list[idx].name = body.name.trim().slice(0, 90);
      if (typeof body.category === "string" && body.category.trim()) list[idx].category = body.category.trim().slice(0, 40);
      if (typeof body.description === "string") list[idx].description = body.description.trim().slice(0, 240);
      if (typeof body.sea === "string" && body.sea.trim()) list[idx].sea = body.sea.trim().slice(0, 30);
      if (body.baseMin !== undefined) {
        const mn = Number(body.baseMin);
        if (!Number.isFinite(mn) || mn <= 0) return sendJson(res, 400, { error: "Pay First price must be > 0." });
        list[idx].baseMin = Math.round(mn * 100) / 100;
      }
      if (body.baseMax !== undefined) {
        const mx = body.baseMax === "" || body.baseMax === null ? list[idx].baseMin : Number(body.baseMax);
        list[idx].baseMax = Number.isFinite(mx) && mx >= list[idx].baseMin ? Math.round(mx * 100) / 100 : list[idx].baseMin;
      }
      if (typeof body.gamepassAccepted === "boolean") list[idx].gamepassAccepted = body.gamepassAccepted;

      await writeJson(SERVICES_PATH, list);
      return sendJson(res, 200, { service: list[idx], services: getServices() });
    }

    if (pathname.startsWith("/api/admin/services/") && req.method === "DELETE") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      const id = decodeURIComponent(pathname.slice("/api/admin/services/".length));
      const list = readJson(SERVICES_PATH, DEFAULT_SERVICES);
      const next = list.filter((s) => s.id !== id);
      if (next.length === list.length) return sendJson(res, 404, { error: "Service not found." });
      await writeJson(SERVICES_PATH, next);
      return sendJson(res, 200, { deleted: id, services: getServices() });
    }

    // Owner-only Links & Videos upload/delete
    if (pathname === "/api/admin/videos" && req.method === "POST") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      const body = await readRequestBody(req);
      const allowedTypes = new Set(["roblox", "channel", "video"]);
      const type = allowedTypes.has(body.type) ? body.type : "video";
      const title = String(body.title || "").trim().slice(0, 100);
      const url = String(body.url || "").trim().slice(0, 300);
      if (!title || !/^https?:\/\//i.test(url)) {
        return sendJson(res, 400, { error: "Valid title and http(s) URL are required." });
      }
      if (!config.channels) config.channels = defaultChannels();
      if (!Array.isArray(config.channels.videos)) config.channels.videos = [];
      const video = {
        id: "VID-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
        type,
        title,
        url,
        addedAt: new Date().toISOString()
      };
      config.channels.videos.unshift(video);
      await writeJson(CONFIG_PATH, config);
      return sendJson(res, 201, { video, videos: config.channels.videos });
    }

    if (pathname.startsWith("/api/admin/videos/") && req.method === "DELETE") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      const id = decodeURIComponent(pathname.slice("/api/admin/videos/".length));
      if (!config.channels || !Array.isArray(config.channels.videos)) {
        return sendJson(res, 404, { error: "Video not found." });
      }
      const next = config.channels.videos.filter((v) => v.id !== id);
      if (next.length === config.channels.videos.length) {
        return sendJson(res, 404, { error: "Video not found." });
      }
      config.channels.videos = next;
      await writeJson(CONFIG_PATH, config);
      return sendJson(res, 200, { deleted: id, videos: next });
    }

    // Config
    if (pathname === "/api/config" && req.method === "GET") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      const channels = { ...defaultChannels(), ...(config.channels || {}) };
      return sendJson(res, 200, {
        shopName: config.shopName,
        shopStatus: config.shopStatus,
        notice: config.notice,
        staffPin: config.staffPin ?? "5678",
        discordWebhookUrl: config.discordWebhookUrl || "",
        storageMode: dbPool ? "postgresql" : "local-disk",
        channels
      });
    }

    if (pathname === "/api/config" && req.method === "POST") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      const body = await readRequestBody(req);
      if (typeof body.shopName === "string" && body.shopName.trim()) {
        config.shopName = body.shopName.trim().slice(0, 80);
      }
      if (["open", "busy", "closed"].includes(body.shopStatus)) {
        config.shopStatus = body.shopStatus;
      }
      if (typeof body.notice === "string") {
        config.notice = body.notice.trim().slice(0, 200);
      }
      if (typeof body.discordWebhookUrl === "string") {
        config.discordWebhookUrl = body.discordWebhookUrl.trim().slice(0, 300);
      }
      if (typeof body.newAdminPin === "string" && body.newAdminPin.trim().length >= 4) {
        config.adminPin = body.newAdminPin.trim().slice(0, 30);
      }
      if (typeof body.staffPin === "string") {
        config.staffPin = body.staffPin.trim().slice(0, 30);
      }
      if (body.channels && typeof body.channels === "object") {
        const existingVideos = Array.isArray(config.channels?.videos) ? config.channels.videos : [];
        config.channels = {
          description: String(body.channels.description || "").trim().slice(0, 220),
          youtubeUrl: String(body.channels.youtubeUrl || "").trim().slice(0, 300),
          discordUrl: String(body.channels.discordUrl || "").trim().slice(0, 300),
          robloxUrl: String(body.channels.robloxUrl || "").trim().slice(0, 300),
          tiktokUrl: String(body.channels.tiktokUrl || "").trim().slice(0, 300),
          videos: existingVideos
        };
      }
      await writeJson(CONFIG_PATH, config);
      return sendJson(res, 200, {
        saved: true,
        shopName: config.shopName,
        shopStatus: config.shopStatus,
        notice: config.notice,
        discordWebhookUrl: config.discordWebhookUrl,
        staffPin: config.staffPin ?? "5678",
        channels: config.channels
      });
    }

    if (pathname === "/api/test-webhook" && req.method === "POST") {
      const config = readJson(CONFIG_PATH, {});
      if (!isAuthorized(req, config)) return sendJson(res, 401, { error: "Invalid admin PIN." });
      const sampleBooking = {
        id: "BF-TEST01",
        createdAt: new Date().toISOString(),
        robloxUsername: "TestPirate123",
        discordUsername: "testpirate",
        sea: "Third Sea",
        playerLevel: "2450",
        paymentTierLabel: "Pay First",
        paymentPercent: 100,
        paymentMethod: "Physical Fruits",
        selectedPaymentValue: 10,
        totalMin: 10,
        totalMax: 10,
        fruitsOffered: "Buddha (10M)",
        items: [{ name: "Dough King Spawn + Kill", quantity: 1, lineMin: 10, lineMax: 10 }],
        notes: "Test notification from your Admin Dashboard."
      };
      const result = await sendDiscordBookingAlert(getWebhookUrl(config), sampleBooking);
      return sendJson(res, result.sent ? 200 : 400, result);
    }

    return serveStatic(req, res, pathname);
  } catch (err) {
    return sendJson(res, 500, { error: err.message || "Internal server error" });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Blox Fruits Services running at http://localhost:${PORT}`);
  console.log(`Owner Dashboard available at http://localhost:${PORT}/owner`);
  console.log(`Staff Panel available at http://localhost:${PORT}/staff`);
});
