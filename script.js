/* ═══════════════════════════════════════
   Adaptive Gamma Lab — Gamma Enhancement Studio
   script.js
═══════════════════════════════════════ */

'use strict';

/* ─── State ─── */
let uploadedImage = null;
let gammaChart = null;
let currentGamma = 1.0;
let isEnhanced = false;

/* ─── DOM Refs ─── */
const dropZone       = document.getElementById('dropZone');
const fileInput      = document.getElementById('fileInput');
const browseBtn      = document.getElementById('browseBtn');
const originalImage  = document.getElementById('originalImage');
const outputCanvas   = document.getElementById('outputCanvas');
const gammaSlider    = document.getElementById('gammaSlider');
const gammaDisplay   = document.getElementById('gammaDisplay');
const enhanceBtn     = document.getElementById('enhanceBtn');
const downloadBtn    = document.getElementById('downloadBtn');
const themeToggle    = document.getElementById('themeToggle');
const originalCard   = document.getElementById('originalCard');
const enhancedCard   = document.getElementById('enhancedCard');
const waitingState   = document.getElementById('waitingState');
const imageMeta      = document.getElementById('imageMeta');
const gammaBadgeCard = document.getElementById('gammaBadgeCard');
const imagesRow      = document.getElementById('imagesRow');

/* ── Stats ── */
const statResolution = document.getElementById('statResolution');
const statPixels     = document.getElementById('statPixels');
const statGamma      = document.getElementById('statGamma');
const statTime       = document.getElementById('statTime');
const infoMode       = document.getElementById('infoMode');
const infoEffect     = document.getElementById('infoEffect');
const infoMidtone    = document.getElementById('infoMidtone');

/* ═══════════════════════════════════════
   Particle Background
═══════════════════════════════════════ */
const particleCanvas = document.getElementById('particleCanvas');
const pCtx = particleCanvas.getContext('2d');
let particles = [];

function resizeParticleCanvas() {
  particleCanvas.width = window.innerWidth;
  particleCanvas.height = window.innerHeight;
}

function createParticles() {
  particles = [];
  const count = Math.min(60, Math.floor(window.innerWidth / 20));
  for (let i = 0; i < count; i++) {
    particles.push({
      x: Math.random() * particleCanvas.width,
      y: Math.random() * particleCanvas.height,
      r: Math.random() * 2 + 0.5,
      dx: (Math.random() - 0.5) * 0.4,
      dy: (Math.random() - 0.5) * 0.4,
      opacity: Math.random() * 0.5 + 0.1,
      color: ['#a78bfa','#f472b6','#38bdf8','#818cf8'][Math.floor(Math.random()*4)]
    });
  }
}

function animateParticles() {
  pCtx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
  const isDark = document.documentElement.dataset.theme !== 'light';
  particles.forEach(p => {
    p.x += p.dx;
    p.y += p.dy;
    if (p.x < 0) p.x = particleCanvas.width;
    if (p.x > particleCanvas.width) p.x = 0;
    if (p.y < 0) p.y = particleCanvas.height;
    if (p.y > particleCanvas.height) p.y = 0;
    pCtx.beginPath();
    pCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    pCtx.fillStyle = p.color;
    pCtx.globalAlpha = isDark ? p.opacity : p.opacity * 0.4;
    pCtx.fill();
  });
  pCtx.globalAlpha = 1;
  requestAnimationFrame(animateParticles);
}

resizeParticleCanvas();
createParticles();
animateParticles();
window.addEventListener('resize', () => { resizeParticleCanvas(); createParticles(); });

/* ═══════════════════════════════════════
   Theme Toggle
═══════════════════════════════════════ */
themeToggle.addEventListener('click', () => {
  const html = document.documentElement;
  html.dataset.theme = html.dataset.theme === 'dark' ? 'light' : 'dark';
  if (gammaChart) updateChart(currentGamma);
});

/* ═══════════════════════════════════════
   File Upload
═══════════════════════════════════════ */
browseBtn.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('click', (e) => {
  if (e.target !== browseBtn) fileInput.click();
});

fileInput.addEventListener('change', (e) => {
  if (e.target.files[0]) loadImage(e.target.files[0]);
});

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('dragover');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('dragover');
});

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  const file = e.dataTransfer.files[0];
  if (file && file.type.startsWith('image/')) {
    loadImage(file);
  }
});

