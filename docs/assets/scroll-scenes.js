(() => {
  "use strict";

  const root = document.documentElement;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const hero = document.querySelector(".hero");
  const studio = document.querySelector("[data-scroll-intro]");
  const record = document.querySelector(".vinyl-scene");
  const pin = record?.querySelector(".vinyl-pin");
  const tickers = [...document.querySelectorAll(".tape-inner")];
  const photos = [...document.querySelectorAll("[data-photo-drift]")];
  const titles = [...document.querySelectorAll("[data-type]")];
  const items = [...document.querySelectorAll("[data-reveal]")].map((element) => ({
    element,
    artwork: element.dataset.reveal === "art",
    step: Number(element.dataset.revealStep) || 0,
    offset: 0,
  }));

  function clamp(value, min = 0, max = 1) {
    return Math.max(min, Math.min(max, value));
  }

  function ease(value) {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  }

  function set(element, property, value, unit = "") {
    const next = value.toFixed(3) + unit;
    if (element.style.getPropertyValue(property) !== next) element.style.setProperty(property, next);
  }

  for (const heading of titles) {
    const visual = document.createElement("span");
    visual.setAttribute("aria-hidden", "true");
    const words = [...heading.childNodes].map((node) => node.nodeName === "BR" ? " " : node.textContent);
    let index = 0;
    for (const node of heading.childNodes) {
      if (node.nodeName === "BR") {
        visual.append(document.createElement("br"));
        continue;
      }
      for (const token of node.textContent.split(/(\s+)/).filter(Boolean)) {
        if (/^\s+$/.test(token)) {
          visual.append(" ");
          continue;
        }
        const word = document.createElement("span");
        word.className = "type-word";
        for (const character of token) {
          const letter = document.createElement("span");
          letter.className = "type-letter";
          letter.textContent = character;
          letter.style.setProperty("--lift", [1.03, -.46, .83, -.71, .26, .55, -.29][index % 7]);
          word.append(letter);
          index += 1;
        }
        visual.append(word);
      }
    }
    heading.setAttribute("aria-label", words.join(""));
    heading.replaceChildren(visual);
  }

  let frame = 0;
  function queue() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function draw() {
    frame = 0;
    const motion = !reducedMotion.matches;
    root.classList.toggle("motion", motion);
    const height = root.clientHeight;
    const scroll = window.scrollY;
    const distance = Math.max(0, root.scrollHeight - height);
    set(root, "--page-progress", distance ? clamp(scroll / distance) : 0);
    if (!motion) return;

    const remaining = Math.max(0, distance - scroll);
    const range = clamp(height * .46, 168, 360);
    const exitBand = clamp(height * .26, 85, 250);
    const progress = (bounds, offset = 0, step = 0) => {
      const visible = height - bounds.top + offset;
      const travel = Math.max(1, Math.min(range + 26 * step, visible + remaining));
      return {
        enter: ease(visible / travel),
        leave: ease(Math.min(scroll, exitBand - bounds.bottom + offset) / exitBand),
      };
    };

    const heroBounds = hero?.getBoundingClientRect();
    const studioBounds = studio?.getBoundingClientRect();
    const recordBounds = record?.getBoundingClientRect();
    const pinHeight = pin?.offsetHeight;
    const tickerBounds = tickers.map((ticker) => [ticker, ticker.parentElement.getBoundingClientRect(), ticker.offsetWidth]);
    const photoBounds = photos.map((photo) => [photo, photo.parentElement.getBoundingClientRect()]);
    const headings = titles.map((title) => [title, progress(title.getBoundingClientRect())]);
    const reveals = items.map((item) => {
      const stable = item.element.matches(":focus-within");
      const bounds = item.element.getBoundingClientRect();
      return bounds.height ? [item, progress(bounds, stable ? 0 : item.offset, item.step)] : null;
    });

    if (heroBounds) {
      const exit = ease(-heroBounds.top / (heroBounds.height * .85));
      set(hero, "--hero-drift", 57 * exit, "px");
      set(hero, "--hero-exit", .63 * exit);
      set(hero, "--hero-copy-exit", exit);
    }
    if (studioBounds) {
      const exit = clamp(-studioBounds.top / studioBounds.height);
      set(studio, "--intro-progress", exit);
    }
    if (recordBounds && recordBounds.bottom > 0 && recordBounds.top < height) {
      const travel = Math.max(1, recordBounds.height - pinHeight);
      const position = clamp(-recordBounds.top / travel);
      const pullback = ease(position / .62);
      const sleeve = ease((position - .35) / .61);
      set(record, "--record-turn", 189 * pullback + 159 * sleeve - 24, "deg");
      set(record, "--record-shift", 35 * sleeve, "%");
      set(record, "--sleeve-shift", -49 * sleeve, "%");
      set(record, "--sleeve-turn", 10 - 17 * sleeve, "deg");
      set(record, "--sleeve-lift", 110 * (1 - sleeve), "%");
      set(record, "--sleeve-opacity", ease((position - .34) / .31));
      set(record, "--record-scale", 2.82 - 1.82 * pullback);
      set(record, "--record-lift", (1 - pullback) * -3, "%");
      set(record, "--groove-field", .12 + .34 * Math.sin(Math.PI * position));
    }
    for (const [ticker, bounds, width] of tickerBounds) {
      const passes = clamp((height - bounds.top) / (height + bounds.height));
      const direction = ticker.dataset.tickerDirection === "reverse" ? 1 : -1;
      set(ticker, "--tape-shift", (direction > 0 ? passes - 1 : -passes) * Math.min(260, width * .15), "px");
    }
    for (const [photo, bounds] of photoBounds) {
      const move = clamp((height - bounds.top) / (height + bounds.height)) - .5;
      set(photo, "--photo-drift", move * 7, "%");
    }
    for (const [heading, { enter, leave }] of headings) {
      set(heading, "--type-push", (1 - enter) * clamp(height * .14, 58, 120) - leave * 42, "px");
      set(heading, "--type-shear", (1 - enter) * 12 - leave * 5, "deg");
      set(heading, "--type-opacity", .42 + .58 * enter * (1 - .28 * leave));
    }
    for (const update of reveals) {
      if (!update) continue;
      const [item, { enter, leave }] = update;
      item.offset = (1 - enter) * (item.artwork ? 62 : 44) - leave * (item.artwork ? 24 : 17);
      set(item.element, "--scroll-y", item.offset, "px");
      set(item.element, "--scroll-opacity", item.artwork ? .34 + .66 * enter * (1 - .27 * leave) : .68 + .32 * enter * (1 - .3 * leave));
      if (item.artwork) set(item.element, "--scroll-scale", .965 + .035 * enter);
    }
  }

  for (const event of ["scroll", "resize", "pageshow"]) window.addEventListener(event, queue, { passive: true });
  for (const event of ["focusin", "focusout", "toggle"]) document.addEventListener(event, queue, true);
  reducedMotion.addEventListener("change", queue);
  document.fonts?.ready.then(queue);
  queue();
})();
