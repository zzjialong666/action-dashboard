"use strict";

/* ---------- 配置与数据结构 ---------- */
const STORAGE_KEY = "actionDashboard.v1";
const DEFAULT_TASKS = [
  { title: "拍一张照片", type: "摄影", priority: "中" },
  { title: "写一句观察", type: "生活", priority: "低" },
  { title: "做一次AI提示词练习", type: "AI创作", priority: "中" },
  { title: "运动15分钟", type: "运动", priority: "中" },
  { title: "复盘今天", type: "生活", priority: "高" }
];
const TASK_TYPES = ["全部", "工作", "摄影", "AI创作", "CPA学习", "运动", "生活"];
const MOODS = ["平静", "焦虑", "疲惫", "有灵感", "麻木", "开心"];
const PAGE_NAMES = ["today", "tasks", "inspiration", "ai", "money", "profile"];
const $ = (selector) => document.querySelector(selector);
const today = localDate(new Date());
const monthKey = today.slice(0, 7);
let data = loadData();
let activeMood = "";
let taskFilter = "全部";
let installPrompt = null;
let toastTimer;

function localDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function emptyData() {
  return {
    version: 2,
    tasks: [],
    initializedDays: [],
    moods: [],
    photos: [],
    videos: [],
    finance: { plans: {}, expenses: [] },
    monthlyReviews: {}
  };
}

/* 兼容上一版 actionDashboard.v1 数据。 */
function normalize(raw) {
  const base = emptyData();
  if (!raw || typeof raw !== "object") return base;
  return {
    ...base,
    ...raw,
    version: 2,
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    initializedDays: Array.isArray(raw.initializedDays) ? raw.initializedDays : [],
    moods: Array.isArray(raw.moods) ? raw.moods : [],
    photos: Array.isArray(raw.photos) ? raw.photos : [],
    videos: Array.isArray(raw.videos) ? raw.videos : [],
    finance: {
      plans: raw.finance?.plans && typeof raw.finance.plans === "object" ? raw.finance.plans : {},
      expenses: Array.isArray(raw.finance?.expenses) ? raw.finance.expenses : []
    },
    monthlyReviews: raw.monthlyReviews && typeof raw.monthlyReviews === "object" ? raw.monthlyReviews : {}
  };
}

function loadData() {
  try {
    return normalize(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return emptyData();
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    console.error("本地保存失败：", error);
    toast("保存失败，请检查浏览器是否允许本地存储");
    return false;
  }
}

function seedToday() {
  if (data.initializedDays.includes(today)) return;
  DEFAULT_TASKS.forEach((task) => data.tasks.push({
    id: makeId(), date: today, done: false, ...task
  }));
  data.initializedDays.push(today);
  saveData();
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}

function money(value) {
  return `¥${Number(value || 0).toLocaleString("zh-CN", { maximumFractionDigits: 2 })}`;
}

function toast(message) {
  const element = $("#toast");
  element.textContent = message;
  element.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove("show"), 2200);
}

/* ---------- 页面导航 ---------- */
function showPage(name, updateHash = true) {
  if (!PAGE_NAMES.includes(name)) name = "today";
  document.querySelectorAll(".app-page").forEach((page) => {
    page.classList.toggle("active", page.dataset.page === name);
  });
  document.querySelectorAll(".bottom-nav button").forEach((button) => {
    button.classList.toggle("active", button.dataset.go === name);
  });
  if (updateHash) history.replaceState(null, "", `#${name}`);
  window.scrollTo({ top: 0, behavior: "instant" });
  if (name === "profile") renderProfile();
  if (name === "money") renderMoney();
}

document.addEventListener("click", (event) => {
  const trigger = event.target.closest("[data-go]");
  if (!trigger) return;
  event.preventDefault();
  showPage(trigger.dataset.go);
});

window.addEventListener("hashchange", () => showPage(location.hash.slice(1), false));

/* ---------- 日期和今日页 ---------- */
function todayTasks() {
  return data.tasks.filter((task) => task.date === today);
}

function completedRate() {
  const tasks = todayTasks();
  return tasks.length ? Math.round(tasks.filter((task) => task.done).length / tasks.length * 100) : 0;
}

function monthExpenses() {
  return data.finance.expenses.filter((item) => String(item.date).startsWith(monthKey));
}

