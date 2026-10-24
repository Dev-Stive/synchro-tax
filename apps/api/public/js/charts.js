/**
 * Wrapper Chart.js — initialise les graphiques avec les tokens oklch.
 * Toutes les fonctions détruisent l'ancien chart avant d'en créer un nouveau
 * (évite les fuites mémoire quand on change de time range).
 */
const Charts = (() => {
  const instances = new Map();

  function destroy(key) {
    if (instances.has(key)) {
      instances.get(key).destroy();
      instances.delete(key);
    }
  }

  function colors() {
    const css = getComputedStyle(document.documentElement);
    const c = (name) => css.getPropertyValue(name).trim();
    return {
      primary: c('--color-primary'),
      success: c('--color-success'),
      warning: c('--color-warning'),
      destructive: c('--color-destructive'),
      info: c('--color-info'),
      muted: c('--color-muted-foreground'),
      border: c('--color-border'),
    };
  }

  function line(key, canvasId, labels, datasets) {
    destroy(key);
    const c = colors();
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;
    const chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: datasets.map((ds) => ({
          ...ds,
          borderColor: ds.color || c.primary,
          backgroundColor: ds.fill
            ? `${ds.color || c.primary}20`
            : 'transparent',
          borderWidth: 1.5,
          pointRadius: 0,
          pointHoverRadius: 3,
          tension: 0.25,
          fill: ds.fill || false,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { intersect: false, mode: 'index' },
        plugins: {
          legend: {
            display: datasets.length > 1,
            labels: { boxWidth: 8, boxHeight: 8, font: { size: 11 } },
          },
          tooltip: { backgroundColor: c.primary, padding: 8, cornerRadius: 0 },
        },
        scales: {
          x: {
            grid: { color: c.border, drawBorder: false },
            ticks: { font: { size: 10 }, maxTicksLimit: 8 },
          },
          y: {
            grid: { color: c.border, drawBorder: false },
            ticks: { font: { size: 10 } },
            beginAtZero: true,
          },
        },
      },
    });
    instances.set(key, chart);
  }

  function bar(key, canvasId, labels, data, options = {}) {
    destroy(key);
    const c = colors();
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;
    const chart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor: options.colors || labels.map(() => c.primary),
            borderRadius: 0,
            borderSkipped: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { cornerRadius: 0 } },
        scales: {
          x: { grid: { display: false }, ticks: { font: { size: 10 } } },
          y: {
            grid: { color: c.border, drawBorder: false },
            ticks: { font: { size: 10 } },
            beginAtZero: true,
          },
        },
      },
    });
    instances.set(key, chart);
  }

  function doughnut(key, canvasId, labels, data, colorsArr) {
    destroy(key);
    const c = colors();
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;
    const chart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor: colorsArr || [
              c.success,
              c.warning,
              c.destructive,
              c.info,
            ],
            borderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
          legend: {
            position: 'right',
            labels: { boxWidth: 8, boxHeight: 8, font: { size: 11 } },
          },
          tooltip: { cornerRadius: 0 },
        },
      },
    });
    instances.set(key, chart);
  }

  return { line, bar, doughnut, destroy };
})();
