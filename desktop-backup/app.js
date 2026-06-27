"use strict";

/* ---------- 基础配置：默认任务可直接在这里修改 ---------- */
const STORAGE_KEY = "actionDashboard.v1";
const DEFAULT_TASKS = [
  { title: "拍一张照片", type: "摄影", priority: "中" },
  { title: "写一句观察", type: "生活", priority: "低" },
  { title: "做一次AI提示词练习", type: "AI创作", priority: "中" },
  { title: "运动15分钟", type: "运动", priority: "中" },
  { title: "复盘今天", type: "生活", priority: "高" }
];
const MOODS = ["平静", "焦虑", "疲惫", "有灵感", "麻木", "开心"];
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const today = localDate(new Date());
const monthKey = today.slice(0, 7);
let activeMood = "";
let activePhotoFilter = "";
let data = loadData();

/* 使用本地日期，避免午夜附近因 UTC 时区造成日期错位。 */
function localDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function id() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function emptyData() {
  return {
    version: 1,
    tasks: [],
    initializedDays: [],
    moods: [],
    photos: [],
    videos: [],
    finance: { plans: {}, expenses: [] },
    monthlyReviews: {}
  };
}

/* 读取时兼容缺失字段，避免旧数据或手动编辑后的 JSON 让页面报错。 */
function normalize(raw) {
  const base = emptyData();
  if (!raw || typeof raw !== "object") return base;
  return {
    ...base,
    ...raw,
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
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function seedToday() {
  if (data.initializedDays.includes(today)) return;
  DEFAULT_TASKS.forEach((task) => data.tasks.push({ id: id(), date: today, done: false, ...task }));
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

let toastTimer;
function toast(message) {
  const box = $("#toast");
  box.textContent = message;
  box.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove("show"), 2200);
}

/* ---------- 总览与任务 ---------- */
function todayTasks() {
  return data.tasks.filter((task) => task.date === today);
}

function taskRate() {
  const tasks = todayTasks();
  return tasks.length ? Math.round(tasks.filter((task) => task.done).length / tasks.length * 100) : 0;
}

function renderOverview() {
  const mood = data.moods.find((item) => item.date === today);
  const rate = taskRate();
  const plan = data.finance.plans[monthKey] || {};
  const spent = monthExpenses().reduce((sum, item) => sum + Number(item.amount), 0);
  const estimated = Math.max(0, Number(plan.income || 0) - spent);
  const goal = Number(plan.goal || 0);
  const savingPercent = goal ? Math.min(100, Math.round(estimated / goal * 100)) : 0;

  $("#overviewRate").textContent = `${rate}%`;
  $("#progressRing").style.setProperty("--rate", rate);
  $("#overviewMood").textContent = mood?.mood || "未记录";
  $("#overviewNote").textContent = mood?.note || "还没有写下今天的感受";
  $("#overviewSaving").textContent = goal ? `${savingPercent}% · ${money(estimated)}` : "未设置";

  const completedTypes = new Set(todayTasks().filter((task) => task.done).map((task) => task.type));
  const actions = [["摄影", "摄影"], ["AI", "AI创作"], ["运动", "运动"], ["学习", "CPA学习"]];
  $("#overviewActions").innerHTML = actions.map(([label, type]) =>
    `<span class="status-pill ${completedTypes.has(type) ? "done" : ""}">${completedTypes.has(type) ? "✓ " : ""}${label}</span>`
  ).join("");
}

function renderTasks() {
  const tasks = todayTasks();
  $("#taskList").innerHTML = tasks.map((task) => `
    <div class="task-row ${task.done ? "done" : ""}" data-id="${task.id}">
      <button class="check" data-action="toggle-task" aria-label="切换完成状态">${task.done ? "✓" : ""}</button>
      <span class="tag">${escapeHtml(task.type)}</span>
      <span class="task-title">${escapeHtml(task.title)}</span>
      <span class="priority" data-level="${escapeHtml(task.priority)}">${escapeHtml(task.priority)}优先</span>
      <button class="delete" data-action="delete-task" aria-label="删除任务">删除</button>
    </div>`).join("");
  $("#taskEmpty").hidden = tasks.length > 0;
  $("#taskRate").textContent = `${taskRate()}%`;
  renderOverview();
}

$("#taskForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = $("#taskTitle").value.trim();
  if (!title) return toast("请先写下任务内容");
  data.tasks.push({ id: id(), date: today, title, type: $("#taskType").value, priority: $("#taskPriority").value, done: false });
  event.currentTarget.reset();
  $("#taskPriority").value = "中";
  saveData();
  renderTasks();
  toast("任务已添加");
});

$("#taskList").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const row = button.closest(".task-row");
  const task = data.tasks.find((item) => item.id === row.dataset.id);
  if (!task) return;
  if (button.dataset.action === "toggle-task") task.done = !task.done;
  if (button.dataset.action === "delete-task") {
    if (!confirm(`确定删除任务“${task.title}”吗？`)) return;
    data.tasks = data.tasks.filter((item) => item.id !== task.id);
  }
  saveData();
  renderTasks();
  renderReview();
});