function moneySummary() {
  const plan = data.finance.plans[monthKey] || {};
  const spent = monthExpenses().reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const income = Number(plan.income || 0);
  const goal = Number(plan.goal || 0);
  const estimated = Math.max(0, income - spent);
  const gap = Math.max(0, goal - estimated);
  const progress = goal ? Math.min(100, estimated / goal * 100) : 0;
  return { income, goal, spent, estimated, gap, progress };
}

function renderToday() {
  const tasks = todayTasks();
  const rate = completedRate();
  const mood = data.moods.find((item) => item.date === today);
  const finance = moneySummary();
  $("#todayRate").textContent = `${rate}%`;
  $("#todayRing").style.setProperty("--rate", rate);
  $("#todayMood").textContent = mood?.mood || "未记录";
  $("#todayNote").textContent = mood?.note || "今天还没有留下记录。";
  $("#todaySaving").textContent = finance.goal ? money(finance.estimated) : "未设置";

  const core = [...tasks]
    .sort((a, b) => Number(a.done) - Number(b.done) || ["高", "中", "低"].indexOf(a.priority) - ["高", "中", "低"].indexOf(b.priority))
    .slice(0, 3);
  $("#coreTasks").innerHTML = core.length
    ? core.map((task) => `<div class="mini-task ${task.done ? "done" : ""}"><i></i><span>${escapeHtml(task.title)}</span></div>`).join("")
    : '<p class="mini-empty">今天还没有任务。</p>';

  if (!finance.goal) {
    $("#savingReminder").textContent = "先设置本月收入和存钱目标，让每一笔消费更清楚。";
  } else if (finance.gap > 0) {
    $("#savingReminder").textContent = `按当前消费计算，距离本月目标还差 ${money(finance.gap)}。`;
  } else {
    $("#savingReminder").textContent = `目前预计可存 ${money(finance.estimated)}，已经达到本月目标。`;
  }
}

/* ---------- 情绪 ---------- */
function renderMood() {
  const existing = data.moods.find((item) => item.date === today);
  activeMood = existing?.mood || "";
  $("#moodNote").value = existing?.note || "";
  $("#moodPicker").innerHTML = MOODS.map((mood) =>
    `<button class="mood-button ${activeMood === mood ? "active" : ""}" type="button" data-mood="${mood}">${mood}</button>`
  ).join("");
}

$("#moodPicker").addEventListener("click", (event) => {
  const button = event.target.closest("[data-mood]");
  if (!button) return;
  activeMood = button.dataset.mood;
  document.querySelectorAll(".mood-button").forEach((item) => item.classList.toggle("active", item === button));
});

$("#moodForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const note = $("#moodNote").value.trim();
  if (!activeMood) return toast("请先选择今天的情绪");
  if (!note) return toast("请写一句今天的真实感受");
  const existing = data.moods.find((item) => item.date === today);
  if (existing) Object.assign(existing, { mood: activeMood, note });
  else data.moods.push({ id: makeId(), date: today, mood: activeMood, note });
  saveData();
  renderToday();
  toast("今天的感受已保存");
});

/* ---------- 任务 ---------- */
function renderTaskFilters() {
  $("#taskFilters").innerHTML = TASK_TYPES.map((type) =>
    `<button class="filter-tab ${taskFilter === type ? "active" : ""}" data-filter="${type}">${type}</button>`
  ).join("");
}

function renderTasks() {
  const all = todayTasks();
  const filtered = all.filter((task) => taskFilter === "全部" || task.type === taskFilter);
  const done = all.filter((task) => task.done).length;
  const rate = completedRate();
  $("#taskSummary").textContent = `${done} / ${all.length} 完成`;
  $("#taskProgress").style.width = `${rate}%`;
  $("#taskList").innerHTML = filtered.map((task) => `
    <article class="task-item ${task.done ? "done" : ""}" data-id="${escapeHtml(task.id)}">
      <button class="task-check" type="button" data-action="toggle-task" aria-label="切换完成状态">${task.done ? "✓" : ""}</button>
      <span class="type-tag">${escapeHtml(task.type)}</span>
      <div><span class="task-name">${escapeHtml(task.title)}</span><small><i class="priority-dot ${task.priority === "高" ? "high" : ""}"></i>${escapeHtml(task.priority)}优先</small></div>
      <button class="delete-button" type="button" data-action="delete-task">删除</button>
    </article>`).join("");
  $("#taskEmpty").hidden = filtered.length > 0;
  renderTaskFilters();
  renderToday();
}

$("#taskFilters").addEventListener("click", (event) => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;
  taskFilter = button.dataset.filter;
  renderTasks();
});

