const adminState = {
  pin: sessionStorage.getItem("bf_admin_pin") || "",
  bookings: [],
  services: [],
  staffAccounts: [],
  chats: [],
  vouches: [],
  videos: [],
  filter: "all",
  activeTab: "bookings",
  selectedThreadId: ""
};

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

function statusLabel(status) {
  if (status === "approved") return "Approved";
  if (status === "next_is_you") return "Next Is You!";
  return status.replace("_", " ");
}

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "x-admin-pin": adminState.pin,
      ...(options.headers || {})
    }
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

function updateStats() {
  document.getElementById("stat-pending").textContent = adminState.bookings.filter((b) => b.status === "pending").length;
  document.getElementById("stat-progress").textContent = adminState.bookings.filter(
    (b) => b.status === "approved" || b.status === "next_is_you" || b.status === "in_progress"
  ).length;
  document.getElementById("stat-chats").textContent = adminState.chats.length;
  document.getElementById("stat-vouches").textContent = adminState.vouches.filter((v) => v.approved !== false).length;
}

function switchTab(tabName) {
  adminState.activeTab = tabName;
  document.querySelectorAll("#admin-main-tabs .pill-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  document.querySelectorAll("#dashboard-content .section-panel").forEach((sec) => {
    sec.classList.toggle("active", sec.id === `tab-${tabName}`);
  });
}

