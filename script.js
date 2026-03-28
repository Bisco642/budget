// ── CATEGORY CONFIG ──────────────────────────────────────────────
const CATS = {
  food: { emoji: "🍔", label: "Food & Groceries", color: "#c8f04e" },
  rent: { emoji: "🏠", label: "Rent & Housing", color: "#f04e8c" },
  transport: { emoji: "🚗", label: "Transport", color: "#4ec8f0" },
  utilities: { emoji: "💡", label: "Utilities", color: "#f0a04e" },
  health: { emoji: "🏥", label: "Health", color: "#a04ef0" },
  education: { emoji: "📚", label: "Education", color: "#4ef0a0" },
  entertainment: {
    emoji: "🎮",
    label: "Entertainment",
    color: "#f0e04e",
  },
  clothing: { emoji: "👗", label: "Clothing", color: "#f04e4e" },
  savings: { emoji: "💰", label: "Savings", color: "#4e8cf0" },
  other: { emoji: "📦", label: "Other", color: "#888898" },
};

// ── STATE ────────────────────────────────────────────────────────
let state = {
  income: 0,
  incomeSource: "",
  expenses: [],
};

let activeFilter = "all";
let pieChartInst = null;
let barChartInst = null;

const now = new Date();
let viewMonth = now.getMonth();
let viewYear = now.getFullYear();

// ── STORAGE KEY ──────────────────────────────────────────────────
function storageKey() {
  return `budgr_${viewYear}_${String(viewMonth + 1).padStart(2, "0")}`;
}

function loadState() {
  const raw = localStorage.getItem(storageKey());
  if (raw) {
    try {
      state = JSON.parse(raw);
    } catch (e) {
      state = { income: 0, incomeSource: "", expenses: [] };
    }
  } else {
    state = { income: 0, incomeSource: "", expenses: [] };
  }
}

function saveState() {
  localStorage.setItem(storageKey(), JSON.stringify(state));
}

// ── MONTH/YEAR SELECTORS ─────────────────────────────────────────
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function initSelectors() {
  const ms = document.getElementById("monthSelect");
  const ys = document.getElementById("yearSelect");
  ms.innerHTML = MONTHS.map(
    (m, i) =>
      `<option value="${i}" ${i === viewMonth ? "selected" : ""}>${m}</option>`,
  ).join("");
  const curYear = now.getFullYear();
  for (let y = curYear - 2; y <= curYear + 1; y++) {
    ys.innerHTML += `<option value="${y}" ${y === viewYear ? "selected" : ""}>${y}</option>`;
  }
  ms.onchange = () => {
    viewMonth = +ms.value;
    refresh();
  };
  ys.onchange = () => {
    viewYear = +ys.value;
    refresh();
  };
}

function updateMonthTag() {
  document.getElementById("currentMonthTag").textContent =
    `${MONTHS[viewMonth]} ${viewYear}`;
}

// ── INCOME ───────────────────────────────────────────────────────
function openIncomeModal() {
  document.getElementById("modalIncome").value = state.income || "";
  document.getElementById("modalIncomeSource").value = state.incomeSource || "";
  document.getElementById("incomeModal").classList.add("open");
}

function closeIncomeModal() {
  document.getElementById("incomeModal").classList.remove("open");
}

function saveIncome() {
  const v = parseFloat(document.getElementById("modalIncome").value);
  if (isNaN(v) || v < 0) {
    toast("Enter a valid income amount", "error");
    return;
  }
  state.income = v;
  state.incomeSource = document
    .getElementById("modalIncomeSource")
    .value.trim();
  saveState();
  closeIncomeModal();
  render();
  toast("Income updated ✓", "success");
}

// ── ADD EXPENSE ──────────────────────────────────────────────────
function addExpense() {
  const desc = document.getElementById("expDesc").value.trim();
  const amount = parseFloat(document.getElementById("expAmount").value);
  const cat = document.getElementById("expCategory").value;
  const date = document.getElementById("expDate").value;

  if (!desc) {
    toast("Please add a description", "error");
    return;
  }
  if (isNaN(amount) || amount <= 0) {
    toast("Enter a valid amount", "error");
    return;
  }
  if (!date) {
    toast("Please pick a date", "error");
    return;
  }

  state.expenses.push({ id: Date.now(), desc, amount, cat, date });
  saveState();
  document.getElementById("expDesc").value = "";
  document.getElementById("expAmount").value = "";
  render();
  toast("Expense added ✓", "success");
}

