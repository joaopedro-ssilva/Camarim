# Camarim — pacote da marca (v1)

Direção escolhida: **A — Porta entreaberta**.

O logo **não usa fonte**: o "camarim" foi desenhado letra por letra e está entregue como vetor (SVG). Por isso, nenhuma fonte precisa ser instalada para usar o logo. A pasta `fontes-interface` traz apenas uma **sugestão de fonte para as telas do sistema**.

## O que tem em cada pasta

| Pasta | Para que serve |
|---|---|
| `svg/assinatura` | Logo completo (porta + nome). **Horizontal** é a principal; a **vertical** é para espaços quadrados. |
| `svg/logotipo` | Só o nome "camarim", sem a porta. |
| `svg/simbolo` | Só a porta. A versão **pequeno** tem a fresta mais aberta e serve para usos abaixo de 32 px. |
| `svg/icone` | Ícone do app (quadrado verde). `quadrado-lojas` vai sem cantos arredondados, porque App Store e Google Play aplicam o arredondamento. `maskable` é para PWA/Android. |
| `png/` | Os mesmos arquivos em PNG com fundo transparente (1000 e 2000 px de largura), para quem não usa SVG. |
| `favicon/` | Tudo o que vai na pasta pública do site: favicon, ícone do iPhone, ícones PWA, manifest, imagem de compartilhamento (og-image) e o trecho do `<head>`. |
| `codigo/` | Componente React pronto, variáveis CSS, preset do Tailwind e cores em JSON. |
| `fontes-interface/` | Instrument Sans: `web` (woff2, para o sistema) e `desktop` (ttf, para Figma, Photoshop etc.). |
| `guia/` | Guia rápido da marca em PDF e PNG. |

### Sufixo das cores no nome do arquivo
- `_coxia` → logo escuro, para **fundo claro**
- `_papel` → logo claro, para **fundo escuro ou foto**
- `_luz` → logo todo verde, para fundo escuro
- `_fundo-escuro` / `_papel-luz` → versão colorida (porta e pingo do i em verde) para **fundo escuro**

## Como colocar no sistema

### 1. Favicon e ícones
Copie o conteúdo de `favicon/` para a pasta pública do projeto (`/public` no Next.js ou Vite) e cole no `<head>` o conteúdo de `favicon/head-snippet.html`.

### 2. Logo no código (React / Next.js)
Copie `codigo/CamarimLogo.tsx` para o projeto:

```tsx
import { CamarimLogo } from "@/components/CamarimLogo";

<CamarimLogo height={28} />                       // header escuro (padrão)
<CamarimLogo fundo="claro" height={28} />         // header claro
<CamarimLogo variant="simbolo" height={24} />     // menu recolhido
<CamarimLogo variant="icone" height={40} />       // tela de login, splash
<CamarimLogo variant="logotipo" cor="mono" />     // herda a cor do texto
```

Variantes: `horizontal`, `vertical`, `logotipo`, `simbolo`, `icone`. Abaixo de 32 px, o símbolo e o ícone trocam sozinhos para a versão pequena.

### 3. Cores e fonte
- **CSS puro:** importe `codigo/camarim-tokens.css` e use `var(--camarim-luz)` e as demais variáveis. A fonte de interface já vem declarada no arquivo; ajuste o caminho da fonte se mudar a pasta de lugar.
- **Tailwind v3:** em `tailwind.config.js`, adicione `presets: [require("./camarim.tailwind-preset.js")]` e use classes como `bg-camarim-coxia` e `text-camarim-luz`.
- **Tailwind v4:** copie as variáveis de `camarim-tokens.css` para dentro do `@theme`.

## Cores

| Nome | HEX | RGB | Uso |
|---|---|---|---|
| Luz | `#CBF24A` | 203 242 74 | Destaque: símbolo, botão principal, foco |
| Coxia | `#111310` | 17 19 16 | Fundos escuros e texto |
| Papel | `#F2F0E9` | 242 240 233 | Superfícies claras e texto sobre fundo escuro |
| Ensaio | `#E4E1D9` | 228 225 217 | Fundo de página claro |

Texto sobre Luz sempre em Coxia. Para evitar problema de contraste, **nunca** use texto ou logo verde sobre fundo claro.

## Regras rápidas
- **Área de proteção:** deixe livre em volta do logo um espaço de pelo menos metade da altura das letras minúsculas.
- **Tamanho mínimo:** assinatura horizontal com 96 px de largura (20 mm impresso); símbolo abaixo de 32 px, use a versão "pequeno".
- **Não faça:** esticar, girar, trocar as cores, aplicar sombra, contorno ou degradê, nem separar a porta do nome criando outro arranjo.

## Para gráfica
O PDF do guia e os SVGs são vetoriais. As cores estão em RGB (tela). Para impressão, peça à gráfica uma **prova de cor** do verde Luz: esse tom vibrante muda bastante em CMYK, e talvez valha usar uma cor especial (Pantone).

## Licença da fonte de interface
Instrument Sans é distribuída sob a SIL Open Font License 1.1 (`fontes-interface/OFL-LICENSE.txt`): uso comercial livre, inclusive no sistema.
