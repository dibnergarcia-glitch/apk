/**
 * Gera as imagens-fonte (PNG) a partir de SVGs desenhados no próprio código.
 * Identidade visual: Matsuri To Go — preto, vermelho e creme, com o disco
 * de sol estilizado ao fundo e a comanda de pedidos em primeiro plano.
 * Depois, `npx capacitor-assets generate --android` cria os ícones e splash
 * screens específicos do Android.
 *
 * Uso: npm run assets:source
 */
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assetsDir = path.join(root, 'assets');
const iconsDir = path.join(root, 'www', 'icons');

const mark = `
  <rect x="165" y="144" width="182" height="242" rx="42" fill="#fff4f0" filter="url(#mark-shadow)"/>
  <rect x="206" y="103" width="100" height="68" rx="30" fill="url(#clip)"/>
  <rect x="236" y="121" width="40" height="12" rx="6" fill="#fff4f0" fill-opacity=".55"/>
  <circle cx="207" cy="224" r="16" fill="#d81b2c"/>
  <path d="M200.5 224.5l4.6 4.6 8.6-9" fill="none" stroke="#fff4f0" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="235" y="215" width="76" height="17" rx="8.5" fill="#f0d9d3"/>
  <circle cx="207" cy="278" r="16" fill="#d81b2c"/>
  <path d="M200.5 278.5l4.6 4.6 8.6-9" fill="none" stroke="#fff4f0" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="235" y="269" width="60" height="17" rx="8.5" fill="#f0d9d3"/>
  <circle cx="207" cy="332" r="16" fill="#d81b2c"/>
  <path d="M200.5 332.5l4.6 4.6 8.6-9" fill="none" stroke="#fff4f0" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="235" y="323" width="46" height="17" rx="8.5" fill="#f0d9d3"/>
`;

const commonDefs = `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2a0c0e"/>
      <stop offset=".55" stop-color="#120808"/>
      <stop offset="1" stop-color="#070404"/>
    </linearGradient>
    <radialGradient id="sun" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#ff4a42"/>
      <stop offset=".62" stop-color="#d81b2c"/>
      <stop offset="1" stop-color="#8f0e1b"/>
    </radialGradient>
    <linearGradient id="clip" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e02434"/>
      <stop offset="1" stop-color="#a11220"/>
    </linearGradient>
    <filter id="mark-shadow" x="-30%" y="-30%" width="160%" height="170%">
      <feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#000000" flood-opacity=".5"/>
    </filter>
  </defs>
`;

/* Fundo preto com o sol vermelho (motivo japonês) usado nos ícones */
const sunBackdrop1024 = `
  <circle cx="768" cy="256" r="392" fill="url(#sun)"/>
  <circle cx="768" cy="256" r="472" fill="none" stroke="#ff5d52" stroke-opacity=".28" stroke-width="18"/>
  <circle cx="104" cy="972" r="256" fill="none" stroke="#ff5d52" stroke-opacity=".16" stroke-width="18"/>
`;

/* Ícone legado (quadrado cheio, sem cantos arredondados) */
const iconOnlySvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  ${commonDefs}
  <rect width="1024" height="1024" fill="url(#bg)"/>
  ${sunBackdrop1024}
  <g transform="translate(512 512) scale(1.85) translate(-256 -244.5)">
    ${mark}
  </g>
</svg>`;

/* Camada de fundo do ícone adaptativo */
const iconBackgroundSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  ${commonDefs}
  <rect width="1024" height="1024" fill="url(#bg)"/>
  ${sunBackdrop1024}
</svg>`;

/* Camada da frente do ícone adaptativo (transparente; dentro da zona segura) */
const iconForegroundSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  ${commonDefs}
  <g transform="translate(512 512) scale(1.78) translate(-256 -244.5)">
    ${mark}
  </g>