// ── DELETE ───────────────────────────────────────────────────────
function deleteExpense(id) {
  state.expenses = state.expenses.filter((e) => e.id !== id);
  saveState();
  render();
  toast("Expense removed", "info");
}

// ── EDIT ─────────────────────────────────────────────────────────
function openEdit(id) {
  const exp = state.expenses.find((e) => e.id === id);
  if (!exp) return;
  document.getElementById("editId").value = id;
  document.getElementById("editDesc").value = exp.desc;
  document.getElementById("editAmount").value = exp.amount;
  document.getElementById("editCategory").value = exp.cat;
  document.getElementById("editDate").value = exp.date;
  const editDisp = document.getElementById("editDateDisplay");
  if (exp.date && editDisp) {
    const d = new Date(exp.date + "T00:00:00");
    editDisp.textContent = d.toLocaleDateString("en-GB", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    editDisp.classList.remove("placeholder");
  }
  document.getElementById("editModal").classList.add("open");
}

function closeEditModal() {
  document.getElementById("editModal").classList.remove("open");
}

function saveEdit() {
  const id = +document.getElementById("editId").value;
  const desc = document.getElementById("editDesc").value.trim();
  const amount = parseFloat(document.getElementById("editAmount").value);
  const cat = document.getElementById("editCategory").value;
  const date = document.getElementById("editDate").value;

  if (!desc || isNaN(amount) || amount <= 0 || !date) {
    toast("Please fill all fields", "error");
    return;
  }

  const exp = state.expenses.find((e) => e.id === id);
  if (exp) {
    exp.desc = desc;
    exp.amount = amount;
    exp.cat = cat;
    exp.date = date;
  }
  saveState();
  closeEditModal();
  render();
  toast("Expense updated ✓", "success");
}

// ── FORMAT ───────────────────────────────────────────────────────
function fmt(n) {
  if (n >= 1000000) return "GH₵ " + (n / 1000000).toFixed(1) + "M";
  if (n >= 1000) return "GH₵ " + (n / 1000).toFixed(1) + "k";
  return "GH₵ " + n.toFixed(2);
}

// ── RENDER ───────────────────────────────────────────────────────
function render() {
  updateMonthTag();

  const expenses = state.expenses;
  const totalExp = expenses.reduce((s, e) => s + e.amount, 0);
  const balance = state.income - totalExp;
  const pct =
    state.income > 0 ? Math.round((totalExp / state.income) * 100) : 0;

  // income display
  document.getElementById("incomeDisplayVal").textContent = fmt(state.income);

  // stats
  document.getElementById("statIncome").textContent = fmt(state.income);
  document.getElementById("statExpense").textContent = fmt(totalExp);
  document.getElementById("statBalance").textContent = fmt(Math.abs(balance));
  document.getElementById("statExpenseSub").textContent =
    `${expenses.length} transaction${expenses.length !== 1 ? "s" : ""}`;

  const balCard = document.getElementById("statBalanceCard");
  const balSub = document.getElementById("statBalanceSub");
  if (balance < 0) {
    balCard.classList.add("negative");
    balSub.textContent = "⚠ over budget";
  } else {
    balCard.classList.remove("negative");
    balSub.textContent = pct + "% spent";
  }

  // category totals
  const catTotals = {};
  for (const c in CATS) catTotals[c] = 0;
  expenses.forEach((e) => {
    catTotals[e.cat] = (catTotals[e.cat] || 0) + e.amount;
  });

  const filledCats = Object.entries(catTotals).filter(([, v]) => v > 0);

  // pie chart
  renderPie(filledCats, totalExp, pct);

  // bar chart
  renderBar(catTotals);

  // category bars
  renderCatBars(filledCats, totalExp);

  // filters
  renderFilters(filledCats);

  // list
  renderList(expenses);
}

function renderPie(filledCats, totalExp, pct) {
  const ctx = document.getElementById("pieChart");
  const center = document.getElementById("pieCenter");

  if (pieChartInst) {
    pieChartInst.destroy();
    pieChartInst = null;
  }

  if (!filledCats.length) {
    center.style.display = "none";
    return;
  }

  center.style.display = "block";
  document.getElementById("piePct").textContent = pct + "%";

  pieChartInst = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: filledCats.map(([c]) => CATS[c].label),
      datasets: [
        {
          data: filledCats.map(([, v]) => v),
          backgroundColor: filledCats.map(([c]) => CATS[c].color),
          borderWidth: 2,
          borderColor: "#18181c",
          hoverOffset: 6,
        },
      ],
    },
    options: {
      cutout: "70%",
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) =>
              ` ${fmt(ctx.raw)} (${Math.round((ctx.raw / filledCats.reduce((s, [, v]) => s + v, 0)) * 100)}%)`,
          },
        },
      },
      animation: { animateRotate: true, duration: 600 },
    },
  });
}

