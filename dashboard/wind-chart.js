const series = [
  { key: "baseline", label: "Gió hôm trước", color: "#a05316", dash: [4, 3], width: 1.5 },
  { key: "actual", label: "Quan trắc", color: "#164e92", dash: [], width: 2 },
  { key: "forecast", label: "Mô hình", color: "#08796e", dash: [], width: 2.5 },
];

export class WindChart {
  constructor(canvas, tooltip, formatDate, formatNumber, onSelect) {
    this.canvas = canvas;
    this.tooltip = tooltip;
    this.formatDate = formatDate;
    this.formatNumber = formatNumber;
    this.onSelect = onSelect;
    this.ctx = canvas.getContext("2d");
    this.rows = [];
    this.activeIndex = null;
    this.selectedDate = null;

    new ResizeObserver(() => this.draw()).observe(canvas);
    canvas.addEventListener("pointermove", event => {
      if (event.pointerType === "mouse") this.showPoint(this.pointAt(event));
    });
    canvas.addEventListener("pointerleave", () => this.showPoint(null));
    canvas.addEventListener("click", event => {
      const index = this.pointAt(event);
      if (index !== null) {
        this.showPoint(index);
        onSelect(this.rows[index].date);
      }
    });
    canvas.addEventListener("blur", () => this.showPoint(null));
    canvas.addEventListener("keydown", event => this.handleKey(event));
  }

  setRows(rows) {
    this.rows = rows;
    this.showPoint(null);
  }

  setSelected(date) {
    this.selectedDate = date;
    this.draw();
  }

  pointAt(event) {
    if (!this.plot) return null;
    const bounds = this.canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const { left, right, top, bottom } = this.plot;
    if (x < left || x > right || y < top || y > bottom) return null;
    return Math.round((x - left) / (right - left) * (this.rows.length - 1));
  }

  handleKey(event) {
    if (!this.rows.length || !["ArrowLeft", "ArrowRight", "Enter"].includes(event.key)) return;
    event.preventDefault();
    const selectedIndex = this.rows.findIndex(row => row.date === this.selectedDate);
    const index = this.activeIndex ?? Math.max(0, selectedIndex);
    if (event.key === "Enter") {
      this.showPoint(index);
      this.onSelect(this.rows[index].date);
      return;
    }
    const increment = event.key === "ArrowRight" ? 1 : -1;
    this.showPoint(Math.max(0, Math.min(this.rows.length - 1, index + increment)));
  }

  showPoint(index) {
    if (index === this.activeIndex) {
      this.draw();
      return;
    }
    this.activeIndex = index;
    if (index !== null) {
      const row = this.rows[index];
      const date = document.createElement("strong");
      date.textContent = this.formatDate(row.date);
      const values = document.createElement("dl");
      for (const item of [...series].sort((a, b) => a.key.localeCompare(b.key))) {
        const label = document.createElement("dt");
        label.textContent = item.label;
        const number = document.createElement("dd");
        number.textContent = `${this.formatNumber(row[item.key], 2)} kt`;
        values.append(label, number);
      }
      this.tooltip.replaceChildren(date, values);
    }
    this.tooltip.hidden = index === null;
    this.draw();
  }

  draw() {
    const { canvas, ctx, rows } = this;
    if (!ctx || !rows.length || canvas.clientWidth < 90) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const left = 36;
    const right = width - 18;
    const top = 15;
    const bottom = height - 28;
    this.plot = { left, right, top, bottom };
    let maxWind = 0;
    let minWind = 0;
    for (const row of rows) {
      maxWind = Math.max(maxWind, row.baseline, row.actual, row.forecast);
      minWind = Math.min(minWind, row.baseline, row.actual, row.forecast);
    }
    const tick = Math.max(1, Math.ceil((maxWind - minWind) / 5));
    const yMax = Math.max(tick, Math.ceil(maxWind / tick) * tick);
    const yMin = Math.floor(minWind / tick) * tick;
    const yAt = value => bottom - (value - yMin) / (yMax - yMin) * (bottom - top);
    const xAt = index => rows.length === 1
      ? (left + right) / 2
      : left + index / (rows.length - 1) * (right - left);

    ctx.font = '13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = "#476074";
    ctx.strokeStyle = "#e1e9ef";
    ctx.lineWidth = 1;
    ctx.textBaseline = "middle";
    ctx.textAlign = "right";
    ctx.fillText("kt", left - 8, top - 6);
    for (let value = yMin; value <= yMax; value += tick) {
      const y = yAt(value);
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();
      if (value !== yMax) ctx.fillText(String(value), left - 8, y);
    }

    const labelCount = Math.min(Math.max(2, Math.floor((right - left) / 103)), rows.length);
    for (let step = 0; step < labelCount; step++) {
      const index = labelCount === 1 ? 0 : Math.round(step / (labelCount - 1) * (rows.length - 1));
      ctx.textAlign = step === 0 && labelCount > 1 ? "left" : step === labelCount - 1 && labelCount > 1 ? "right" : "center";
      ctx.fillText(this.formatDate(rows[index].date), xAt(index), bottom + 16);
    }
    for (const item of series) {
      ctx.strokeStyle = item.color;
      ctx.lineWidth = item.width;
      ctx.setLineDash(rows.length > 300 ? [] : item.dash);
      ctx.beginPath();
      rows.forEach((row, index) => {
        const x = xAt(index);
        const y = yAt(row[item.key]);
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      if (rows.length === 1) {
        ctx.fillStyle = item.color;
        ctx.beginPath();
        ctx.arc(xAt(0), yAt(rows[0][item.key]), 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.setLineDash([]);

    const marker = this.activeIndex ?? rows.findIndex(row => row.date === this.selectedDate);
    if (marker < 0) return;
    const x = xAt(marker);
    ctx.strokeStyle = "#7894aa";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    for (const item of series) {
      ctx.fillStyle = item.color;
      ctx.strokeStyle = "#fff";
      ctx.beginPath();
      ctx.arc(x, yAt(rows[marker][item.key]), 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (this.activeIndex !== null) {
      const nextToMarker = x + 12;
      const maxLeft = width - this.tooltip.offsetWidth;
      const leftPosition = nextToMarker > maxLeft ? x - this.tooltip.offsetWidth - 12 : nextToMarker;
      this.tooltip.style.left = `${Math.max(0, leftPosition)}px`;
      this.tooltip.style.top = "4px";
    }
  }
}