function renderBookings() {
  const container = document.getElementById("bookings-list");
  const filtered = adminState.bookings.filter((b) => adminState.filter === "all" || b.status === adminState.filter);

  if (filtered.length === 0) {
    container.innerHTML = `<div class="cart-empty">No bookings in this view yet.</div>`;
    return;
  }

  container.innerHTML = "";
  for (const b of filtered) {
    const card = document.createElement("article");
    card.className = "booking-card";
    const servicesHtml = b.items
      .map(
        (item) =>
          `<li><strong>${Number(item.quantity)}x ${escapeHtml(item.name)}</strong> [${escapeHtml(
            item.paymentLabel || b.paymentTierLabel
          )}] — ${formatRange(item.lineMin, item.lineMax)}</li>`
      )
      .join("");

    card.innerHTML = `
      <div class="booking-card-head">
        <div>
          <strong>${escapeHtml(b.id)}</strong>
          <span style="font-size: 0.78rem; color: var(--text-muted); margin-left: 8px;">
            ${escapeHtml(new Date(b.createdAt).toLocaleString())}
          </span>
        </div>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          ${b.assignedTo ? `<span class="val-pill val-first">Handled by: ${escapeHtml(b.assignedTo)}</span>` : ""}
          <span class="status-badge status-${escapeHtml(b.status)}">${escapeHtml(statusLabel(b.status))}</span>
        </div>
      </div>
      <div class="booking-details-grid">
        <div><span>Roblox Username</span><strong>${escapeHtml(b.robloxUsername)}</strong></div>
        <div><span>Discord Username</span><strong>${escapeHtml(b.discordUsername || "—")}</strong></div>
        <div><span>Sea</span><strong>${escapeHtml(b.sea)}</strong></div>
        <div><span>Payment Method</span><strong>${escapeHtml(b.paymentMethod || "Physical Fruits")}</strong></div>
        <div><span>Required Total</span><strong style="color: var(--gold);">${formatRange(b.totalMin, b.totalMax)}</strong></div>
        <div><span>Selected Pay Value</span><strong>${formatMillion(b.selectedPaymentValue || 0)} (${escapeHtml(b.fruitsOffered) || "—"})</strong></div>
      </div>
      <div style="font-size: 0.85rem; margin-bottom: 8px;">
        <span style="color: var(--text-muted); font-size: 0.75rem;">Requested Services:</span>
        <ul style="margin: 4px 0 0; padding-left: 18px;">${servicesHtml}</ul>
      </div>
      ${
        b.notes
          ? `<div style="font-size: 0.82rem; background: var(--bg-soft); padding: 8px 10px; border-radius: 8px; margin-bottom: 8px;">
               <span style="color: var(--text-muted);">Client Notes:</span> ${escapeHtml(b.notes)}
             </div>`
          : ""
      }
      <div style="display:flex; gap:8px; margin-top:8px;">
        <input
          type="text"
          class="form-control owner-note-input"
          placeholder="Message for buyer (e.g. Approved! Next is you, join my server)"
          value="${escapeHtml(b.ownerNotes || "")}"
        />
        <button type="button" class="btn-sm" data-act="save_note">Save Msg</button>
      </div>
      <div class="booking-actions">
        <button type="button" class="btn-sm approve-btn" data-act="approved">✅ Approve</button>
        <button type="button" class="btn-sm approve-next" data-act="next_is_you">🔔 Next Is You!</button>
        <button type="button" class="btn-sm" data-act="in_progress">Start Order</button>
        <button type="button" class="btn-sm" data-act="completed">Mark Completed</button>
        <button type="button" class="btn-sm" data-act="cancelled">Cancel</button>
        <button type="button" class="btn-sm" data-act="copy">Copy Roblox/Discord</button>
        <button type="button" class="btn-sm danger" data-act="delete">Delete</button>
      </div>
    `;

    const noteInput = card.querySelector(".owner-note-input");
    card.querySelector('[data-act="save_note"]').addEventListener("click", () =>
      updateBooking(b.id, { ownerNotes: noteInput.value })
    );
    card.querySelector('[data-act="approved"]').addEventListener("click", () =>
      updateBooking(b.id, {
        status: "approved",
        ownerNotes: noteInput.value.trim() || "Order approved! You are in the queue."
      })
    );
    card.querySelector('[data-act="next_is_you"]').addEventListener("click", () =>
      updateBooking(b.id, {
        status: "next_is_you",
        ownerNotes: noteInput.value.trim() || "Next is you — get ready!"
      })
    );
    card.querySelector('[data-act="in_progress"]').addEventListener("click", () =>
      updateBooking(b.id, { status: "in_progress", ownerNotes: noteInput.value })
    );
    card.querySelector('[data-act="completed"]').addEventListener("click", () =>
      updateBooking(b.id, { status: "completed", ownerNotes: noteInput.value })
    );
    card.querySelector('[data-act="cancelled"]').addEventListener("click", () =>
      updateBooking(b.id, { status: "cancelled", ownerNotes: noteInput.value })
    );
    card.querySelector('[data-act="delete"]').addEventListener("click", () => deleteBooking(b.id));
    card.querySelector('[data-act="copy"]').addEventListener("click", async (e) => {
      await navigator.clipboard.writeText(`Roblox: ${b.robloxUsername} | Discord: ${b.discordUsername || "—"}`);
      e.target.textContent = "Copied!";
      setTimeout(() => {
        e.target.textContent = "Copy Roblox/Discord";
      }, 1200);
    });

    container.appendChild(card);
  }
}