function renderBar(catTotals) {
  const ctx = document.getElementById("barChart");
  const cats = Object.keys(CATS);
  const vals = cats.map((c) => catTotals[c] || 0);

  if (barChartInst) {
    barChartInst.destroy();
    barChartInst = null;
  }

  barChartInst = new Chart(ctx, {
    type: "bar",
    data: {
      labels: cats.map(
        (c) => CATS[c].emoji + " " + CATS[c].label.split(" ")[0],
      ),
      datasets: [
        {
          data: vals,
          backgroundColor: cats.map((c) => CATS[c].color + "cc"),
          borderRadius: 6,
          borderSkipped: false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (ctx) => " " + fmt(ctx.raw) } },
      },
      scales: {
        x: {
          ticks: {
            color: "#888898",
            font: { family: "DM Mono", size: 10 },
          },
          grid: { color: "#2e2e38" },
        },
        y: {
          ticks: {
            color: "#888898",
            font: { family: "DM Mono", size: 10 },
            callback: (v) => fmt(v),
          },
          grid: { color: "#2e2e38" },
        },
      },
    },
  });
}

function renderCatBars(filledCats, totalExp) {
  const el = document.getElementById("catBars");
  if (!filledCats.length) {
    el.innerHTML =
      '<div style="color:var(--muted);font-size:12px;padding:8px 0;">No expenses yet</div>';
    return;
  }
  const sorted = [...filledCats].sort((a, b) => b[1] - a[1]);
  el.innerHTML = sorted
    .map(([c, v]) => {
      const pct = totalExp > 0 ? ((v / totalExp) * 100).toFixed(1) : 0;
      return `
      <div class="cat-bar-item">
        <div class="cat-bar-header">
          <span class="name"><span>${CATS[c].emoji}</span> ${CATS[c].label}</span>
          <span class="val">${fmt(v)} · ${pct}%</span>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width:${pct}%;background:${CATS[c].color}"></div>
        </div>
      </div>`;
    })
    .join("");
}

function renderFilters(filledCats) {
  const el = document.getElementById("filters");
  const usedCats = new Set(filledCats.map(([c]) => c));
  let html = `<button class="filter-btn ${activeFilter === "all" ? "active" : ""}" onclick="setFilter('all')">All</button>`;
  usedCats.forEach((c) => {
    html += `<button class="filter-btn ${activeFilter === c ? "active" : ""}" onclick="setFilter('${c}')">${CATS[c].emoji} ${CATS[c].label.split(" ")[0]}</button>`;
  });
  el.innerHTML = html;
}

function setFilter(f) {
  activeFilter = f;
  render();
}

function renderList(expenses) {
  const el = document.getElementById("expenseList");
  let filtered =
    activeFilter === "all"
      ? expenses
      : expenses.filter((e) => e.cat === activeFilter);
  filtered = [...filtered].sort((a, b) => new Date(b.date) - new Date(a.date));

  if (!filtered.length) {
    el.innerHTML = `
      <div class="empty-state">
        <div class="big">📭</div>
        <p>${activeFilter === "all" ? "No expenses this month. Add one above!" : "No expenses in this category."}</p>
      </div>`;
    return;
  }

  el.innerHTML = filtered
    .map((e) => {
      const cat = CATS[e.cat];
      const dateObj = new Date(e.date + "T00:00:00");
      const dateStr = dateObj.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
      });
      return `
      <div class="expense-item">
        <div class="category-badge" style="background:${cat.color}22">${cat.emoji}</div>
        <div class="expense-info">
          <div class="expense-desc">${escHtml(e.desc)}</div>
          <div class="expense-meta">${cat.label} · ${dateStr}</div>
        </div>
        <div class="expense-amount">${fmt(e.amount)}</div>
        <div class="expense-actions">
          <button class="icon-btn edit" onclick="openEdit(${e.id})" title="Edit">✏</button>
          <button class="icon-btn del" onclick="deleteExpense(${e.id})" title="Delete">✕</button>
        </div>
      </div>`;
    })
    .join("");
}

