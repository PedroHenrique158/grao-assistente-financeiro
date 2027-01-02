# Grão

[![Testes](https://github.com/PedroHenrique158/grao-assistente-financeiro/actions/workflows/testes.yml/badge.svg?branch=main)](https://github.com/PedroHenrique158/grao-assistente-financeiro/actions/workflows/testes.yml)

**É dia 1º e você tem R$ 900. O aluguel de R$ 600 vence no dia 10, e um cliente só paga R$ 1.200 no dia 20. Quanto dá pra gastar hoje?**

Pela média do mês, R$ 50. Só que, gastando isso, **o aluguel não fecha**. O Grão responde **R$ 15,78**.

Ele faz essa conta para quem tem renda variável, em qualquer idade. A pessoa só conta o que aconteceu, como numa mensagem: "troquei o pneu, 190".

<img width="1440" height="900" alt="Página inicial do Grão com o título “Quanto dá pra gastar hoje?” e um celular mostrando R$ 62 por dia" src="public/caso/depois.webp" />

## O que vale olhar

- **A IA interpreta, o código calcula.** O modelo lê o valor na frase e escolhe a ação; somas, saldos e o valor do dia saem de funções testadas. Veja [`budget.ts`](src/lib/budget.ts) e [`chat.server.ts`](src/lib/ai/chat.server.ts).
- **A conta respeita as datas.** O valor do dia é o maior que não deixa faltar dinheiro em nenhum dia até o fim do mês, e renda futura não conta antes de entrar. Os casos estão em [`budget.test.ts`](src/lib/budget.test.ts).
- **O custo tem limite.** São 10 mensagens por pessoa por dia, contadas no banco. Se a contagem falha, a IA não é chamada.
- **A pessoa controla os dados.** Dá para baixar tudo ou excluir a conta, e a página de privacidade diz quais empresas recebem as mensagens.
- **As metas vieram antes do teste.** A [pesquisa com 5 a 10 pessoas](docs/teste/README.md) está preparada e ainda não começou.

A história completa, com antes e depois, está na página `/estudo-de-caso` do site. Defini o produto e as prioridades, prototipei com o Lovable e usei o Claude Code como par de programação.

## Visão de negócio

O que segue é aposta, ainda sem prova.

- **Dor:** para motorista de aplicativo, manicure ou freelancer, o dinheiro entra em dias incertos, mas o aluguel tem data.
- **Público:** a renda variável define quem é; a idade só define por onde começar. Para os mais jovens, contar um gasto por mensagem já é natural. Para quem prefere simplicidade, há um número na tela, sem planilha.
- **Receita:** o valor do dia continua grátis, e um plano pago ajudaria a planejar os próximos meses.
- **Maior risco:** o hábito. Anotar dá trabalho, e é isso que a pesquisa vai medir.
- **Fora por enquanto:** conexão com banco, lojas de aplicativos e cobrança. Nada disso responde se as pessoas voltam.

Concorrentes, custo por pessoa e próximos três meses estão em [Negócio e próximos passos](docs/negocio.md).

## Por que R$ 15,78

| | Por dia | No dia do aluguel |
| --- | --- | --- |
| Pela média: (900 − 600 + 1.200) ÷ 30 | R$ 50,00 | Sobram R$ 400. **Não paga** |
| Pelo Grão | R$ 15,78 | Paga, e o dinheiro chega até o dia 20 |

Até o cliente pagar, no dia 20, são 19 dias com os R$ 300 que sobram do aluguel: (900 − 600) ÷ 19 = R$ 15,78, arredondado para baixo. Quando o cliente paga, o Grão refaz a conta e o valor sobe. O exemplo tem [teste automático](src/lib/case-example.test.ts).

## Telas

Dados de exemplo.

| Hoje | Conversar |
| --- | --- |
| <img src="docs/telas-hoje.webp" width="320" alt="Tela Hoje: R$ 68 por dia até o dia 24, com o gasto de cada dia da semana em barras" /> | <img src="docs/telas-conversar.webp" width="320" alt="Tela Conversar: a frase “troquei o pneu, 190” vira uma despesa de R$ 190,00 em Transporte, com botões para desfazer e editar" /> |

## Como funciona

```mermaid
flowchart TD
    A["Mensagem por texto ou voz: troquei o pneu, 190"] --> B["Servidor confere a sessão e o limite do dia"]
    B --> C["IA interpreta: valor, categoria e ação"]
    C --> D["Código valida e grava"]
    D --> E[("PostgreSQL com acesso por usuário")]
    E --> F["Código calcula o valor do dia"]
    F --> G["IA escreve a resposta com o número pronto"]
    F --> H["Tela Hoje"]
```

A IA ainda pode ler um valor errado. Por isso, quando ela registra um gasto ou uma entrada nova, a conversa mostra um cartão com o valor e a categoria, e a pessoa pode desfazer ou editar.

| Parte | Tecnologias |
| --- | --- |
| Interface | React, TypeScript, TanStack Start e Tailwind CSS |
| IA | Vercel AI SDK, pelo gateway do Lovable |
| Dados e login | Supabase: PostgreSQL com RLS e Auth |
| Testes | Vitest e GitHub Actions |

## Por que o `.env` está no repositório

O Lovable versiona esse arquivo. Ele só tem o endereço e a chave **publicável** do Supabase, que o navegador de qualquer visitante já recebe. O que protege os dados são as políticas de acesso por usuário (RLS) no banco. A chave da IA e a chave administrativa do banco ficam no servidor, fora do Git.

## Como rodar

> [!WARNING]
> O `.env` que vem no clone aponta para o banco do app real. Troque pelo do seu projeto **antes** de iniciar.

Você vai precisar de [Bun](https://bun.sh/), de um projeto Supabase de desenvolvimento e, para usar o chat, de acesso ao gateway de IA do Lovable.

```bash
git clone https://github.com/PedroHenrique158/grao-assistente-financeiro.git
cd grao-assistente-financeiro
bun install --frozen-lockfile
```

1. Substitua o `.env` com `cp .env.example .env` e preencha a URL e a chave **publicável** do seu projeto Supabase, nas variáveis do servidor (`SUPABASE_*`) e do cliente (`VITE_SUPABASE_*`). Não envie essa troca ao Git.
2. Aplique em seu projeto de desenvolvimento os arquivos `.sql` de `drizzle/migrations`, em ordem numérica (sem o último, o chat não responde), e configure o Supabase Auth.
3. Para o chat, disponibilize `LOVABLE_API_KEY` apenas ao processo do servidor. Não use prefixo `VITE_` para essa credencial e não a envie ao Git.
4. Rode `bun run dev` e abra o endereço exibido pelo terminal.

## Testes

```bash
bun run test
```

A cada pull request e a cada mudança na `main`, o GitHub confere os tipos, roda os testes e faz o build.

O repositório inclui testes do valor por dia, da leitura de valores em português, do chat com um modelo falso, da cópia dos dados e das telas principais. Eles não usam o Supabase nem a IA reais. Em 30/12/2026, o fluxo completo foi conferido à mão no ambiente de prévia: cadastro, registro pelo chat, valor do dia, cópia dos lançamentos e exclusão da conta.

## Próximos passos

1. Publicar o app e repetir a conferência no link público.
2. Testar com 5 a 10 pessoas de renda variável, por 14 dias cada, seguindo o [roteiro](docs/teste/README.md).
3. Decidir pelo resultado. Se as pessoas voltarem, chamar mais gente. Se não, procurar o motivo nas conversas antes de criar função nova.

O protótipo partiu de um [PRD](docs/prd-original.md) com outro público. Ele fica no repositório como registro.

## Licença

O código está aberto para leitura, como portfólio. Não há licença de reutilização.