/* ---------- 情绪 ---------- */
function renderMoodPicker() {
  $("#moodPicker").innerHTML = MOODS.map((mood) =>
    `<button class="mood-choice ${activeMood === mood ? "active" : ""}" type="button" data-mood="${mood}">${mood}</button>`
  ).join("");
}

function renderMoods() {
  const existing = data.moods.find((item) => item.date === today);
  activeMood = existing?.mood || "";
  $("#moodNote").value = existing?.note || "";
  renderMoodPicker();

  const rows = [];
  for (let i = 0; i < 7; i += 1) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const key = localDate(date);
    const item = data.moods.find((entry) => entry.date === key);
    rows.push(`<div class="mood-day"><b>${key.slice(5)}</b><strong>${item?.mood || "—"}</strong><span title="${escapeHtml(item?.note || "")}">${escapeHtml(item?.note || "未记录")}</span></div>`);
  }
  $("#moodHistory").innerHTML = rows.join("");
}

$("#moodPicker").addEventListener("click", (event) => {
  const button = event.target.closest("[data-mood]");
  if (!button) return;
  activeMood = button.dataset.mood;
  renderMoodPicker();
});

$("#moodForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const note = $("#moodNote").value.trim();
  if (!activeMood) return toast("请先选择今天的情绪");
  if (!note) return toast("请写一句今天的真实感受");
  const existing = data.moods.find((item) => item.date === today);
  if (existing) Object.assign(existing, { mood: activeMood, note });
  else data.moods.push({ id: id(), date: today, mood: activeMood, note });
  saveData();
  renderMoods();
  renderOverview();
  renderReview();
  toast("今天的情绪已保存");
});

/* ---------- 摄影灵感 ---------- */
const photoFields = ["Title", "Location", "Time", "Weather", "Description", "MoodKeywords", "LightKeywords", "ColorKeywords"];
function photoValues() {
  return Object.fromEntries(photoFields.map((name) => [name[0].toLowerCase() + name.slice(1), $(`#photo${name}`).value.trim()]));
}

function photoKeywords(photo) {
  return [photo.moodKeywords, photo.lightKeywords, photo.colorKeywords]
    .flatMap((value) => String(value || "").split(/[,，、\s]+/)).filter(Boolean);
}

function renderPhotoFilters() {
  const counts = {};
  data.photos.flatMap(photoKeywords).forEach((word) => { counts[word] = (counts[word] || 0) + 1; });
  const words = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 12);
  $("#photoFilters").innerHTML = words.map(([word, count]) =>
    `<button class="chip ${activePhotoFilter === word ? "active" : ""}" data-filter="${escapeHtml(word)}">${escapeHtml(word)} · ${count}</button>`
  ).join("");
}

function renderPhotos() {
  const query = $("#photoSearch").value.trim().toLowerCase();
  const filtered = data.photos.filter((photo) => {
    const haystack = Object.values(photo).join(" ").toLowerCase();
    return (!query || haystack.includes(query)) && (!activePhotoFilter || photoKeywords(photo).includes(activePhotoFilter));
  });
  $("#photoList").innerHTML = filtered.map((photo) => `
    <article class="idea-card" data-id="${photo.id}">
      <button class="delete" data-action="delete-photo">删除</button>
      <h3>${escapeHtml(photo.title)}</h3>
      <div class="meta">${escapeHtml([photo.location, photo.time, photo.weather].filter(Boolean).join(" · ") || photo.date)}</div>
      <p>${escapeHtml(photo.description)}</p>
      <div class="keywords">${photoKeywords(photo).map((word) => `<span>${escapeHtml(word)}</span>`).join("")}</div>
    </article>`).join("");
  $("#photoEmpty").hidden = filtered.length > 0;
  renderPhotoFilters();
}

$("#photoForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const values = photoValues();
  if (!values.title) return toast("请填写摄影灵感标题");
  if (!values.description) return toast("请填写画面描述");
  data.photos.unshift({ id: id(), date: today, createdAt: Date.now(), ...values });
  event.currentTarget.reset();
  saveData();
  renderPhotos();
  renderReview();
  toast("摄影灵感已收好");
});

