export const COMPILERS = ["pdflatex", "latex", "xelatex", "lualatex"] as const;

export type Compiler = (typeof COMPILERS)[number];

export interface TexLiveImage {
  imageName: string;
  imageDesc: string;
  allowed?: boolean;
}

export function describeImage(images: TexLiveImage[], imageName: string | undefined): string {
  if (!imageName) return "unknown";
  const found = images.find((image) => image.imageName === imageName);
  return found ? `${found.imageDesc} (${imageName})` : imageName;
}

export function matchImage(images: TexLiveImage[], query: string): TexLiveImage {
  const raw = query.trim().toLowerCase();
  const wanted = raw.replace(/^tex\s*live\s+/, "");
  const match =
    images.find((image) => image.imageName.toLowerCase() === raw) ??
    images.find((image) => image.imageDesc.toLowerCase() === wanted) ??
    images.find((image) => image.imageDesc.toLowerCase().split(" ")[0] === wanted);

  const offered = images
    .filter((image) => image.allowed !== false)
    .map((image) => image.imageDesc)
    .join(", ");
  if (!match) throw new Error(`No TeX Live version matches "${query}". Available: ${offered}`);
  if (match.allowed === false) {
    throw new Error(`TeX Live "${match.imageDesc}" is not available on this account. Available: ${offered}`);
  }
  return match;
}
