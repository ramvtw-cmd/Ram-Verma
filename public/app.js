const PAYMENT_ITEMS = [
  { name: "Sound", value: 2.5, type: "fruit" },
  { name: "Phoenix", value: 2.5, type: "fruit" },
  { name: "Blizzard", value: 5, type: "fruit" },
  { name: "Shadow", value: 6.5, type: "fruit" },
  { name: "Buddha", value: 10, type: "fruit" },
  { name: "Portal", value: 10, type: "fruit" },
  { name: "Spirit", value: 10, type: "fruit" },
  { name: "Mammoth", value: 10, type: "fruit" },
  { name: "T-Rex", value: 20, type: "fruit" },
  { name: "Lightning", value: 20, type: "fruit" },
  { name: "Dough", value: 30, type: "fruit" },
  { name: "Gas", value: 60, type: "fruit" },
  { name: "Yeti", value: 70, type: "fruit" },
  { name: "Control", value: 90, type: "fruit" },
  { name: "Venom", value: 100, type: "fruit" },
  { name: "Kitsune", value: 460, type: "fruit" },
  { name: "Fast Boats", value: 180, type: "gp" },
  { name: "2x Boss Drops", value: 180, type: "gp" },
  { name: "+1 Fruit Storage", value: 270, type: "gp" },
  { name: "2x Money", value: 300, type: "gp" },
  { name: "2x Mastery", value: 300, type: "gp" },
  { name: "Dark Blade", value: 825, type: "gp" }
];