function escHtml(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ── TOAST ─────────────────────────────────────────────────────────
function toast(msg, type = "info") {
  const wrap = document.getElementById("toastWrap");
  const div = document.createElement("div");
  div.className = `toast ${type}`;
  const icons = { success: "✓", error: "✕", info: "ℹ" };
  div.innerHTML = `<span>${icons[type] || "·"}</span><span>${msg}</span>`;
  wrap.appendChild(div);
  setTimeout(() => {
    div.style.opacity = "0";
    div.style.transition = "opacity 0.3s";
    setTimeout(() => div.remove(), 300);
  }, 2500);
}

// ── CLOSE MODALS ON BACKDROP CLICK ───────────────────────────────
document.querySelectorAll(".modal-backdrop").forEach((b) => {
  b.addEventListener("click", (e) => {
    if (e.target === b) {
      b.classList.remove("open");
    }
  });
});

// ── KEYBOARD ─────────────────────────────────────────────────────
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    document
      .querySelectorAll(".modal-backdrop")
      .forEach((b) => b.classList.remove("open"));
  }
  if (
    e.key === "Enter" &&
    document.getElementById("expAmount") === document.activeElement
  ) {
    addExpense();
  }
});

// ── INIT ─────────────────────────────────────────────────────────
function refresh() {
  loadState();
  render();
}

// ── CUSTOM DATE PICKER ENGINE ─────────────────────────────────────
const DP_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

let dp = {
  open: false,
  inputId: null,
  displayId: null,
  triggerId: null,
  curYear: 0,
  curMonth: 0,
  selectedDate: null, // Date object
  myMode: false, // month/year picker mode
};

function openDatePicker(inputId, triggerId) {
  const displayId = triggerId.replace("Trigger", "Display");
  // If same trigger clicked and already open, close
  if (dp.open && dp.triggerId === triggerId) {
    closeDatePicker();
    return;
  }
  closeDatePicker();

  dp.inputId = inputId;
  dp.displayId = displayId;
  dp.triggerId = triggerId;
  dp.myMode = false;
  dp.open = true;

  // Seed calendar to selected date or today
  const val = document.getElementById(inputId).value;
  const seed = val ? new Date(val + "T00:00:00") : new Date();
  dp.curYear = seed.getFullYear();
  dp.curMonth = seed.getMonth();
  dp.selectedDate = val ? seed : null;

  // Position popup below trigger
  const trigger = document.getElementById(triggerId);
  trigger.classList.add("active");
  const popup = document.getElementById("dpPopup");
  popup.classList.add("show");

  positionPopup(trigger, popup);
  buildChips();
  buildCalendar();
}

function positionPopup(trigger, popup) {
  const rect = trigger.getBoundingClientRect();
  popup.style.position = "fixed";
  popup.style.left = rect.left + "px";
  popup.style.top = rect.bottom + 6 + "px";
  // keep on screen horizontally
  requestAnimationFrame(() => {
    const pw = popup.offsetWidth;
    const ww = window.innerWidth;
    if (rect.left + pw > ww - 8) {
      popup.style.left = Math.max(8, ww - pw - 8) + "px";
    }
    // flip above if off bottom
    const ph = popup.offsetHeight;
    const wh = window.innerHeight;
    if (rect.bottom + 6 + ph > wh - 8) {
      popup.style.top = rect.top - ph - 6 + "px";
    }
  });
}

function closeDatePicker() {
  if (!dp.open) return;
  document.getElementById("dpPopup").classList.remove("show");
  if (dp.triggerId) {
    const t = document.getElementById(dp.triggerId);
    if (t) t.classList.remove("active");
  }
  dp.open = false;
  dp.myMode = false;
}

function buildChips() {
  const today = new Date();
  const chips = [
    { label: "Today", d: new Date() },
    { label: "Yesterday", d: new Date(today - 86400000) },
    {
      label: "This Mon",
      d: (() => {
        const d = new Date();
        d.setDate(d.getDate() - d.getDay() + 1);
        return d;
      })(),
    },
    {
      label: "1st",
      d: new Date(today.getFullYear(), today.getMonth(), 1),
    },
  ];
  document.getElementById("dpChips").innerHTML = chips
    .map((c) => {
      const iso = toISO(c.d);
      return `<button class="dp-chip" onclick="selectDate('${iso}')">${c.label}</button>`;
    })
    .join("");
}

function toISO(d) {
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}

