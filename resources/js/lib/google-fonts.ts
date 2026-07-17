/**
 * Google Fonts support for the Invoice Builder.
 * Provides a curated list + dynamic CSS loader (no API key required).
 */

export interface GoogleFont {
  family: string;
  category: 'sans-serif' | 'serif' | 'monospace' | 'display' | 'handwriting';
  /** Available weight axes, e.g. [400, 700] */
  weights: number[];
}

export const GOOGLE_FONTS: GoogleFont[] = [
  // Sans-serif
  { family: 'Inter',            category: 'sans-serif', weights: [100,200,300,400,500,600,700,800,900] },
  { family: 'Roboto',           category: 'sans-serif', weights: [100,300,400,500,700,900] },
  { family: 'Open Sans',        category: 'sans-serif', weights: [300,400,500,600,700,800] },
  { family: 'Lato',             category: 'sans-serif', weights: [100,300,400,700,900] },
  { family: 'Montserrat',       category: 'sans-serif', weights: [100,200,300,400,500,600,700,800,900] },
  { family: 'Source Sans 3',    category: 'sans-serif', weights: [200,300,400,500,600,700,800,900] },
  { family: 'Raleway',          category: 'sans-serif', weights: [100,200,300,400,500,600,700,800,900] },
  { family: 'Poppins',          category: 'sans-serif', weights: [100,200,300,400,500,600,700,800,900] },
  { family: 'Nunito',           category: 'sans-serif', weights: [200,300,400,500,600,700,800,900] },
  { family: 'Nunito Sans',      category: 'sans-serif', weights: [200,300,400,500,600,700,800,900] },
  { family: 'Ubuntu',           category: 'sans-serif', weights: [300,400,500,700] },
  { family: 'Work Sans',        category: 'sans-serif', weights: [100,200,300,400,500,600,700,800,900] },
  { family: 'Noto Sans',        category: 'sans-serif', weights: [100,200,300,400,500,600,700,800,900] },
  { family: 'Rubik',            category: 'sans-serif', weights: [300,400,500,600,700,800,900] },
  { family: 'Outfit',           category: 'sans-serif', weights: [100,200,300,400,500,600,700,800,900] },
  { family: 'DM Sans',          category: 'sans-serif', weights: [100,200,300,400,500,600,700,800,900] },
  { family: 'Josefin Sans',     category: 'sans-serif', weights: [100,200,300,400,500,600,700] },
  { family: 'Figtree',          category: 'sans-serif', weights: [300,400,500,600,700,800,900] },
  { family: 'Plus Jakarta Sans',category: 'sans-serif', weights: [200,300,400,500,600,700,800] },
  { family: 'Mulish',           category: 'sans-serif', weights: [200,300,400,500,600,700,800,900] },
  { family: 'Barlow',           category: 'sans-serif', weights: [100,200,300,400,500,600,700,800,900] },
  { family: 'Barlow Condensed', category: 'sans-serif', weights: [100,200,300,400,500,600,700,800,900] },
  { family: 'Manrope',          category: 'sans-serif', weights: [200,300,400,500,600,700,800] },
  { family: 'Jost',             category: 'sans-serif', weights: [100,200,300,400,500,600,700,800,900] },
  { family: 'Karla',            category: 'sans-serif', weights: [200,300,400,500,600,700,800] },
  { family: 'Quicksand',        category: 'sans-serif', weights: [300,400,500,600,700] },
  { family: 'Exo 2',            category: 'sans-serif', weights: [100,200,300,400,500,600,700,800,900] },
  { family: 'Hind',             category: 'sans-serif', weights: [300,400,500,600,700] },
  { family: 'Cabin',            category: 'sans-serif', weights: [400,500,600,700] },
  { family: 'Space Grotesk',    category: 'sans-serif', weights: [300,400,500,600,700] },

  // Serif
  { family: 'Playfair Display', category: 'serif', weights: [400,500,600,700,800,900] },
  { family: 'Merriweather',     category: 'serif', weights: [300,400,700,900] },
  { family: 'Lora',             category: 'serif', weights: [400,500,600,700] },
  { family: 'PT Serif',         category: 'serif', weights: [400,700] },
  { family: 'Cormorant Garamond', category: 'serif', weights: [300,400,500,600,700] },
  { family: 'EB Garamond',      category: 'serif', weights: [400,500,600,700,800] },
  { family: 'Noto Serif',       category: 'serif', weights: [100,200,300,400,500,600,700,800,900] },
  { family: 'Libre Baskerville',category: 'serif', weights: [400,700] },
  { family: 'Crimson Text',     category: 'serif', weights: [400,600,700] },
  { family: 'Belleza',          category: 'serif', weights: [400] },
  { family: 'DM Serif Display', category: 'serif', weights: [400] },
  { family: 'Fraunces',         category: 'serif', weights: [100,200,300,400,500,600,700,800,900] },
  { family: 'Spectral',         category: 'serif', weights: [200,300,400,500,600,700,800] },
  { family: 'Alegreya',         category: 'serif', weights: [400,500,600,700,800,900] },
  { family: 'Tinos',            category: 'serif', weights: [400,700] },

  // Monospace
  { family: 'Roboto Mono',      category: 'monospace', weights: [100,200,300,400,500,600,700] },
  { family: 'Source Code Pro',  category: 'monospace', weights: [200,300,400,500,600,700,800,900] },
  { family: 'JetBrains Mono',   category: 'monospace', weights: [100,200,300,400,500,600,700,800] },
  { family: 'Courier Prime',    category: 'monospace', weights: [400,700] },
  { family: 'Space Mono',       category: 'monospace', weights: [400,700] },
  { family: 'IBM Plex Mono',    category: 'monospace', weights: [100,200,300,400,500,600,700] },
  { family: 'Fira Code',        category: 'monospace', weights: [300,400,500,600,700] },
  { family: 'Inconsolata',      category: 'monospace', weights: [200,300,400,500,600,700,800,900] },
  { family: 'DM Mono',          category: 'monospace', weights: [300,400,500] },

  // Display
  { family: 'Bebas Neue',       category: 'display', weights: [400] },
  { family: 'Oswald',           category: 'display', weights: [200,300,400,500,600,700] },
  { family: 'Passion One',      category: 'display', weights: [400,700,900] },
  { family: 'Righteous',        category: 'display', weights: [400] },
  { family: 'Russo One',        category: 'display', weights: [400] },
  { family: 'Teko',             category: 'display', weights: [300,400,500,600,700] },
  { family: 'Rajdhani',         category: 'display', weights: [300,400,500,600,700] },
  { family: 'Saira',            category: 'display', weights: [100,200,300,400,500,600,700,800,900] },
  { family: 'Anton',            category: 'display', weights: [400] },
  { family: 'Black Han Sans',   category: 'display', weights: [400] },
  { family: 'Lobster',          category: 'display', weights: [400] },
  { family: 'Pacifico',         category: 'display', weights: [400] },
  { family: 'Alfa Slab One',    category: 'display', weights: [400] },
  { family: 'Yeseva One',       category: 'display', weights: [400] },
  { family: 'Fjalla One',       category: 'display', weights: [400] },

  // Handwriting
  { family: 'Dancing Script',   category: 'handwriting', weights: [400,500,600,700] },
  { family: 'Great Vibes',      category: 'handwriting', weights: [400] },
  { family: 'Satisfy',          category: 'handwriting', weights: [400] },
  { family: 'Sacramento',       category: 'handwriting', weights: [400] },
  { family: 'Caveat',           category: 'handwriting', weights: [400,500,600,700] },
  { family: 'Kalam',            category: 'handwriting', weights: [300,400,700] },
  { family: 'Indie Flower',     category: 'handwriting', weights: [400] },
  { family: 'Permanent Marker', category: 'handwriting', weights: [400] },
  { family: 'Shadows Into Light',category: 'handwriting', weights: [400] },
  { family: 'Courgette',        category: 'handwriting', weights: [400] },
  { family: 'Amatic SC',        category: 'handwriting', weights: [400,700] },
];