function loadImage(file) {
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      uploadedImage = img;

      // Show original
      originalImage.src = ev.target.result;
      originalCard.classList.add('visible');
      enhancedCard.classList.add('visible');
      imagesRow.style.display = 'grid';

      // Meta
      const sizeKB = (file.size / 1024).toFixed(1);
      imageMeta.textContent = `${img.width} × ${img.height} px · ${sizeKB} KB · ${file.name}`;

      // Stats
      statResolution.textContent = `${img.width}×${img.height}`;
      statPixels.textContent = formatNum(img.width * img.height);

      // Reset enhanced
      isEnhanced = false;
      waitingState.classList.remove('hidden');
      outputCanvas.style.display = 'none';
      downloadBtn.disabled = true;
      enhanceBtn.disabled = false;

      // Init chart
      initChart();
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

/* ═══════════════════════════════════════
   Gamma Slider
═══════════════════════════════════════ */
gammaSlider.addEventListener('input', () => {
  currentGamma = parseFloat(gammaSlider.value);
  gammaDisplay.textContent = currentGamma.toFixed(2);
  gammaBadgeCard.textContent = `γ = ${currentGamma.toFixed(2)}`;
  statGamma.textContent = currentGamma.toFixed(2);
  updateChart(currentGamma);
  updateGammaInfo(currentGamma);

  // Update slider fill gradient
  const pct = ((currentGamma - 0.1) / (3.0 - 0.1)) * 100;
  gammaSlider.style.background = `linear-gradient(to right, #7c3aed ${pct}%, rgba(255,255,255,0.1) ${pct}%)`;

  // Update preset active state
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.classList.toggle('active', parseFloat(btn.dataset.gamma) === currentGamma);
  });
});

// Preset buttons
document.querySelectorAll('.preset-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const val = parseFloat(btn.dataset.gamma);
    gammaSlider.value = val;
    gammaSlider.dispatchEvent(new Event('input'));
  });
});

// Initial slider fill
gammaSlider.dispatchEvent(new Event('input'));

function updateGammaInfo(gamma) {
  const mid = Math.round(255 * Math.pow(128 / 255, gamma));
  infoMidtone.textContent = mid;

  if (gamma < 1) {
    infoMode.textContent = 'Bright';
    infoEffect.textContent = 'Highlights+';
  } else if (gamma === 1) {
    infoMode.textContent = 'Linear';
    infoEffect.textContent = 'No change';
  } else if (gamma <= 1.5) {
    infoMode.textContent = 'Natural';
    infoEffect.textContent = 'Warm tone';
  } else if (gamma <= 2.2) {
    infoMode.textContent = 'sRGB';
    infoEffect.textContent = 'Darken mid';
  } else {
    infoMode.textContent = 'Dark';
    infoEffect.textContent = 'Shadows++';
  }
}

/* ═══════════════════════════════════════
   Enhance Button
═══════════════════════════════════════ */
enhanceBtn.addEventListener('click', () => {
  if (!uploadedImage) return;
  applyGammaCorrection(currentGamma);
});

function applyGammaCorrection(gamma) {
  // UI feedback
  enhanceBtn.classList.add('processing');
  enhanceBtn.disabled = true;
  const btnText = enhanceBtn.querySelector('.btn-text span:last-child') || enhanceBtn.querySelector('.btn-text');

  const startTime = performance.now();

  // Use requestAnimationFrame to let UI update first
  requestAnimationFrame(() => {
    setTimeout(() => {
      // Set canvas dimensions to image size
      outputCanvas.width = uploadedImage.width;
      outputCanvas.height = uploadedImage.height;
      const ctx = outputCanvas.getContext('2d');
      ctx.drawImage(uploadedImage, 0, 0);

      // Get pixel data
      const imageData = ctx.getImageData(0, 0, outputCanvas.width, outputCanvas.height);
      const data = imageData.data;

      // Build lookup table (LUT) for performance (0–255)
      const lut = new Uint8Array(256);
      for (let i = 0; i < 256; i++) {
        lut[i] = Math.round(255 * Math.pow(i / 255, gamma));
      }

      // Apply LUT pixel-by-pixel (R, G, B — skip Alpha)
      for (let i = 0; i < data.length; i += 4) {
        data[i]     = lut[data[i]];       // R
        data[i + 1] = lut[data[i + 1]];   // G
        data[i + 2] = lut[data[i + 2]];   // B
        // data[i+3] = alpha, unchanged
      }

      ctx.putImageData(imageData, 0, 0);

      // Process time
      const elapsed = (performance.now() - startTime).toFixed(1);
      statTime.textContent = `${elapsed} ms`;

      // Show canvas, hide waiting
      waitingState.classList.add('hidden');
      outputCanvas.style.display = 'block';
      downloadBtn.disabled = false;
      isEnhanced = true;

      // Flash animation
      enhancedCard.classList.remove('flash');
      void enhancedCard.offsetWidth;
      enhancedCard.classList.add('flash');

      // Restore button
      enhanceBtn.classList.remove('processing');
      enhanceBtn.disabled = false;

      statGamma.textContent = gamma.toFixed(2);
    }, 80);
  });
}

