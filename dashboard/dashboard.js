import { WindChart } from "./wind-chart.js";

const element = id => document.getElementById(id);
const numberFormats = [0, 1, 2, 3, 4].map(digits => new Intl.NumberFormat("vi-VN", {
  minimumFractionDigits: digits,
  maximumFractionDigits: digits,
}));
const number = (value, digits = 0) => Number.isFinite(value) ? numberFormats[digits].format(value) : "—";
const dateLabel = value => value.slice(0, 10).split("-").reverse().join("/");
const setText = (id, value) => { element(id).textContent = value; };

function signed(value, digits) {
  const rounded = Number.isFinite(value) ? Number(value.toFixed(digits)) : value;
  return (rounded > 0 ? "+" : "") + number(rounded, digits);
}

function cell(tag, value, scope) {
  const node = document.createElement(tag);
  node.textContent = value;
  if (scope) node.scope = scope;
  return node;
}

function paintMetrics(data) {
  const selected = data.metrics.find(row => row["Dự báo"] === data.model);
  const reference = data.metrics.find(row => row["Dự báo"] !== data.model);
  const improvement = selected["Giảm MAE so với cơ sở (%)"];
  setText("test-period", `${dateLabel(data.test.start)} – ${dateLabel(data.test.end)}`);
  setText("test-count", `${number(data.test.days)} ngày dự báo`);
  setText("mae", number(selected["MAE (kt)"], 3));
  setText("rmse", number(selected["RMSE (kt)"], 3));
  setText("baseline-mae", `Mốc gió hôm trước ${number(reference["MAE (kt)"], 3)} kt`);
  if (improvement < 0) setText("skill-label", "Mức tăng MAE");
  setText("skill", Number.isFinite(improvement) ? number(Math.abs(improvement), 2) : "—");
  element("skill-unit").hidden = !Number.isFinite(improvement);
  setText("model", data.model.replace(" | ", " · "));
}

function setupStrongWind(data) {
  const select = element("strong-group");
  const groups = new Map();
  for (const row of data.strong_scores) {
    const group = row["Nhóm ngày"];
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(row);
  }
  for (const group of groups.keys()) select.add(new Option(group, group));
  setText("strong-threshold", `Gió mạnh từ ${number(data.strong_threshold, 2)} kt, dựa trên phân vị 90% của tập train.`);

  function render() {
    const rows = groups.get(select.value);
    const body = element("strong-rows");
    body.replaceChildren();
    for (const row of rows) {
      const tr = body.insertRow();
      const isModel = row["Dự báo"] === data.model;
      if (isModel) tr.classList.add("highlight");
      tr.append(
        cell("th", isModel ? "Mô hình đã chọn" : "Gió hôm trước", "row"),
        cell("td", number(row["Số ngày"])),
        cell("td", number(row["MAE (kt)"], 2)),
        cell("td", signed(row["Sai số trung bình (kt)"], 2)),
      );
    }
    const selected = rows.find(row => row["Dự báo"] === data.model);
    const reference = rows.find(row => row["Dự báo"] !== data.model);
    if (!selected["Số ngày"]) {
      setText("strong-insight", "Nhóm này không có ngày nào trong tập kiểm tra.");
      return;
    }
    const difference = selected["MAE (kt)"] - reference["MAE (kt)"];
    const bias = selected["Sai số trung bình (kt)"];
    const comparison = Math.abs(difference) < 0.005
      ? "MAE của hai phương án gần như bằng nhau."
      : `MAE của mô hình ${difference > 0 ? "cao hơn" : "thấp hơn"} mốc gió hôm trước ${number(Math.abs(difference), 2)} kt.`;
    const biasMessage = Math.abs(bias) < 0.005
      ? " Sai số trung bình của mô hình gần bằng 0."
      : ` Trung bình, mô hình dự báo ${bias < 0 ? "thấp hơn" : "cao hơn"} quan trắc ${number(Math.abs(bias), 2)} kt.`;
    setText("strong-insight", comparison + biasMessage);
  }

  select.addEventListener("change", render);
  render();
}

