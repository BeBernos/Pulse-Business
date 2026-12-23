/**
 * Vídeos dos exercícios (gerados pelo Rafael em outra IA, comprimidos por `scripts/video.sh`): `public/videos/<slug>.mp4`.
 * Exercício com vídeo mostra o vídeo no lugar do Desenho/3D; sem vídeo, continua o desenho.
 */
export const VIDEO_NAMES: readonly string[] = ["Wide Grip Lat Pulldown", "Seated Leg Press", "Half Kneeling Hamstring Stretch"];
const HAS = new Set(VIDEO_NAMES);

export const videoSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const videoUrl = (name: string): string | undefined => (HAS.has(name) ? `videos/${videoSlug(name)}.mp4` : undefined);
/** Miniatura parada do vídeo (quadro com os músculos acesos), usada nas listas. */
export const videoThumb = (name: string): string | undefined => (HAS.has(name) ? `videos/${videoSlug(name)}.jpg` : undefined);
/** Cache do service worker (`sw.ts`) e do `keepPlanVideos` (`src/videocache.ts`). */
export const VIDEO_CACHE = "pulse-videos";
/** Miniaturas já vistas (poucos KB cada; ficam para as listas funcionarem sem internet). */
export const THUMB_CACHE = "pulse-thumbs";