$("#taskForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = $("#taskTitle").value.trim();
  if (!title) return toast("请填写任务内容");
  data.tasks.push({
    id: makeId(), date: today, title,
    type: $("#taskType").value, priority: $("#taskPriority").value, done: false
  });
  event.currentTarget.reset();
  $("#taskPriority").value = "中";
  $("#taskComposer").open = false;
  saveData();
  renderTasks();
  toast("任务已添加");
});

$("#taskList").addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  const row = event.target.closest(".task-item");
  if (!button || !row) return;
  const task = data.tasks.find((item) => item.id === row.dataset.id);
  if (!task) return;
  if (button.dataset.action === "toggle-task") task.done = !task.done;
  if (button.dataset.action === "delete-task") {
    if (!confirm(`确定删除任务“${task.title}”吗？`)) return;
    data.tasks = data.tasks.filter((item) => item.id !== task.id);
  }
  saveData();
  renderTasks();
  renderProfile();
});

/* ---------- 摄影灵感 ---------- */
const PHOTO_FIELDS = ["Title", "Location", "Time", "Weather", "Description", "MoodKeywords", "LightKeywords", "ColorKeywords"];
function photoFormValues() {
  return Object.fromEntries(PHOTO_FIELDS.map((field) => [
    field[0].toLowerCase() + field.slice(1), $(`#photo${field}`).value.trim()
  ]));
}
function photoKeywords(photo) {
  return [photo.moodKeywords, photo.lightKeywords, photo.colorKeywords]
    .flatMap((value) => String(value || "").split(/[,，、\s]+/)).filter(Boolean);
}
function renderPhotos() {
  const query = $("#photoSearch").value.trim().toLowerCase();
  const filtered = data.photos.filter((photo) =>
    !query || Object.values(photo).join(" ").toLowerCase().includes(query)
  );
  $("#photoCount").textContent = `${data.photos.length} 条记录`;
  $("#photoList").innerHTML = filtered.map((photo) => `
    <article class="idea-card" data-id="${escapeHtml(photo.id)}">
      <button class="delete-button" type="button" data-action="delete-photo">删除</button>
      <h3>${escapeHtml(photo.title)}</h3>
      <div class="idea-meta">${escapeHtml([photo.location, photo.time, photo.weather].filter(Boolean).join(" · ") || photo.date)}</div>
      <p>${escapeHtml(photo.description)}</p>
      <div class="keywords">${photoKeywords(photo).map((word) => `<span>${escapeHtml(word)}</span>`).join("")}</div>
    </article>`).join("");
  $("#photoEmpty").hidden = filtered.length > 0;
}

$("#photoForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const values = photoFormValues();
  if (!values.title) return toast("请填写灵感标题");
  if (!values.description) return toast("请填写画面描述");
  data.photos.unshift({ id: makeId(), date: today, createdAt: Date.now(), ...values });
  event.currentTarget.reset();
  $("#photoComposer").open = false;
  saveData();
  renderPhotos();
  renderProfile();
  toast("摄影灵感已保存");
});

$("#photoList").addEventListener("click", (event) => {
  const button = event.target.closest('[data-action="delete-photo"]');
  const card = event.target.closest(".idea-card");
  if (!button || !card) return;
  const item = data.photos.find((photo) => photo.id === card.dataset.id);
  if (!confirm(`确定删除摄影灵感“${item?.title || ""}”吗？`)) return;
  data.photos = data.photos.filter((photo) => photo.id !== card.dataset.id);
  saveData();
  renderPhotos();
  renderProfile();
});
$("#photoSearch").addEventListener("input", renderPhotos);
$("#photoClear").addEventListener("click", () => { $("#photoSearch").value = ""; renderPhotos(); });

