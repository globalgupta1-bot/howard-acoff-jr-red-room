(() => {
  const passage = document.querySelector("[data-redroom-passage]");
  if (!passage) return;

  const stage = passage.querySelector(".redroom-passage__stage");
  const frames = [...passage.querySelectorAll(".redroom-passage__frames i")];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (value) => Math.min(1, Math.max(0, value));
  const ease = (value) => {
    const progress = clamp(value);
    return progress * progress * (3 - 2 * progress);
  };

  let scheduled;
  let previousProgress;
  let previousArrival;

  function paint() {
    scheduled = undefined;
    if (reducedMotion.matches) return;

    const bounds = passage.getBoundingClientRect();
    const height = stage.offsetHeight;
    if (!height) return;

    const progress = clamp(-bounds.top / Math.max(1, bounds.height - height));
    const arrival = ease((height - bounds.top) / (height * .86));
    if (progress === previousProgress && arrival === previousArrival) return;
    previousProgress = progress;
    previousArrival = arrival;

    const advance = ease(progress);
    const gate = ease((progress - .24) / .76);
    const exit = 1 - ease((progress - .65) / .33);
    const visibility = arrival * exit;

    stage.style.setProperty("--redroom-rays", visibility * .65);
    stage.style.setProperty("--redroom-photo-scale", .48 + advance * .85);
    stage.style.setProperty("--redroom-photo-opacity", visibility * .85);
    stage.style.setProperty("--redroom-gate-opacity", ease((progress - .32) / .34));
    stage.style.setProperty("--redroom-gate-x", .17 + gate * 1.18);
    stage.style.setProperty("--redroom-gate-y", .18 + gate * 1.15);

    frames.forEach((frame, index) => {
      const depth = .13 + index * .118 + progress * .71;
      const scale = .15 / Math.max(.09, 1 - depth);
      const fade = 1 - ease((depth - .79) / .22);
      frame.style.setProperty("--redroom-frame-scale", scale);
      frame.style.setProperty("--redroom-frame-opacity", visibility * fade * (.3 + index * .09));
    });
  }

  function requestPaint() {
    if (scheduled === undefined && !reducedMotion.matches) {
      scheduled = requestAnimationFrame(paint);
    }
  }

  function syncMotionPreference() {
    previousProgress = undefined;
    previousArrival = undefined;
    requestPaint();
  }

  for (const eventName of ["scroll", "resize", "pageshow"]) {
    window.addEventListener(eventName, requestPaint, { passive: true });
  }
  reducedMotion.addEventListener("change", syncMotionPreference);
  syncMotionPreference();
})();
