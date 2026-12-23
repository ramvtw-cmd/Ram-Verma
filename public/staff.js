const staffState = {
  pin: sessionStorage.getItem("bf_staff_pin") || "",
  name: sessionStorage.getItem("bf_staff_name") || "",
  bookings: [],
  chats: [],
  filter: "all",
  activeTab: "requests",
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

async function staffFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "x-staff-pin": staffState.pin,
      "x-staff-user": staffState.name,
      ...(options.headers || {})
    }
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

function updateStaffStats() {
  document.getElementById("st-pending").textContent = staffState.bookings.filter(
    (b) => b.status === "pending" && !b.assignedTo
  ).length;
  document.getElementById("st-mine").textContent = staffState.bookings.filter(
    (b) => b.assignedTo && b.assignedTo.toLowerCase() === staffState.name.toLowerCase()
  ).length;
  document.getElementById("st-done").textContent = staffState.bookings.filter(
    (b) => b.status === "completed"
  ).length;
  document.getElementById("st-chats").textContent = staffState.chats.length;
}

function switchStaffTab(tabName) {
  staffState.activeTab = tabName;
  document.querySelectorAll("#staff-main-tabs .pill-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  document.querySelectorAll("#staff-content .section-panel").forEach((sec) => {
    sec.classList.toggle("active", sec.id === `stab-${tabName}`);
  });
}

function renderStaffBookings() {
  const container = document.getElementById("staff-bookings-list");
  const filtered = staffState.bookings.filter((b) => {
    if (staffState.filter === "all") return true;
    if (staffState.filter === "unclaimed") return !b.assignedTo && b.status === "pending";
    if (staffState.filter === "mine") {
      return b.assignedTo && b.assignedTo.toLowerCase() === staffState.name.toLowerCase();
    }
    return b.status === staffState.filter;
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div class="cart-empty">No matching service requests right now.</div>`;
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

    const assignedBadge = b.assignedTo
      ? `<span class="val-pill val-first">Handled by: ${escapeHtml(b.assignedTo)}</span>`
      : `<span class="status-badge status-pending">Unclaimed</span>`;

    card.innerHTML = `
      <div class="booking-card-head">
        <div>
          <strong>${escapeHtml(b.id)}</strong>
          <span style="font-size: 0.78rem; color: var(--text-muted); margin-left: 8px;">
            ${escapeHtml(new Date(b.createdAt).toLocaleString())}
          </span>
        </div>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          ${assignedBadge}
          <span class="status-badge status-${escapeHtml(b.status)}">${escapeHtml(statusLabel(b.status))}</span>
        </div>
      </div>
      <div class="booking-details-grid">
        <div><span>Roblox Username</span><strong>${escapeHtml(b.robloxUsername)}</strong></div>
        <div><span>Discord Username</span><strong>${escapeHtml(b.discordUsername || "—")}</strong></div>
        <div><span>Sea</span><strong>${escapeHtml(b.sea)}</strong></div>
        <div><span>Payment Method</span><strong>${escapeHtml(b.paymentMethod || "Physical Fruits")}</strong></div>
        <div><span>Required Total</span><strong style="color: var(--gold);">${formatRange(b.totalMin, b.totalMax)}</strong></div>
        <div><span>Offer Details</span><strong>${formatMillion(b.selectedPaymentValue || 0)} (${escapeHtml(b.fruitsOffered) || "—"})</strong></div>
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
          class="form-control staff-note-input"
          placeholder="Message for buyer (e.g. Join my private server!)"
          value="${escapeHtml(b.ownerNotes || "")}"
        />
        <button type="button" class="btn-sm" data-act="save_note">Save Msg</button>
      </div>
      <div class="booking-actions">
        <button type="button" class="btn-sm" data-act="claim">🙋 Claim Order</button>
        <button type="button" class="btn-sm approve-btn" data-act="approved">✅ Approve</button>
        <button type="button" class="btn-sm approve-next" data-act="next_is_you">🔔 Next Is You!</button>
        <button type="button" class="btn-sm" data-act="in_progress">Start Order</button>
        <button type="button" class="btn-sm" data-act="completed">Mark Completed</button>
        <button type="button" class="btn-sm" data-act="copy">Copy Roblox/Discord</button>
      </div>
    `;

    const noteInput = card.querySelector(".staff-note-input");
    card.querySelector('[data-act="save_note"]').addEventListener("click", () =>
      patchBooking(b.id, { ownerNotes: noteInput.value })
    );
    card.querySelector('[data-act="claim"]').addEventListener("click", () =>
      patchBooking(b.id, { assignedTo: staffState.name })
    );
    card.querySelector('[data-act="approved"]').addEventListener("click", () =>
      patchBooking(b.id, {
        assignedTo: b.assignedTo || staffState.name,
        status: "approved",
        ownerNotes: noteInput.value.trim() || `Approved by ${staffState.name}! You are in the queue.`
      })
    );
    card.querySelector('[data-act="next_is_you"]').addEventListener("click", () =>
      patchBooking(b.id, {
        assignedTo: b.assignedTo || staffState.name,
        status: "next_is_you",
        ownerNotes: noteInput.value.trim() || `Next is you (with ${staffState.name}) — get ready!`
      })
    );
    card.querySelector('[data-act="in_progress"]').addEventListener("click", () =>
      patchBooking(b.id, {
        assignedTo: b.assignedTo || staffState.name,
        status: "in_progress",
        ownerNotes: noteInput.value
      })
    );
    card.querySelector('[data-act="completed"]').addEventListener("click", () =>
      patchBooking(b.id, {
        assignedTo: b.assignedTo || staffState.name,
        status: "completed",
        ownerNotes: noteInput.value
      })
    );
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

function renderStaffChats() {
  const listEl = document.getElementById("staff-thread-list");
  if (staffState.chats.length === 0) {
    listEl.innerHTML = `<div class="cart-empty">No player chats yet.</div>`;
    document.getElementById("staff-chat-title").textContent = "No chats yet";
    document.getElementById("staff-chat-messages").innerHTML = `<div class="cart-empty">Player messages will appear here.</div>`;
    return;
  }

  if (!staffState.selectedThreadId || !staffState.chats.some((t) => t.threadId === staffState.selectedThreadId)) {
    staffState.selectedThreadId = staffState.chats[0].threadId;
  }

  listEl.innerHTML = "";
  for (const t of staffState.chats) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `thread-list-item${t.threadId === staffState.selectedThreadId ? " active" : ""}`;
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
      staffState.selectedThreadId = t.threadId;
      renderStaffChats();
    });
    listEl.appendChild(btn);
  }

  const active = staffState.chats.find((t) => t.threadId === staffState.selectedThreadId);
  const titleEl = document.getElementById("staff-chat-title");
  const msgBox = document.getElementById("staff-chat-messages");
  if (!active) return;

  titleEl.textContent = `${active.customerName}${active.contact ? ` (${active.contact})` : ""} • ${active.threadId}`;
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

async function patchBooking(id, patch) {
  await staffFetch(`/api/bookings/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch)
  });
  await refreshStaffAll();
}

