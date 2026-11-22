# Análise de freemium

Análise de 2026-11-22. **Nada disto foi implementado**: a especificação proíbe construir cobrança
sem decisão, e os preços abaixo são hipótese para testar, não conclusão.

## 1. A resposta curta

**Vale fazer, com três ajustes na ideia original:**

1. **Limitar por festas nos últimos 90 dias**, e não por "eventos ativos".
2. **Começar com 30 dias de tudo liberado**, e só depois cair no plano grátis.
3. **O grátis é a planilha da festa. O pago é a visão da produtora.**

## 2. Por que não "2 ou 3 eventos ativos"

"Ativo" é fácil de contornar, e o próprio sistema ensina como: basta arquivar a festa passada para
liberar a vaga. Quem faz uma festa por semana usaria de graça para sempre, e esse é justamente o
cliente que a especificação quer cobrar (a partir de dez eventos por ano).

**Proposta: até 3 festas com data dentro de qualquer janela de 90 dias**, contando as arquivadas e
as canceladas.

| Perfil | Festas em 90 dias | Fica |
|---|---|---|
| Uma festa por mês | 3 | Grátis, e divulga o produto |
| Quinzenal | 6 a 7 | Pago |
| Casa noturna semanal | 13 | Pago, já no primeiro mês |
| Festival, uma ou duas por ano | 1 | Grátis no limite, pago pelo que precisa (seção 3) |

Excluir de vez libera vaga, mas custa o histórico da festa, então não compensa como atalho.

## 3. O que fica em cada plano

| Recurso | Grátis | Pago | Por quê |
|---|---|---|---|
| Criar evento, grade de custos e receitas | Sim, 3 em 90 dias | Sem limite | É a planilha |
| Resultado da festa | Sim | Sim | É o primeiro "valeu a pena" |
| **Duplicar evento** | Sim | Sim | É o maior valor do produto. Esconder impede a pessoa de senti-lo, e a cota já limita |
| Cadastros (pessoas, categorias, locais) | Sim | Sim | Sem eles não há reuso |
| Resumo em uma página | Sim, com "feito no Camarim" | Sem a marca | Vai para o sócio: é o canal de aquisição |
| Contas a pagar **dentro do evento** | Sim | Sim | Ninguém deve perder uma conta por causa do plano |
| **Exportar tudo** | Sim | Sim | Portabilidade da LGPD. O dado nunca fica refém |
| Fila de Contas (a pagar e a receber) | Não | Sim | A visão da produtora |
| Mensal e custos fixos | Não | Sim | Idem |
| Comparativo | Não | Sim | "Histórico comparável" é o que sustenta a assinatura |
| Equipe e acesso por evento | Só o dono | Sim | Quem tem equipe é empresa |
| Estoque, Divulgação, Ponto de equilíbrio | Não | Sim | Profundidade |
| Fluxo de caixa, parcelas (quando existirem) | Não | Sim | O melhor motivo para pagar |

**Regra que não se negocia: rebaixar o plano esconde, nunca apaga.** É a mesma regra dos ajustes de
tela. Quem para de pagar continua vendo e exportando tudo, só não cria festa acima do limite.

## 4. Por que 30 dias de tudo liberado

O grátis puro tem um risco: a pessoa nunca vê a fila, o Mensal e o comparativo, e não sabe o que
está perdendo. Com todas as telas abertas no primeiro mês, ela lança dados nelas. Ao cair para o
grátis, perde algo que já usava, e isso convence mais do que uma tela de "conheça o plano pago".

O aviso deve ser honesto e com antecedência: "em 5 dias sua conta passa para o plano grátis. Seus
dados ficam."

## 5. Preço: uma hipótese

Referência de mercado: sistemas financeiros genéricos para pequena empresa no Brasil partem de
**R$ 150 a R$ 210 por mês** e chegam a R$ 480 ou R$ 800 nos planos maiores ([Serasa
Experian](https://www.serasaexperian.com.br/conteudos/plataformas-gestao-financeira-melhor-custo-beneficio/),
[comparação Conta Azul e Nibo](https://quasa.io/pt/media/conta-azul-ou-nibo-o-faturamento-pode-mudar-o-plano-depois-da-escolha)).
Os valores variam entre as fontes. **Não encontrei concorrente direto, com preço público, voltado a
produtoras brasileiras**, o que é bom sinal de espaço, mas pode só refletir a busca.

| Plano | Para quem | Hipótese |
|---|---|---|
| Grátis | Uma festa por mês | R$ 0 |
| Produtor | Vários eventos, sem equipe grande | R$ 99/mês |
| Casa | Casa noturna e produtora com equipe | R$ 199/mês |

O preço da beta anotado em `DESAFIOS.md` 2.20 era R$ 120/mês, dentro dessa faixa. Teste antes de
publicar: pergunte a cinco produtores quanto pagariam, e cobre de verdade de dois.
Quem diz "pagaria" e quem paga são pessoas diferentes.

## 6. A conta que precisa fechar

Estudos de mercado colocam a conversão de grátis para pago em **cerca de 3% a 8%**, com definições
que variam ([ChartMogul](https://chartmogul.com/reports/saas-conversion-report/),
[Userpilot](https://userpilot.com/blog/saas-conversion-rate/)).

| Contas grátis | Pagantes (3% a 8%) | Receita mensal a R$ 99 |
|---|---|---|
| 100 | 3 a 8 | R$ 297 a R$ 792 |
| 500 | 15 a 40 | R$ 1.485 a R$ 3.960 |
| 2.000 | 60 a 160 | R$ 5.940 a R$ 15.840 |

**O risco real é este:** freemium depende de volume, e produtora de evento é um nicho. Nos primeiros
meses, **cinco clientes trazidos à mão rendem mais que cem contas grátis**. Por isso a ordem sugerida
é validar com o Daniel e vender direto primeiro, e abrir o grátis quando houver um motivo para ele
crescer sozinho (o resumo compartilhado, por exemplo). O custo de servidor por conta grátis é baixo.
O custo que pesa é o **suporte**.

## 7. O que construir quando decidir

Tamanho M, sem integração de pagamento: a especificação já prevê Pix com ativação manual.

1. `plano` e `plano_ate` em `perfil_organizacao`, e a forma em `lib/planos.ts`, como `lib/ajustes.ts`.
2. O limite conferido no **service** de criar e duplicar evento, e nunca só na tela.
3. Rota paga sem plano mostra um convite, e não 404. Plano é diferente de ajuste de tela.
4. Quem já é cliente continua com tudo.
5. **Termos e política mudam junto**, com aviso de rebaixamento, e `VERSAO_DOS_TERMOS` sobe.
6. Preço entra na landing, em `fechamento.tsx`.

## 8. O que depende de você

- Aprovar o limite de **3 festas em 90 dias**.
- Aprovar os **30 dias de tudo liberado**.
- Definir o preço depois de falar com produtores.
- Decidir **quando** abrir: minha recomendação é depois de pelo menos cinco clientes pagantes.
