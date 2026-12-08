import { readFile, writeFile } from 'node:fs/promises';

// The lettering was restored from Vanina's supplied logo reference.
// Keep the original sun asset intact instead of drawing a replacement.
const brands = new URL('../public/brands/', import.meta.url);
const lettering = await readFile(new URL('vanina-lettering.png', brands));
const sun = await readFile(new URL('../public/LOGO-VANI.ico', import.meta.url));

// Embed both assets: SVGs loaded through <img> cannot load external images.
// Coordinates preserve the two-line name, the sun beside Alaniz and the caption.
await writeFile(
  new URL('vanina-alaniz.svg', brands),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="200 110 1470 752.5" width="420" height="215" role="img" aria-labelledby="title">
<title id="title">Vanina Alaniz · Lic. en Nutrición · MP. P4979</title>
<image width="1792" height="896" href="data:image/png;base64,${lettering.toString('base64')}"/>
<image x="1389" y="496" width="248" height="245" href="data:image/x-icon;base64,${sun.toString('base64')}"/>
</svg>`,
);
console.log('Logo composed with the original sun and reference lettering.');
