import type { Chart } from "./chart-data";

import { keyTo, num, SIZE, stopAt, stopsOf } from "./chart-data";



/*
 * The hover readout of a post's charts (lib/prose-charts.ts draws them). Over a chart of
 * lines or areas, a hairline follows the pointer, snapped to the nearest place the data
 * has a value, and a note beside it, at the top of the plot, reads every series' value
 * there, the value first and the name after. Over a chart of points, the note sits
 * beside the point nearest the pointer, once it is within reach, and reads where it is.
 * Over a bar chart or a histogram, the bars under the pointer lift, and the note reads
 * them; over a heatmap, the cell does, and the note sits beside it. With the chart in
 * focus, the arrow keys step through the same places, across a heatmap's rows and up
 * and down them too. It reads nothing the table under each chart doesn't already hold.
 * What it reads is worked out in chart-data.ts.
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

  if (!chart || !plot || !tip) {
    return;
  }

  const cross = plot.querySelector<SVGPathElement>(".chart-cross");
  // What lifts at each stop, in the same order: a bar chart's bands, a histogram's bins,
  // a heatmap's cells. None on a chart of lines and points, which has the hairline.
  const marks = [...plot.querySelectorAll<HTMLElement>("[data-mark]")];
  const stops = stopsOf(chart);
  let at = -1;

  const hide = () => {
    marks[at]?.removeAttribute("data-on");
    at = -1;
    tip.hidden = true;
    delete plot.dataset.at;
  };

  const show = (index: number) => {
    const stop = stops[index];

    if (!stop?.rows.length) {
      hide();

      return;
    }

    const head = document.createElement("p");

    marks[at]?.removeAttribute("data-on");
    at = index;
    head.textContent = stop.heading;
    tip.replaceChildren(head, ...stop.rows.map((row) => {
      const line = document.createElement("p");

      if (row.kind) {
        const key = document.createElement("span");

        key.className = "chart-key";
        key.dataset.s = String(row.slot + 1);
        key.dataset.kind = row.kind;
        line.append(key);
      }

      if (row.value !== null) {
        const value = document.createElement("strong");

        value.textContent = num(row.value);
        line.append(value);
      }

      line.append(row.value !== null && row.name ? ` ${row.name}` : row.name);

      return line;
    }));

    // Beside the hairline, the bars, the point or the cell: on its right, or its left
    // past the middle.
    tip.style.left = `${stop.across * 100}%`;
    tip.style.top = stop.down === null ? "" : `${stop.down * 100}%`;
    tip.dataset.side = stop.across > 0.6 ? "end" : "";
    tip.toggleAttribute("data-point", stop.down !== null);
    tip.hidden = false;
    marks[index]?.setAttribute("data-on", "");

    if (cross && stop.down === null) {
      plot.dataset.at = "";
      cross.setAttribute("d", `M${stop.across * SIZE} 0V${SIZE}`);
    }
  };

  const follow = (event: PointerEvent) => {
    const box = plot.getBoundingClientRect();
    const best = stopAt(chart, stops, { x: event.clientX - box.left, y: event.clientY - box.top }, box);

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
    const to = keyTo(chart, event.key, at, stops.length);

    if (event.key === "Escape" && at >= 0) {
      event.preventDefault();
      hide();
    }
    else if (to !== undefined) {
      // Held at an end, a key leads nowhere new: nothing to write again.
      event.preventDefault();

      if (to !== at) {
        show(to);
      }
    }
  });
}

document.querySelectorAll<HTMLElement>(".chart[data-chart]").forEach(readout);
