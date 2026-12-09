"use client";

import { useEffect } from "react";
import { digitRuns } from "./digit-runs";
import styles from "./Figure.module.css";

/** Sets text in the digit groups the labels use, so a long number reads alike. */
function grouped(text: string) {
  return digitRuns(text).map((run) => {
    if (!run.group) return document.createTextNode(run.text);
    const group = document.createElement("span");
    group.className = styles.digitGroup;
    group.dataset.digitGroup = "";
    group.textContent = run.text;
    return group;
  });
}

/**
 * Sets a readout's text. A hover readout names its mark on its first line, set
 * apart as the line the values below it belong to; the text itself, line breaks
 * included, is the mark's readout unchanged.
 */
function writeReadout(element: HTMLElement, text: string, headed = false) {
  const end = text.indexOf("\n");
  if (!headed || end < 0) {
    element.replaceChildren(...grouped(text));
    return;
  }
  const head = document.createElement("span");
  head.className = styles.readoutHead;
  head.append(...grouped(text.slice(0, end)));
  element.replaceChildren(head, ...grouped(text.slice(end)));
}

type Crosshair = {
  x: number[];
  heading: string[];
  series: Array<{ name: string; tone: string; y: number[]; value: string[] }>;
};

type Box = { left: number; top: number; right: number; bottom: number };

const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

// A mark this small reads as one place: a readout stands beside it, never on it.
const SMALL_MARK = 28;

/**
 * What a readout keeps clear of, in the frame's own units: every shown text and
 * formula of the figure, and every small mark, which a readout would hide.
 */
function readoutObstacles(frame: HTMLElement, factor: number, skip: Element[]) {
  const origin = frame.getBoundingClientRect();
  const local = (box: DOMRect): Box => ({
    left: (box.left - origin.left) / factor,
    top: (box.top - origin.top) / factor,
    right: (box.right - origin.left) / factor,
    bottom: (box.bottom - origin.top) / factor,
  });
  const text: Box[] = [];
  const walker = document.createTreeWalker(frame, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!node.textContent?.trim() || !parent || parent.closest("[hidden], math, [data-figure-layer], [data-figure-zoom]") || skip.some((element) => element.contains(parent))) continue;
    range.selectNodeContents(node);
    for (const box of range.getClientRects()) if (box.width > 0.5 && box.height > 0.5) text.push(local(box));
  }
  for (const formula of frame.querySelectorAll("[data-research-formula] > span > svg")) {
    const box = formula.getBoundingClientRect();
    if (box.width > 0.5 && !formula.closest("[hidden], [data-figure-layer]")) text.push(local(box));
  }
  const marks = [...frame.querySelectorAll<HTMLElement>("[data-tip]")]
    .map((mark) => mark.getBoundingClientRect())
    .filter((box) => box.width > 0 && box.width <= SMALL_MARK && box.height <= SMALL_MARK)
    .map(local);
  return { text, marks };
}

/**
 * Gives one server-rendered figure its view switches, hover readouts, linked
 * emphasis and proof-obligation graph, in the article or enlarged on the zoom
 * stage, and returns what removes them. Readouts are placed in the frame's own
 * units, so they keep their place while the stage scales the figure.
 */
