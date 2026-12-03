/*
 * The hover readout of a post's charts (lib/prose-charts.ts draws them). Over a chart of
 * lines, a hairline follows the pointer, snapped to the nearest place the data has a
 * value, and a note beside it, at the top of the plot, reads every line's value there,
 * the value first and the name after. Over a chart of points, the note sits beside the
 * point nearest the pointer, once it is within reach, and reads where it is. With the
 * chart in focus, the arrow keys step through the same places. It reads nothing the
 * table under each chart doesn't already hold.
 */

type Series = { name: string; kind: "line" | "points"; points: [number, number][] };
type Chart = { x: [number, number]; y: [number, number]; xLabel: string; yLabel: string; series: Series[] };
/** A series' value at a place the readout stops at. */
type Row = { slot: number; series: Series; x: number; y: number };

/** How near the pointer comes to a point for it to be read out, in pixels. */
const REACH = 24;

const FORMAT = new Intl.NumberFormat("en", { maximumFractionDigits: 4 });

/**
 * A number as the chart writes it, with a true minus sign.
 *
 * @param n - The number
 * @returns Its text
 */
function num(n: number): string {
  return FORMAT.format(n).replace("-", "−");
}

/**
 * A line's value at a place along it, between the points on either side; none past
 * its ends. Where it rises straight up, as a step does, the value at the top.
 *
 * @param points - The line's points, in order along it
 * @param x - The place
 * @returns The value, or null
 */
function valueAt(points: [number, number][], x: number): number | null {
  let value: number | null = null;

  points.forEach(([px, py], i) => {
    const next = points[i + 1];

    if (px === x) {
      value = py;
    }
    else if (next && (px - x) * (next[0] - x) < 0) {
      value = py + (next[1] - py) * (x - px) / (next[0] - px);
    }
  });

  return value;
}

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
  const lines = chart.series.some(series => series.kind === "line");

  // The places the readout stops at, in order across: every x the data has a value at,
  // for lines, with every series' value there; every point, for points alone.
  const stops: Row[][] = lines
    ? [...new Set(chart.series.flatMap(series => series.points.map(p => p[0])))].sort((a, b) => a - b).map(x => chart.series.flatMap((series, slot) => {
        const y = series.kind === "line" ? valueAt(series.points, x) : series.points.find(p => p[0] === x)?.[1] ?? null;

        return y === null ? [] : [{ slot, series, x, y }];
      }))
    : chart.series.flatMap((series, slot) => series.points.map(([x, y]) => [{ slot, series, x, y }])).sort((a, b) => a[0]!.x - b[0]!.x);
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
    // A line's values are read off at a place across; a point is where it is.
    head.textContent = lines ? `${chart.xLabel || "x"} = ${num(x)}` : `${chart.xLabel || "x"} = ${num(x)}, ${chart.yLabel || "y"} = ${num(y)}`;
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
      cross.setAttribute("d", `M${left * 1000} 0V1000`);
    }
  };

  const follow = (event: PointerEvent) => {
    const box = plot.getBoundingClientRect();
    const px = event.clientX - box.left;
    const py = event.clientY - box.top;
    // The nearest stop: across alone for lines, in both directions for points.
    const far = (rows: Row[]) => lines
      ? Math.abs(across(rows[0]!.x) * box.width - px)
      : Math.hypot(across(rows[0]!.x) * box.width - px, down(rows[0]!.y) * box.height - py);
    let best = -1;

    stops.forEach((rows, i) => {
      if (best < 0 || far(rows) < far(stops[best]!)) {
        best = i;
      }
    });

    if (best < 0 || (!lines && far(stops[best]!) > REACH)) {
      hide();
    }
    else if (best !== at) {
      show(best);
    }
  };

  plot.addEventListener("pointermove", follow);
  plot.addEventListener("pointerdown", follow);
  plot.addEventListener("pointerleave", hide);
  plot.addEventListener("blur", hide);
  plot.addEventListener("keydown", (event) => {
    const to = { ArrowRight: at + 1, ArrowLeft: at < 0 ? stops.length - 1 : at - 1, Home: 0, End: stops.length - 1 }[event.key];

    if (event.key === "Escape" && at >= 0) {
      event.preventDefault();
      hide();
    }
    else if (to !== undefined) {
      event.preventDefault();
      show(Math.min(Math.max(to, 0), stops.length - 1));
    }
  });
}

document.querySelectorAll<HTMLElement>(".chart[data-chart]").forEach(readout);