</svg>`;

function splashSvg({ dark }) {
  // O app agora é sempre preto e vermelho; o splash é o mesmo no claro e no escuro.
  const bg = dark ? '#0a0606' : '#0c0707';
  const glowA = dark ? 'rgba(216,27,44,.38)' : 'rgba(216,27,44,.34)';
  const glowB = dark ? 'rgba(255,93,82,.12)' : 'rgba(255,93,82,.10)';
  const title = '#fff4f0';
  const kicker = '#ff5d52';
  const subtitle = '#b9a09a';

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2732 2732">
  <defs>
    <radialGradient id="glow-a" cx="85%" cy="8%" r="62%">
      <stop offset="0" stop-color="${glowA}"/>
      <stop offset="1" stop-color="${glowA}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow-b" cx="8%" cy="92%" r="55%">
      <stop offset="0" stop-color="${glowB}"/>
      <stop offset="1" stop-color="${glowB}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2a0c0e"/>
      <stop offset=".55" stop-color="#120808"/>
      <stop offset="1" stop-color="#070404"/>
    </linearGradient>
    <radialGradient id="sun" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#ff4a42"/>
      <stop offset=".62" stop-color="#d81b2c"/>
      <stop offset="1" stop-color="#8f0e1b"/>
    </radialGradient>
    <linearGradient id="clip" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e02434"/>
      <stop offset="1" stop-color="#a11220"/>
    </linearGradient>
    <clipPath id="tile-clip">
      <rect x="1116" y="1066" width="500" height="500" rx="118"/>
    </clipPath>
    <filter id="icon-shadow" x="-30%" y="-30%" width="160%" height="170%">
      <feDropShadow dx="0" dy="28" stdDeviation="30" flood-color="#000000" flood-opacity=".6"/>
    </filter>
    <filter id="mark-shadow" x="-30%" y="-30%" width="160%" height="170%">
      <feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#000000" flood-opacity=".5"/>
    </filter>
  </defs>

  <rect width="2732" height="2732" fill="${bg}"/>
  <rect width="2732" height="2732" fill="url(#glow-a)"/>
  <rect width="2732" height="2732" fill="url(#glow-b)"/>

  <g filter="url(#icon-shadow)">
    <rect x="1116" y="1066" width="500" height="500" rx="118" fill="url(#bg)"/>
  </g>
  <g clip-path="url(#tile-clip)">
    <circle cx="1494" cy="1192" r="196" fill="url(#sun)"/>
    <circle cx="1494" cy="1192" r="238" fill="none" stroke="#ff5d52" stroke-opacity=".3" stroke-width="9"/>
    <g transform="translate(1366 1316) scale(0.88) translate(-256 -244.5)">
      ${mark}
    </g>
  </g>
  <rect x="1116" y="1066" width="500" height="500" rx="118" fill="none" stroke="#ff5d52" stroke-opacity=".22" stroke-width="4"/>

  <text x="1366" y="1730" text-anchor="middle" fill="${title}" font-family="Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif" font-size="86" font-weight="800" letter-spacing="-2">Metas de Pedidos</text>
  <text x="1366" y="1822" text-anchor="middle" fill="${kicker}" font-family="Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif" font-size="38" font-weight="700" letter-spacing="7">MATSURI TO GO</text>
  <text x="1366" y="1910" text-anchor="middle" fill="${subtitle}" font-family="Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif" font-size="36" font-weight="500">Metas semanais e mensais, sempre com você.</text>
</svg>`;
}

/* Ícone com cantos arredondados para PWA e aba do navegador */
const pwaIconSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  ${commonDefs}
  <rect width="512" height="512" rx="120" fill="url(#bg)"/>
  <circle cx="384" cy="128" r="196" fill="url(#sun)"/>
  <circle cx="384" cy="128" r="236" fill="none" stroke="#ff5d52" stroke-opacity=".28" stroke-width="10"/>
  <circle cx="52" cy="486" r="128" fill="none" stroke="#ff5d52" stroke-opacity=".16" stroke-width="10"/>
  <g filter="url(#mark-shadow)">
    ${mark}
  </g>
</svg>`;

/* Ícone maskable para PWA (sangra até a borda; símbolo na zona segura) */
const maskableSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  ${commonDefs}
  <rect width="512" height="512" fill="url(#bg)"/>
  <circle cx="392" cy="120" r="200" fill="url(#sun)"/>
  <circle cx="392" cy="120" r="240" fill="none" stroke="#ff5d52" stroke-opacity=".28" stroke-width="10"/>
  <circle cx="48" cy="480" r="128" fill="none" stroke="#ff5d52" stroke-opacity=".16" stroke-width="10"/>
  <g transform="translate(256 256) scale(0.94) translate(-256 -244.5)">
    ${mark}
  </g>
</svg>`;

async function render(svg, outputPath, size) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(outputPath);
  console.log('Gerado:', path.relative(root, outputPath));
}

async function main() {
  await mkdir(assetsDir, { recursive: true });
  await mkdir(iconsDir, { recursive: true });

  await render(iconOnlySvg, path.join(assetsDir, 'icon-only.png'), 1024);
  await render(iconBackgroundSvg, path.join(assetsDir, 'icon-background.png'), 1024);
  await render(iconForegroundSvg, path.join(assetsDir, 'icon-foreground.png'), 1024);
  await render(splashSvg({ dark: false }), path.join(assetsDir, 'splash.png'), 2732);
  await render(splashSvg({ dark: true }), path.join(assetsDir, 'splash-dark.png'), 2732);

  await render(pwaIconSvg, path.join(iconsDir, 'icon-192.png'), 192);
  await render(pwaIconSvg, path.join(iconsDir, 'icon-512.png'), 512);
  await render(maskableSvg, path.join(iconsDir, 'maskable-512.png'), 512);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