/* ---------- AI 视频创意 ---------- */
const VIDEO_FIELDS = {
  title: "videoTitle", subject: "videoSubject", location: "videoLocation",
  weather: "videoWeather", mood: "videoMood", camera: "videoCamera",
  color: "videoColor", director: "videoDirector", prompt: "videoPrompt"
};
function videoFormValues() {
  return Object.fromEntries(Object.entries(VIDEO_FIELDS).map(([key, id]) => [key, $(`#${id}`).value.trim()]));
}
function makePrompt() {
  const value = videoFormValues();
  return `一个${value.subject || "人物"}，在${value.location || "某个场景"}，${value.weather || "某个时刻"}，整体情绪是${value.mood || "克制而真实"}，镜头语言是${value.camera || "自然观察式镜头"}，色彩风格是${value.color || "低饱和电影色调"}，参考${value.director || "作者电影"}的电影氛围。`;
}
function renderVideos() {
  const query = $("#videoSearch").value.trim().toLowerCase();
  const filtered = data.videos.filter((video) =>
    !query || Object.values(video).join(" ").toLowerCase().includes(query)
  );
  $("#videoCount").textContent = `${data.videos.length} 条记录`;
  $("#videoList").innerHTML = filtered.map((video) => `
    <article class="idea-card" data-id="${escapeHtml(video.id)}">
      <button class="delete-button" type="button" data-action="delete-video">删除</button>
      <h3>${escapeHtml(video.title)}</h3>
      <div class="idea-meta">${escapeHtml([video.subject, video.location].filter(Boolean).join(" · ") || video.date)}</div>
      <p>${escapeHtml(video.prompt)}</p>
      <div class="card-actions"><button class="copy-button" type="button" data-action="copy-prompt">复制提示词</button></div>
    </article>`).join("");
  $("#videoEmpty").hidden = filtered.length > 0;
}

["videoSubject", "videoLocation", "videoWeather", "videoMood", "videoCamera", "videoColor", "videoDirector"].forEach((id) => {
  $(`#${id}`).addEventListener("input", () => { $("#videoPrompt").value = makePrompt(); });
});
$("#generatePrompt").addEventListener("click", () => {
  $("#videoPrompt").value = makePrompt();
  toast("提示词已生成");
});
$("#videoForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const values = videoFormValues();
  if (!values.title) return toast("请填写视频创意标题");
  if (!values.prompt) values.prompt = makePrompt();
  data.videos.unshift({ id: makeId(), date: today, createdAt: Date.now(), ...values });
  event.currentTarget.reset();
  $("#videoComposer").open = false;
  saveData();
  renderVideos();
  renderProfile();
  toast("AI 视频创意已保存");
});

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    const result = document.execCommand("copy");
    area.remove();
    return result;
  }
}

$("#videoList").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  const card = event.target.closest(".idea-card");
  if (!button || !card) return;
  const item = data.videos.find((video) => video.id === card.dataset.id);
  if (!item) return;
  if (button.dataset.action === "copy-prompt") {
    toast(await copyText(item.prompt) ? "提示词已复制" : "复制失败，请手动选择复制");
  }
  if (button.dataset.action === "delete-video") {
    if (!confirm(`确定删除视频创意“${item.title}”吗？`)) return;
    data.videos = data.videos.filter((video) => video.id !== item.id);
    saveData();
    renderVideos();
    renderProfile();
  }
});
$("#videoSearch").addEventListener("input", renderVideos);
$("#videoClear").addEventListener("click", () => { $("#videoSearch").value = ""; renderVideos(); });

/* ---------- 存钱和消费 ---------- */
function renderMoney() {
  const summary = moneySummary();
  const plan = data.finance.plans[monthKey] || {};
  $("#monthlyIncome").value = plan.income ?? "";
  $("#monthlyGoal").value = plan.goal ?? "";
  $("#estimatedSaving").textContent = money(summary.estimated);
  $("#goalValue").textContent = money(summary.goal);
  $("#savingGap").textContent = money(summary.gap);
  $("#savingBar").style.width = `${summary.progress}%`;
  $("#spentTotal").textContent = money(summary.spent);

  const expenses = [...monthExpenses()].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  $("#expenseList").innerHTML = expenses.map((item) => `
    <article class="expense-item" data-id="${escapeHtml(item.id)}">
      <div><h4>${escapeHtml(item.type)}</h4><p>${escapeHtml(item.date)} · ${escapeHtml(item.note || "无备注")}</p></div>
      <strong class="expense-amount">${money(item.amount)}</strong>
      <button class="delete-button" type="button" data-action="delete-expense">删除</button>
    </article>`).join("");
  $("#expenseEmpty").hidden = expenses.length > 0;
  renderToday();
}

$("#moneyPlanForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const income = Number($("#monthlyIncome").value);
  const goal = Number($("#monthlyGoal").value);
  if (income < 0 || goal < 0) return toast("金额不能小于 0");
  data.finance.plans[monthKey] = { income, goal };
  saveData();
  renderMoney();
  toast("本月计划已保存");
});