function renderChats() {
  const listEl = document.getElementById("admin-thread-list");
  if (adminState.chats.length === 0) {
    listEl.innerHTML = `<div class="cart-empty">No player chats yet.</div>`;
    document.getElementById("admin-chat-title").textContent = "No chats yet";
    document.getElementById("admin-chat-delete").style.display = "none";
    document.getElementById("admin-chat-messages").innerHTML = `<div class="cart-empty">Player messages will appear here.</div>`;
    return;
  }

  if (!adminState.selectedThreadId || !adminState.chats.some((t) => t.threadId === adminState.selectedThreadId)) {
    adminState.selectedThreadId = adminState.chats[0].threadId;
  }

  listEl.innerHTML = "";
  for (const t of adminState.chats) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `thread-list-item${t.threadId === adminState.selectedThreadId ? " active" : ""}`;
    const lastMsg = t.messages[t.messages.length - 1];
    btn.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <strong>${escapeHtml(t.customerName)}</strong>
        ${t.unreadByOwner ? `<span class="status-badge status-pending">New</span>` : ""}
      </div>
      <div style="font-size:0.75rem; color: var(--text-muted); margin-top:2px;">
        ${escapeHtml(lastMsg ? lastMsg.text.slice(0, 48) : "")}
      </div>
    `;
    btn.addEventListener("click", () => {
      adminState.selectedThreadId = t.threadId;
      renderChats();
    });
    listEl.appendChild(btn);
  }

  const active = adminState.chats.find((t) => t.threadId === adminState.selectedThreadId);
  const titleEl = document.getElementById("admin-chat-title");
  const delBtn = document.getElementById("admin-chat-delete");
  const msgBox = document.getElementById("admin-chat-messages");

  if (!active) return;
  titleEl.textContent = `${active.customerName}${active.contact ? ` (${active.contact})` : ""} • ${active.threadId}`;
  delBtn.style.display = "inline-block";

  msgBox.innerHTML = "";
  for (const m of active.messages) {
    const bubble = document.createElement("div");
    bubble.className = `chat-bubble ${m.sender === "owner" ? "customer" : "owner"}`;
    bubble.innerHTML = `
      <div>${escapeHtml(m.text)}</div>
      <div class="chat-meta">${escapeHtml(m.senderName)} • ${escapeHtml(new Date(m.createdAt).toLocaleTimeString())}</div>
    `;
    msgBox.appendChild(bubble);
  }
  msgBox.scrollTop = msgBox.scrollHeight;
}

function renderVouches() {
  const listEl = document.getElementById("admin-vouches-list");
  if (adminState.vouches.length === 0) {
    listEl.innerHTML = `<div class="cart-empty">No vouches submitted yet.</div>`;
    return;
  }

  listEl.innerHTML = "";
  for (const v of adminState.vouches) {
    const card = document.createElement("div");
    card.className = "booking-card";
    const count = v.servicesPurchasedCount || 1;
    card.innerHTML = `
      <div class="booking-card-head">
        <strong>${escapeHtml(v.customerName)} (${count} purchased) — ${escapeHtml(v.serviceName)}</strong>
        <span class="status-badge ${v.approved !== false ? "status-completed" : "status-pending"}">
          ${v.approved !== false ? "Visible" : "Hidden"}
        </span>
      </div>
      <div style="font-size: 0.85rem; margin-bottom: 8px;">${"★".repeat(v.rating || 5)} — ${escapeHtml(v.comment)}</div>
      <div class="booking-actions">
        <button type="button" class="btn-sm" data-act="toggle">${v.approved !== false ? "Hide" : "Show"}</button>
        <button type="button" class="btn-sm danger" data-act="del">Delete</button>
      </div>
    `;
    card.querySelector('[data-act="toggle"]').addEventListener("click", async () => {
      await apiFetch(`/api/admin/vouches/${encodeURIComponent(v.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ approved: v.approved === false })
      });
      await refreshAll();
    });
    card.querySelector('[data-act="del"]').addEventListener("click", async () => {
      await apiFetch(`/api/admin/vouches/${encodeURIComponent(v.id)}`, { method: "DELETE" });
      await refreshAll();
    });
    listEl.appendChild(card);
  }
}

function linkTypeMeta(type) {
  if (type === "roblox") return { icon: "🎮", label: "Roblox User Link" };
  if (type === "channel") return { icon: "📺", label: "Channel Link" };
  return { icon: "🎬", label: "New Video" };
}

function renderVideos() {
  const listEl = document.getElementById("admin-videos-list");
  if (adminState.videos.length === 0) {
    listEl.innerHTML = `<div class="cart-empty">No links or videos uploaded yet. Add one on the right!</div>`;
    return;
  }
  listEl.innerHTML = "";
  for (const vid of adminState.videos) {
    const meta = linkTypeMeta(vid.type);
    const card = document.createElement("div");
    card.className = "booking-card";
    card.innerHTML = `
      <div class="booking-card-head">
        <div>
          <span class="cat-tag" style="margin-right:6px;">${meta.icon} ${meta.label}</span>
          <strong>${escapeHtml(vid.title)}</strong>
        </div>
        <button type="button" class="btn-sm danger">Delete</button>
      </div>
      <div style="font-size:0.82rem; word-break:break-all;">
        <a href="${escapeHtml(vid.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(vid.url)}</a>
      </div>
    `;
    card.querySelector("button").addEventListener("click", async () => {
      await apiFetch(`/api/admin/videos/${encodeURIComponent(vid.id)}`, { method: "DELETE" });
      await refreshAll();
    });
    listEl.appendChild(card);
  }
}