/* ═══════════════════════════════════════
   Download
═══════════════════════════════════════ */
downloadBtn.addEventListener('click', () => {
  if (!isEnhanced) return;
  const link = document.createElement('a');
  link.download = `gamma_${currentGamma.toFixed(2)}_enhanced.png`;
  link.href = outputCanvas.toDataURL('image/png');
  link.click();
});

/* ═══════════════════════════════════════
   Chart.js — Gamma Curve
═══════════════════════════════════════ */
function buildCurveData(gamma) {
  const xs = [], ys = [];
  for (let i = 0; i <= 255; i += 2) {
    xs.push(i);
    ys.push(Math.round(255 * Math.pow(i / 255, gamma)));
  }
  return { xs, ys };
}

function getChartColors() {
  const isDark = document.documentElement.dataset.theme !== 'light';
  return {
    gridColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)',
    tickColor: isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.45)',
    bg: isDark ? 'rgba(15,10,30,0.5)' : 'rgba(255,255,255,0.5)',
  };
}

function initChart() {
  if (gammaChart) {
    gammaChart.destroy();
    gammaChart = null;
  }

  const ctx = document.getElementById('gammaChart').getContext('2d');
  const { xs, ys } = buildCurveData(currentGamma);
  const colors = getChartColors();

  // Gradient fill
  const grad = ctx.createLinearGradient(0, 0, 0, 200);
  grad.addColorStop(0, 'rgba(124,58,237,0.5)');
  grad.addColorStop(0.5, 'rgba(236,72,153,0.25)');
  grad.addColorStop(1, 'rgba(6,182,212,0.05)');

  gammaChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: xs,
      datasets: [
        {
          label: 'Gamma Curve',
          data: ys,
          borderColor: '#a78bfa',
          backgroundColor: grad,
          borderWidth: 2.5,
          pointRadius: 0,
          tension: 0.4,
          fill: true,
        },
        {
          label: 'Linear (γ=1)',
          data: xs.map(x => x),
          borderColor: 'rgba(255,255,255,0.15)',
          borderWidth: 1.5,
          pointRadius: 0,
          borderDash: [4, 4],
          fill: false,
          tension: 0,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 300, easing: 'easeInOutQuart' },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (items) => `Input: ${items[0].label}`,
            label: (item) => `Output: ${item.raw}`,
          },
          backgroundColor: 'rgba(10,5,20,0.9)',
          borderColor: 'rgba(167,139,250,0.4)',
          borderWidth: 1,
          titleColor: '#a78bfa',
          bodyColor: '#e2d9f3',
          padding: 10,
          cornerRadius: 8,
        }
      },
      scales: {
        x: {
          min: 0,
          max: 255,
          title: { display: true, text: 'Input Intensity', color: colors.tickColor, font: { size: 10, family: 'DM Sans' } },
          ticks: {
            color: colors.tickColor,
            maxTicksLimit: 6,
            font: { size: 10 }
          },
          grid: { color: colors.gridColor }
        },
        y: {
          min: 0,
          max: 255,
          title: { display: true, text: 'Output Intensity', color: colors.tickColor, font: { size: 10, family: 'DM Sans' } },
          ticks: {
            color: colors.tickColor,
            maxTicksLimit: 6,
            font: { size: 10 }
          },
          grid: { color: colors.gridColor }
        }
      }
    }
  });
}

function updateChart(gamma) {
  if (!gammaChart) return;
  const { ys } = buildCurveData(gamma);

  // Update curve color based on gamma
  let curveColor;
  if (gamma < 1) curveColor = '#38bdf8';       // bright → cyan
  else if (gamma === 1) curveColor = '#a78bfa'; // linear → violet
  else if (gamma <= 2.2) curveColor = '#f472b6'; // warm → pink
  else curveColor = '#fb923c';                   // dark → orange

  gammaChart.data.datasets[0].data = ys;
  gammaChart.data.datasets[0].borderColor = curveColor;
  gammaChart.update('active');
}

// Init chart on page load (even without image)
window.addEventListener('load', () => {
  initChart();
  updateGammaInfo(currentGamma);
});

/* ═══════════════════════════════════════
   Utilities
═══════════════════════════════════════ */
function formatNum(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K';
  return n.toString();
}