$("#expenseForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const amount = Number($("#expenseAmount").value);
  if (!amount || amount <= 0) return toast("请输入有效的消费金额");
  if (amount > 1000 && !confirm("这笔消费是否真的增强未来的你？\n\n确定要记录这笔大额消费吗？")) return;
  data.finance.expenses.push({
    id: makeId(),
    date: $("#expenseDate").value || today,
    amount,
    type: $("#expenseType").value,
    note: $("#expenseNote").value.trim()
  });
  event.currentTarget.reset();
  $("#expenseDate").value = today;
  $("#expenseComposer").open = false;
  saveData();
  renderMoney();
  renderProfile();
  toast("消费已记录");
});

$("#expenseList").addEventListener("click", (event) => {
  const button = event.target.closest('[data-action="delete-expense"]');
  const row = event.target.closest(".expense-item");
  if (!button || !row) return;
  if (!confirm("确定删除这条消费记录吗？")) return;
  data.finance.expenses = data.finance.expenses.filter((item) => item.id !== row.dataset.id);
  saveData();
  renderMoney();
  renderProfile();
});

/* ---------- 我的、月度复盘和备份 ---------- */
function renderProfile() {
  const completedTasks = data.tasks.filter((task) => String(task.date).startsWith(monthKey) && task.done).length;
  const photos = data.photos.filter((item) => String(item.date).startsWith(monthKey)).length;
  const videos = data.videos.filter((item) => String(item.date).startsWith(monthKey)).length;
  $("#reviewTasks").textContent = completedTasks;
  $("#reviewPhotos").textContent = photos;
  $("#reviewVideos").textContent = videos;
  $("#reviewSpent").textContent = money(moneySummary().spent);
  $("#monthlyReview").value = data.monthlyReviews[monthKey] || "";
}

$("#reviewForm").addEventListener("submit", (event) => {
  event.preventDefault();
  data.monthlyReviews[monthKey] = $("#monthlyReview").value.trim();
  saveData();
  toast("月度总结已保存");
});

$("#exportBtn").addEventListener("click", () => {
  const backup = { ...data, exportedAt: new Date().toISOString(), app: "行动志 PWA" };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `行动志备份-${today}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("数据备份已导出");
});

$("#importBtn").addEventListener("click", () => $("#importFile").click());
$("#importFile").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.tasks)) throw new Error("invalid");
    if (!confirm("导入会替换当前全部数据。建议先导出当前数据。\n\n确定继续吗？")) return;
    data = normalize(parsed);
    seedToday();
    saveData();
    renderAll();
    toast("数据已恢复");
  } catch {
    alert("无法导入：请选择由本应用导出的有效 JSON 文件。");
  } finally {
    event.target.value = "";
  }
});

$("#clearDataBtn").addEventListener("click", () => {
  if (!confirm("第一次确认：确定要清空全部任务、灵感、消费和复盘数据吗？")) return;
  if (!confirm("第二次确认：此操作无法撤销。真的要清空吗？")) return;
  localStorage.removeItem(STORAGE_KEY);
  data = emptyData();
  seedToday();
  renderAll();
  toast("数据已清空，今日默认任务已重新生成");
});

/* ---------- PWA 安装和离线能力 ---------- */
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  $("#installBtn").hidden = false;
});

$("#installBtn").addEventListener("click", async () => {
  if (!installPrompt) return toast("请使用浏览器菜单中的“添加到主屏幕”");
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  $("#installBtn").hidden = true;
});

window.addEventListener("appinstalled", () => toast("行动志已添加到桌面"));

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.error("Service Worker 注册失败：", error);
    });
  });
}

/* ---------- 启动 ---------- */
function renderAll() {
  renderMood();
  renderTasks();
  renderPhotos();
  renderVideos();
  renderMoney();
  renderProfile();
}

function initialize() {
  seedToday();
  const now = new Date();
  const weekdays = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
  const start = new Date(now.getFullYear(), 0, 0);
  const dayNumber = Math.floor((now - start) / 86400000);
  $("#headerWeekday").textContent = weekdays[now.getDay()];
  $("#headerDate").textContent = today.replaceAll("-", ".");
  $("#dayNumber").textContent = `DAY ${dayNumber}`;
  $("#monthLabel").textContent = monthKey.replace("-", " / ");
  $("#reviewMonth").textContent = monthKey.replace("-", " / ");
  $("#expenseDate").value = today;
  renderAll();
  showPage(location.hash.slice(1) || "today", false);
}

initialize();