function buildCalendar() {
  // header
  document.getElementById("dpMonthYear").textContent =
    DP_MONTHS[dp.curMonth] + " " + dp.curYear;
  buildMyGrid();

  const today = new Date();
  const todayISO = toISO(today);
  const selISO = dp.selectedDate ? toISO(dp.selectedDate) : null;

  // first weekday of month
  const first = new Date(dp.curYear, dp.curMonth, 1).getDay();
  const daysInMonth = new Date(dp.curYear, dp.curMonth + 1, 0).getDate();

  let html = "";
  // empty cells
  for (let i = 0; i < first; i++) html += '<div class="dp-day dp-empty"></div>';
  // day cells
  for (let d = 1; d <= daysInMonth; d++) {
    const iso =
      dp.curYear +
      "-" +
      String(dp.curMonth + 1).padStart(2, "0") +
      "-" +
      String(d).padStart(2, "0");
    let cls = "dp-day";
    if (iso === todayISO) cls += " dp-today";
    if (iso === selISO) cls += " dp-selected";
    html += `<div class="${cls}" onclick="selectDate('${iso}')">${d}</div>`;
  }
  document.getElementById("dpDays").innerHTML = html;
}

function buildMyGrid() {
  const grid = document.getElementById("dpMyGrid");
  // Months row
  let html = DP_MONTHS.map(
    (m, i) =>
      `<button class="dp-my-item${i === dp.curMonth ? " active" : ""}" onclick="dpPickMonth(${i})">${m.slice(0, 3)}</button>`,
  ).join("");
  // Year row (current ±3)
  for (let y = dp.curYear - 3; y <= dp.curYear + 3; y++) {
    html += `<button class="dp-my-item${y === dp.curYear ? " active" : ""}" onclick="dpPickYear(${y})">${y}</button>`;
  }
  grid.innerHTML = html;
  if (!dp.myMode) grid.classList.remove("show");
}

function toggleMyGrid() {
  dp.myMode = !dp.myMode;
  const grid = document.getElementById("dpMyGrid");
  const cal = document.getElementById("dpDays");
  const wds = document.querySelector(".dp-weekdays");
  if (dp.myMode) {
    grid.classList.add("show");
    cal.style.display = "none";
    wds.style.display = "none";
  } else {
    grid.classList.remove("show");
    cal.style.display = "";
    wds.style.display = "";
  }
}

function dpPickMonth(m) {
  dp.curMonth = m;
  dp.myMode = false;
  document.querySelector(".dp-weekdays").style.display = "";
  document.getElementById("dpDays").style.display = "";
  buildCalendar();
}

function dpPickYear(y) {
  dp.curYear = y;
  dp.myMode = false;
  document.querySelector(".dp-weekdays").style.display = "";
  document.getElementById("dpDays").style.display = "";
  buildCalendar();
}

function dpNavMonth(dir) {
  dp.curMonth += dir;
  if (dp.curMonth > 11) {
    dp.curMonth = 0;
    dp.curYear++;
  }
  if (dp.curMonth < 0) {
    dp.curMonth = 11;
    dp.curYear--;
  }
  buildCalendar();
}

function selectDate(iso) {
  dp.selectedDate = new Date(iso + "T00:00:00");
  // write to hidden input
  document.getElementById(dp.inputId).value = iso;
  // write to display
  const disp = document.getElementById(dp.displayId);
  const d = dp.selectedDate;
  disp.textContent = d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  disp.classList.remove("placeholder");
  // rebuild to show selected state
  buildCalendar();
  // close after short delay for visual feedback
  setTimeout(closeDatePicker, 180);
}

// close on outside click
document.addEventListener("mousedown", (e) => {
  if (!dp.open) return;
  const popup = document.getElementById("dpPopup");
  const trigger = dp.triggerId ? document.getElementById(dp.triggerId) : null;
  if (!popup.contains(e.target) && (!trigger || !trigger.contains(e.target))) {
    closeDatePicker();
  }
});

// ── INIT ─────────────────────────────────────────────────────────
function refresh() {
  loadState();
  render();
}

function init() {
  // pre-select today in both date pickers
  const today = new Date();
  const iso = toISO(today);
  document.getElementById("expDate").value = iso;
  const fmtd = today.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const expDisp = document.getElementById("expDateDisplay");
  if (expDisp) {
    expDisp.textContent = fmtd;
    expDisp.classList.remove("placeholder");
  }

  initSelectors();
  loadState();
  render();
}

init();
