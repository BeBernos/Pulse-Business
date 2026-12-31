# Refazer as imagens do boneco dos músculos

Só é preciso para mudar o corpo (forma, luz, divisão dos músculos). Python 3.13 com `bpy scipy scikit-image pillow`.

1. `git clone --depth 1 https://github.com/Z-Anatomy/The-blend` e abrir o `Z-Anatomy.zip` numa pasta.
2. Numa pasta de trabalho com `r/` criada: `extract.py <pasta do .blend> parts.npz` e `skin.py`.
3. `render.py front|back id 4000 1`, e `shell|body|lit 1000 24` para os dois lados.
4. `pack.py` (gera `assets.json`) e `export.py <repo>/src/assets/body` (imagens, `atlas.json` e `lines.json`).

No Z-Anatomy, "Ascending" e "Descending part of trapezius" têm os nomes trocados (corrigido em `common.py`).
