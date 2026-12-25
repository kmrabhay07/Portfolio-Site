/* Abhay Kumar — Portfolio interactions (2026 redesign) */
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
  themeBtn.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
    syncThemeIcon();
  });
  syncThemeIcon();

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
    const sibs = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
    el.style.transitionDelay = Math.min(sibs.indexOf(el), 5) * 70 + "ms";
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