export function enhanceFigure(figure: HTMLElement): () => void {
  const cleanups: Array<() => void> = [];
  const listen = <K extends keyof HTMLElementEventMap>(target: HTMLElement, type: K, handler: (event: HTMLElementEventMap[K]) => void) => {
    target.addEventListener(type, handler as EventListener);
    cleanups.push(() => target.removeEventListener(type, handler as EventListener));
  };
  const frame = figure.firstElementChild as HTMLElement;
  const scale = () => frame.getBoundingClientRect().width / frame.offsetWidth || 1;

  // Make a wide comparison's sideways continuation visible on small screens:
  // its right edge fades by as much as is left to scroll.
  for (const region of figure.querySelectorAll<HTMLElement>("[data-figure-scroll]")) {
    const update = () => {
      const remaining = region.scrollWidth - region.clientWidth - region.scrollLeft;
      region.toggleAttribute("data-scroll-overflow", region.scrollWidth > region.clientWidth + 2);
      region.style.setProperty("--edge-fade", `${Math.max(0, Math.min(40, remaining))}px`);
    };
    update();
    listen(region, "scroll", update);
    const observer = new ResizeObserver(update);
    observer.observe(region);
    if (region.firstElementChild) observer.observe(region.firstElementChild);
    cleanups.push(() => observer.disconnect());
  }

  // View switches.
  const switcher = figure.querySelector<HTMLElement>("[data-fig-switch]");
  if (switcher) {
    switcher.hidden = false;
    const buttons = [...switcher.querySelectorAll<HTMLButtonElement>("[data-fig-view]")];
    // The thumb marks the chosen view and slides to the segment pressed. It is
    // placed in the switch's own units, so the stage's scale leaves it in place,
    // and it moves without easing the first time and whenever the layout
    // changes, so only a press animates it.
    const thumb = document.createElement("span");
    thumb.className = styles.thumb;
    thumb.setAttribute("aria-hidden", "true");
    thumb.dataset.figureLayer = "";
    switcher.append(thumb);
    cleanups.push(() => {
      thumb.remove();
      delete switcher.dataset.thumb;
    });
    let placed = "";
    const placeThumb = (animate: boolean) => {
      const chosen = buttons.find((button) => button.getAttribute("aria-pressed") === "true") ?? buttons[0];
      const box = [chosen.offsetLeft, chosen.offsetTop, chosen.offsetWidth, chosen.offsetHeight];
      // A resize that leaves the segment where it was, as the frame easing to a
      // view's height does, leaves a sliding thumb alone.
      if (box.join() === placed && switcher.hasAttribute("data-thumb")) return;
      placed = box.join();
      if (!animate) delete switcher.dataset.thumb;
      const [x, y, width, height] = box;
      switcher.style.setProperty("--thumb-x", `${x}px`);
      switcher.style.setProperty("--thumb-y", `${y}px`);
      switcher.style.setProperty("--thumb-w", `${width}px`);
      switcher.style.setProperty("--thumb-h", `${height}px`);
      if (!animate) {
        void thumb.offsetWidth;
        switcher.dataset.thumb = "";
      }
    };
    // Whether the views share one height (see settle below).
    let shared = true;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const show = (view: string) => {
      const pressedAt = switcher.getBoundingClientRect().top;
      const before = frame.offsetHeight;
      figure.dataset.view = view;
      for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.figView === view));
      placeThumb(true);
      for (const panel of figure.querySelectorAll<HTMLElement>("[data-fig-panel]")) panel.hidden = panel.dataset.figPanel !== view;
      // The switch stays where it was pressed: the change happens below it, and
      // a scroll anchor further down may not carry the page with it.
      const moved = switcher.getBoundingClientRect().top - pressedAt;
      if (Math.abs(moved) > 0.5 && !figure.closest("dialog")) window.scrollBy(0, moved);
      // A frame that follows its view eases to the new height.
      const after = frame.offsetHeight;
      if (shared || reduced.matches || after === before) return;
      const done = () => {
        frame.style.removeProperty("height");
        frame.style.removeProperty("overflow");
        frame.style.removeProperty("transition");
      };
      frame.style.height = `${before}px`;
      frame.style.overflow = "clip";
      void frame.offsetHeight;
      frame.style.transition = "height 150ms ease";
      frame.style.height = `${after}px`;
      frame.addEventListener("transitionend", done, { once: true });
      window.setTimeout(done, 250);
    };
    for (const button of buttons) listen(button, "click", () => show(button.dataset.figView!));
    // The segments share one row while every label fits on it; otherwise they
    // stack, four in two columns while each label holds its half, and else one
    // to a row, so no label takes two lines. Layout is measured in the frame's
    // own units, so the stage's scale does not change the choice.
    let measured = -1;
    // A label fits its segment when its ink stands within the segment's padding.
    const cramped = (button: HTMLButtonElement) => {
      const style = getComputedStyle(button);
      const room = button.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const range = document.createRange();
      range.selectNodeContents(button);
      return range.getBoundingClientRect().width / scale() > room + 0.5;
    };
    const overflows = () => switcher.scrollWidth > switcher.clientWidth + 1 || buttons.some(cramped);
    const fit = () => {
      const room = (switcher.parentElement ?? switcher).clientWidth;
      if (room === measured) return;
      measured = room;
      delete switcher.dataset.stack;
      if (!overflows()) return;
      switcher.dataset.stack = "";
      if (overflows()) switcher.dataset.stack = "column";
    };
    // Views within 15% or 60px of one height share the tallest one's, so the
    // page beneath never moves for a near match; views further apart keep
    // their own heights rather than show blank paper, and the frame follows.
    const panels = [...frame.querySelectorAll<HTMLElement>(":scope > [data-fig-panel]")];
    let settledWidth = -1;
    const settle = () => {
      if (panels.length < 2 || frame.clientWidth === settledWidth) return;
      settledWidth = frame.clientWidth;
      for (const panel of panels) panel.style.minHeight = "";
      const heights = panels.map((panel) => {
        const hidden = panel.hidden;
        panel.hidden = false;
        const height = panel.offsetHeight;
        panel.hidden = hidden;
        return height;
      });
      const tallest = Math.max(...heights);
      const spread = tallest - Math.min(...heights);
      shared = spread <= 60 || spread <= 0.15 * tallest;
      if (shared) for (const panel of panels) panel.style.minHeight = `${tallest}px`;
    };
    fit();
    settle();
    placeThumb(false);
    // The labels take their measure in the interface face once it loads.
    void document.fonts?.ready.then(() => { measured = -1; settledWidth = -1; fit(); settle(); placeThumb(false); });
    const observer = new ResizeObserver(() => { fit(); settle(); placeThumb(false); });
    observer.observe(switcher.parentElement ?? switcher);
    observer.observe(frame);
    cleanups.push(() => observer.disconnect());
    cleanups.push(() => panels.forEach((panel) => { panel.style.minHeight = ""; }));
  }

  // Linked emphasis: hovering any [data-key] marks every element with that key.
  const keyed = [...figure.querySelectorAll<HTMLElement>("[data-key]")];
  if (keyed.length) {
    listen(frame, "pointerover", (event) => {
      const key = (event.target as HTMLElement).closest<HTMLElement>("[data-key]")?.dataset.key;
      if (key === figure.dataset.focus) return;
      if (key) figure.dataset.focus = key; else delete figure.dataset.focus;
      for (const node of keyed) node.toggleAttribute("data-key-active", node.dataset.key === key);
    });
    listen(frame, "pointerleave", () => {
      delete figure.dataset.focus;
      for (const node of keyed) node.removeAttribute("data-key-active");
    });
  }

  // Proof-obligation graph: choosing a node marks it as the first failed
  // obligation and its descendants as unverified.
  const nodes = [...figure.querySelectorAll<HTMLButtonElement>("[data-dag-node]")];
  if (nodes.length) {
    const readout = figure.querySelector<HTMLElement>("[data-dag-status]");
    const select = (id: string) => {
      const chosen = nodes.find((node) => node.dataset.dagNode === id)!;
      const unverified = new Set((chosen.dataset.dagDescendants ?? "").split(" ").filter(Boolean));
      for (const node of nodes) {
        const state = node === chosen ? "failed" : unverified.has(node.dataset.dagNode!) ? "unverified" : "verified";
        node.dataset.state = state;
        node.setAttribute("aria-pressed", String(node === chosen));
      }
      for (const edge of figure.querySelectorAll<SVGElement>("[data-dag-edge]")) {
        const [from] = edge.dataset.dagEdge!.split(" ");
        edge.dataset.state = from === id || unverified.has(from) ? "unverified" : "verified";
      }
      if (readout) writeReadout(readout, chosen.dataset.dagReadout ?? "");
    };
    for (const node of nodes) {
      node.disabled = false;
      listen(node, "click", () => select(node.dataset.dagNode!));
    }
  }

  // A readout for marks that carry data-tip and for line charts' crosshairs; a
  // figure without either, such as a post's image, carries none.
  const crosshairs = [...figure.querySelectorAll<HTMLElement>("[data-crosshair]")];
  if (!figure.querySelector("[data-tip]") && !crosshairs.length) return () => cleanups.forEach((cleanup) => cleanup());
  const tooltip = document.createElement("div");
  tooltip.className = styles.tooltip;
  tooltip.setAttribute("aria-hidden", "true");
  tooltip.dataset.figureLayer = "";
  frame.append(tooltip);
  cleanups.push(() => tooltip.remove());
  const head = frame.querySelector<HTMLElement>(`.${styles.head}`);
  // The labels and small marks a readout keeps clear of, measured once each
  // time a readout opens on a mark or a plot, in the frame's own units.
  let obstacles: ReturnType<typeof readoutObstacles> | null = null;
  // Where the readout last stood, which it keeps while that place is as good
  // as any, so a readout that follows the pointer does not jump about.
  let held: { index: number; at: [number, number] } | null = null;
  /**
   * Sets a readout where it covers nothing it should not: never its anchor (a
   * small mark, or the pointer on a large one), and, as far as the figure's
   * room allows, none of its labels or small marks. It tries its places beside
   * the anchor in order; where each of them covers a label or a mark, and
   * `search` allows, it takes the nearest open place in the frame. It stays
   * inside the frame and below the title and switch.
   */
  const settleTip = (anchor: Box, places: Array<[number, number]>, search = true) => {
    obstacles ??= readoutObstacles(frame, scale(), [head, tooltip].filter((element): element is HTMLElement => Boolean(element)));
    const { text, marks } = obstacles;
    const width = tooltip.offsetWidth;
    const height = tooltip.offsetHeight;
    const floor = head ? (head.getBoundingClientRect().bottom - frame.getBoundingClientRect().top) / scale() + 4 : 4;
    const [minLeft, maxLeft] = [8, Math.max(8, frame.offsetWidth - width - 8)];
    const [minTop, maxTop] = [floor, Math.max(floor, frame.offsetHeight - height - 4)];
    const clamp = ([left, top]: readonly [number, number]) => [
      Math.max(minLeft, Math.min(left, maxLeft)),
      Math.max(minTop, Math.min(top, maxTop)),
    ] as [number, number];
    // Covering the anchor rules a place out; a covered label weighs as much as
    // standing 160px further off, a covered small mark as 80px; distance from
    // the anchor breaks the rest.
    // A place already worse than `bound` is left at once, so the search stays quick.
    const cost = ([left, top]: [number, number], bound = Infinity) => {
      const box = { left, top, right: left + width, bottom: top + height };
      const dx = Math.max(0, anchor.left - box.right, box.left - anchor.right);
      const dy = Math.max(0, anchor.top - box.bottom, box.top - anchor.bottom);
      let total = Math.hypot(dx, dy) + (overlap(box, anchor) > 0 ? 1e6 : 0);
      for (const label of text) {
        if (total >= bound) return total;
        if (overlap(box, label) > 1) total += 160;
      }
      for (const mark of marks) {
        if (total >= bound) return total;
        if (overlap(box, mark) > 1) total += 80;
      }
      return total;
    };
    let best = { index: 0, at: clamp(places[0]) };
    let least = Infinity;
    places.forEach((place, index) => {
      const at = clamp(place);
      // Earlier places win a near tie.
      const value = cost(at) + index * 0.5;
      if (value < least) [best, least] = [{ index, at }, value];
    });
    if (search && least >= 80) {
      for (let top = minTop; top <= maxTop; top += 8) {
        for (let left = minLeft; left <= maxLeft; left += 8) {
          const value = cost([left, top], least - 4) + 4;
          if (value < least) [best, least] = [{ index: -1, at: [left, top] }, value];
        }
      }
    }
    // A place beside the anchor moves with it; an open place found elsewhere stays put.
    if (held) {
      const at = held.index < 0 ? clamp(held.at) : clamp(places[held.index]);
      if (cost(at) <= least + 24) best = { index: held.index, at };
    }
    held = best;
    tooltip.style.left = `${best.at[0]}px`;
    tooltip.style.top = `${best.at[1]}px`;
  };
  // A readout stands just beside what it reads: around a small mark, and
  // around the pointer on a mark too large to read as one place (a band, a
  // bar, a lane), following the pointer across it. It looks above first, then
  // below, then to either side, then to the corners.
  let tipTarget: HTMLElement | null = null;
  const placeTip = (target: HTMLElement, pointer?: { x: number; y: number }) => {
    const factor = scale();
    const box = frame.getBoundingClientRect();
    const mark = target.getBoundingClientRect();
    const follow = pointer && (mark.width > SMALL_MARK || mark.height > SMALL_MARK);
    const at = (x: number, y: number) => [(x - box.left) / factor, (y - box.top) / factor] as const;
    const [x, y] = follow ? at(pointer.x, pointer.y) : at(mark.left + mark.width / 2, mark.top + mark.height / 2);
    // The pointer's own room, with its arrow below and to the right of the point.
    const anchor: Box = follow
      ? { left: x - 12, top: y - 12, right: x + 16, bottom: y + 20 }
      : { left: (mark.left - box.left) / factor - 8, top: (mark.top - box.top) / factor - 8, right: (mark.right - box.left) / factor + 8, bottom: (mark.bottom - box.top) / factor + 8 };
    const width = tooltip.offsetWidth;
    const height = tooltip.offsetHeight;
    settleTip(anchor, [
      [x - width / 2, anchor.top - height],
      [x - width / 2, anchor.bottom],
      [anchor.right, y - height / 2],
      [anchor.left - width, y - height / 2],
      [anchor.right, anchor.top - height],
      [anchor.left - width, anchor.top - height],
      [anchor.right, anchor.bottom],
      [anchor.left - width, anchor.bottom],
    ]);
  };
  const openTip = (target: HTMLElement, pointer?: { x: number; y: number }) => {
    writeReadout(tooltip, target.dataset.tip ?? "", true);
    tooltip.dataset.open = "";
    obstacles = null;
    held = null;
    placeTip(target, pointer);
  };
  listen(frame, "pointerover", (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>("[data-tip]");
    if (!target || target === tipTarget) return;
    tipTarget = target;
    openTip(target, { x: event.clientX, y: event.clientY });
  });
  // On a line chart the crosshair's readout follows the pointer instead.
  listen(frame, "pointermove", (event) => {
    if (!tipTarget || !tooltip.hasAttribute("data-open") || (event.target as HTMLElement).closest("[data-crosshair]")) return;
    placeTip(tipTarget, { x: event.clientX, y: event.clientY });
  });
  listen(frame, "pointerout", (event) => {
    const next = (event.relatedTarget as HTMLElement | null)?.closest?.("[data-tip]");
    if (tipTarget && next !== tipTarget) {
      tipTarget = null;
      delete tooltip.dataset.open;
    }
  });
  listen(frame, "focusin", (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>("[data-tip]");
    if (target) openTip(target);
  });
  listen(frame, "focusout", () => delete tooltip.dataset.open);

  // Crosshair readouts on line charts.
  for (const area of crosshairs) {
    const spec = JSON.parse(area.dataset.crosshair!) as Crosshair;
    const rule = document.createElement("span");
    rule.className = styles.crossRule;
    const dots = spec.series.map((series) => {
      const dot = document.createElement("span");
      dot.className = `${styles.crossDot} ${styles[series.tone] ?? ""}`;
      return dot;
    });
    const layer = [rule, ...dots];
    for (const node of layer) {
      node.hidden = true;
      node.dataset.figureLayer = "";
    }
    area.append(...layer);
    cleanups.push(() => layer.forEach((node) => node.remove()));
    const hide = () => {
      for (const node of layer) node.hidden = true;
      delete tooltip.dataset.open;
    };
    listen(area, "pointermove", (event) => {
      const factor = scale();
      const box = area.getBoundingClientRect();
      const at = ((event.clientX - box.left) / box.width) * 100;
      let index = 0;
      for (let candidate = 1; candidate < spec.x.length; candidate += 1) {
        if (Math.abs(spec.x[candidate] - at) < Math.abs(spec.x[index] - at)) index = candidate;
      }
      rule.hidden = false;
      rule.style.left = `${spec.x[index]}%`;
      spec.series.forEach((series, position) => {
        const y = series.y[index];
        dots[position].hidden = !Number.isFinite(y);
        dots[position].style.left = `${spec.x[index]}%`;
        dots[position].style.top = `${100 - y}%`;
      });
      if (!tooltip.hasAttribute("data-open")) {
        obstacles = null;
        held = null;
      }
      writeReadout(tooltip, [spec.heading[index], ...spec.series.map((series) => `${series.name}: ${series.value[index]}`)].join("\n"), true);
      tooltip.dataset.open = "";
      // The readout stands beside the crosshair's rule, at the top of the plot
      // or at its foot, on whichever side covers none of the plot's labels.
      const frameBox = frame.getBoundingClientRect();
      const width = tooltip.offsetWidth;
      const height = tooltip.offsetHeight;
      const pointX = (box.left - frameBox.left) / factor + (spec.x[index] / 100) * area.offsetWidth;
      const top = (box.top - frameBox.top) / factor;
      const bottom = (box.bottom - frameBox.top) / factor;
      settleTip({ left: pointX - 14, top, right: pointX + 14, bottom }, [
        [pointX + 14, top],
        [pointX - 14 - width, top],
        [pointX + 14, bottom - height],
        [pointX - 14 - width, bottom - height],
      ], false);
    });
    listen(area, "pointerleave", hide);
  }

  return () => cleanups.forEach((cleanup) => cleanup());
}

