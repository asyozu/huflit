(() => {
  "use strict";

  const API_ORIGIN = "https://huflit.asyozu.workers.dev";
  let sessionToken = '';
  let scheduleController;
  const scheduleCss = "\n    :host{color-scheme:light;--ink:#14213d;--line:#d9e2ec;--brand:#075aa8;--soft:#eef6ff}\n    *{box-sizing:border-box}\n    .schedule-content{margin:0;padding:18px;background:#fff;color:var(--ink);font:14px/1.45 system-ui,-apple-system,BlinkMacSystemFont,\"Segoe UI\",sans-serif}\n    .source-note{display:flex;gap:8px;align-items:center;margin:0 0 14px;padding:10px 12px;border:1px solid #cfe3fa;border-radius:10px;background:var(--soft);color:#344054}\n    .source-note strong{color:var(--brand)}\n    .schedule{overflow-x:auto;-webkit-overflow-scrolling:touch}\n    .schedule>style{display:none}\n    .schedule table{width:100%!important;min-width:0;border-collapse:collapse!important;background:#fff;table-layout:fixed;font-size:11px}\n    .schedule th,.schedule td{padding:4px!important;border:1px solid var(--line)!important;vertical-align:top;overflow-wrap:anywhere}\n    .schedule th{background:#edf5fd!important;color:#17365d!important}\n    .schedule .aggregate-timetable th{text-align:center;white-space:nowrap}\n    .schedule .aggregate-timetable th:first-child,.schedule .aggregate-timetable td.period{width:78px}\n    .schedule .aggregate-timetable td.period{text-align:center;font-weight:700;color:#344054;vertical-align:middle;white-space:nowrap}\n    .schedule .aggregate-timetable td.period strong,.schedule .aggregate-timetable td.period small{display:block}\n    .schedule .aggregate-timetable td.period small{font-size:9px;font-weight:500;color:#667085}\n    .schedule .aggregate-timetable td.schedule-entry{text-align:center;vertical-align:middle!important;line-height:1.25}\n    .schedule .aggregate-timetable td.schedule-entry strong{display:block;font-size:12px;color:#042f43}\n    .schedule .aggregate-timetable td.schedule-entry b{display:block;color:#b42318}\n    .schedule .aggregate-timetable td.schedule-entry span{display:block}\n    .schedule .aggregate-timetable td.schedule-entry hr.schedule-entry-divider{margin:6px 0;border:0;border-top:1px solid #d9e2ec}\n    .schedule a{color:var(--brand)}\n    @media(max-width:640px){.schedule-content{padding:10px}.source-note{font-size:13px}.schedule th,.schedule td{padding:3px!important;font-size:10px}.schedule .aggregate-timetable td.schedule-entry strong{font-size:11px}}\n  :host{display:block}.schedule-content{min-height:120px}.box{max-width:620px;margin:auto;padding:22px;border:1px solid #f4c7c7;border-radius:12px}.box h1{font-size:20px;color:#b42318}";
  function renderSchedule(frame, html, css) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const source = template.content.querySelector('main.schedule, main.box');
  if (!source) throw new Error('Schedule response has no recognized content');
  const allowed = new Set('main section article div center p span a font b strong i em u s small sub sup h1 h2 h3 h4 br hr table caption colgroup col thead tbody tfoot tr th td ul ol li dl dt dd pre blockquote'.split(' '));
  const classNames = new Set('schedule box source-note aggregate-timetable period schedule-entry schedule-entry-divider'.split(' '));
  const safeColor = value => /^(?:#[0-9a-f]{3,8}|[a-z]{1,24}|rgba?\([0-9.,% /]+\)|hsla?\([0-9.,% /]+\))$/i.test(value);
  const safeSize = value => /^(?:auto|[0-9]{1,4}(?:\.[0-9]{1,2})?(?:px|%|em|rem|pt))$/.test(value);
  function copy(node) {
    if (node.nodeType === 3) return document.createTextNode(node.nodeValue || '');
    if (node.nodeType !== 1 || node.namespaceURI !== 'http://www.w3.org/1999/xhtml' || !allowed.has(node.localName)) return null;
    const tag = ['a','font','center'].includes(node.localName) ? 'span' : node.localName;
    const output = document.createElement(tag);
    const classes = [...node.classList].filter(name => classNames.has(name));
    if (classes.length) output.className = classes.join(' ');
    for (const attr of ['rowspan','colspan','span']) {
      const value = node.getAttribute(attr) || '';
      if (['td','th','col','colgroup'].includes(tag) && /^[1-9][0-9]{0,2}$/.test(value)) output.setAttribute(attr, value);
    }
    const color = node.style.color || node.getAttribute('color') || '';
    const background = node.style.backgroundColor || node.getAttribute('bgcolor') || '';
    if (safeColor(color)) output.style.color = color;
    if (safeColor(background)) output.style.backgroundColor = background;
    const align = node.style.textAlign || node.getAttribute('align') || (node.localName === 'center' ? 'center' : '');
    if (['left','right','center','justify','start','end'].includes(align)) output.style.textAlign = align;
    const valign = node.style.verticalAlign || node.getAttribute('valign') || '';
    if (['top','middle','bottom','baseline'].includes(valign)) output.style.verticalAlign = valign;
    for (const prop of ['width','height','fontSize']) {
      const value = node.style[prop] || '';
      if (safeSize(value)) output.style[prop] = value;
    }
    if (/^(?:normal|bold|bolder|lighter|[1-9]00)$/.test(node.style.fontWeight)) output.style.fontWeight = node.style.fontWeight;
    for (const child of node.childNodes) { const safe = copy(child); if (safe) output.append(safe); }
    return output;
  }
  const content = document.createElement('div');
  content.className = 'schedule-content';
  content.append(copy(source));
  const style = document.createElement('style');
  style.textContent = css;
  const root = frame.shadowRoot || frame.attachShadow({ mode: 'open' });
  root.replaceChildren(style, content);
}
  function clearSchedule() { frame.shadowRoot?.replaceChildren(); }
  function apiFetch(path, options = {}) {
    const headers = new Headers(options.headers);
    if (sessionToken) headers.set('Authorization', 'Bearer ' + sessionToken);
    return fetch(API_ORIGIN + path, { ...options, headers, credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer' });
  }
  async function loadSchedule(path, options = {}) {
    scheduleController?.abort();
    const controller = new AbortController();
    scheduleController = controller;
    clearSchedule();
    try {
      const response = await apiFetch(path, { ...options, signal: controller.signal });
      if (response.status === 401) { requireTurnstile(); return; }
      if (!response.headers.get('Content-Type')?.startsWith('text/html')) throw new Error('Phản hồi thời khóa biểu không hợp lệ.');
      const html = await response.text();
      if (controller !== scheduleController || controller.signal.aborted) return;
      renderSchedule(frame, html, scheduleCss);
      setStatus(response.ok ? '' : 'Không tải được thời khóa biểu.', response.ok ? 'info' : 'error');
    } catch (error) {
      if (error.name !== 'AbortError' && controller === scheduleController) {
        console.error('Schedule display failed', error);
        setStatus('Không thể tải hoặc hiển thị thời khóa biểu.', 'error');
      }
    }
  }
  const TURNSTILE_PATH = "/api/security/turnstile";
  const TURNSTILE_ACTION = "timetable_access";
  const MODES = ["class", "professor", "room", "course", "planner", "student"];
  const accessGate = document.querySelector("#turnstile-gate");
  const lookupContent = document.querySelector("#lookup-content");
  const turnstileWidget = document.querySelector("#turnstile-widget");
  const form = document.querySelector("#lookup-form");
  const yearInput = document.querySelector("#year");
  const yearOptions = document.querySelector("#year-options");
  const termSelect = document.querySelector("#term");
  const weekField = document.querySelector("#week-field");
  const weekSelect = document.querySelector("#week");
  const submitButton = document.querySelector("#submit-button");
  const status = document.querySelector("#status");
  const result = document.querySelector("#result");
  const resultTitle = document.querySelector("#result-title");
  const frame = document.querySelector("#schedule-frame");
  const previousWeek = document.querySelector("#previous-week");
  const nextWeek = document.querySelector("#next-week");
  const tabs = Array.from(document.querySelectorAll("[data-mode]"));
  const studentForm = document.querySelector("#student-form");
  const studentFormYear = document.querySelector("#student-form-year");
  const studentFormTerm = document.querySelector("#student-form-term");
  const studentFormId = document.querySelector("#student-form-id");
  const fields = {
    class: document.querySelector("#class-field"),
    student: document.querySelector("#student-field"),
    professor: document.querySelector("#professor-field"),
    course: document.querySelector("#course-field"),
    planner: document.querySelector("#planner-field"),
    room: document.querySelector("#room-field"),
  };
  const inputs = {
    class: document.querySelector("#class-id"),
    student: document.querySelector("#student-id"),
    professor: document.querySelector("#professor-id"),
    course: document.querySelector("#course-id"),
    planner: document.querySelector("#planner-search"),
    room: document.querySelector("#room-id"),
  };
  const lists = {
    class: document.querySelector("#class-options"),
    professor: document.querySelector("#professor-options"),
    course: document.querySelector("#course-options"),
    planner: document.querySelector("#planner-options"),
    room: document.querySelector("#room-options"),
  };
  const catalogs = { class: [], professor: [], course: [], planner: [], room: [] };
  const plannerSelectedView = document.querySelector("#planner-selected");
  const plannerSlot = document.querySelector("#planner-slot");
  const plannerCampus = document.querySelector("#planner-campus");
  let plannerPendingCourse;
  const plannerSelected = [];
  let plannerSlotChoices = [];
  let plannerWeekReady = false;
  const query = new URLSearchParams(location.search);
  if (location.search || location.hash) {
    history.replaceState(null, "", location.pathname);
  }
  let optionsController;
  let currentMode = "class";
  let accessExpiresAt = 0;
  let appStarted = false;
  let lookupStarting = false;
  let turnstileApiPromise;
  let turnstileWidgetId;

  const now = new Date();
  const academicStart = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  const requestedYear = query.get("year");
  const requestedTerm = (query.get("term") || "HK01").toUpperCase();
  const requestedWeek = query.get("week") || "";
  let requestedMode = (query.get("mode") || query.get("type") || "").toLowerCase();
  if (!MODES.includes(requestedMode)) {
    requestedMode = query.has("professor")
      ? "professor"
      : query.has("course")
        ? "course"
        : query.has("room")
          ? "room"
          : "class";
  }

  for (let start = academicStart; start <= academicStart; start += 1) {
    const option = document.createElement("option");
    option.value = start + "-" + (start + 1);
    yearOptions.append(option);
  }

  yearInput.value = /^\d{4}-\d{4}$/.test(requestedYear || "")
    ? requestedYear
    : academicStart + "-" + (academicStart + 1);
  if (["HK01", "HK02", "HK03"].includes(requestedTerm)) termSelect.value = requestedTerm;
  inputs.class.value = (query.get("class") || "").toUpperCase();
  inputs.professor.value = (query.get("professor") || "").toUpperCase();
  inputs.course.value = (query.get("course") || "").toUpperCase();
  inputs.room.value = (query.get("room") || "").toUpperCase();

  async function responsePayload(response) {
    try {
      return await response.json();
    } catch {
      return {};
    }
  }

  function loadTurnstileApi() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (turnstileApiPromise) return turnstileApiPromise;

    turnstileApiPromise = new Promise((resolve, reject) => {
      const callbackName = "huflitTurnstileLoaded";
      const timeout = window.setTimeout(() => {
        reject(new Error("Turnstile tải quá lâu. Hãy kiểm tra kết nối và thử lại."));
      }, 12_000);
      window[callbackName] = () => {
        window.clearTimeout(timeout);
        delete window[callbackName];
        if (window.turnstile) resolve(window.turnstile);
        else reject(new Error("Turnstile chưa sẵn sàng. Hãy thử lại."));
      };

      const previous = document.querySelector("#turnstile-api");
      if (previous) previous.remove();
      const script = document.createElement("script");
      script.id = "turnstile-api";
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=" + callbackName + "&render=explicit";
      script.async = true;
      script.defer = true;
      script.onerror = () => {
        window.clearTimeout(timeout);
        delete window[callbackName];
        reject(new Error("Không tải được Turnstile. Hãy thử lại."));
      };
      document.head.append(script);
    }).catch((error) => {
      turnstileApiPromise = undefined;
      throw error;
    });

    return turnstileApiPromise;
  }

  async function submitTurnstileToken(token) {
    try {
      const response = await apiFetch(TURNSTILE_PATH, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ token }),
      });
      const payload = await responsePayload(response);
      if (!response.ok || !payload.verified) {
        throw new Error(payload.message || "Xác minh chưa thành công. Vui lòng thử lại.");
      }
      if (!payload.sessionToken) throw new Error("API chưa hỗ trợ GitHub Pages.");
      sessionToken = payload.sessionToken;
      grantAccess(payload.expiresAt);
    } catch (error) {
      console.error("Turnstile verification failed", error);
      document.querySelector("#pages-access-error").textContent = "Xác minh thất bại. Kiểm tra cấu hình API và Turnstile hoặc thử lại.";
      if (window.turnstile && turnstileWidgetId !== undefined) {
        window.turnstile.reset(turnstileWidgetId);
      }
    }
  }

  async function renderTurnstile() {
    const sitekey = accessGate.dataset.sitekey || "";
    if (!sitekey) {
      console.error("Turnstile Site Key is missing");
      return;
    }

    try {
      const api = await loadTurnstileApi();
      if (turnstileWidgetId === undefined) {
        turnstileWidgetId = api.render(turnstileWidget, {
          sitekey,
          action: TURNSTILE_ACTION,
          appearance: "always",
          language: "vi",
          theme: "light",
          callback: submitTurnstileToken,
          "error-callback": () => {
            return true;
          },
          "expired-callback": () => api.reset(turnstileWidgetId),
        });
      } else {
        api.reset(turnstileWidgetId);
      }
    } catch (error) {
      console.error("Turnstile failed to load", error);
      window.setTimeout(renderTurnstile, 3_000);
    }
  }

  function startLookup() {
    if (appStarted || lookupStarting) return;
    lookupStarting = true;
    setMode(requestedMode, { preferredWeek: requestedWeek }).then((ready) => {
      const requestedResource = query.has(requestedMode);
      if (ready && requestedMode !== "student" && requestedResource && requestedWeek) {
        showSchedule();
      }
    }).finally(() => {
      lookupStarting = false;
      appStarted = true;
    });
  }

  function grantAccess(expiresAt) {
    accessExpiresAt = Number(expiresAt) || 0;
    accessGate.hidden = true;
    lookupContent.hidden = false;
    if (!appStarted) startLookup();
    else if (currentMode !== "student") loadOptions(currentMode, weekSelect.value);
  }

  function requireTurnstile() {
    sessionToken = "";
    accessExpiresAt = 0;
    scheduleController?.abort();
    clearSchedule();
    optionsController?.abort();
    lookupContent.hidden = true;
    result.hidden = true;
    accessGate.hidden = false;
    renderTurnstile();
  }

  function accessExpired() {
    return !accessExpiresAt || Date.now() >= accessExpiresAt;
  }

  async function initializeAccess() {
    accessGate.hidden = false;
    lookupContent.hidden = true;
    try {
      const response = await apiFetch(TURNSTILE_PATH, {
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
      const payload = await responsePayload(response);
      if (!response.ok) {
        throw new Error(payload.message || "Chưa kiểm tra được phiên xác minh.");
      }
      if (payload.verified && sessionToken) grantAccess(payload.expiresAt);
      else requireTurnstile();
    } catch (error) {
      console.error("Turnstile session check failed", error);
      renderTurnstile();
    }
  }

  function setStatus(message, kind = "info") {
    status.textContent = message;
    status.dataset.kind = kind;
  }

  function validStudyYear(value) {
    const match = /^(\d{4})-(\d{4})$/.exec(value);
    return Boolean(match && Number(match[2]) === Number(match[1]) + 1);
  }

  async function readError(response) {
    try {
      const payload = await response.json();
      return payload.message || "Yêu cầu không thành công";
    } catch {
      return "Yêu cầu không thành công";
    }
  }

  function modeLoadingText(mode) {
    if (mode === "professor") return "Đang tải danh sách giảng viên và tuần…";
    if (mode === "course") return "Đang tải danh sách môn học và tuần…";
    if (mode === "room") return "Đang tải danh sách phòng và tuần…";
    if (mode === "planner") return "Đang tải danh sách môn học và tuần…";
    return "Đang tải danh sách lớp và tuần…";
  }

  function populateCatalog(mode, data) {
    const fragment = document.createDocumentFragment();

    if (mode === "class") {
      catalogs.class = (Array.isArray(data.classes) ? data.classes : [])
        .map((item) => typeof item === "string" ? item : item?.id)
        .filter(Boolean);
      for (const classId of catalogs.class) {
        const option = document.createElement("option");
        option.value = classId;
        fragment.append(option);
      }
    } else {
      const key = mode === "professor" ? "professors" : mode === "course" || mode === "planner" ? "courses" : "rooms";
      catalogs[mode] = Array.isArray(data[key]) ? data[key] : [];
      for (const item of catalogs[mode]) {
        const option = document.createElement("option");
        option.value = item.id;
        option.label = item.name;
        fragment.append(option);
      }
    }

    lists[mode].replaceChildren(fragment);
    if (mode === "planner") {
      const available = new Set(catalogs.planner.map((item) => item.id));
      for (let index = plannerSelected.length - 1; index >= 0; index -= 1) {
        if (!available.has(plannerSelected[index].courseId)) plannerSelected.splice(index, 1);
      }
      renderPlannerSelected();
    }
    return catalogs[mode].length;
  }

  function renderPlannerSelected() {
    const fragment = document.createDocumentFragment();
    plannerSelected
      .map((entry, index) => ({ entry, index }))
      .sort((left, right) => comparePlannerSlots(left.entry, right.entry))
      .forEach(({ entry, index }) => {
        const course = catalogs.planner.find((item) => item.id === entry.courseId);
        if (!course) return;
        const chip = document.createElement("span");
        chip.className = "planner-course";
        chip.textContent = course.id + " · Thứ " + entry.day + " · Tiết " + entry.period +
          " · " + entry.room + " · " + entry.section + " · " + entry.lessonType;
        const remove = document.createElement("button");
        remove.type = "button";
        remove.dataset.removePlannerCourse = String(index);
        remove.setAttribute("aria-label", "Bỏ môn " + course.name);
        remove.textContent = "×";
        chip.append(remove);
        fragment.append(chip);
      });
    plannerSelectedView.replaceChildren(fragment);
  }

  function comparePlannerSlots(left, right) {
    const dayDifference = Number(left.day) - Number(right.day);
    if (dayDifference !== 0) return dayDifference;
    return Number(left.period) - Number(right.period);
  }

  function populateWeeks(weeks, preferredWeek) {
    const fragment = document.createDocumentFragment();
    for (const item of weeks) {
      const option = document.createElement("option");
      option.value = String(item.week);
      option.textContent = item.label;
      option.dataset.displayWeek = String(item.displayWeek);
      fragment.append(option);
    }
    weekSelect.replaceChildren(fragment);
    if (preferredWeek && weeks.some((item) => String(item.week) === String(preferredWeek))) {
      weekSelect.value = String(preferredWeek);
    }
  }

  function validCatalogData(mode, data) {
    if (!data || typeof data !== "object") return false;
    if (mode === "class") return Array.isArray(data.classes);
    if (mode === "professor") return Array.isArray(data.professors);
    if (mode === "course" || mode === "planner") return Array.isArray(data.courses);
    return mode === "room" && Array.isArray(data.rooms);
  }

  function applyOptionsData(mode, data, preferredWeek, activeTab) {
    if (
      mode !== currentMode ||
      !validCatalogData(mode, data) ||
      !Array.isArray(data.weeks) ||
      data.weeks.length === 0
    ) return false;
    const count = populateCatalog(mode, data);
    if (activeTab) {
      activeTab.textContent = activeTab.dataset.label + " · " + count;
    }
    populateWeeks(data.weeks, preferredWeek);
    const ready = count > 0 && data.weeks.length > 0;
    weekSelect.disabled = !ready;
    submitButton.disabled = !ready;
    setStatus(ready ? "" : "Học kỳ này chưa có dữ liệu để tra cứu.", ready ? "info" : "error");
    updateWeekButtons();
    return ready;
  }

  async function loadOptions(mode = currentMode, preferredWeek = "") {
    optionsController?.abort();
    weekSelect.disabled = true;
    submitButton.disabled = true;
    const activeTab = tabs.find((tab) => tab.dataset.mode === mode);
    if (activeTab) activeTab.textContent = activeTab.dataset.label;

    setStatus(modeLoadingText(mode));
    const requestKey = [yearInput.value.trim(), termSelect.value, mode].join("|");
    const controller = new AbortController();
    optionsController = controller;

    const params = new URLSearchParams({
      year: yearInput.value.trim(),
      term: termSelect.value,
      type: mode,
    });
    if (mode === "planner") params.set("campus", plannerCampus.value);

    try {
      const response = await apiFetch("/api/timetable/options?" + params, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      if (response.status === 401) {
        requireTurnstile();
        return false;
      }
      if (!response.ok) throw new Error(await readError(response));
      const data = await response.json();
      const currentRequestKey = [yearInput.value.trim(), termSelect.value, mode].join("|");
      if (controller !== optionsController || requestKey !== currentRequestKey) return false;
      return applyOptionsData(mode, data, preferredWeek, activeTab);
    } catch (error) {
      if (error.name === "AbortError") return false;
      if (mode === currentMode) {
        lists[mode].replaceChildren();
        weekSelect.replaceChildren();
        submitButton.disabled = true;
        setStatus(error.message, "error");
      }
      return false;
    }
  }

  function resolveResource(mode) {
    const raw = inputs[mode].value.trim();
    const upper = raw.toUpperCase();
    if (mode === "class") {
      inputs.class.value = upper;
      return upper;
    }
    const item = catalogs[mode].find((entry) =>
      entry.id.toUpperCase() === upper || entry.name.toLocaleLowerCase("vi") === raw.toLocaleLowerCase("vi"),
    );
    const value = item ? item.id : upper;
    inputs[mode].value = value;
    return value;
  }

  function catalogName(mode, id) {
    const item = catalogs[mode]?.find((entry) => entry.id === id);
    return item && item.name !== id ? item.name : "";
  }

  function formatWeekDateRange(year, term, week) {
    const match = /^(\d{4})-(\d{4})$/.exec(year);
    const weekNumber = Number.parseInt(week, 10);
    if (!match || !Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > 53) return "";
    const calendarYear = weekNumber >= 30 || term === "HK01"
      ? Number(match[1])
      : Number(match[2]);
    const januaryFourth = new Date(Date.UTC(calendarYear, 0, 4));
    const monday = new Date(januaryFourth);
    monday.setUTCDate(januaryFourth.getUTCDate() - (januaryFourth.getUTCDay() || 7) + 1 + (weekNumber - 1) * 7);
    const sunday = new Date(monday);
    sunday.setUTCDate(monday.getUTCDate() + 6);
    const format = (date) => String(date.getUTCDate()).padStart(2, "0") + "/" +
      String(date.getUTCMonth() + 1).padStart(2, "0") + "/" + date.getUTCFullYear();
    return " · " + year + " · " + term +
      " · từ ngày " + format(monday) + " đến ngày " + format(sunday);
  }

  function validateContext() {
    const year = yearInput.value.trim();
    if (!validStudyYear(year)) {
      setStatus("Nhập năm học theo dạng 2026-2027.", "error");
      yearInput.focus();
      return null;
    }
    return { year, term: termSelect.value };
  }

  async function loadPlannerSlots(courseId) {
    plannerSlot.hidden = false;
    plannerSlot.disabled = true;
    plannerSlot.replaceChildren(new Option("Đang tải giờ học…", ""));
    const params = new URLSearchParams({
      year: yearInput.value.trim(),
      term: termSelect.value,
      type: "planner",
      campus: plannerCampus.value,
      course: courseId,
    });
    try {
      const response = await apiFetch("/api/timetable/options?" + params, {
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(await readError(response));
      const payload = await response.json();
      plannerSlotChoices = (Array.isArray(payload.slots) ? payload.slots : [])
        .slice()
        .sort(comparePlannerSlots);
      renderPlannerSlotChoices(plannerSlotChoices);
    } catch (error) {
      plannerSlot.replaceChildren(new Option("Không tải được giờ học", ""));
      setStatus(error.message, "error");
    }
  }

  function renderPlannerSlotChoices(slots) {
    const fragment = document.createDocumentFragment();
    fragment.append(new Option("Chọn giờ học", ""));
    for (const slot of slots) {
      const option = document.createElement("option");
      option.value = slot.section + "|" + slot.day + "|" + slot.period;
      option.textContent = slot.lessonType + " · Thứ " + slot.day + " · Tiết " + slot.period +
        " · " + slot.room + " · " + slot.section;
      for (const [key, value] of Object.entries(slot)) {
        option.dataset[key] = value;
      }
      fragment.append(option);
    }
    plannerSlot.replaceChildren(fragment);
    plannerSlot.disabled = slots.length === 0;
    if (!slots.length) {
      plannerSlot.replaceChildren(new Option("Môn này chưa có ca học", ""));
    }
  }

  function showStudentSchedule(context) {
    const studentId = inputs.student.value.trim().toUpperCase();
    inputs.student.value = studentId;
    if (!/^[A-Z0-9][A-Z0-9._-]{3,23}$/.test(studentId)) {
      setStatus("Nhập một MSSV hợp lệ.", "error");
      inputs.student.focus();
      return;
    }

    studentFormYear.value = context.year;
    studentFormTerm.value = context.term;
    studentFormId.value = studentId;
    previousWeek.hidden = true;
    nextWeek.hidden = true;
    resultTitle.textContent = "Lịch cá nhân";
    result.hidden = false;
    setStatus("Đang tải lịch cá nhân…");
    loadSchedule("/api/timetable/student", { method: "POST", body: new URLSearchParams(new FormData(studentForm)) });
    studentFormId.value = "";
    result.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function showPlannerSchedule(context) {
    const selectedCourses = plannerSelected.map((entry) => entry.courseId);
    if (selectedCourses.length === 0 || selectedCourses.length > 20) {
      setStatus("Hãy chọn ít nhất một ca học.", "error");
      inputs.planner.focus();
      return;
    }
    if (!plannerWeekReady) {
      plannerWeekReady = true;
      weekField.hidden = false;
      weekSelect.required = true;
      submitButton.textContent = "Xem thời khóa biểu";
      setStatus("Hãy chọn tuần học để dựng thời khóa biểu.");
      return;
    }
    if (!weekSelect.value) {
      setStatus("Hãy chọn một tuần học.", "error");
      return;
    }
    const selected = weekSelect.selectedOptions[0];
    const apiParams = new URLSearchParams({
      year: context.year,
      term: context.term,
      type: "planner",
      week: weekSelect.value,
      selections: JSON.stringify(plannerSelected),
    });
    loadSchedule("/api/timetable/view?" + apiParams);
    previousWeek.hidden = false;
    nextWeek.hidden = false;
    resultTitle.textContent = (selected?.textContent || "Tuần") + " · Dựng lịch · " +
      selectedCourses.length + " môn" + formatWeekDateRange(context.year, context.term, weekSelect.value);
    result.hidden = false;
    setStatus("Đang dựng thời khóa biểu…");
    updateWeekButtons();
    result.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function showPublicSchedule(context) {
    if (currentMode === "planner") {
      showPlannerSchedule(context);
      return;
    }
    const resourceId = resolveResource(currentMode);
    if (!/^[A-Z0-9][A-Z0-9._-]{0,63}$/.test(resourceId)) {
      const message = currentMode === "class"
        ? "Nhập một mã lớp hợp lệ."
        : currentMode === "professor"
          ? "Chọn một mã hoặc tên giảng viên trong danh sách."
          : currentMode === "course"
            ? "Chọn một mã hoặc tên môn học trong danh sách."
            : "Chọn một phòng trong danh sách.";
      setStatus(message, "error");
      inputs[currentMode].focus();
      return;
    }
    if (!weekSelect.value) {
      setStatus("Hãy chọn một tuần học.", "error");
      return;
    }

    const selected = weekSelect.selectedOptions[0];
    const values = {
      year: context.year,
      term: context.term,
      week: weekSelect.value,
      displayWeek: selected?.dataset.displayWeek || "1",
      resourceId,
    };
    const apiParams = new URLSearchParams({
      year: values.year,
      term: values.term,
      type: currentMode,
      week: values.week,
    });
    apiParams.set(currentMode, resourceId);
    if (currentMode === "course") apiParams.set("display_week", values.displayWeek);

    loadSchedule("/api/timetable/view?" + apiParams);
    previousWeek.hidden = false;
    nextWeek.hidden = false;

    const weekLabel = selected?.textContent || "Tuần";
    const name = currentMode === "class" ? "" : catalogName(currentMode, resourceId);
    const kind = currentMode === "class"
      ? "Lớp "
      : currentMode === "professor"
        ? "Giảng viên "
        : currentMode === "course"
          ? "Môn "
          : "Phòng ";
    resultTitle.textContent = weekLabel + " · " + kind + resourceId + (name ? " — " + name : "") + formatWeekDateRange(values.year, values.term, values.week);
    result.hidden = false;
    setStatus("Đang tải thời khóa biểu…");
    updateWeekButtons();
    result.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function showSchedule() {
    if (accessExpired()) {
      requireTurnstile();
      return;
    }
    const context = validateContext();
    if (!context) return;
    if (currentMode === "student") showStudentSchedule(context);
    else showPublicSchedule(context);
  }

  function updateWeekButtons() {
    const index = weekSelect.selectedIndex;
    const studentMode = currentMode === "student";
    previousWeek.disabled = studentMode || index <= 0;
    nextWeek.disabled = studentMode || index < 0 || index >= weekSelect.options.length - 1;
  }

  function moveWeek(offset) {
    if (currentMode === "student") return;
    const nextIndex = weekSelect.selectedIndex + offset;
    if (nextIndex < 0 || nextIndex >= weekSelect.options.length) return;
    weekSelect.selectedIndex = nextIndex;
    showSchedule();
  }

  async function setMode(mode, options = {}) {
    if (!MODES.includes(mode)) return false;
    scheduleController?.abort();
    clearSchedule();
    currentMode = mode;
    const studentMode = mode === "student";

    for (const tab of tabs) {
      const active = tab.dataset.mode === mode;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
    }
    for (const name of MODES) {
      fields[name].hidden = name !== mode;
      inputs[name].required = name === mode && name !== "planner";
    }

    if (mode === "planner") plannerWeekReady = false;
    weekField.hidden = studentMode || (mode === "planner" && !plannerWeekReady);
    previousWeek.hidden = studentMode;
    nextWeek.hidden = studentMode;
    result.hidden = true;
    submitButton.textContent = studentMode ? "Xem lịch cá nhân" : "Xem thời khóa biểu";
    weekSelect.required = !studentMode && (mode !== "planner" || plannerWeekReady);
    setStatus("");

    if (studentMode) {
      optionsController?.abort();
      submitButton.disabled = false;
      return true;
    }

    return loadOptions(mode, options.preferredWeek || "");
  }

  inputs.planner.addEventListener("change", () => {
    const raw = inputs.planner.value.trim();
    const course = catalogs.planner.find((item) =>
      item.id.toUpperCase() === raw.toUpperCase() ||
      item.name.toLocaleLowerCase("vi") === raw.toLocaleLowerCase("vi"),
    );
    if (!course) return;
    plannerPendingCourse = course.id;
    loadPlannerSlots(course.id);
    inputs.planner.value = "";
  });
  plannerSlot.addEventListener("change", () => {
    const slot = plannerSlot.selectedOptions[0];
    if (!plannerPendingCourse || !slot?.value) return;
    const selectedSlot = plannerSlotChoices.find((item) =>
      String(item.section) === slot.dataset.section &&
      String(item.day) === slot.dataset.day &&
      String(item.period) === slot.dataset.period &&
      String(item.room) === slot.dataset.room,
    );
    if (!selectedSlot) return;
    if (!plannerSelected.some((entry) =>
      entry.courseId === selectedSlot.courseId &&
      entry.section === selectedSlot.section &&
      entry.day === selectedSlot.day &&
      entry.period === selectedSlot.period)) {
      plannerSelected.push(selectedSlot);
    }
    plannerPendingCourse = undefined;
    plannerSlot.replaceChildren(new Option("Chọn giờ học", ""));
    plannerSlot.hidden = true;
    plannerSlot.disabled = true;
    renderPlannerSelected();
  });
  plannerSelectedView.addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove-planner-course]");
    if (!button) return;
    plannerSelected.splice(Number(button.dataset.removePlannerCourse), 1);
    renderPlannerSelected();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    showSchedule();
  });
  for (const tab of tabs) {
    tab.addEventListener("click", (event) => {
      event.preventDefault();
      if (tab.getAttribute("aria-selected") === "true") return;
      setMode(tab.dataset.mode);
    });
  }
  yearInput.addEventListener("change", () => {
    result.hidden = true;
    if (currentMode !== "student") loadOptions(currentMode);
  });
  termSelect.addEventListener("change", () => {
    result.hidden = true;
    if (currentMode !== "student") loadOptions(currentMode);
  });
  plannerCampus.addEventListener("change", () => {
    plannerSelected.length = 0;
    plannerPendingCourse = undefined;
    renderPlannerSelected();
    plannerSlot.hidden = true;
    plannerWeekReady = false;
    if (currentMode === "planner") loadOptions("planner");
  });
  inputs.class.addEventListener("change", () => {
    inputs.class.value = inputs.class.value.trim().toUpperCase();
  });
  inputs.student.addEventListener("change", () => {
    inputs.student.value = inputs.student.value.trim().toUpperCase();
  });
  weekSelect.addEventListener("change", () => {
    plannerPendingCourse = undefined;
    plannerSlot.hidden = true;
    plannerSlot.disabled = true;
    updateWeekButtons();
  });
  previousWeek.addEventListener("click", () => moveWeek(-1));
  nextWeek.addEventListener("click", () => moveWeek(1));


  initializeAccess();
})();