/* ============================================================
   DeepScan AI — Main JavaScript
   Handles upload, analysis, results, history, theme, particles
   ============================================================ */

(() => {
  "use strict";

  // ─── CONFIG ─────────────────────────────────────────
  const API_BASE = ""; // same-origin when served by FastAPI
  const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

  // ─── DOM REFS ───────────────────────────────────────
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const dropZone = $("#drop-zone");
  const fileInput = $("#file-input");
  const previewContainer = $("#file-preview-container");
  const previewMedia = $("#preview-media");
  const previewFilename = $("#preview-filename");
  const previewFilesize = $("#preview-filesize");
  const previewFileIcon = $("#preview-file-icon");
  const removeFileBtn = $("#remove-file-btn");
  const analyzeBtn = $("#analyze-btn");

  const uploadSection = $("#upload-section");
  const loadingSection = $("#loading-section");
  const resultsSection = $("#results-section");
  const historySection = $("#history-section");

  const progressBar = $("#progress-bar");
  const progressText = $("#progress-text");
  const loadingStatus = $("#loading-status");

  const themeToggle = $("#theme-toggle");
  const newScanBtn = $("#new-scan-btn");

  // ─── STATE ──────────────────────────────────────────
  let selectedFile = null;
  let analysisHistory = JSON.parse(localStorage.getItem("ds_history") || "[]");

  // ─── UTILS ──────────────────────────────────────────
  function formatBytes(bytes) {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  }

  function getFileCategory(file) {
    if (file.type.startsWith("image/")) return "image";
    if (file.type.startsWith("video/")) return "video";
    if (file.type.startsWith("audio/")) return "audio";
    return "unknown";
  }

  function getFileEmoji(category) {
    return { image: "🖼️", video: "🎬", audio: "🎵", unknown: "📄" }[category] || "📄";
  }

  // ─── THEME ──────────────────────────────────────────
  function initTheme() {
    const saved = localStorage.getItem("ds_theme") || "dark";
    document.documentElement.setAttribute("data-theme", saved);
  }

  themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("ds_theme", next);
  });

  initTheme();

  // ─── COUNTER ANIMATION ─────────────────────────────
  function animateCounters() {
    $$(".stat-value[data-count]").forEach((el) => {
      const target = parseFloat(el.dataset.count);
      const isFloat = target % 1 !== 0;
      const duration = 2000;
      const start = performance.now();

      function tick(now) {
        const elapsed = now - start;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = eased * target;
        el.textContent = isFloat ? current.toFixed(1) : Math.floor(current);
        if (progress < 1) requestAnimationFrame(tick);
      }

      requestAnimationFrame(tick);
    });
  }

  // Run counters when hero is in view
  const heroObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          animateCounters();
          heroObserver.disconnect();
        }
      });
    },
    { threshold: 0.3 }
  );
  heroObserver.observe($("#hero-section"));

  // ─── PARTICLES ──────────────────────────────────────
  function initParticles() {
    const canvas = $("#particles-canvas");
    const ctx = canvas.getContext("2d");
    let particles = [];
    const COUNT = 60;

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener("resize", resize);

    for (let i = 0; i < COUNT; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 1.5 + 0.5,
        dx: (Math.random() - 0.5) * 0.4,
        dy: (Math.random() - 0.5) * 0.4,
        opacity: Math.random() * 0.5 + 0.1,
      });
    }

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const isDark = document.documentElement.getAttribute("data-theme") === "dark";
      const color = isDark ? "140, 140, 255" : "99, 102, 241";

      particles.forEach((p, i) => {
        p.x += p.dx;
        p.y += p.dy;
        if (p.x < 0 || p.x > canvas.width) p.dx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.dy *= -1;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${color}, ${p.opacity})`;
        ctx.fill();

        // Draw connections
        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dist = Math.hypot(p.x - p2.x, p.y - p2.y);
          if (dist < 120) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = `rgba(${color}, ${0.06 * (1 - dist / 120)})`;
            ctx.stroke();
          }
        }
      });

      requestAnimationFrame(draw);
    }
    draw();
  }
  initParticles();

  // ─── FILE UPLOAD / DRAG & DROP ──────────────────────
  dropZone.addEventListener("click", (e) => {
    if (e.target.closest("#browse-btn") || e.target === fileInput) return;
    fileInput.click();
  });

  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("drag-over");
  });

  dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("drag-over");
  });

  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("drag-over");
    if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
  });

  fileInput.addEventListener("change", () => {
    if (fileInput.files.length) handleFile(fileInput.files[0]);
  });

  function handleFile(file) {
    const category = getFileCategory(file);
    if (category === "unknown") {
      alert("Unsupported file type. Please upload an image, video, or audio file.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      alert("File too large. Maximum size is 50 MB.");
      return;
    }

    selectedFile = file;

    // Update preview info
    previewFilename.textContent = file.name;
    previewFilesize.textContent = formatBytes(file.size);
    previewFileIcon.textContent = getFileEmoji(category);

    // Build media preview
    previewMedia.innerHTML = "";
    const url = URL.createObjectURL(file);

    if (category === "image") {
      const img = document.createElement("img");
      img.src = url;
      img.alt = "Uploaded image preview";
      previewMedia.appendChild(img);
    } else if (category === "video") {
      const vid = document.createElement("video");
      vid.src = url;
      vid.controls = true;
      vid.muted = true;
      vid.preload = "metadata";
      previewMedia.appendChild(vid);
    } else if (category === "audio") {
      const aud = document.createElement("audio");
      aud.src = url;
      aud.controls = true;
      aud.preload = "metadata";
      previewMedia.appendChild(aud);
    }

    // Show preview, hide drop zone
    dropZone.style.display = "none";
    previewContainer.style.display = "block";
  }

  removeFileBtn.addEventListener("click", resetUpload);

  function resetUpload() {
    selectedFile = null;
    fileInput.value = "";
    previewMedia.innerHTML = "";
    dropZone.style.display = "block";
    previewContainer.style.display = "none";
  }

  // ─── ANALYZE ────────────────────────────────────────
  analyzeBtn.addEventListener("click", startAnalysis);

  async function startAnalysis() {
    if (!selectedFile) return;

    // Switch to loading view
    uploadSection.style.display = "none";
    resultsSection.style.display = "none";
    loadingSection.style.display = "block";
    loadingSection.scrollIntoView({ behavior: "smooth", block: "center" });

    // Animate progress
    const statusMessages = [
      "Initializing neural network…",
      "Preprocessing media input…",
      "Running facial landmark detection…",
      "Analyzing temporal consistency…",
      "Computing spectral features…",
      "Cross-referencing manipulation signatures…",
      "Generating confidence scores…",
      "Compiling final report…",
    ];

    let progress = 0;
    const progressInterval = setInterval(() => {
      progress += Math.random() * 12;
      if (progress > 92) progress = 92;
      progressBar.style.width = progress + "%";
      progressText.textContent = Math.round(progress) + "%";

      const msgIndex = Math.min(
        Math.floor((progress / 100) * statusMessages.length),
        statusMessages.length - 1
      );
      loadingStatus.textContent = statusMessages[msgIndex];
    }, 400);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch(`${API_BASE}/analyze`, {
        method: "POST",
        body: formData,
      });

      clearInterval(progressInterval);

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.detail || `Server error (${response.status})`);
      }

      // Finish progress
      progressBar.style.width = "100%";
      progressText.textContent = "100%";
      loadingStatus.textContent = "Analysis complete!";

      await new Promise((r) => setTimeout(r, 600));

      const data = await response.json();
      showResults(data);
    } catch (err) {
      clearInterval(progressInterval);
      alert("Analysis failed: " + err.message);
      loadingSection.style.display = "none";
      uploadSection.style.display = "block";
    }
  }

  // ─── RESULTS ────────────────────────────────────────
  function showResults(data) {
    loadingSection.style.display = "none";
    resultsSection.style.display = "block";
    resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });

    const isFake = data.result === "Fake";
    const verdictCard = $("#verdict-card");
    verdictCard.classList.remove("is-fake", "is-real");
    verdictCard.classList.add(isFake ? "is-fake" : "is-real");

    // Badge
    $("#verdict-badge").textContent = data.result.toUpperCase();

    // Confidence ring
    const ring = $("#confidence-ring");
    const circumference = 2 * Math.PI * 52;
    ring.style.strokeDasharray = circumference;
    // Start from full offset at render, then animate
    ring.style.strokeDashoffset = circumference;
    requestAnimationFrame(() => {
      ring.style.strokeDashoffset = circumference * (1 - data.confidence / 100);
    });

    // Confidence number counter
    const confEl = $("#confidence-value");
    animateNumber(confEl, 0, data.confidence, 1500);

    // Meta
    $("#detection-type").textContent = data.type;
    $("#model-version").textContent = data.model_version;

    // Region bars
    const regionBars = $("#region-bars");
    regionBars.innerHTML = "";
    (data.region_scores || []).forEach((r) => {
      const row = document.createElement("div");
      row.className = "region-row";

      const scorePct = Math.round(r.score * 100);
      const barClass = scorePct > 70 ? "danger" : scorePct > 45 ? "warning" : "safe";

      row.innerHTML = `
        <span class="region-name">${r.name}</span>
        <div class="region-bar-track">
          <div class="region-bar-fill ${barClass}" style="width: 0%"></div>
        </div>
        <span class="region-score">${scorePct}%</span>
      `;
      regionBars.appendChild(row);

      // Animate bar
      requestAnimationFrame(() => {
        setTimeout(() => {
          row.querySelector(".region-bar-fill").style.width = scorePct + "%";
        }, 200);
      });
    });

    // Explanations
    const expList = $("#explanation-list");
    expList.innerHTML = "";
    (data.explanations || []).forEach((text) => {
      const li = document.createElement("li");
      li.className = "explanation-item";
      li.innerHTML = `<span class="explanation-icon">⚠️</span><span>${text}</span>`;
      expList.appendChild(li);
    });

    // Face detection
    const faceInfo = $("#face-detection-info");
    if (data.face_detection) {
      faceInfo.style.display = "flex";
      $("#faces-count").textContent = `${data.face_detection.faces_detected} (${data.face_detection.method})`;
    } else {
      faceInfo.style.display = "none";
    }

    // Result file preview
    const rfp = $("#result-file-preview");
    rfp.innerHTML = "";
    const cat = data.file_type;
    if (cat === "image") {
      rfp.innerHTML = `<img src="${data.file_url}" alt="Analyzed file" />`;
    } else if (cat === "video") {
      rfp.innerHTML = `<video src="${data.file_url}" controls muted></video>`;
    } else {
      rfp.innerHTML = `<div style="padding:24px;text-align:center;font-size:2.5rem;">${getFileEmoji(cat)}</div>`;
    }

    // File meta
    $("#result-filename").textContent = data.filename;
    $("#result-filetype").textContent = data.type;
    $("#result-scanid").textContent = data.id;
    $("#result-timestamp").textContent = new Date(data.timestamp).toLocaleString();

    // Save to history
    addToHistory(data);
  }

  function animateNumber(el, from, to, duration) {
    const start = performance.now();
    const isFloat = to % 1 !== 0;
    function tick(now) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = from + (to - from) * eased;
      el.textContent = isFloat ? current.toFixed(1) : Math.round(current);
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // ─── HISTORY ────────────────────────────────────────
  function addToHistory(data) {
    const entry = {
      id: data.id,
      filename: data.filename,
      result: data.result,
      confidence: data.confidence,
      type: data.type,
      file_type: data.file_type,
      file_url: data.file_url,
      timestamp: data.timestamp,
    };

    analysisHistory.unshift(entry);
    if (analysisHistory.length > 20) analysisHistory.pop();
    localStorage.setItem("ds_history", JSON.stringify(analysisHistory));
    renderHistory();
  }

  function renderHistory() {
    if (analysisHistory.length === 0) {
      historySection.style.display = "none";
      return;
    }

    historySection.style.display = "block";
    const list = $("#history-list");
    list.innerHTML = "";

    analysisHistory.forEach((entry, i) => {
      const item = document.createElement("div");
      item.className = "history-item";
      item.style.animationDelay = `${i * 0.05}s`;

      const isFake = entry.result === "Fake";
      const emoji = getFileEmoji(entry.file_type);

      let thumbContent = `<span>${emoji}</span>`;
      if (entry.file_type === "image" && entry.file_url) {
        thumbContent = `<img src="${entry.file_url}" alt="thumb" />`;
      }

      item.innerHTML = `
        <div class="history-thumb">${thumbContent}</div>
        <div class="history-info">
          <p class="history-filename">${entry.filename}</p>
          <p class="history-meta">${entry.type} • ${new Date(entry.timestamp).toLocaleDateString()}</p>
        </div>
        <span class="history-result ${isFake ? "fake" : "real"}">${entry.result.toUpperCase()}</span>
        <span class="history-confidence">${entry.confidence}%</span>
      `;

      list.appendChild(item);
    });
  }

  renderHistory();

  // ─── NEW SCAN ───────────────────────────────────────
  newScanBtn.addEventListener("click", () => {
    resultsSection.style.display = "none";
    uploadSection.style.display = "block";
    resetUpload();
    uploadSection.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  // ─── SMOOTH SCROLL for CTA buttons ─────────────────
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const target = document.querySelector(a.getAttribute("href"));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });
})();
