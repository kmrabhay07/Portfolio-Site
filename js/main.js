/* Abhay Kumar — Portfolio interactions (fluid edition) */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* Theme toggle (saved per visitor) */
  const root = document.documentElement;
  const themeBtn = $("#theme-toggle");
  const syncThemeIcon = () => {
    const dark = root.getAttribute("data-theme") === "dark";
    themeBtn.querySelector("i").className = dark ? "fa-solid fa-sun" : "fa-solid fa-moon";
    themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  };
  const setTheme = (next) => {
    root.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
    syncThemeIcon();
    readColors();
    fluid?.recolor();
    draw(performance.now());
  };
  themeBtn.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    if (!moving || !document.startViewTransition) return setTheme(next);
    const b = themeBtn.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(() => setTheme(next)).ready.then(() => {
      root.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 900, easing: "cubic-bezier(.65, 0, .25, 1)", pseudoElement: "::view-transition-new(root)" }
      );
    });
  });
  syncThemeIcon();

  /* Fluid background: only simulated while the hero, contact or footer edge is on screen */
  let moving = !reduce && localStorage.getItem("motion") !== "off";
  const DYES = {
    dark: { cap: 0.72, gain: 0.8, colors: [[0.86, 0.27, 0.12], [0.03, 0.48, 0.46], [0.08, 0.27, 0.62], [0.78, 0.46, 0.08]] },
    light: { cap: 0.8, gain: 1, colors: [[1, 0.5, 0.34], [0.33, 0.83, 0.78], [0.45, 0.72, 0.98], [1, 0.79, 0.36]] },
  };
  const fluid = window.createFluid($("#fluid"), { palette: () => DYES[root.getAttribute("data-theme")], still: reduce });
  if (!fluid) root.classList.add("no-fluid");
  const openWater = new Set();
  const syncFluid = () => { if (fluid) moving && openWater.size && !document.hidden ? fluid.play() : fluid.pause(); };
  const waterIO = new IntersectionObserver((es) => {
    es.forEach((e) => openWater[e.isIntersecting ? "add" : "delete"](e.target));
    syncFluid();
  });
  [$("#home"), $("#contact")].forEach((s) => waterIO.observe(s));
  document.addEventListener("visibilitychange", syncFluid);

  let colors;
  const readColors = () => {
    const cs = getComputedStyle(root);
    colors = Object.fromEntries(["ink", "muted", "line", "surface", "accent", "aqua", "sun", "sky"].map((k) => [k, cs.getPropertyValue("--" + k).trim()]));
  };
  readColors();

  /* Everything below is drawn from one loop, and only while visible */
  const visible = new Set();
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    visible[e.isIntersecting ? "add" : "delete"](e.target);
    if (e.isIntersecting && !moving) draw(performance.now());
  }), { rootMargin: "60px" });

  /* Liquid section edges, choppier the faster you scroll */
  const SVG = "http://www.w3.org/2000/svg";
  $$("[data-wave]").forEach((sec, n) => sec.dataset.wave.split(" ").forEach((side) => {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "wave " + side);
    svg.setAttribute("viewBox", "0 0 1000 100");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    const path = svg.appendChild(document.createElementNS(SVG, "path"));
    svg.paint = (t) => {
      let d = "M0 100";
      for (let x = 0; x <= 1000; x += 20) {
        const k = x / 1000;
        const y = 50 + (34 + chop * 0.4) * Math.sin(k * 5.2 + t * 0.55 + n * 1.7) * Math.cos(k * 2.1 - t * 0.3 + n) + (6 + chop * 0.6) * Math.sin(k * 13 - t * 1.4 + n);
        d += "L" + x + " " + Math.max(1, Math.min(99, y)).toFixed(1);
      }
      path.setAttribute("d", d + "L1000 100Z");
    };
    sec.append(svg);
    seen.observe(svg);
  }));

  /* Project drawings */
  $$("[data-scene]").forEach((cv) => {
    const g = cv.getContext("2d"), scene = window.projectScenes[cv.dataset.scene];
    cv.paint = (t) => {
      const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(devicePixelRatio, 2);
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      scene(g, w, h, t, colors);
    };
    seen.observe(cv);
  });

  /* Name: letters swell and thin like a wave, and bulge under the cursor */
  const name = $(".name"), chars = $$(".ch");
  const mouse = { x: -9999, y: -9999 };
  addEventListener("pointermove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  const swell = chars.map(() => 0);
  name.paint = (t) => {
    const boxes = chars.map((c) => c.getBoundingClientRect());
    chars.forEach((c, i) => {
      const b = boxes[i], near = Math.max(0, 1 - Math.hypot(mouse.x - b.left - b.width / 2, mouse.y - b.top - b.height / 2) / 260);
      swell[i] += (near - swell[i]) * 0.1;
      const s = Math.sin(t * 1.1 - i * (Math.PI * 2) / 5);
      c.style.fontVariationSettings = `"wght" ${Math.round(690 + s * 170 + swell[i] * 40)}, "wdth" ${(94 + s * 20 + swell[i] * 22).toFixed(1)}`;
    });
  };
  seen.observe(name);

  /* Experience pipeline: fills as you read down it */
  const flow = $(".flow"), pipe = $(".pipe"), items = $$(".exp-list li");
  const [wall, liquid, drops] = $$("path", pipe);
  const nodes = items.map(() => pipe.appendChild(document.createElementNS(SVG, "circle")));
  let stops = [], length = 1, level = 0;
  const layPipe = () => {
    const w = pipe.clientWidth, pad = w > 60 ? 20 : 11;
    const pts = items.map((li, i) => [i % 2 ? w - pad : pad, li.offsetTop + 16]);
    let d = "M" + pts[0];
    stops = [0];
    for (let i = 1; i < pts.length; i++) {
      const [x1, y1] = pts[i - 1], [x2, y2] = pts[i], m = (y1 + y2) / 2;
      d += `C${x1} ${m} ${x2} ${m} ${x2} ${y2}`;
      wall.setAttribute("d", d);
      stops.push(wall.getTotalLength());
    }
    [liquid, drops].forEach((p) => p.setAttribute("d", d));
    length = stops[stops.length - 1];
    nodes.forEach((c, i) => { c.setAttribute("cx", pts[i][0]); c.setAttribute("cy", pts[i][1]); });
    draw(performance.now());
  };
  flow.paint = (t) => {
    const read = innerHeight * 0.62 - flow.getBoundingClientRect().top;
    let i = 0;
    while (i < items.length - 1 && items[i + 1].offsetTop + 16 < read) i++;
    const a = items[i].offsetTop + 16, b = items[i + 1] ? items[i + 1].offsetTop + 16 : a + 1;
    const goal = read < a ? 0 : i === items.length - 1 ? length : stops[i] + (stops[i + 1] - stops[i]) * ((read - a) / (b - a));
    level = moving ? level + (goal - level) * 0.09 : goal;
    liquid.style.strokeDasharray = `${level} ${length + 50}`;
    const phase = (t * 38) % 47;
    drops.style.strokeDasharray = `0 ${phase} ${"0.1 46.9 ".repeat(Math.max(0, Math.floor((level - phase) / 47)))}0 ${length + 50}`;
    nodes.forEach((c, k) => c.classList.toggle("on", read >= items[0].offsetTop && level >= stops[k] - 4));
  };
  seen.observe(flow);

  let chop = 0, lastY = scrollY;
  function draw(now) {
    const v = Math.min(Math.abs(scrollY - lastY), 60);
    lastY = scrollY;
    chop = moving ? chop + (v - chop) * 0.08 : 0;
    visible.forEach((el) => el.paint(now / 1000));
  }
  let raf = 0;
  const loop = (now) => { draw(now); raf = requestAnimationFrame(loop); };
  new ResizeObserver(layPipe).observe(flow);
  document.fonts.ready.then(layPipe);
  addEventListener("scroll", () => { if (!moving) draw(performance.now()); }, { passive: true });

  /* Pause / resume all motion */
  const motionBtn = $("#motion-toggle");
  const syncMotion = () => {
    cancelAnimationFrame(raf);
    if (moving) raf = requestAnimationFrame(loop);
    root.classList.toggle("still", !moving);
    const label = moving ? "Pause motion" : "Play motion";
    motionBtn.querySelector("i").className = "fa-solid " + (moving ? "fa-pause" : "fa-play");
    motionBtn.setAttribute("aria-label", label);
    motionBtn.title = label;
    syncFluid();
  };
  motionBtn.hidden = reduce;
  motionBtn.addEventListener("click", () => {
    moving = !moving;
    localStorage.setItem("motion", moving ? "on" : "off");
    syncMotion();
  });
  syncMotion();

  /* Button liquid starts where the pointer enters */
  $$(".btn").forEach((b) => b.addEventListener("pointerenter", (e) => {
    const r = b.getBoundingClientRect();
    b.style.setProperty("--x", e.clientX - r.left + "px");
    b.style.setProperty("--y", e.clientY - r.top + "px");
  }));

  /* Typing effect */
  const words = [
    "Spring Boot Microservices",
    "Kafka Event Streaming Pipelines",
    "Scalable Distributed Architectures",
    "Azure Cloud & AKS Solutions",
    "High-Performance REST APIs",
  ];
  const typed = $("#typing-text");
  if (reduce) {
    typed.textContent = words[0];
  } else {
    let w = 0, i = 0, del = false;
    const tick = () => {
      if (!moving && i > 0) return setTimeout(tick, 400);
      const word = words[w];
      i += del ? -1 : 1;
      typed.textContent = word.slice(0, i);
      let wait = del ? 35 : 65;
      if (!del && i === word.length) { del = true; wait = 1800; }
      else if (del && i === 0) { del = false; w = (w + 1) % words.length; wait = 350; }
      setTimeout(tick, wait);
    };
    setTimeout(tick, 600);
  }

  /* Nav: scrolled state, scroll-to-top, scrollspy */
  const nav = $("#navbar");
  const toTop = $("#scrollTopBtn");
  const onScroll = () => {
    const y = scrollY;
    nav.classList.toggle("scrolled", y > 30);
    toTop.classList.toggle("show", y > 500);
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  toTop.addEventListener("click", () => scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }));

  const links = $$(".nav-link");
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  $$("main section[id]").forEach((s) => spy.observe(s));

  /* Mobile menu */
  const toggle = $("#nav-toggle");
  const menu = $("#nav-menu");
  const setMenu = (open) => {
    menu.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    toggle.querySelector("i").className = open ? "fa-solid fa-xmark" : "fa-solid fa-bars-staggered";
  };
  toggle.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
  links.forEach((a) => a.addEventListener("click", () => setMenu(false)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
  document.addEventListener("click", (e) => { if (!nav.contains(e.target)) setMenu(false); });

  /* Reveal on scroll */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  $$(".reveal").forEach((el) => {
    io.observe(el);
  });

  /* Stat counters */
  const counter = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      counter.unobserve(e.target);
      const el = e.target, end = +el.dataset.count;
      if (reduce) return;
      const t0 = performance.now(), d = 1400;
      const step = (t) => {
        const p = Math.min(1, (t - t0) / d);
        el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      };
      el.textContent = "0";
      requestAnimationFrame(step);
    });
  }, { threshold: 0.6 });
  $$("[data-count]").forEach((el) => counter.observe(el));

  /* Stat digits fill up with liquid */
  const fill = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add("full")), { threshold: 0.6 });
  $$(".stat").forEach((el) => fill.observe(el));

  /* Contact form: opens the visitor's mail app with the message filled in */
  $("#contact-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = (id) => $("#" + id).value.trim();
    const name = v("name"), email = v("email"), subject = v("subject"), message = v("message");
    const toast = $("#form-toast");
    toast.textContent = `Thank you, ${name}! Opening your email app with your message…`;
    const body = `Hi Abhay,\n\n${message}\n\nFrom: ${name} (${email})`;
    setTimeout(() => {
      location.href = `mailto:ak24nov2002@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    }, 600);
  });

  $("#year").textContent = new Date().getFullYear();
})();
