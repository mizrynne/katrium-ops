/**
 * Resolves a CSS custom property (e.g. '--cta') from :root / .dark
 * into a concrete rgb(...) or rgba(...) string for ECharts SVG rendering.
 */
export function resolveTokenRgb(tokenName: string, alpha = 1): string {
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(tokenName)
    .trim();
  if (!raw) return alpha < 1 ? `rgba(0, 0, 0, ${alpha})` : 'rgb(0, 0, 0)';
  return cssColorToRgb(raw, alpha);
}

/**
 * Resolves a Tailwind background utility class (including dark: variants and oklch literals)
 * into a concrete rgb(...) string by probing computed style in the active document theme.
 */
export function resolveTailwindBgColor(bgClass: string, alpha = 1): string {
  const probe = document.createElement('span');
  probe.className = bgClass;
  probe.style.position = 'fixed';
  probe.style.width = '0';
  probe.style.height = '0';
  probe.style.visibility = 'hidden';
  probe.style.pointerEvents = 'none';
  document.body.appendChild(probe);

  let computed: string;
  try {
    computed = getComputedStyle(probe).backgroundColor;
  } finally {
    probe.remove();
  }

  if (!computed || computed === 'transparent' || computed === 'rgba(0, 0, 0, 0)') {
    return resolveTokenRgb('--text-secondary', alpha);
  }
  return cssColorToRgb(computed, alpha);
}

function cssColorToRgb(raw: string, alpha = 1): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d');
  if (!ctx) return raw;
  ctx.fillStyle = raw;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return alpha < 1 ? `rgba(${r}, ${g}, ${b}, ${alpha})` : `rgb(${r}, ${g}, ${b})`;
}