async function refreshStaffAll() {
  const [bData, cData] = await Promise.all([
    staffFetch("/api/bookings"),
    staffFetch("/api/admin/chats")
  ]);
  staffState.bookings = bData.bookings || [];
  staffState.chats = cData.threads || [];
  updateStaffStats();
  renderStaffBookings();
  renderStaffChats();
}

async function unlockStaff(name, pin) {
  staffState.name = name;
  staffState.pin = pin;
  await refreshStaffAll();
  sessionStorage.setItem("bf_staff_name", name);
  sessionStorage.setItem("bf_staff_pin", pin);
  document.getElementById("staff-pin-gate").style.display = "none";
  document.getElementById("staff-content").style.display = "block";
  document.getElementById("staff-logout-btn").style.display = "inline-flex";
  const pill = document.getElementById("staff-name-pill");
  pill.textContent = `Carrier: ${name}`;
  pill.style.display = "inline-block";
}

document.getElementById("staff-login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errEl = document.getElementById("staff-pin-error");
  errEl.style.display = "none";
  const name = document.getElementById("staff-name-input").value.trim();
  const pin = document.getElementById("staff-pin-input").value;
  try {
    await unlockStaff(name, pin);
  } catch (err) {
    staffState.pin = "";
    errEl.textContent = err.message;
    errEl.style.display = "block";
  }
});

document.getElementById("staff-logout-btn").addEventListener("click", () => {
  sessionStorage.removeItem("bf_staff_pin");
  sessionStorage.removeItem("bf_staff_name");
  staffState.pin = "";
  document.getElementById("staff-content").style.display = "none";
  document.getElementById("staff-pin-gate").style.display = "block";
  document.getElementById("staff-logout-btn").style.display = "none";
  document.getElementById("staff-name-pill").style.display = "none";
});

document.querySelectorAll("#staff-main-tabs .pill-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchStaffTab(btn.dataset.tab));
});

document.querySelectorAll("#staff-status-filters .pill-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#staff-status-filters .pill-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    staffState.filter = btn.dataset.status;
    renderStaffBookings();
  });
});

document.getElementById("staff-refresh-btn").addEventListener("click", refreshStaffAll);

document.getElementById("staff-chat-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = document.getElementById("staff-chat-input");
  const text = input.value.trim();
  if (!text || !staffState.selectedThreadId) return;
  await staffFetch(`/api/admin/chats/${encodeURIComponent(staffState.selectedThreadId)}/reply`, {
    method: "POST",
    body: JSON.stringify({ text, staffName: staffState.name })
  });
  input.value = "";
  await refreshStaffAll();
});

if (staffState.pin && staffState.name) {
  unlockStaff(staffState.name, staffState.pin).catch(() => {
    sessionStorage.removeItem("bf_staff_pin");
    staffState.pin = "";
  });
}

setInterval(() => {
  if (staffState.pin) {
    refreshStaffAll().catch(() => {});
  }
}, 8000);
