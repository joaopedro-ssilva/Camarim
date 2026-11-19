# A marca no sistema

A fonte de tudo é o kit em `docs/marca/kit/` (v1, novembro de 2026, direção "porta
entreaberta"). Leia o `LEIA-ME.md` e o guia (`guia/`) dele antes de mexer na marca.

## Onde cada peça do kit entrou

| peça | onde | origem no kit |
|---|---|---|
| Assinatura horizontal (porta + nome) | `components/layout/marca.tsx` → `Marca` | vetores de `codigo/CamarimLogo.tsx` |
| Ícone (porta no quadrado) | `components/layout/marca.tsx` → `SinalDaMarca` | idem; `pequeno` abaixo de 32px |
| Cores da marca nos dois temas | `--marca-*` em `app/globals.css` | Luz, Coxia, Papel |
| Ícone da aba | `app/favicon.ico` (16+32+48) e `app/icon.png` (32) | `favicon/` |
| Ícone do iPhone | `app/apple-icon.png` (180) | `favicon/apple-touch-icon.png` |
| Ícones de instalação | `public/icone-192.png`, `-512`, `-mascaravel-512`, via `app/manifest.ts` | `favicon/icon-*.png` |
| Imagem de compartilhamento | `app/opengraph-image.png` (1200×630) | `favicon/og-image.png` |

Os arquivos de `app/` e `public/` são **cópias** do kit. Kit novo: copie de novo, com os
mesmos nomes — o App Router gera as tags sozinho, sem configuração em `metadata`.

## O que NÃO entrou

- **A fonte de interface sugerida (Instrument Sans).** O sistema segue com Archivo e Syne,
  do design system (CLAUDE.md seção 8). O kit a traz como sugestão, e trocar a fonte da
  interface é decisão de design à parte — mexe na largura de toda coluna medida.
- **Os tokens e o preset do Tailwind do kit** (`codigo/`). As quatro cores entraram como
  `--marca-*`, só para a marca. A escala do app (`--lima-*`, `--noite-*`) continua a do
  design system: o Luz do kit (`#cbf24a`) e o lima da ação (`#bcf23f`) são quase o mesmo
  verde, e a diferença é proposital — a marca não muda quando a escala do app mudar.

## Regras do kit que o código já cumpre

- **Verde nunca sobre fundo claro.** No tema claro (e nas folhas claras da landing), a
  assinatura fica toda em Coxia e o ícone inverte para quadrado Coxia com porta Luz. Quem
  decide é o `data-tema` mais próximo — nenhuma tela escolhe cor de marca na mão.
- **Abaixo de 32px, a porta "pequena"** (fresta mais aberta): `SinalDaMarca pequeno`. É o
  caso do cabeçalho do celular (28px).
- **Mínimo de 96px de largura** para a assinatura: a menor do sistema tem 153px (24px de
  altura). A prévia do app na landing a reduz a 72%, e fica em 110px.

## O nome é vetor

O "camarim" do logotipo é desenhado, não é texto — então é o único lugar do sistema em que o
nome não sai de `NOME_DO_PRODUTO` (`lib/marca.ts`). `Camarim` continua sendo codinome
(CLAUDE.md seção 1): trocar o nome do produto agora também é trocar os vetores de
`marca.tsx` e os PNG acima.

## Se o ícone não aparecer na aba

É cache de favicon, não build: ele é por origem e sobrevive à recarga normal. Abra
`/icon.png` direto numa aba e recarregue; se não bastar, DevTools aberto → botão direito no
recarregar → "Esvaziar cache e recarregar".
