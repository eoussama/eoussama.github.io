import type { Chart, Row } from "./chart-data";

import { hasLines, heading, nearest, num, SIZE, stepTo, stopsOf } from "./chart-data";



/*
 * The hover readout of a post's charts (lib/prose-charts.ts draws them). Over a chart of
 * lines, a hairline follows the pointer, snapped to the nearest place the data has a
 * value, and a note beside it, at the top of the plot, reads every line's value there,
 * the value first and the name after. Over a chart of points, the note sits beside the
 * point nearest the pointer, once it is within reach, and reads where it is. With the
 * chart in focus, the arrow keys step through the same places. It reads nothing the
 * table under each chart doesn't already hold. What it reads is worked out in
 * chart-data.ts.
 */

/**
 * Gives a chart its readout.
 *
 * @param figure - The chart
 */
function readout(figure: HTMLElement) {
  const chart = JSON.parse(figure.dataset.chart ?? "null") as Chart | null;
  const plot = figure.querySelector<HTMLElement>(".chart-plot");
  const tip = plot?.querySelector<HTMLElement>(".chart-tip");
  const cross = plot?.querySelector<SVGPathElement>(".chart-cross");

  if (!chart || !plot || !tip || !cross) {
    return;
  }

  // Where on the plot's box a value is, from 0 to 1 across and down.
  const across = (x: number) => (x - chart.x[0]) / (chart.x[1] - chart.x[0]);
  const down = (y: number) => 1 - (y - chart.y[0]) / (chart.y[1] - chart.y[0]);
  const lines = hasLines(chart);
  const stops = stopsOf(chart);
  let at = -1;

  const hide = () => {
    at = -1;
    tip.hidden = true;
    delete plot.dataset.at;
  };

  const show = (index: number) => {
    const rows = stops[index];

    if (!rows?.length) {
      hide();

      return;
    }

    const { x, y } = rows[0]!;
    const head = document.createElement("p");
    const left = across(x);

    at = index;
    head.textContent = heading(chart, rows[0]!);
    tip.replaceChildren(head, ...rows.map((row) => {
      const line = document.createElement("p");
      const key = document.createElement("span");

      key.className = "chart-key";
      key.dataset.s = String(row.slot + 1);
      key.dataset.kind = row.series.kind;

      if (lines) {
        const value = document.createElement("strong");

        value.textContent = num(row.y);
        line.append(key, value, ` ${row.series.name}`);
      }
      else {
        line.append(key, row.series.name);
      }

      return line;
    }));

    // Beside the hairline, or the point: on its right, or its left past the middle.
    tip.style.left = `${left * 100}%`;
    tip.style.top = lines ? "" : `${down(y) * 100}%`;
    tip.dataset.side = left > 0.6 ? "end" : "";
    tip.toggleAttribute("data-point", !lines);
    tip.hidden = false;

    if (lines) {
      plot.dataset.at = "";
      cross.setAttribute("d", `M${left * SIZE} 0V${SIZE}`);
    }
  };

  const follow = (event: PointerEvent) => {
    const box = plot.getBoundingClientRect();
    const px = event.clientX - box.left;
    const py = event.clientY - box.top;
    // How far the pointer is from a stop: across alone for lines, in both directions
    // for points.
    const far = (rows: Row[]) => lines
      ? Math.abs(across(rows[0]!.x) * box.width - px)
      : Math.hypot(across(rows[0]!.x) * box.width - px, down(rows[0]!.y) * box.height - py);
    const best = nearest(stops, far, lines);

    if (best < 0) {
      hide();
    }
    else if (best !== at) {
      show(best);
    }
  };

  plot.addEventListener("pointermove", follow);
  plot.addEventListener("pointerdown", follow);
  // A finger leaves the plot as it lifts: its readout stays until a tap elsewhere.
  plot.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "touch") {
      hide();
    }
  });
  document.addEventListener("pointerdown", (event) => {
    if (at >= 0 && !plot.contains(event.target as Node)) {
      hide();
    }
  });
  plot.addEventListener("blur", hide);
  plot.addEventListener("keydown", (event) => {
    const to = stepTo(event.key, at, stops.length);

    if (event.key === "Escape" && at >= 0) {
      event.preventDefault();
      hide();
    }
    else if (to !== undefined) {
      event.preventDefault();
      show(to);
    }
  });
}

document.querySelectorAll<HTMLElement>(".chart[data-chart]").forEach(readout);