function loadSavedCart() {
  try {
    const raw = JSON.parse(localStorage.getItem("bf_cart_v2") || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function loadSavedOrderIds() {
  try {
    const raw = JSON.parse(localStorage.getItem("bf_my_orders") || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

const state = {
  services: [],
  paymentTiers: {},
  channels: {},
  selectedTier: "first",
  selectedCategory: "All",
  search: "",
  activeView: "book",
  shopStatus: "open",
  cart: loadSavedCart(), // [{ id, paymentTiming, quantity, ticked }]
  selectedPayments: [], // [{ name, value, type }]
  chatThreadId: localStorage.getItem("bf_chat_thread_id") || "",
  chatLockedName: localStorage.getItem("bf_chat_name") || "",
  myOrderIds: loadSavedOrderIds()
};

function saveCart() {
  localStorage.setItem("bf_cart_v2", JSON.stringify(state.cart));
  updateCartBadge();
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatMillion(val) {
  const rounded = Math.round(val * 100) / 100;
  return `${rounded}M`;
}

function formatRange(min, max) {
  if (min === max) return formatMillion(min);
  return `${formatMillion(min)} – ${formatMillion(max)}`;
}

function getTierInfo(tierId = state.selectedTier) {
  return state.paymentTiers[tierId] || (tierId === "last"
    ? { id: "last", label: "Pay After Service", multiplier: 2, percent: 200 }
    : { id: "first", label: "Pay First", multiplier: 1, percent: 100 });
}

function updateCartBadge() {
  const totalCount = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  document.getElementById("cart-count-badge").textContent = String(totalCount);
}

function switchView(viewName) {
  state.activeView = viewName;
  document.querySelectorAll(".option-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === viewName);
  });
  document.getElementById("nav-progress-btn").classList.toggle("active-nav", viewName === "progress");
  document.querySelectorAll(".section-panel").forEach((sec) => {
    sec.classList.toggle("active", sec.id === `view-${viewName}`);
  });
  if (viewName === "vouches") loadVouches();
  if (viewName === "chat") loadChatThread();
  if (viewName === "cart") renderCartView();
  if (viewName === "checkout") renderCheckoutView();
  if (viewName === "progress") loadProgress();
}

function findCartEntry(serviceId, tierId = state.selectedTier) {
  return state.cart.find((c) => c.id === serviceId && c.paymentTiming === tierId);
}

function addOrUpdateCart(serviceId, tierId, nextQty) {
  const idx = state.cart.findIndex((c) => c.id === serviceId && c.paymentTiming === tierId);
  if (nextQty <= 0) {
    if (idx !== -1) state.cart.splice(idx, 1);
  } else if (idx !== -1) {
    state.cart[idx].quantity = Math.min(50, nextQty);
  } else {
    state.cart.push({ id: serviceId, paymentTiming: tierId, quantity: Math.min(50, nextQty), ticked: true });
  }
  saveCart();
  renderServices();
  if (state.activeView === "cart") renderCartView();
}

function renderServices() {
  const tbody = document.getElementById("services-list-body");
  const heading = document.getElementById("book-tier-heading");
  const subheading = document.getElementById("book-tier-subheading");
  const colHeader = document.getElementById("price-col-header");
  const tier = getTierInfo();
  const q = state.search.trim().toLowerCase();

  if (state.selectedTier === "last") {
    heading.textContent = "2. Pay After Services — Listed Pricing (200%)";
    subheading.textContent = "Pay after your service is completed. Sorted from lowest to highest.";
    colHeader.textContent = "Pay After Services Price (200%)";
  } else {
    heading.textContent = "1. Pay First — Listed Pricing (100%)";
    subheading.textContent = "Starter rates — pay before the service begins. Sorted from lowest to highest.";
    colHeader.textContent = "Pay First Price (100%)";
  }

  const filtered = state.services.filter((s) => {
    const catOk = state.selectedCategory === "All" || s.category === state.selectedCategory;
    const searchOk =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q);
    return catOk && searchOk;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="cart-empty">No matching services found.</div></td></tr>`;
    return;
  }

  tbody.innerHTML = "";
  filtered.forEach((svc, idx) => {
    const entry = findCartEntry(svc.id, state.selectedTier);
    const qty = entry ? entry.quantity : 0;
    const priceText = formatRange(svc.baseMin * tier.multiplier, svc.baseMax * tier.multiplier);

    const tr = document.createElement("tr");
    if (qty > 0) tr.className = "selected-row";
    tr.innerHTML = `
      <td style="font-weight:700; color:var(--text-muted); width:36px;">${idx + 1}</td>
      <td>
        <strong style="display:block; font-size:0.95rem;">${escapeHtml(svc.name)}</strong>
        <div style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(svc.description)}</div>
        ${svc.gamepassAccepted ? `<span class="gp-tag">🎟️ Gamepass Accepted</span>` : ""}
      </td>
      <td>
        <span class="cat-tag">${escapeHtml(svc.category)}</span>
        <div style="font-size:0.75rem; color:var(--text-muted); margin-top:4px;">${escapeHtml(svc.sea)}</div>
      </td>
      <td>
        <span class="price-pill-lg">${priceText}</span>
      </td>
      <td style="text-align:right; white-space:nowrap;">
        <div class="row-action" style="display:inline-flex;"></div>
      </td>
    `;

    const actionWrap = tr.querySelector(".row-action");
    if (qty === 0) {
      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "btn-primary";
      addBtn.textContent = "+ Add to Cart";
      addBtn.addEventListener("click", () => addOrUpdateCart(svc.id, state.selectedTier, 1));
      actionWrap.appendChild(addBtn);
    } else {
      const qtyBox = document.createElement("div");
      qtyBox.className = "qty-control";
      qtyBox.innerHTML = `
        <button type="button" class="qty-btn" data-op="-">-</button>
        <span class="qty-val">${qty}</span>
        <button type="button" class="qty-btn" data-op="+">+</button>
      `;
      qtyBox.querySelector('[data-op="-"]').addEventListener("click", () => addOrUpdateCart(svc.id, state.selectedTier, qty - 1));
      qtyBox.querySelector('[data-op="+"]').addEventListener("click", () => addOrUpdateCart(svc.id, state.selectedTier, qty + 1));
      actionWrap.appendChild(qtyBox);
    }

    tbody.appendChild(tr);
  });
}

function renderCartView() {
  const container = document.getElementById("cart-items-container");
  const totalLabel = document.getElementById("cart-ticked-label");
  const totalEl = document.getElementById("cart-ticked-total");
  const checkoutBtn = document.getElementById("proceed-checkout-btn");
  const serviceMap = new Map(state.services.map((s) => [s.id, s]));

  if (state.cart.length === 0) {
    container.innerHTML = `<div class="cart-empty">Your cart is empty. Go to <strong>Book Services</strong> and add services first!</div>`;
    totalLabel.textContent = "Ticked Services Total (0 selected)";
    totalEl.textContent = "0M";
    checkoutBtn.disabled = true;
    return;
  }

  let tickedCount = 0;
  let totalMin = 0;
  let totalMax = 0;
  container.innerHTML = "";

  state.cart.forEach((entry, idx) => {
    const svc = serviceMap.get(entry.id);
    if (!svc) return;
    const tier = getTierInfo(entry.paymentTiming);
    const lineMin = svc.baseMin * tier.multiplier * entry.quantity;
    const lineMax = svc.baseMax * tier.multiplier * entry.quantity;

    if (entry.ticked) {
      tickedCount += 1;
      totalMin += lineMin;
      totalMax += lineMax;
    }

    const row = document.createElement("div");
    row.className = `cart-row-card${entry.ticked ? " ticked" : ""}`;
    row.innerHTML = `
      <label class="cart-check-label">
        <input type="checkbox" ${entry.ticked ? "checked" : ""} />
        <div>
          <strong style="display:block;">${escapeHtml(svc.name)}</strong>
          <span style="font-size:0.78rem; color:var(--text-muted);">
            ${escapeHtml(tier.label)} (${tier.percent}%) • ${formatRange(svc.baseMin * tier.multiplier, svc.baseMax * tier.multiplier)} each
          </span>
        </div>
      </label>
      <div style="display:flex; align-items:center; gap:12px;">
        <div class="qty-control">
          <button type="button" class="qty-btn" data-op="-">-</button>
          <span class="qty-val">${entry.quantity}</span>
          <button type="button" class="qty-btn" data-op="+">+</button>
        </div>
        <strong style="color:var(--gold); min-width:56px; text-align:right;">${formatRange(lineMin, lineMax)}</strong>
        <button type="button" class="remove-btn" title="Remove">×</button>
      </div>
    `;

    row.querySelector('input[type="checkbox"]').addEventListener("change", (e) => {
      state.cart[idx].ticked = e.target.checked;
      saveCart();
      renderCartView();
    });
    row.querySelector('[data-op="-"]').addEventListener("click", () =>
      addOrUpdateCart(entry.id, entry.paymentTiming, entry.quantity - 1)
    );
    row.querySelector('[data-op="+"]').addEventListener("click", () =>
      addOrUpdateCart(entry.id, entry.paymentTiming, entry.quantity + 1)
    );
    row.querySelector(".remove-btn").addEventListener("click", () =>
      addOrUpdateCart(entry.id, entry.paymentTiming, 0)
    );

    container.appendChild(row);
  });

  totalLabel.textContent = `Ticked Services Total (${tickedCount} selected)`;
  totalEl.textContent = formatRange(totalMin, totalMax);
  checkoutBtn.disabled = tickedCount === 0;
}

function renderCheckoutChips() {
  const chipsWrap = document.getElementById("co-payment-chips");
  chipsWrap.innerHTML = "";
  for (const item of PAYMENT_ITEMS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `fruit-chip${item.type === "gp" ? " gp-chip" : ""}`;
    btn.textContent = `${item.type === "gp" ? "🎟️ " : "+ "}${item.name} (${item.value}M)`;
    btn.addEventListener("click", () => {
      state.selectedPayments.push({ ...item });
      if (item.type === "gp") {
        const pm = document.getElementById("co-method");
        if (pm.value === "Physical Fruits") pm.value = "Gamepass (Stored / Gift)";
      }
      renderSelectedPayments();
    });
    chipsWrap.appendChild(btn);
  }
}

function renderSelectedPayments() {
  const listEl = document.getElementById("co-selected-pay-list");
  const totalEl = document.getElementById("co-offered-total");
  const manualInput = document.getElementById("co-manual-offer");

  let sum = 0;
  listEl.innerHTML = "";
  state.selectedPayments.forEach((p, idx) => {
    sum += p.value;
    const tag = document.createElement("span");
    tag.className = "pay-tag";
    tag.innerHTML = `${escapeHtml(p.name)} (${p.value}M) <button type="button" title="Remove">×</button>`;
    tag.querySelector("button").addEventListener("click", () => {
      state.selectedPayments.splice(idx, 1);
      renderSelectedPayments();
    });
    listEl.appendChild(tag);
  });

  totalEl.textContent = formatMillion(sum);
  if (state.selectedPayments.length > 0) {
    manualInput.value = state.selectedPayments.map((p) => `${p.name} (${p.value}M)`).join(" + ");
  } else if (manualInput.value && sum === 0) {
    // keep manual text if user typed manually
  }
}

function renderCheckoutView() {
  const ticked = state.cart.filter((c) => c.ticked);
  if (ticked.length === 0) {
    switchView("cart");
    return;
  }

  const summaryEl = document.getElementById("co-summary-list");
  const reqEl = document.getElementById("co-required-total");
  const serviceMap = new Map(state.services.map((s) => [s.id, s]));

  let totalMin = 0;
  let totalMax = 0;
  summaryEl.innerHTML = "";

  for (const entry of ticked) {
    const svc = serviceMap.get(entry.id);
    if (!svc) continue;
    const tier = getTierInfo(entry.paymentTiming);
    const lineMin = svc.baseMin * tier.multiplier * entry.quantity;
    const lineMax = svc.baseMax * tier.multiplier * entry.quantity;
    totalMin += lineMin;
    totalMax += lineMax;

    const div = document.createElement("div");
    div.className = "cart-row-card";
    div.style.padding = "10px 12px";
    div.innerHTML = `
      <div>
        <strong>${entry.quantity}x ${escapeHtml(svc.name)}</strong>
        <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(tier.label)} (${tier.percent}%)</div>
      </div>
      <strong style="color:var(--gold);">${formatRange(lineMin, lineMax)}</strong>
    `;
    summaryEl.appendChild(div);
  }

  reqEl.textContent = formatRange(totalMin, totalMax);
  renderSelectedPayments();
}

async function loadVouches() {
  const res = await fetch("/api/vouches");
  const data = await res.json();
  const vouches = data.vouches || [];
  document.getElementById("vouch-badge").textContent = `${vouches.length} Vouch${vouches.length === 1 ? "" : "es"}`;
  document.getElementById("vouch-count-sub").textContent = `${vouches.length} vouch${vouches.length === 1 ? "" : "es"}`;

  const list = document.getElementById("vouches-list");
  if (vouches.length === 0) {
    list.innerHTML = `<div class="cart-empty" style="grid-column: 1 / -1;">0 vouches yet — post a vouch on the right after your service!</div>`;
    return;
  }

  list.innerHTML = "";
  for (const v of vouches) {
    const stars = "★".repeat(v.rating || 5) + "☆".repeat(5 - (v.rating || 5));
    const count = v.servicesPurchasedCount || 1;
    const card = document.createElement("div");
    card.className = "vouch-card";
    card.innerHTML = `
      <div class="vouch-head">
        <strong>${escapeHtml(v.customerName)}</strong>
        <span class="stars">${stars}</span>
      </div>
      <div style="font-size: 0.76rem; color: var(--cyan-dark); font-weight: 700; margin-bottom: 4px;">
        ${count} Service${count === 1 ? "" : "s"} Purchased • ${escapeHtml(v.serviceName)}
      </div>
      <div style="font-size: 0.85rem; color: var(--text);">${escapeHtml(v.comment)}</div>
      <div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 6px;">
        ${escapeHtml(new Date(v.createdAt).toLocaleDateString())}
      </div>
    `;
    list.appendChild(card);
  }
}

function renderChannels(channels = {}) {
  const descEl = document.getElementById("channel-description");
  const grid = document.getElementById("channel-grid");
  const videoGrid = document.getElementById("video-grid");

  if (channels.description) descEl.textContent = channels.description;

  const items = [
    { icon: "▶️", name: "YouTube Channel", subtitle: "Carry proofs & showcases", url: channels.youtubeUrl },
    { icon: "💬", name: "Discord Server", subtitle: "Live raids & community", url: channels.discordUrl },
    { icon: "🎮", name: "Roblox Group / Profile", subtitle: "Private servers & follow", url: channels.robloxUrl },
    { icon: "🎵", name: "TikTok / Clips", subtitle: "Highlights & drops", url: channels.tiktokUrl }
  ];

  grid.innerHTML = "";
  for (const item of items) {
    const hasLink = item.url && /^https?:\/\//i.test(item.url);
    const card = document.createElement("div");
    card.className = "channel-card";
    card.innerHTML = `
      <div class="channel-info">
        <div class="channel-icon">${item.icon}</div>
        <div>
          <strong style="display:block;">${escapeHtml(item.name)}</strong>
          <span style="font-size:0.82rem; color:var(--text-muted);">${escapeHtml(item.subtitle)}</span>
        </div>
      </div>
      <div>
        ${
          hasLink
            ? `<a class="btn-primary" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">Open →</a>`
            : `<span style="font-size:0.78rem; color:var(--text-muted); font-weight:600;">Owner hasn't added yet</span>`
        }
      </div>
    `;
    grid.appendChild(card);
  }

  const videos = Array.isArray(channels.videos) ? channels.videos : [];
  if (videos.length === 0) {
    videoGrid.innerHTML = `<div class="cart-empty" style="grid-column: 1 / -1;">No links or videos uploaded by the owner yet.</div>`;
    return;
  }

  videoGrid.innerHTML = "";
  for (const vid of videos) {
    const type = vid.type || "video";
    const meta =
      type === "roblox"
        ? { icon: "🎮", label: "Roblox User", btn: "Open Profile →" }
        : type === "channel"
          ? { icon: "📺", label: "Channel", btn: "Open Channel →" }
          : { icon: "🎬", label: "Video", btn: "Watch →" };
    const vcard = document.createElement("div");
    vcard.className = "video-card";
    vcard.innerHTML = `
      <div>
        <span class="cat-tag" style="margin-bottom:4px; display:inline-block;">${meta.icon} ${meta.label}</span>
        <strong style="display:block;">${escapeHtml(vid.title)}</strong>
        <span style="font-size:0.76rem; color:var(--text-muted);">Uploaded ${escapeHtml(new Date(vid.addedAt).toLocaleDateString())}</span>
      </div>
      <a class="btn-primary" href="${escapeHtml(vid.url)}" target="_blank" rel="noopener noreferrer">${meta.btn}</a>
    `;
    videoGrid.appendChild(vcard);
  }
}

async function loadChatThread() {
  const nameInput = document.getElementById("chat-name");
  const loadBtn = document.getElementById("chat-load-btn");
  const label = document.getElementById("chat-thread-label");

  if (state.chatLockedName && !nameInput.value) {
    nameInput.value = state.chatLockedName;
  }

  const queryName = nameInput.value.trim();
  const params = new URLSearchParams();
  if (state.chatThreadId) params.set("threadId", state.chatThreadId);
  if (queryName) params.set("customerName", queryName);

  if (!params.toString()) {
    label.textContent = "Not started yet";
    return;
  }

  const res = await fetch(`/api/chat?${params.toString()}`);
  const data = await res.json();
  const thread = data.thread;
  const container = document.getElementById("chat-messages");

  if (!thread) {
    label.textContent = "New single chat ready";
    container.innerHTML = `<div class="cart-empty">No messages yet. Send a message below to open your 1 chat!</div>`;
    return;
  }

  state.chatThreadId = thread.threadId;
  state.chatLockedName = thread.customerName;
  localStorage.setItem("bf_chat_thread_id", thread.threadId);
  localStorage.setItem("bf_chat_name", thread.customerName);

  nameInput.value = thread.customerName;
  nameInput.readOnly = true;
  loadBtn.textContent = "1 Chat Active (Locked to Your Name)";
  loadBtn.disabled = true;
  label.textContent = thread.threadId;

  if (thread.contact && !document.getElementById("chat-contact").value) {
    document.getElementById("chat-contact").value = thread.contact;
  }

  container.innerHTML = "";
  for (const m of thread.messages) {
    const bubble = document.createElement("div");
    bubble.className = `chat-bubble ${m.sender === "owner" ? "owner" : "customer"}`;
    bubble.innerHTML = `
      <div>${escapeHtml(m.text)}</div>
      <div class="chat-meta">${escapeHtml(m.senderName)} • ${escapeHtml(new Date(m.createdAt).toLocaleTimeString())}</div>
    `;
    container.appendChild(bubble);
  }
  container.scrollTop = container.scrollHeight;
}

function formatOrderStatusLabel(status) {
  if (status === "approved") return "Approved (In Queue) ✅";
  if (status === "next_is_you") return "Next Is You! 🔔";
  if (status === "in_progress") return "In Progress";
  if (status === "completed") return "Completed";
  if (status === "cancelled") return "Cancelled";
  return "Pending Approval";
}

async function loadProgress(searchOverride) {
  const inputVal = (searchOverride ?? document.getElementById("prog-search-input").value).trim();
  const params = new URLSearchParams();
  if (inputVal) {
    if (/^BF-/i.test(inputVal)) params.set("id", inputVal);
    else params.set("robloxUsername", inputVal);
  } else if (state.myOrderIds.length > 0) {
    params.set("ids", state.myOrderIds.join(","));
  } else {
    document.getElementById("progress-list").innerHTML =
      `<div class="cart-empty">No recent bookings on this device. Enter your Roblox Username or Booking ID above to check progress.</div>`;
    return;
  }

  const res = await fetch(`/api/progress?${params.toString()}`);
  const data = await res.json();
  const orders = data.orders || [];
  const listEl = document.getElementById("progress-list");

  if (orders.length === 0) {
    listEl.innerHTML = `<div class="cart-empty">No matching orders found yet.</div>`;
    return;
  }

  listEl.innerHTML = "";
  for (const o of orders) {
    const card = document.createElement("div");
    card.className = `progress-card${o.status === "next_is_you" ? " next-up" : ""}`;
    const itemsHtml = o.items
      .map((i) => `<li><strong>${i.quantity}x ${escapeHtml(i.name)}</strong> (${formatRange(i.lineMin, i.lineMax)})</li>`)
      .join("");

    card.innerHTML = `
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
        <div>
          <strong>${escapeHtml(o.id)}</strong> • <span>Roblox: <strong>${escapeHtml(o.robloxUsername)}</strong></span>
          <span style="font-size:0.78rem; color:var(--text-muted); margin-left:8px;">
            ${escapeHtml(new Date(o.createdAt).toLocaleString())}
          </span>
        </div>
        <span class="status-badge status-${escapeHtml(o.status)}">${escapeHtml(formatOrderStatusLabel(o.status))}</span>
      </div>
      <ul style="margin: 4px 0 8px; padding-left: 18px; font-size:0.86rem;">${itemsHtml}</ul>
      <div style="font-size:0.82rem; color:var(--text-muted);">
        Total: <strong style="color:var(--gold);">${formatRange(o.totalMin, o.totalMax)}</strong> • Offering: <strong>${escapeHtml(o.fruitsOffered || "—")}</strong>
        ${o.assignedTo ? ` • Handled by: <strong>${escapeHtml(o.assignedTo)}</strong>` : ""}
      </div>
      ${
        o.ownerNotes
          ? `<div class="owner-note-box"><strong>Owner Message:</strong> ${escapeHtml(o.ownerNotes)}</div>`
          : ""
      }
    `;
    listEl.appendChild(card);
  }
}

function setShopStatus(status) {
  state.shopStatus = status;
  const pill = document.getElementById("shop-status-pill");
  const text = document.getElementById("shop-status-text");
  const submitBtn = document.getElementById("co-submit-btn");

  pill.className = `status-pill ${status}`;
  if (status === "closed") {
    text.textContent = "Currently Closed";
    submitBtn.disabled = true;
    submitBtn.textContent = "Shop Closed";
  } else if (status === "busy") {
    text.textContent = "Busy (Slower Queue)";
    submitBtn.disabled = false;
    submitBtn.textContent = "Send Request to Owner";
  } else {
    text.textContent = "Open for Orders";
    submitBtn.disabled = false;
    submitBtn.textContent = "Send Request to Owner";
  }
}

function renderCategoryFilters() {
  const wrap = document.getElementById("category-filters");
  const cats = ["All", ...new Set(state.services.map((s) => s.category).filter(Boolean))];
  if (!cats.includes(state.selectedCategory)) state.selectedCategory = "All";
  wrap.innerHTML = "";
  for (const cat of cats) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `pill-btn${state.selectedCategory === cat ? " active" : ""}`;
    btn.dataset.cat = cat;
    btn.textContent = cat;
    btn.addEventListener("click", () => {
      state.selectedCategory = cat;
      renderCategoryFilters();
      renderServices();
    });
    wrap.appendChild(btn);
  }
}

async function loadCatalog() {
  const res = await fetch("/api/services");
  const data = await res.json();
  state.services = data.services || [];
  state.paymentTiers = data.paymentTiers || {};
  state.channels = data.channels || {};

  document.getElementById("shop-name").textContent = data.shopName;
  document.getElementById("shop-notice").textContent = data.notice;
  setShopStatus(data.shopStatus || "open");
  updateCartBadge();
  renderCategoryFilters();
  renderServices();
  renderChannels(state.channels);
  loadVouches();
}

function setupEvents() {
  document.querySelectorAll(".option-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  document.getElementById("nav-cart-btn").addEventListener("click", () => switchView("cart"));
  document.getElementById("nav-progress-btn").addEventListener("click", () => switchView("progress"));
  document.getElementById("back-to-book-btn").addEventListener("click", () => switchView("book"));
  document.getElementById("back-to-cart-btn").addEventListener("click", () => switchView("cart"));
  document.getElementById("proceed-checkout-btn").addEventListener("click", () => switchView("checkout"));

  document.querySelectorAll("#tier-subtabs .subtab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#tier-subtabs .subtab-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.selectedTier = btn.dataset.tier;
      renderServices();
    });
  });

  document.getElementById("search-input").addEventListener("input", (e) => {
    state.search = e.target.value;
    renderServices();
  });

  document.getElementById("checkout-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("co-error");
    errEl.style.display = "none";

    const ticked = state.cart.filter((c) => c.ticked);
    if (ticked.length === 0) {
      errEl.textContent = "No services are ticked for checkout.";
      errEl.style.display = "block";
      return;
    }

    const offerText = document.getElementById("co-manual-offer").value.trim();
    if (!offerText) {
      errEl.textContent = "Please select or enter the items/value you can pay.";
      errEl.style.display = "block";
      return;
    }

    const submitBtn = document.getElementById("co-submit-btn");
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending Request...";

    const selectedPaymentValue = state.selectedPayments.reduce((s, p) => s + p.value, 0);
    const payload = {
      robloxUsername: document.getElementById("co-roblox").value,
      discordUsername: document.getElementById("co-discord").value,
      sea: document.getElementById("co-sea").value,
      paymentMethod: document.getElementById("co-method").value,
      paymentTiming: ticked[0].paymentTiming,
      selectedPaymentValue,
      fruitsOffered: offerText,
      notes: document.getElementById("co-notes").value,
      items: ticked.map((t) => ({ id: t.id, quantity: t.quantity, paymentTiming: t.paymentTiming }))
    };

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not submit checkout.");

      const b = data.booking;
      state.myOrderIds.unshift(b.id);
      localStorage.setItem("bf_my_orders", JSON.stringify(state.myOrderIds.slice(0, 20)));

      // Remove only ticked items from cart
      state.cart = state.cart.filter((c) => !c.ticked);
      saveCart();
      state.selectedPayments = [];
      document.getElementById("checkout-form").reset();
      renderServices();

      const lines = b.items
        .map((i) => `- ${i.quantity}x ${i.name} [${i.paymentLabel}] (${formatRange(i.lineMin, i.lineMax)})`)
        .join("\n");
      const ticketText =
        `Booking ID: ${b.id}\n` +
        `Roblox: ${b.robloxUsername}${b.discordUsername ? ` | Discord: ${b.discordUsername}` : ""}\n` +
        `Payment Type: ${b.paymentMethod}\n` +
        `Services:\n${lines}\n` +
        `Required Total: ${formatRange(b.totalMin, b.totalMax)}\n` +
        `Selected Offer: ${b.fruitsOffered}` +
        (b.notes ? `\nNotes: ${b.notes}` : "");

      document.getElementById("modal-booking-id").textContent = b.id;
      document.getElementById("modal-ticket-text").textContent = ticketText;
      document.getElementById("confirm-modal").classList.add("open");
    } catch (err) {
      errEl.textContent = err.message;
      errEl.style.display = "block";
    } finally {
      setShopStatus(state.shopStatus);
    }
  });

  document.getElementById("vouch-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("vouch-error");
    const okEl = document.getElementById("vouch-success");
    errEl.style.display = "none";
    okEl.style.display = "none";

    try {
      const res = await fetch("/api/vouches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: document.getElementById("vouch-name").value,
          servicesPurchasedCount: document.getElementById("vouch-count").value,
          serviceName: document.getElementById("vouch-service").value,
          rating: document.getElementById("vouch-rating").value,
          comment: document.getElementById("vouch-comment").value
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not post vouch.");
      document.getElementById("vouch-form").reset();
      okEl.textContent = "Vouch posted! Thank you.";
      okEl.style.display = "block";
      loadVouches();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.style.display = "block";
    }
  });

  document.getElementById("chat-load-btn").addEventListener("click", loadChatThread);
  document.getElementById("chat-refresh-btn").addEventListener("click", loadChatThread);

  document.getElementById("chat-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const customerName = document.getElementById("chat-name").value.trim();
    const contact = document.getElementById("chat-contact").value.trim();
    const input = document.getElementById("chat-input");
    const text = input.value.trim();

    if (!customerName) {
      alert("Please enter your Name or Roblox Username first.");
      document.getElementById("chat-name").focus();
      return;
    }
    if (!text) return;

    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        threadId: state.chatThreadId,
        customerName,
        contact,
        text
      })
    });
    const data = await res.json();
    if (res.ok && data.thread) {
      state.chatThreadId = data.thread.threadId;
      state.chatLockedName = data.thread.customerName;
      localStorage.setItem("bf_chat_thread_id", data.thread.threadId);
      localStorage.setItem("bf_chat_name", data.thread.customerName);
      input.value = "";
      loadChatThread();
    }
  });

  document.getElementById("progress-search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    loadProgress();
  });

  document.getElementById("prog-refresh-btn").addEventListener("click", () => loadProgress());

  document.getElementById("copy-ticket-btn").addEventListener("click", async () => {
    const text = document.getElementById("modal-ticket-text").textContent;
    await navigator.clipboard.writeText(text);
    const btn = document.getElementById("copy-ticket-btn");
    btn.textContent = "Copied!";
    setTimeout(() => {
      btn.textContent = "Copy Summary";
    }, 1500);
  });

  document.getElementById("view-progress-after-btn").addEventListener("click", () => {
    document.getElementById("confirm-modal").classList.remove("open");
    switchView("progress");
  });

  document.getElementById("close-modal-btn").addEventListener("click", () => {
    document.getElementById("confirm-modal").classList.remove("open");
    switchView("book");
  });

  setInterval(() => {
    if (state.activeView === "chat" && (state.chatThreadId || state.chatLockedName)) {
      loadChatThread();
    }
    if (state.activeView === "progress") {
      loadProgress();
    }
  }, 5000);
}

renderCheckoutChips();
setupEvents();
loadCatalog();
