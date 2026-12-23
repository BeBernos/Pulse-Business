#!/usr/bin/env bash
# Vídeo de exercício (gerado pelo Rafael em outra IA) → public/videos/<slug>.mp4: sem áudio, 960 px, H.264 (~200 KB por 8 s),
# e a miniatura <slug>.jpg (quadro com os músculos mais acesos, recorte do meio).
# Uso: scripts/video.sh entrada.mp4 "Nome Exato do Exercício"   — depois acrescente o nome em VIDEO_NAMES (src/lib/videos.ts).
set -euo pipefail
slug=$(printf '%s' "$2" | tr 'A-Z' 'a-z' | sed -E 's/[^a-z0-9]+/-/g; s/^-|-$//g')
out="$(dirname "$0")/../public/videos/$slug"
ffmpeg -v error -y -i "$1" -an -vf "scale=960:-2" -c:v libx264 -preset veryslow -crf 27 -pix_fmt yuv420p -profile:v high -movflags +faststart "$out.mp4"
# quadro mais "aceso": maior soma de vermelho acima do verde/azul, a cada 0,25 s
t=$(ffmpeg -v error -i "$out.mp4" -vf "fps=4,scale=32:18" -f rawvideo -pix_fmt rgb24 - | python3 -c '
import sys
d = sys.stdin.buffer.read(); n = 32 * 18 * 3
s = [sum(max(0, f[i] - (f[i + 1] + f[i + 2]) // 2) for i in range(0, n, 3)) for f in (d[k:k + n] for k in range(0, len(d) - n + 1, n))]
print(s.index(max(s)) / 4)')
ffmpeg -v error -y -ss "$t" -i "$out.mp4" -frames:v 1 -vf "crop=ih*1.2:ih,scale=192:160" -q:v 5 "$out.jpg"
echo "$out.mp4 $(du -k "$out.mp4" | cut -f1) KB · miniatura em ${t}s $(du -k "$out.jpg" | cut -f1) KB"