async function updateBooking(id, patch) {
  await apiFetch(`/api/bookings/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch)
  });
  await refreshAll();
}

async function deleteBooking(id) {
  await apiFetch(`/api/bookings/${encodeURIComponent(id)}`, { method: "DELETE" });
  await refreshAll();
}

function renderAdminServices() {
  document.getElementById("admin-svc-count").textContent = String(adminState.services.length);
  const listEl = document.getElementById("admin-services-list");
  if (adminState.services.length === 0) {
    listEl.innerHTML = `<div class="cart-empty">No services yet. Upload one on the right!</div>`;
    return;
  }

  listEl.innerHTML = "";
  adminState.services.forEach((svc, idx) => {
    const card = document.createElement("div");
    card.className = "booking-card";
    card.innerHTML = `
      <div class="booking-card-head">
        <div>
          <strong>#${idx + 1} ${escapeHtml(svc.name)}</strong>
          <span class="cat-tag" style="margin-left:6px;">${escapeHtml(svc.category)}</span>
          ${svc.gamepassAccepted ? `<span class="gp-tag" style="margin-left:6px;">🎟️ GP</span>` : ""}
        </div>
        <span style="font-size:0.82rem; font-weight:700; color:var(--gold);">
          Pay First: ${formatRange(svc.baseMin, svc.baseMax)} • Pay After: ${formatRange(svc.baseMin * 2, svc.baseMax * 2)}
        </span>
      </div>
      <div style="font-size:0.82rem; color:var(--text-muted); margin-bottom:8px;">
        ${escapeHtml(svc.sea)} — ${escapeHtml(svc.description || "No description")}
      </div>
      <div class="booking-actions">
        <button type="button" class="btn-sm" data-act="edit">✏️ Edit / Update</button>
        <button type="button" class="btn-sm danger" data-act="del">Delete</button>
      </div>
    `;
    card.querySelector('[data-act="edit"]').addEventListener("click", () => startEditService(svc));
    card.querySelector('[data-act="del"]').addEventListener("click", async () => {
      await apiFetch(`/api/admin/services/${encodeURIComponent(svc.id)}`, { method: "DELETE" });
      await refreshAll();
    });
    listEl.appendChild(card);
  });
}

function updateServicePreview() {
  const mn = Number(document.getElementById("svc-min").value);
  const rawMx = document.getElementById("svc-max").value;
  const mx = rawMx === "" ? mn : Number(rawMx);
  const prev = document.getElementById("svc-after-preview");
  if (!Number.isFinite(mn) || mn <= 0) {
    prev.textContent = "Pay After Services (200%) will be: —";
    return;
  }
  const hi = Number.isFinite(mx) && mx >= mn ? mx : mn;
  prev.textContent = `Pay After Services (200%) will be: ${formatRange(mn * 2, hi * 2)}`;
}

function startEditService(svc) {
  document.getElementById("svc-edit-id").value = svc.id;
  document.getElementById("svc-name").value = svc.name;
  document.getElementById("svc-category").value = svc.category;
  document.getElementById("svc-sea").value = svc.sea;
  document.getElementById("svc-min").value = svc.baseMin;
  document.getElementById("svc-max").value = svc.baseMax === svc.baseMin ? "" : svc.baseMax;
  document.getElementById("svc-desc").value = svc.description || "";
  document.getElementById("svc-gp").checked = Boolean(svc.gamepassAccepted);
  document.getElementById("svc-form-title").textContent = `Update Service: ${svc.name}`;
  document.getElementById("svc-submit-btn").textContent = "Save Changes";
  document.getElementById("svc-cancel-btn").style.display = "inline-flex";
  updateServicePreview();
}

function resetServiceForm() {
  document.getElementById("admin-service-form").reset();
  document.getElementById("svc-edit-id").value = "";
  document.getElementById("svc-sea").value = "2nd / 3rd Sea";
  document.getElementById("svc-form-title").textContent = "Upload New Service";
  document.getElementById("svc-submit-btn").textContent = "Upload Service";
  document.getElementById("svc-cancel-btn").style.display = "none";
  updateServicePreview();
}

function renderStaffAccounts() {
  document.getElementById("admin-staff-count").textContent = String(adminState.staffAccounts.length);
  const listEl = document.getElementById("admin-staff-list");
  if (adminState.staffAccounts.length === 0) {
    listEl.innerHTML = `<div class="cart-empty">No individual staff accounts added yet. Add a Staff Username &amp; PIN on the right!</div>`;
    return;
  }
  listEl.innerHTML = "";
  for (const s of adminState.staffAccounts) {
    const card = document.createElement("div");
    card.className = "booking-card";
    card.innerHTML = `
      <div class="booking-card-head">
        <div>
          <strong>👤 ${escapeHtml(s.username)}</strong>
          <span style="font-size:0.8rem; color:var(--text-muted); margin-left:8px;">
            Added ${escapeHtml(new Date(s.createdAt).toLocaleDateString())}
          </span>
        </div>
        <span class="val-pill val-first">PIN: ${escapeHtml(s.pin)}</span>
      </div>
      <div class="booking-actions">
        <button type="button" class="btn-sm" data-act="copy">Copy Login Info</button>
        <button type="button" class="btn-sm danger" data-act="del">Remove Staff</button>
      </div>
    `;
    card.querySelector('[data-act="copy"]').addEventListener("click", async (e) => {
      await navigator.clipboard.writeText(
        `Staff Link: ${window.location.origin}/staff | Username: ${s.username} | PIN: ${s.pin}`
      );
      e.target.textContent = "Copied!";
      setTimeout(() => {
        e.target.textContent = "Copy Login Info";
      }, 1400);
    });
    card.querySelector('[data-act="del"]').addEventListener("click", async () => {
      await apiFetch(`/api/admin/staff/${encodeURIComponent(s.id)}`, { method: "DELETE" });
      await refreshAll();
    });
    listEl.appendChild(card);
  }
}

async function refreshAll() {
  const [bData, sData, stData, cData, vData, cfgData] = await Promise.all([
    apiFetch("/api/bookings"),
    apiFetch("/api/admin/services"),
    apiFetch("/api/admin/staff"),
    apiFetch("/api/admin/chats"),
    apiFetch("/api/admin/vouches"),
    apiFetch("/api/config")
  ]);
  adminState.bookings = bData.bookings || [];
  adminState.services = sData.services || [];
  adminState.staffAccounts = stData.staffAccounts || [];
  adminState.chats = cData.threads || [];
  adminState.vouches = vData.vouches || [];
  adminState.videos = cfgData.channels?.videos || [];
  updateStats();
  renderBookings();
  renderAdminServices();
  renderStaffAccounts();
  renderChats();
  renderVouches();
  renderVideos();
}

async function loadSettings() {
  const cfg = await apiFetch("/api/config");
  document.getElementById("cfg-shop-name").value = cfg.shopName || "";
  document.getElementById("cfg-shop-status").value = cfg.shopStatus || "open";
  document.getElementById("cfg-notice").value = cfg.notice || "";
  document.getElementById("cfg-webhook").value = cfg.discordWebhookUrl || "";
  document.getElementById("cfg-staff-pin").value = cfg.staffPin ?? "";
  const ch = cfg.channels || {};
  document.getElementById("cfg-ch-desc").value = ch.description || "";
  document.getElementById("cfg-ch-youtube").value = ch.youtubeUrl || "";
  document.getElementById("cfg-ch-discord").value = ch.discordUrl || "";
  document.getElementById("cfg-ch-roblox").value = ch.robloxUrl || "";
  document.getElementById("cfg-ch-tiktok").value = ch.tiktokUrl || "";
  const banner = document.getElementById("storage-status-banner");
  if (cfg.storageMode === "postgresql") {
    banner.style.background = "var(--green-soft)";
    banner.style.color = "var(--green)";
    banner.textContent = "✅ Database Connected (PostgreSQL): Staff accounts, bookings, chats, vouches, and services are saved permanently!";
  } else {
    banner.style.background = "var(--gold-soft)";
    banner.style.color = "var(--gold)";
    banner.textContent = "⚠️ Temporary Disk Storage: Add DATABASE_URL (from Neon.tech / Supabase) in Render Environment Variables so data never resets when Render sleeps.";
  }
}

async function unlockDashboard(pin) {
  adminState.pin = pin;
  await refreshAll();
  await loadSettings();
  sessionStorage.setItem("bf_admin_pin", pin);
  document.getElementById("pin-gate").style.display = "none";
  document.getElementById("dashboard-content").style.display = "block";
  document.getElementById("logout-btn").style.display = "inline-flex";
}

document.getElementById("pin-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errEl = document.getElementById("pin-error");
  errEl.style.display = "none";
  const pin = document.getElementById("admin-pin-input").value;
  try {
    await unlockDashboard(pin);
  } catch (err) {
    adminState.pin = "";
    errEl.textContent = err.message;
    errEl.style.display = "block";
  }
});

document.getElementById("logout-btn").addEventListener("click", () => {
  sessionStorage.removeItem("bf_admin_pin");
  adminState.pin = "";
  document.getElementById("dashboard-content").style.display = "none";
  document.getElementById("pin-gate").style.display = "block";
  document.getElementById("logout-btn").style.display = "none";
});

document.querySelectorAll("#admin-main-tabs .pill-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

document.querySelectorAll("#status-filters .pill-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#status-filters .pill-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    adminState.filter = btn.dataset.status;
    renderBookings();
  });
});

document.getElementById("refresh-btn").addEventListener("click", refreshAll);

document.getElementById("admin-chat-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = document.getElementById("admin-chat-input");
  const text = input.value.trim();
  if (!text || !adminState.selectedThreadId) return;
  await apiFetch(`/api/admin/chats/${encodeURIComponent(adminState.selectedThreadId)}/reply`, {
    method: "POST",
    body: JSON.stringify({ text })
  });
  input.value = "";
  await refreshAll();
});

document.getElementById("admin-chat-delete").addEventListener("click", async () => {
  if (!adminState.selectedThreadId) return;
  await apiFetch(`/api/admin/chats/${encodeURIComponent(adminState.selectedThreadId)}`, { method: "DELETE" });
  adminState.selectedThreadId = "";
  await refreshAll();
});

document.getElementById("admin-vouch-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  await apiFetch("/api/admin/vouches", {
    method: "POST",
    body: JSON.stringify({
      customerName: document.getElementById("av-name").value,
      servicesPurchasedCount: document.getElementById("av-count").value,
      serviceName: document.getElementById("av-service").value,
      rating: document.getElementById("av-rating").value,
      comment: document.getElementById("av-comment").value
    })
  });
  document.getElementById("admin-vouch-form").reset();
  await refreshAll();
});

document.getElementById("svc-min").addEventListener("input", updateServicePreview);
document.getElementById("svc-max").addEventListener("input", updateServicePreview);
document.getElementById("svc-cancel-btn").addEventListener("click", resetServiceForm);

document.getElementById("admin-service-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errEl = document.getElementById("svc-error");
  const okEl = document.getElementById("svc-success");
  errEl.style.display = "none";
  okEl.style.display = "none";

  const editId = document.getElementById("svc-edit-id").value;
  const payload = {
    name: document.getElementById("svc-name").value,
    category: document.getElementById("svc-category").value,
    sea: document.getElementById("svc-sea").value,
    baseMin: document.getElementById("svc-min").value,
    baseMax: document.getElementById("svc-max").value,
    description: document.getElementById("svc-desc").value,
    gamepassAccepted: document.getElementById("svc-gp").checked
  };

  try {
    if (editId) {
      await apiFetch(`/api/admin/services/${encodeURIComponent(editId)}`, {
        method: "PATCH",
        body: JSON.stringify(payload)
      });
      okEl.textContent = "Service updated live!";
    } else {
      await apiFetch("/api/admin/services", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      okEl.textContent = "New service uploaded live!";
    }
    okEl.style.display = "block";
    resetServiceForm();
    await refreshAll();
  } catch (err) {
    errEl.textContent = err.message;
    errEl.style.display = "block";
  }
});

document.getElementById("admin-video-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  await apiFetch("/api/admin/videos", {
    method: "POST",
    body: JSON.stringify({
      type: document.getElementById("vid-type").value,
      title: document.getElementById("vid-title").value,
      url: document.getElementById("vid-url").value
    })
  });
  document.getElementById("admin-video-form").reset();
  await refreshAll();
});

document.getElementById("settings-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msgEl = document.getElementById("settings-msg");
  const newPin = document.getElementById("cfg-new-pin").value.trim();

  try {
    await apiFetch("/api/config", {
      method: "POST",
      body: JSON.stringify({
        shopName: document.getElementById("cfg-shop-name").value,
        shopStatus: document.getElementById("cfg-shop-status").value,
        notice: document.getElementById("cfg-notice").value,
        discordWebhookUrl: document.getElementById("cfg-webhook").value,
        staffPin: document.getElementById("cfg-staff-pin").value,
        channels: {
          description: document.getElementById("cfg-ch-desc").value,
          youtubeUrl: document.getElementById("cfg-ch-youtube").value,
          discordUrl: document.getElementById("cfg-ch-discord").value,
          robloxUrl: document.getElementById("cfg-ch-roblox").value,
          tiktokUrl: document.getElementById("cfg-ch-tiktok").value
        },
        newAdminPin: newPin || undefined
      })
    });
    if (newPin.length >= 4) {
      adminState.pin = newPin;
      sessionStorage.setItem("bf_admin_pin", newPin);
      document.getElementById("cfg-new-pin").value = "";
    }
    msgEl.style.color = "var(--green)";
    msgEl.textContent = "Settings saved!";
  } catch (err) {
    msgEl.style.color = "var(--red)";
    msgEl.textContent = err.message;
  }
});

document.getElementById("copy-staff-link-top-btn").addEventListener("click", async (e) => {
  const url = `${window.location.origin}/staff`;
  await navigator.clipboard.writeText(url);
  e.target.textContent = `Copied: ${url}`;
  setTimeout(() => {
    e.target.textContent = "📋 Copy /staff Link";
  }, 1800);
});

document.getElementById("admin-staff-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errEl = document.getElementById("stf-error");
  const okEl = document.getElementById("stf-success");
  errEl.style.display = "none";
  okEl.style.display = "none";
  try {
    await apiFetch("/api/admin/staff", {
      method: "POST",
      body: JSON.stringify({
        username: document.getElementById("stf-username").value,
        pin: document.getElementById("stf-pin").value
      })
    });
    document.getElementById("admin-staff-form").reset();
    okEl.textContent = "Staff account added!";
    okEl.style.display = "block";
    await refreshAll();
  } catch (err) {
    errEl.textContent = err.message;
    errEl.style.display = "block";
  }
});

document.getElementById("copy-staff-link-btn").addEventListener("click", async (e) => {
  const url = `${window.location.origin}/staff`;
  await navigator.clipboard.writeText(url);
  e.target.textContent = `Copied: ${url}`;
  setTimeout(() => {
    e.target.textContent = "📋 Copy /staff Link";
  }, 1800);
});

document.getElementById("test-webhook-btn").addEventListener("click", async () => {
  const msgEl = document.getElementById("settings-msg");
  try {
    await apiFetch("/api/test-webhook", { method: "POST" });
    msgEl.style.color = "var(--green)";
    msgEl.textContent = "Test notification sent to Discord!";
  } catch (err) {
    msgEl.style.color = "var(--red)";
    msgEl.textContent = "Webhook failed: " + err.message;
  }
});

if (adminState.pin) {
  unlockDashboard(adminState.pin).catch(() => {
    sessionStorage.removeItem("bf_admin_pin");
    adminState.pin = "";
  });
}