$("#photoList").addEventListener("click", (event) => {
  const card = event.target.closest(".idea-card");
  if (!card || event.target.dataset.action !== "delete-photo") return;
  const photo = data.photos.find((item) => item.id === card.dataset.id);
  if (!confirm(`确定删除摄影灵感“${photo?.title || ""}”吗？`)) return;
  data.photos = data.photos.filter((item) => item.id !== card.dataset.id);
  saveData(); renderPhotos(); renderReview();
});
$("#photoSearch").addEventListener("input", renderPhotos);
$("#photoClearSearch").addEventListener("click", () => { $("#photoSearch").value = ""; activePhotoFilter = ""; renderPhotos(); });
$("#photoFilters").addEventListener("click", (event) => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;
  activePhotoFilter = activePhotoFilter === button.dataset.filter ? "" : button.dataset.filter;
  renderPhotos();
});

/* ---------- AI 视频提示词 ---------- */
const videoMap = {
  title: "videoTitle", subject: "videoSubject", location: "videoLocation", weather: "videoWeather",
  mood: "videoMood", camera: "videoCamera", color: "videoColor", director: "videoDirector", prompt: "videoPrompt"
};
function videoValues() {
  return Object.fromEntries(Object.entries(videoMap).map(([key, selector]) => [key, $(`#${selector}`).value.trim()]));
}
function generatedPrompt() {
  const v = videoValues();
  return `一个${v.subject || "人物"}，在${v.location || "某个场景"}，${v.weather || "某个时刻"}，整体情绪是${v.mood || "克制而真实"}，镜头语言是${v.camera || "自然观察式镜头"}，色彩风格是${v.color || "低饱和电影色调"}，参考${v.director || "作者电影"}的电影氛围。`;
}
function renderVideos() {
  const query = $("#videoSearch").value.trim().toLowerCase();
  const filtered = data.videos.filter((video) => !query || Object.values(video).join(" ").toLowerCase().includes(query));
  $("#videoList").innerHTML = filtered.map((video) => `
    <article class="idea-card" data-id="${video.id}">
      <button class="delete" data-action="delete-video">删除</button>
      <h3>${escapeHtml(video.title)}</h3>
      <div class="meta">${escapeHtml([video.subject, video.location].filter(Boolean).join(" · ") || video.date)}</div>
      <p>${escapeHtml(video.prompt)}</p>
      <div class="card-actions"><button data-action="copy-prompt">复制提示词</button></div>
    </article>`).join("");
  $("#videoEmpty").hidden = filtered.length > 0;
}

$("#generatePromptBtn").addEventListener("click", () => { $("#videoPrompt").value = generatedPrompt(); toast("提示词已生成"); });
["videoSubject", "videoLocation", "videoWeather", "videoMood", "videoCamera", "videoColor", "videoDirector"].forEach((field) => {
  $(`#${field}`).addEventListener("input", () => { $("#videoPrompt").value = generatedPrompt(); });
});
$("#videoForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const values = videoValues();
  if (!values.title) return toast("请填写视频创意标题");
  if (!values.prompt) values.prompt = generatedPrompt();
  data.videos.unshift({ id: id(), date: today, createdAt: Date.now(), ...values });
  event.currentTarget.reset();
  saveData(); renderVideos(); renderReview();
  toast("AI 视频创意已保存");
});

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text; document.body.appendChild(area); area.select();
    document.execCommand("copy"); area.remove();
  }
}
$("#videoList").addEventListener("click", async (event) => {
  const card = event.target.closest(".idea-card");
  if (!card) return;
  const video = data.videos.find((item) => item.id === card.dataset.id);
  if (event.target.dataset.action === "delete-video") {
    if (!confirm(`确定删除视频创意“${video?.title || ""}”吗？`)) return;
    data.videos = data.videos.filter((item) => item.id !== card.dataset.id);
    saveData(); renderVideos(); renderReview();
  }
  if (event.target.dataset.action === "copy-prompt") {
    await copyText(video.prompt);
    toast("提示词已复制");
  }
});
$("#videoSearch").addEventListener("input", renderVideos);
$("#videoClearSearch").addEventListener("click", () => { $("#videoSearch").value = ""; renderVideos(); });

