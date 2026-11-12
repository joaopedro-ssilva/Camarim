# Ícone da aba

## O que ships

`src/app/icon.png` (32×32) e `src/app/apple-icon.png` (180×180), pela convenção
de arquivo do App Router — nenhuma configuração de `metadata` necessária.

**Por que PNG e não o SVG.** O SVG funcionava e era servido com o `<link>`
certo, mas o dono do produto não via o ícone na aba. O desenho estava correto
(renderizado no Chrome, confere em `docs/marca/favicon-fonte.svg`), então a causa era
cache de favicon — que é por origem, sobrevive a recarga normal e, em
`localhost`, guarda o globo cinza de antes de existir ícone. PNG de 32px é o que
o navegador de fato pinta na aba e pega em todo contexto.

Quando `icon.png` e `icon.svg` existem juntos, o Next emite **só o PNG**. Por
isso o SVG saiu de `app/`: arquivo que não ships dentro de `app/` é convite a
achar que está ativo.

## Se o ícone não aparecer

Não é build. É cache. Em ordem de esforço:

1. Abra `http://localhost:3000/icon.png` direto numa aba e recarregue o sistema.
2. DevTools aberto, botão direito no recarregar → "Esvaziar cache e recarregar".
3. Últimarecurso: apagar dados do site para `localhost` nas configurações.

## Regerar a partir do SVG

`docs/marca/favicon-fonte.svg` é a fonte do desenho. Para gerar os PNG de novo, abra
o SVG num navegador em 32 e em 180 px e exporte — foi como os atuais saíram
(render no Chrome via CDP, sem dependência de biblioteca de imagem).

## O desenho

Espelho de camarim vazado sobre o acento. **Não** é o mesmo sinal de
`components/layout/marca.tsx`: lá o traço é de 1,6 com seis lâmpadas finas, que
em 16px vira borrão cinza. Aqui a moldura é sólida e há quatro lâmpadas grandes,
para sobreviver ao tamanho real de uma aba.
