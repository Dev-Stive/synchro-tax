/**
 * Logique commune du dashboard :
 *   - Navigation multi-pages (liens relatifs)
 *   - Time range selector (persisté en localStorage)
 *   - Mock data cohérentes avec les vues Observe NestJS
 *   - Formatage des nombres/dates
 *   - Gestion du thème clair/sombre
 */

const App = (() => {
  const TIME_RANGES = [
    { key: '15m', label: '15 min', ms: 15 * 60 * 1000 },
    { key: '1h', label: '1 h', ms: 60 * 60 * 1000 },
    { key: '6h', label: '6 h', ms: 6 * 60 * 60 * 1000 },
    { key: '24h', label: '24 h', ms: 24 * 60 * 60 * 1000 },
    { key: '7d', label: '7 j', ms: 7 * 24 * 60 * 60 * 1000 },
  ];

  let currentRange = localStorage.getItem('guc:range') || '1h';

  function init() {
    // Thème
    if (localStorage.getItem('guc:theme') === 'dark') {
      document.documentElement.classList.add('dark');
    }

    // Time range selector
    document.querySelectorAll('[data-range]').forEach((btn) => {
      if (btn.dataset.range === currentRange) btn.classList.add('active');
      btn.addEventListener('click', () => {
        currentRange = btn.dataset.range;
        localStorage.setItem('guc:range', currentRange);
        document
          .querySelectorAll('[data-range]')
          .forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        document.dispatchEvent(
          new CustomEvent('guc:range-change', { detail: currentRange }),
        );
      });
    });

    // Sidebar toggle (mobile)
    const sidebar = document.querySelector('.sidebar');
    const toggle = document.getElementById('sidebar-toggle');
    if (toggle && sidebar) {
      toggle.addEventListener('click', () => sidebar.classList.toggle('open'));
    }

    // Theme toggle
    document.getElementById('theme-toggle')?.addEventListener('click', () => {
      const isDark = document.documentElement.classList.toggle('dark');
      localStorage.setItem('guc:theme', isDark ? 'dark' : 'light');
      document.dispatchEvent(new CustomEvent('guc:theme-change'));
    });
  }

  function formatNumber(n, decimals = 0) {
    if (n === null || n === undefined) return '—';
    return new Intl.NumberFormat('fr-FR', {
      maximumFractionDigits: decimals,
    }).format(n);
  }

  function formatPercent(n) {
    if (n === null || n === undefined) return '—';
    return `${n >= 0 ? '+' : ''}${n.toFixed(1)} %`;
  }

  function formatDuration(ms) {
    if (ms < 1000) return `${Math.round(ms)} ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(2)} s`;
    return `${(ms / 60000).toFixed(1)} min`;
  }

  function formatDate(iso) {
    return new Date(iso).toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }

  // ── Mock data (à remplacer par de vrais fetch plus tard) ──────────────
  function mockTimeSeries(points = 24, base = 100, variance = 30) {
    const labels = [];
    const now = Date.now();
    const step = (60 * 60 * 1000) / points;
    for (let i = points - 1; i >= 0; i--) {
      labels.push(
        new Date(now - i * step).toLocaleTimeString('fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      );
    }
    const values = Array.from({ length: points }, () =>
      Math.max(0, base + (Math.random() - 0.5) * variance),
    );
    return { labels, values };
  }

  function mockRequests() {
    return [
      {
        route: 'GET /v1/organizations/:id/invoices',
        method: 'GET',
        count: 12480,
        p50: 42,
        p95: 128,
        errors: 23,
        errorRate: 0.18,
      },
      {
        route: 'POST /v1/organizations/:id/invoices',
        method: 'POST',
        count: 3120,
        p50: 88,
        p95: 245,
        errors: 41,
        errorRate: 1.31,
      },
      {
        route: 'GET /v1/organizations/:id/accounting-entries',
        method: 'GET',
        count: 9840,
        p50: 35,
        p95: 95,
        errors: 12,
        errorRate: 0.12,
      },
      {
        route: 'GET /v1/me',
        method: 'GET',
        count: 24560,
        p50: 8,
        p95: 18,
        errors: 3,
        errorRate: 0.01,
      },
      {
        route: 'POST /v1/auth/login',
        method: 'POST',
        count: 4210,
        p50: 120,
        p95: 320,
        errors: 87,
        errorRate: 2.07,
      },
      {
        route: 'GET /v1/tax/organization-obligations',
        method: 'GET',
        count: 6780,
        p50: 55,
        p95: 160,
        errors: 19,
        errorRate: 0.28,
      },
    ];
  }

  function mockServices() {
    return [
      { class: 'InvoiceService', method: 'issue', own: 45, total: 120 },
      { class: 'InvoiceService', method: 'create', own: 32, total: 88 },
      { class: 'TaxEngineService', method: 'calculate', own: 78, total: 210 },
      { class: 'AccountingService', method: 'validate', own: 18, total: 55 },
      { class: 'OrganizationService', method: 'verify', own: 12, total: 35 },
      { class: 'PaymentService', method: 'initiate', own: 22, total: 60 },
    ];
  }

  function mockErrors() {
    return [
      {
        defect: 'PrismaClientKnownRequestError',
        message: 'Unique constraint failed on the fields: (`email`)',
        count: 187,
        firstSeen: '2026-10-20T08:14:00Z',
        lastSeen: '2026-10-24T07:32:00Z',
        route: 'POST /v1/auth/register',
      },
      {
        defect: 'TaxRuleNotFoundError',
        message: 'No tax rule set matches the organization regime',
        count: 52,
        firstSeen: '2026-10-22T14:02:00Z',
        lastSeen: '2026-10-24T06:11:00Z',
        route: 'POST /v1/tax/calculate',
      },
      {
        defect: 'StripeCardError',
        message: 'Your card was declined',
        count: 34,
        firstSeen: '2026-10-23T09:45:00Z',
        lastSeen: '2026-10-24T05:50:00Z',
        route: 'POST /v1/payments/initiate',
      },
      {
        defect: 'ValidationError',
        message: 'amount must be a positive number',
        count: 21,
        firstSeen: '2026-10-24T03:12:00Z',
        lastSeen: '2026-10-24T07:02:00Z',
        route: 'POST /v1/accounting/entries',
      },
    ];
  }

  function mockJobs() {
    return [
      {
        queue: 'invoice-reminders',
        job: 'sendReminder',
        processed: 1240,
        failed: 12,
        wait: 45,
        p95: 210,
      },
      {
        queue: 'tax-engine',
        job: 'recalculateObligations',
        processed: 320,
        failed: 4,
        wait: 120,
        p95: 890,
      },
      {
        queue: 'payment-reconciler',
        job: 'reconcilePending',
        processed: 890,
        failed: 8,
        wait: 30,
        p95: 150,
      },
      {
        queue: 'webhook-delivery',
        job: 'deliver',
        processed: 5620,
        failed: 34,
        wait: 15,
        p95: 80,
      },
    ];
  }

  function mockTraces() {
    return {
      'trace-a1b2c3d4': [
        {
          span: 'HTTP GET /v1/organizations/:id/invoices',
          service: 'api',
          start: 0,
          duration: 128,
          status: 'ok',
        },
        {
          span: 'SessionGuard.canActivate',
          service: 'api',
          start: 2,
          duration: 8,
          status: 'ok',
        },
        {
          span: 'OrganizationGuard.canActivate',
          service: 'api',
          start: 10,
          duration: 15,
          status: 'ok',
        },
        {
          span: 'InvoiceService.list',
          service: 'api',
          start: 25,
          duration: 45,
          status: 'ok',
        },
        {
          span: 'SELECT invoices WHERE org_id = $1',
          service: 'pg',
          start: 30,
          duration: 38,
          status: 'ok',
          external: true,
        },
        {
          span: 'PermissionsGuard.canActivate',
          service: 'api',
          start: 70,
          duration: 22,
          status: 'ok',
        },
        {
          span: 'TenantContextRunner.run',
          service: 'api',
          start: 92,
          duration: 34,
          status: 'ok',
        },
      ],
      'trace-e5f6g7h8': [
        {
          span: 'HTTP POST /v1/payments/initiate',
          service: 'api',
          start: 0,
          duration: 245,
          status: 'error',
        },
        {
          span: 'SessionGuard.canActivate',
          service: 'api',
          start: 2,
          duration: 9,
          status: 'ok',
        },
        {
          span: 'PaymentService.initiate',
          service: 'api',
          start: 11,
          duration: 180,
          status: 'error',
        },
        {
          span: 'POST api.stripe.com/v1/payment_intents',
          service: 'http',
          start: 25,
          duration: 165,
          status: 'error',
          external: true,
        },
        {
          span: 'ErrorHandler.handle',
          service: 'api',
          start: 191,
          duration: 54,
          status: 'error',
        },
      ],
    };
  }

  function mockRuntime() {
    const cpu = mockTimeSeries(24, 45, 25);
    const memory = mockTimeSeries(24, 512, 120);
    const eventLoop = mockTimeSeries(24, 4, 3);
    const heap = mockTimeSeries(24, 180, 40);
    return { cpu, memory, eventLoop, heap };
  }

  return {
    init,
    formatNumber,
    formatPercent,
    formatDuration,
    formatDate,
    mockRequests,
    mockServices,
    mockErrors,
    mockJobs,
    mockTraces,
    mockRuntime,
    mockTimeSeries,
    currentRange: () => currentRange,
    TIME_RANGES,
  };
})();

document.addEventListener('DOMContentLoaded', App.init);