/* ---------- 存钱与消费 ---------- */
function monthExpenses() {
  return data.finance.expenses.filter((item) => item.date.startsWith(monthKey));
}
function renderMoney() {
  const plan = data.finance.plans[monthKey] || { income: "", goal: "" };
  $("#monthlyIncome").value = plan.income ?? "";
  $("#monthlyGoal").value = plan.goal ?? "";
  const expenses = monthExpenses().sort((a, b) => b.date.localeCompare(a.date));
  const spent = expenses.reduce((sum, item) => sum + Number(item.amount), 0);
  const estimated = Math.max(0, Number(plan.income || 0) - spent);
  const gap = Math.max(0, Number(plan.goal || 0) - estimated);
  const progress = Number(plan.goal) ? Math.min(100, estimated / Number(plan.goal) * 100) : 0;
  $("#spentTotal").textContent = money(spent);
  $("#estimatedSaving").textContent = money(estimated);
  $("#savingGap").textContent = money(gap);
  $("#savingProgressBar").style.width = `${progress}%`;
  $("#expenseList").innerHTML = expenses.map((item) => `
    <tr data-id="${item.id}"><td>${item.date}</td><td>${escapeHtml(item.type)}</td><td>${escapeHtml(item.note || "—")}</td><td>${money(item.amount)}</td><td><button class="delete" data-action="delete-expense">删除</button></td></tr>`
  ).join("");
  $("#expenseEmpty").hidden = expenses.length > 0;
  renderOverview();
}
$("#moneySettingsForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const income = Number($("#monthlyIncome").value);
  const goal = Number($("#monthlyGoal").value);
  if (income < 0 || goal < 0) return toast("金额不能小于 0");
  data.finance.plans[monthKey] = { income, goal };
  saveData(); renderMoney(); toast("本月计划已保存");
});
$("#expenseForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const amount = Number($("#expenseAmount").value);
  if (!amount || amount <= 0) return toast("请输入有效的消费金额");
  if (amount > 1000 && !confirm("这笔消费是否真的增强未来的你？\n\n确定要记录这笔大额消费吗？")) return;
  data.finance.expenses.push({
    id: id(), date: $("#expenseDate").value || today, amount,
    type: $("#expenseType").value, note: $("#expenseNote").value.trim()
  });
  event.currentTarget.reset(); $("#expenseDate").value = today;
  saveData(); renderMoney(); renderReview(); toast("消费已记录");
});
$("#expenseList").addEventListener("click", (event) => {
  const row = event.target.closest("tr");
  if (!row || event.target.dataset.action !== "delete-expense") return;
  if (!confirm("确定删除这条消费记录吗？")) return;
  data.finance.expenses = data.finance.expenses.filter((item) => item.id !== row.dataset.id);
  saveData(); renderMoney(); renderReview();
});

/* ---------- 月度复盘 ---------- */
function renderReview() {
  const completed = data.tasks.filter((task) => task.date.startsWith(monthKey) && task.done).length;
  const photos = data.photos.filter((item) => item.date.startsWith(monthKey)).length;
  const videos = data.videos.filter((item) => item.date.startsWith(monthKey)).length;
  const spent = monthExpenses().reduce((sum, item) => sum + Number(item.amount), 0);
  $("#reviewTasks").textContent = completed;
  $("#reviewPhotos").textContent = photos;
  $("#reviewVideos").textContent = videos;
  $("#reviewSpent").textContent = money(spent);
  const monthMoods = data.moods.filter((item) => item.date.startsWith(monthKey));
  const counts = Object.fromEntries(MOODS.map((mood) => [mood, monthMoods.filter((item) => item.mood === mood).length]));
  const max = Math.max(1, ...Object.values(counts));
  $("#moodDistribution").innerHTML = MOODS.map((mood) =>
    `<div class="mood-bar"><span>${mood}</span><div><i style="width:${counts[mood] / max * 100}%"></i></div><b>${counts[mood]}</b></div>`
  ).join("");
  $("#monthlyReview").value = data.monthlyReviews[monthKey] || "";
}
$("#reviewForm").addEventListener("submit", (event) => {
  event.preventDefault();
  data.monthlyReviews[monthKey] = $("#monthlyReview").value.trim();
  saveData(); toast("月度总结已保存");
});

/* ---------- JSON 备份与恢复 ---------- */
$("#exportBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = `行动志备份-${today}.json`;
  document.body.appendChild(link); link.click(); link.remove();
  URL.revokeObjectURL(url);
  toast("备份文件已导出");
});
$("#importBtn").addEventListener("click", () => $("#importFile").click());
$("#importFile").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.tasks)) throw new Error("invalid");
    if (!confirm("导入会替换当前全部数据。建议先导出当前数据备份。\n\n确定继续吗？")) return;
    data = normalize(parsed);
    saveData(); initialize(false);
    toast("数据已成功恢复");
  } catch {
    alert("无法导入：请选择由本应用导出的有效 JSON 文件。");
  } finally {
    event.target.value = "";
  }
});

function initialize(shouldSeed = true) {
  if (shouldSeed) seedToday();
  const date = new Date();
  $("#dateText").textContent = `${today.replaceAll("-", ".")} · ${["SUN","MON","TUE","WED","THU","FRI","SAT"][date.getDay()]}`;
  $("#currentMonthLabel").textContent = today.slice(0, 7).replace("-", " / ");
  $("#expenseDate").value = today;
  $("#year").textContent = date.getFullYear();
  renderTasks();
  renderMoods();
  renderPhotos();
  renderVideos();
  renderMoney();
  renderReview();
}

initialize();