/**
 * Enhances the article's server-rendered figures and tables: each figure's
 * interactions, column highlighting and a single entrance as each figure
 * scrolls into view. Every figure is complete without it.
 */
export function FigureController() {
  useEffect(() => {
    const cleanups: Array<() => void> = [];
    const listen = <K extends keyof HTMLElementEventMap>(target: HTMLElement, type: K, handler: (event: HTMLElementEventMap[K]) => void) => {
      target.addEventListener(type, handler as EventListener);
      cleanups.push(() => target.removeEventListener(type, handler as EventListener));
    };
    const figures = [...document.querySelectorAll<HTMLElement>("[data-figure]")];
    for (const figure of figures) cleanups.push(enhanceFigure(figure));

    // Research tables: highlight the hovered column and its header, in the
    // article and on the zoomed stage alike.
    const tables = [...document.querySelectorAll<HTMLTableElement>("[data-research-table]")];
    let litTable: HTMLTableElement | null = null;
    let litColumn = -1;
    const lightColumn = (table: HTMLTableElement | null, column: number) => {
      if (table === litTable && column === litColumn) return;
      const paint = (target: HTMLTableElement | null, index: number) => {
        if (!target) return;
        for (const row of target.rows) {
          [...row.cells].forEach((cell, position) => cell.toggleAttribute("data-column-hover", position === index && position > 0));
        }
      };
      if (table !== litTable) paint(litTable, -1);
      paint(table, column);
      litTable = table;
      litColumn = column;
    };
    // Hover is for a fine pointer: a tap or a touch scroll lights nothing.
    listen(document.documentElement, "pointerover", (event) => {
      if (event.pointerType === "touch") return;
      const cell = (event.target as Element).closest<HTMLTableCellElement>("[data-research-table] td, [data-research-table] th");
      lightColumn(cell?.closest<HTMLTableElement>("[data-research-table]") ?? null, cell ? cell.cellIndex : -1);
    });
    listen(document.documentElement, "pointerleave", () => lightColumn(null, -1));

    // One entrance per figure or table, only for those that start below the fold.
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced && "IntersectionObserver" in window) {
      const frames = tables.map((table) => table.closest<HTMLElement>("[data-table-frame]")).filter((frame): frame is HTMLElement => Boolean(frame));
      const pendingFrames = frames.filter((frame) => frame.getBoundingClientRect().top > window.innerHeight);
      const tableObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const frame = entry.target as HTMLElement;
          tableObserver.unobserve(frame);
          requestAnimationFrame(() => { frame.dataset.reveal = "in"; });
        }
      }, { rootMargin: "0px 0px -10% 0px" });
      for (const frame of pendingFrames) {
        [...frame.querySelectorAll<HTMLTableRowElement>("tbody tr")].forEach((row, index) => row.style.setProperty("--row", String(Math.min(index, 12))));
        frame.dataset.reveal = "pending";
        tableObserver.observe(frame);
      }
      cleanups.push(() => tableObserver.disconnect());

      const pending = figures.filter((figure) => figure.getBoundingClientRect().top > window.innerHeight);
      const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const figure = entry.target as HTMLElement;
          observer.unobserve(figure);
          requestAnimationFrame(() => { figure.dataset.reveal = "in"; });
        }
      }, { rootMargin: "0px 0px -15% 0px" });
      for (const figure of pending) {
        figure.dataset.reveal = "pending";
        observer.observe(figure);
      }
      cleanups.push(() => observer.disconnect());
    }

    return () => cleanups.forEach((cleanup) => cleanup());
  }, []);

  return null;
}