/** Set of already-loaded font families to avoid duplicate <link> insertions. */
const loadedFonts = new Set<string>();

/**
 * Dynamically loads a Google Font by injecting a <link> element.
 * @param family  Font family name, e.g. "Inter"
 * @param weights Weight list to load (defaults to 300;400;500;600;700)
 */
export function loadGoogleFont(family: string, weights?: number[]): void {
  if (loadedFonts.has(family)) return;
  loadedFonts.add(family);

  const w = weights ?? [300, 400, 500, 600, 700];
  const encodedFamily = family.replace(/ /g, '+');
  // Google Fonts CSS2 API requires each weight prefixed: 0,300;0,400 etc.
  const wParam = w.map(n => `0,${n}`).join(';');
  const url = `https://fonts.googleapis.com/css2?family=${encodedFamily}:ital,wght@${wParam}&display=swap`;

  const link = document.createElement('link');
  link.rel  = 'stylesheet';
  link.href = url;
  document.head.appendChild(link);
}

/**
 * Returns the CSS font-family string for an element style.
 * Always appends a generic fallback.
 */
export function toFontFamilyCSS(family: string, category?: string): string {
  const fallback =
    category === 'monospace' ? 'monospace' :
    category === 'serif'     ? 'serif' :
    'sans-serif';
  return `"${family}", ${fallback}`;
}

/** Lookup a font's metadata from the curated list. */
export function findFont(family: string): GoogleFont | undefined {
  return GOOGLE_FONTS.find(f => f.family === family);
}
