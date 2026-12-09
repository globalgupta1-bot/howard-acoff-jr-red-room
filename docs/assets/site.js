(() => {
  "use strict";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const enhance = (scope) => {
    scope.querySelectorAll("[data-enhanced]").forEach((element) => { element.hidden = false; });
  };
  const motionBehavior = () => reducedMotion.matches ? "auto" : "smooth";
  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(value, max));
  const isSimpleClick = (event) =>
    event.button === 0 && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;

  function closeOnBackdrop(dialog) {
    dialog.addEventListener("click", (event) => {
      if (event.target.closest("[data-close]")) {
        dialog.close();
        return;
      }
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      const outside = event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom;
      if (outside) dialog.close();
    });
  }

  function setupMenu() {
    const dialog = document.getElementById("site-menu");
    const menu = document.querySelector("[data-open-menu]");
    if (!menu || typeof dialog?.showModal !== "function") return;
    menu.setAttribute("aria-haspopup", "dialog");
    menu.setAttribute("aria-expanded", "false");
    menu.setAttribute("aria-controls", dialog.id);
    closeOnBackdrop(dialog);

    menu.addEventListener("click", (event) => {
      if (!isSimpleClick(event)) return;
      event.preventDefault();
      menu.setAttribute("aria-expanded", "true");
      dialog.showModal();
    });
    dialog.addEventListener("close", () => menu.setAttribute("aria-expanded", "false"));
    dialog.querySelector("nav").addEventListener("click", (event) => {
      const link = event.target.closest("a[href^='#']");
      if (!link || !isSimpleClick(event)) return;
      const target = document.getElementById(link.hash.slice(1));
      dialog.close();
      if (!target) return;
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    });
  }

  function setupPlayer() {
    const dialog = document.getElementById("music-player");
    if (location.protocol === "file:" || typeof dialog?.showModal !== "function") return;
    const container = dialog.querySelector("[data-player-frame]");
    const title = dialog.querySelector("#player-title");
    const external = dialog.querySelector("[data-player-link]");
    document.querySelectorAll("a[data-player]").forEach((link) => link.setAttribute("aria-haspopup", "dialog"));
    closeOnBackdrop(dialog);
    dialog.addEventListener("close", () => container.replaceChildren());

    document.addEventListener("click", (event) => {
      const link = event.target.closest("a[data-player]");
      if (!link || event.defaultPrevented || !isSimpleClick(event) || dialog.open) return;

      const service = link.dataset.player;
      const source = new URL(link.href);
      const labels = { spotify: "Spotify", apple: "Apple Music", youtube: "YouTube" };
      const id = service === "youtube" ? source.searchParams.get("v") : source.pathname.split("/").at(-1);
      if (!id || !/^[a-zA-Z\d_-]{5,30}$/.test(id)) return;

      const frame = document.createElement("iframe");
      frame.dataset.service = service;
      frame.title = link.dataset.song + " on " + labels[service];
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.allow = "encrypted-media; fullscreen; picture-in-picture";
      frame.allowFullscreen = true;

      if (service === "spotify") {
        frame.src = "https://open.spotify.com/embed/album/" + id + "?theme=0";
        frame.height = "152";
      } else if (service === "apple") {
        frame.src = "https://embed.music.apple.com" + source.pathname;
        if (source.pathname.includes("-single/")) frame.classList.add("single-player");
        frame.height = source.pathname.includes("-single/") ? "185" : "396";
      } else if (service === "youtube") {
        frame.src = "https://www.youtube-nocookie.com/embed/" + id + "?playsinline=1&autoplay=1";
        frame.allow += "; autoplay";
      } else {
        return;
      }

      event.preventDefault();
      title.textContent = link.dataset.song;
      external.href = link.href;
      external.textContent = "Open in " + labels[service];
      container.replaceChildren(frame);
      dialog.showModal();
    });
  }

  function setupCarousels() {
    document.querySelectorAll("[data-carousel]").forEach((carousel) => {
      const rail = carousel.querySelector(".rail");
      const previous = carousel.querySelector("[data-prev]");
      const next = carousel.querySelector("[data-next]");
      let gesture;
      let suppressClickUntil = 0;

      function updateButtons() {
        previous.setAttribute("aria-disabled", String(rail.scrollLeft < 3));
        next.setAttribute("aria-disabled", String(rail.scrollLeft >= rail.scrollWidth - rail.clientWidth - 3));
      }

      function step(direction) {
        const [first, second] = rail.children;
        const stride = second ? second.offsetLeft - first.offsetLeft : rail.clientWidth;
        rail.scrollBy({ left: direction * stride, behavior: motionBehavior() });
      }

      function endGesture(event) {
        if (!gesture || gesture.id !== event.pointerId) return;
        if (gesture.dragging) {
          suppressClickUntil = Date.now() + 350;
          const start = rail.firstElementChild.offsetLeft;
          const closest = [...rail.children].reduce((best, child) => {
            const offset = child.offsetLeft - start;
            return Math.abs(offset - rail.scrollLeft) < Math.abs(best - rail.scrollLeft) ? offset : best;
          }, 0);
          rail.classList.remove("is-dragging");
          rail.scrollTo({ left: closest, behavior: motionBehavior() });
        }
        gesture = undefined;
      }

      previous.addEventListener("click", () => {
        if (previous.getAttribute("aria-disabled") !== "true") step(-1);
      });
      next.addEventListener("click", () => {
        if (next.getAttribute("aria-disabled") !== "true") step(1);
      });
      rail.addEventListener("scroll", updateButtons, { passive: true });
      window.addEventListener("resize", updateButtons, { passive: true });
      rail.addEventListener("dragstart", (event) => event.preventDefault());
      rail.addEventListener("pointerdown", (event) => {
        if (event.pointerType !== "mouse" || event.button !== 0 || rail.scrollWidth <= rail.clientWidth) return;
        gesture = { id: event.pointerId, x: event.clientX, from: rail.scrollLeft, dragging: false };
      });
      rail.addEventListener("pointermove", (event) => {
        if (!gesture || gesture.id !== event.pointerId) return;
        const distance = event.clientX - gesture.x;
        if (!gesture.dragging && Math.abs(distance) < 8) return;
        if (!gesture.dragging) {
          gesture.dragging = true;
          rail.setPointerCapture(event.pointerId);
          rail.classList.add("is-dragging");
        }
        rail.scrollLeft = gesture.from - distance;
      });
      rail.addEventListener("pointerup", endGesture);
      rail.addEventListener("pointercancel", endGesture);
      rail.addEventListener("lostpointercapture", endGesture);
      rail.addEventListener("pointerleave", (event) => {
        if (gesture && !gesture.dragging) endGesture(event);
      });
      rail.addEventListener("click", (event) => {
        if (event.detail > 0 && Date.now() < suppressClickUntil) event.preventDefault();
      }, true);

      enhance(carousel);
      updateButtons();
    });
  }

  function setupReleaseDeck() {
    const deck = document.querySelector("[data-deck]");
    if (!deck) return;
    const releases = [...deck.querySelectorAll("[data-release]")];
    const covers = deck.querySelector("[data-covers]");
    const wheel = deck.querySelector("[data-wheel]");
    const heading = deck.querySelector("[data-deck-title]");
    const credit = deck.querySelector("[data-deck-credit]");
    const link = deck.querySelector("[data-deck-link]");
    const total = releases.length;
    let current = 0;
    let pendingDrag;
    let angle = 0;
    let suppressClickUntil = 0;

    const wrap = (index) => ((index % total) + total) % total;
    function arrange(travel = 0, extraRotation = 0) {
      releases.forEach((release, index) => {
        const offset = wrap(index - current + Math.floor(total / 2)) - Math.floor(total / 2);
        const shift = offset - travel;
        release.style.setProperty("--shift", shift);
        release.style.setProperty("--distance", Math.abs(offset));
        release.dataset.current = String(offset === 0);
        const coverLink = release.querySelector("a");
        coverLink.tabIndex = offset === 0 ? 0 : -1;
        if (offset === 0) release.removeAttribute("aria-hidden");
        else release.setAttribute("aria-hidden", "true");
      });
      deck.style.setProperty("--wheel-angle", (angle + extraRotation) + "deg");
    }

    function select(index, direction) {
      const focusedCover = covers.contains(document.activeElement);
      current = wrap(index);
      angle += (direction || 0) * 36;
      const release = releases[current];
      const releaseLink = release.querySelector("a");
      if (focusedCover) {
        release.removeAttribute("aria-hidden");
        releaseLink.focus({ preventScroll: true });
      }
      arrange();
      heading.textContent = release.dataset.title;
      credit.textContent = release.dataset.credit;
      link.href = releaseLink.href;
      link.dataset.song = releaseLink.dataset.song;
      link.dataset.player = releaseLink.dataset.player;
    }

    deck.querySelector("[data-deck-prev]").addEventListener("click", () => select(current - 1, -1));
    deck.querySelector("[data-deck-next]").addEventListener("click", () => select(current + 1, 1));
    covers.addEventListener("click", (event) => {
      if (event.detail > 0 && Date.now() < suppressClickUntil) {
        event.preventDefault();
        return;
      }
      const cover = event.target.closest("[data-release]");
      if (!cover || cover.dataset.current === "true" || !isSimpleClick(event)) return;
      event.preventDefault();
      event.stopPropagation();
      const index = releases.indexOf(cover);
      const direction = wrap(index - current) <= Math.floor(total / 2) ? 1 : -1;
      select(index, direction);
      cover.querySelector("a").focus({ preventScroll: true });
    });

    wheel.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const direction = event.key === "ArrowRight" ? 1 : -1;
      select(current + direction, direction);
    });

    wheel.addEventListener("click", (event) => {
      if (event.detail > 0 && Date.now() < suppressClickUntil) return;
      select(current + 1, 1);
    });

    function startDrag(event) {
      if (!event.isPrimary || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      pendingDrag = { id: event.pointerId, x: event.clientX, travel: 0 };
      if (event.currentTarget !== wheel) return;
      const wheelBounds = wheel.getBoundingClientRect();
      const centerX = wheelBounds.left + wheelBounds.width / 2;
      const centerY = wheelBounds.top + wheelBounds.height / 2;
      const x = event.clientX - centerX;
      const y = event.clientY - centerY;
      if (Math.hypot(x, y) < wheelBounds.width * .2) return;
      pendingDrag.spin = { centerX, centerY, previous: Math.atan2(y, x), angle: 0 };
    }

    function drag(event) {
      if (!pendingDrag || event.pointerId !== pendingDrag.id) return;
      const spin = pendingDrag.spin;
      let distance = pendingDrag.x - event.clientX;
      if (spin) {
        const bearing = Math.atan2(event.clientY - spin.centerY, event.clientX - spin.centerX);
        const difference = bearing - spin.previous;
        spin.angle += Math.atan2(Math.sin(difference), Math.cos(difference)) * 180 / Math.PI;
        spin.previous = bearing;
        distance = spin.angle * 107 / 54;
      }
      if (!deck.classList.contains("is-dragging")) {
        if (Math.abs(distance) < 6) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        deck.classList.add("is-dragging");
      }
      pendingDrag.travel = distance;
      arrange(clamp(distance / 107, -.92, .92), spin ? spin.angle : -distance * .56);
    }

    function finishDrag(event) {
      if (!pendingDrag || event.pointerId !== pendingDrag.id) return;
      const travel = pendingDrag.travel;
      pendingDrag = undefined;
      deck.classList.remove("is-dragging");
      if (Math.abs(travel) > 6) suppressClickUntil = Date.now() + 300;
      if (event.type === "pointerup" && Math.abs(travel) > 24) {
        const direction = Math.sign(travel);
        select(current + direction, direction);
      } else {
        arrange();
      }
    }
    for (const surface of [wheel, covers]) {
      surface.addEventListener("dragstart", (event) => event.preventDefault());
      surface.addEventListener("pointerdown", startDrag);
      surface.addEventListener("pointermove", drag);
      surface.addEventListener("pointerup", finishDrag);
      surface.addEventListener("pointercancel", finishDrag);
      surface.addEventListener("lostpointercapture", finishDrag);
      surface.addEventListener("pointerleave", (event) => {
        if (pendingDrag && !deck.classList.contains("is-dragging")) finishDrag(event);
      });
    }
    arrange();
    deck.classList.add("is-enhanced");
    enhance(deck);
  }

  function setupPortraitViewer() {
    const dialog = document.getElementById("portrait-viewer");
    if (typeof dialog?.showModal !== "function") return;
    const photos = [...document.querySelectorAll("[data-gallery]")];
    const image = dialog.querySelector("[data-lightbox-img]");
    const heading = dialog.querySelector("#lightbox-title");
    const count = dialog.querySelector("[data-lightbox-count]");
    let current = 0;
    let swipeStart;
    dialog.addEventListener("close", () => { swipeStart = undefined; });

    function select(index) {
      current = (index + photos.length) % photos.length;
      const photo = photos[current];
      heading.textContent = photo.dataset.caption;
      image.alt = photo.querySelector("img").alt;
      image.src = photo.href;
      count.textContent = (current + 1) + " / " + photos.length;
    }
    photos.forEach((photo, index) => {
      photo.addEventListener("click", (event) => {
        if (!isSimpleClick(event) || event.defaultPrevented) return;
        event.preventDefault();
        select(index);
        dialog.showModal();
      });
    });
    dialog.querySelector("[data-lightbox-prev]").addEventListener("click", () => select(current - 1));
    dialog.querySelector("[data-lightbox-next]").addEventListener("click", () => select(current + 1));
    dialog.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      select(current + (event.key === "ArrowRight" ? 1 : -1));
    });
    image.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.pointerType !== "touch") return;
      swipeStart = [event.clientX, event.clientY];
    });
    image.addEventListener("pointercancel", () => { swipeStart = undefined; });
    image.addEventListener("pointerup", (event) => {
      if (!swipeStart) return;
      const [startX, startY] = swipeStart;
      swipeStart = undefined;
      const x = event.clientX - startX;
      const y = event.clientY - startY;
      if (Math.abs(x) < 45 || Math.abs(x) < Math.abs(y) * 1.35) return;
      select(current + (x < 0 ? 1 : -1));
    });
    closeOnBackdrop(dialog);
  }

  setupMenu();
  setupPlayer();
  setupCarousels();
  setupReleaseDeck();
  setupPortraitViewer();

  const initialHash = location.hash;
  const initialSection = document.getElementById(initialHash.slice(1));
  if (initialSection) {
    requestAnimationFrame(() => {
      // Enhancing the release deck changes the offsets of the sections below it.
      if (location.hash === initialHash) initialSection.scrollIntoView({ behavior: "instant" });
    });
  }
})();
