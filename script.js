(function () {
  const html = document.documentElement;

  const btnTheme = document.getElementById("btnTheme");
  const btnPdf = document.getElementById("btnPdf");
  const btnPrint = document.getElementById("btnPrint");

  const doc = document.getElementById("doc");
  const toast = document.getElementById("toast");

  const toc = document.getElementById("toc");
  const tocSearch = document.getElementById("tocSearch");

  const progressBar = document.getElementById("progressBar");
  const fabTop = document.getElementById("fabTop");

  // ---------- Helpers ----------
  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 2200);
  }

  function getTheme() {
    return html.getAttribute("data-theme") || "dark";
  }

  function setTheme(theme, persist = true) {
    html.setAttribute("data-theme", theme);

    // Button label
    const isDark = theme === "dark";
    if (btnTheme) {
      btnTheme.setAttribute("aria-pressed", String(isDark));
      btnTheme.textContent = isDark ? "🌙 داكن" : "☀️ فاتح";
      btnTheme.title = isDark ? "الوضع الداكن (اضغط للتبديل)" : "الوضع الفاتح (اضغط للتبديل)";
    }

    if (persist) localStorage.setItem("zatca_doc_theme", theme);
  }

  // ---------- Theme init ----------
  const saved = localStorage.getItem("zatca_doc_theme");
  if (saved === "light" || saved === "dark") {
    setTheme(saved, false);
  } else {
    // Follow system preference (nice UX)
    const prefersLight = window.matchMedia?.("(prefers-color-scheme: light)")?.matches;
    setTheme(prefersLight ? "light" : "dark", false);
  }

  btnTheme?.addEventListener("click", () => {
    setTheme(getTheme() === "dark" ? "light" : "dark");
    showToast(getTheme() === "dark" ? "تم تفعيل الوضع الداكن" : "تم تفعيل الوضع الفاتح");
  });

  // ---------- Quick jump buttons ----------
  document.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-jump");
      const el = document.querySelector(target);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  // ---------- Build TOC from sections with data-title ----------
  const sections = Array.from(document.querySelectorAll("section[id][data-title]"));

  function buildTOC() {
    if (!toc) return;
    toc.innerHTML = "";

    sections.forEach((sec) => {
      const a = document.createElement("a");
      a.href = `#${sec.id}`;
      a.dataset.target = sec.id;

      const dot = document.createElement("span");
      dot.className = "dot";
      dot.setAttribute("aria-hidden", "true");

      const label = document.createElement("span");
      label.textContent = sec.getAttribute("data-title") || sec.id;

      a.appendChild(dot);
      a.appendChild(label);

      a.addEventListener("click", (e) => {
        e.preventDefault();
        document.getElementById(sec.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
      });

      toc.appendChild(a);
    });
  }

  buildTOC();

  // ---------- TOC Search ----------
  function filterTOC(query) {
    const q = (query || "").trim().toLowerCase();
    toc.querySelectorAll("a").forEach((a) => {
      const text = a.textContent.toLowerCase();
      a.style.display = text.includes(q) ? "flex" : "none";
    });
  }

  tocSearch?.addEventListener("input", (e) => filterTOC(e.target.value));

  // Keyboard: "/" focuses search, "t" toggles theme, "g" scroll top
  window.addEventListener("keydown", (e) => {
    if (e.key === "/" && tocSearch) {
      e.preventDefault();
      tocSearch.focus();
    }
    if ((e.key === "t" || e.key === "T") && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // avoid toggling while typing in input
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag !== "input" && tag !== "textarea") {
        setTheme(getTheme() === "dark" ? "light" : "dark");
      }
    }
    if ((e.key === "g" || e.key === "G") && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag !== "input" && tag !== "textarea") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  });

  // ---------- Active section highlight + progress ----------
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const id = en.target.id;
        toc?.querySelectorAll("a").forEach((a) => a.classList.toggle("active", a.dataset.target === id));
      });
    },
    { rootMargin: "-30% 0px -60% 0px", threshold: [0.01, 0.1] }
  );
  sections.forEach((s) => io.observe(s));

  function updateProgress() {
    if (!progressBar) return;
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const p = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
    progressBar.style.width = `${p}%`;

    // FAB
    if (fabTop) {
      if (scrollTop > 600) fabTop.classList.add("show");
      else fabTop.classList.remove("show");
    }
  }
  window.addEventListener("scroll", updateProgress, { passive: true });
  updateProgress();

  fabTop?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  // ---------- Print ----------
  btnPrint?.addEventListener("click", () => window.print());

  // ---------- PDF Download ----------
  btnPdf?.addEventListener("click", async () => {
    try {
      btnPdf.disabled = true;
      const oldText = btnPdf.textContent;
      btnPdf.textContent = "⏳ جاري تجهيز الـ PDF...";
      showToast("جاري تجهيز الملف...");

      if (!window.html2canvas || !window.jspdf?.jsPDF) {
        throw new Error("PDF libraries not loaded. Check CDN access.");
      }

      // Temporarily force light theme for cleaner PDF (optional UX)
      const themeBefore = getTheme();
      setTheme("light", false);

      await new Promise((r) => setTimeout(r, 80)); // allow repaint

      const canvas = await window.html2canvas(doc, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
        windowWidth: document.documentElement.scrollWidth
      });

      const imgData = canvas.toDataURL("image/png");
      const { jsPDF } = window.jspdf;

      const pdf = new jsPDF("p", "mm", "a4");
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      const imgProps = pdf.getImageProperties(imgData);
      const imgWidth = pageWidth;
      const imgHeight = (imgProps.height * imgWidth) / imgProps.width;

      if (imgHeight <= pageHeight) {
        pdf.addImage(imgData, "PNG", 0, 0, imgWidth, imgHeight, undefined, "FAST");
      } else {
        let remaining = imgHeight;
        let y = 0;
        while (remaining > 0) {
          pdf.addImage(imgData, "PNG", 0, y, imgWidth, imgHeight, undefined, "FAST");
          remaining -= pageHeight;
          y -= pageHeight;
          if (remaining > 0) pdf.addPage();
        }
      }

      pdf.save("ZATCA-POS-Client-Guide.pdf");
      showToast("تم تحميل الـ PDF ✅");

      // Restore theme
      setTheme(themeBefore, false);

      btnPdf.textContent = oldText;
    } catch (err) {
      console.error(err);
      showToast("حصلت مشكلة. استخدم زر الطباعة كبديل.");
      alert(
        "تعذر إنشاء PDF تلقائياً.\n" +
        "جرّب زر (طباعة) ثم Save as PDF.\n\n" +
        "تفاصيل: " + (err?.message || err)
      );
    } finally {
      btnPdf.disabled = false;
      btnPdf.textContent = "⬇️ تحميل PDF";
    }
  });
})();