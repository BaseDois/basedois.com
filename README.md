# basedois.com

Site institucional da BaseDois. Página estática, sem build, publicada pelo GitHub Pages (branch `main`, raiz) no domínio basedois.com.

## Rodar localmente

```sh
python3 -m http.server 8000
```

Depois abra http://localhost:8000.

## Onde mexer

| Arquivo | O que tem |
|---|---|
| `index.html` | Texto da página, metadados e tags de compartilhamento |
| `assets/css/site.css` | Tokens de cor, tipo, espaço e movimento (topo do arquivo) e o layout |
| `assets/js/site.js` | Campo de bits ao fundo, decodificação do título e botão de animação |
| `assets/marca/` | Logo oficial, copiado do kit da marca. Não edite o SVG |
| `assets/fonts/` | Space Grotesk (subset latin), licença SIL OFL em `OFL.txt` |
| `favicon.ico`, `icon*.png`, `icon.svg`, `apple-touch-icon.png`, `site.webmanifest` | Ícones do kit da marca (`marca/web/`) |
| `og-image.png` | Imagem de compartilhamento (1200 × 630) |
| `CNAME` | Domínio do GitHub Pages |

## Movimento

- A página funciona completa sem JavaScript: o texto está no HTML e as animações são só uma camada por cima.
- Com `prefers-reduced-motion` ativo no sistema, o fundo fica parado e o título não é decodificado.
- O botão "Animação" no rodapé liga e desliga o fundo, e a escolha fica salva no navegador.