function paintValidation(data) {
  const meanKey = "MAE trung bình";
  const header = element("validation-header").insertRow();
  header.append(cell("th", "Cấu hình", "col"));
  for (const fold of data.validation.folds) {
    const heading = cell("th", fold.Fold, "col");
    const period = document.createElement("span");
    period.className = "fold-date";
    period.textContent = `${dateLabel(fold["Từ ngày kiểm định"])} – ${dateLabel(fold["Đến ngày kiểm định"])}`;
    heading.append(period);
    header.append(heading);
  }
  header.append(cell("th", "MAE TB (kt)", "col"));

  const ranked = [...data.validation.scores].sort((a, b) => a[meanKey] - b[meanKey]);
  const body = element("validation-rows");
  for (const config of ranked) {
    const tr = body.insertRow();
    const label = config["Cấu hình"];
    if (label === data.model) tr.classList.add("highlight");
    tr.append(cell("th", label.replace(" | ", " · "), "row"));
    for (const fold of data.validation.folds) {
      tr.append(cell("td", number(config[fold.Fold], 4)));
    }
    tr.append(cell("td", number(config[meanKey], 4)));
  }

  const modelFamily = data.model.split(" | ")[0];
  const reference = ranked.find(row => row["Cấu hình"] === `${modelFamily} | Gió + tháng + thời tiết`);
  const selected = ranked.find(row => row["Cấu hình"] === data.model);
  const comparison = reference && selected && reference !== selected
    ? ` Với ${modelFamily}, MAE trung bình thay đổi từ ${number(reference[meanKey], 4)} xuống ${number(selected[meanKey], 4)} kt so với bộ gió, tháng và thời tiết.`
    : "";
  setText("validation-insight", `Chọn cấu hình học máy có MAE trung bình thấp nhất qua ${data.validation.folds.length} lượt kiểm định trong tập train. Các ô đều tính bằng kt.` + comparison);
}

function setupTimeline(data) {
  const start = element("range-start");
  const end = element("range-end");
  const demoDate = element("demo-date");
  for (const input of [start, end, demoDate]) {
    input.min = data.test.start;
    input.max = data.test.end;
  }
  const days = data.daily;
  const dayByDate = new Map(days.map(row => [row.date, row]));
  const chart = new WindChart(element("wind-chart"), element("chart-tooltip"), dateLabel, number, selectDay);

  function selectDay(date) {
    const row = dayByDate.get(date);
    if (!row) return;
    demoDate.value = date;
    chart.setSelected(date);
    setText("selected-day-link", `Xem dự báo ngày ${dateLabel(date)}`);
    setText("demo-date-text", `Ngày ${dateLabel(date)} trong tập kiểm tra`);
    const error = row.forecast - row.actual;
    const values = [
      ["Gió hôm trước", row.baseline],
      ["Mô hình dự báo", row.forecast],
      ["Gió quan trắc", row.actual],
      ["Sai số tuyệt đối", Math.abs(error)],
    ];
    element("demo-values").replaceChildren(...values.map(([label, value]) => {
      const tile = document.createElement("div");
      tile.append(cell("dt", label), cell("dd", `${number(value, 2)} kt`));
      return tile;
    }));
    const note = Math.abs(error) < 0.005
      ? "Dự báo gần trùng với quan trắc."
      : `Dự báo ${error < 0 ? "thấp hơn" : "cao hơn"} quan trắc ${number(Math.abs(error), 2)} kt.`;
    setText("demo-note", note);
  }

  demoDate.addEventListener("change", () => {
    if (demoDate.reportValidity()) selectDay(demoDate.value);
  });

  const buttons = [...document.querySelectorAll("[data-range]")];
  function updateRange(from, to, preset) {
    const rows = days.filter(row => row.date >= from && row.date <= to);
    if (!rows.length) {
      setText("range-status", "Chọn khoảng hợp lệ trong tập kiểm tra.");
      return;
    }
    start.value = from;
    end.value = to;
    chart.setRows(rows);
    buttons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.range === preset)));
    setText("range-status", `${number(rows.length)} ngày trên biểu đồ`);
  }

  element("range-form").addEventListener("submit", event => {
    event.preventDefault();
    if (start.value > end.value) {
      setText("range-status", "Ngày bắt đầu cần bằng hoặc trước ngày kết thúc.");
      return;
    }
    updateRange(start.value, end.value);
  });

  const firstEnd = days[Math.min(59, days.length - 1)].date;
  const lastStart = days[Math.max(0, days.length - 60)].date;
  const ranges = {
    first: [data.test.start, firstEnd],
    last: [lastStart, data.test.end],
    all: [data.test.start, data.test.end],
  };
  buttons.forEach(button => {
    button.addEventListener("click", () => updateRange(...ranges[button.dataset.range], button.dataset.range));
  });
  updateRange(...ranges.first, "first");
  selectDay(data.test.start);
}

function setupNavigation() {
  const links = [...document.querySelectorAll(".sidebar nav a")];
  function updateLocation() {
    const hash = location.hash || "#overview";
    for (const link of links) {
      if (link.hash === hash) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }
  window.addEventListener("hashchange", updateLocation);
  updateLocation();
}

async function loadDashboard() {
  setupNavigation();
  try {
    const response = await fetch("results.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    paintMetrics(data);
    setupStrongWind(data);
    paintValidation(data);
    element("dashboard-content").hidden = false;
    setupTimeline(data);
    element("load-status").hidden = true;
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  } catch (error) {
    element("dashboard-content").hidden = true;
    console.error(error);
    setText("load-status", "Không tải được kết quả. Hãy mở trang qua máy chủ web cục bộ và kiểm tra tệp dashboard/results.json.");
  }
}

loadDashboard();
