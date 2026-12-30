# Grão

[![Testes](https://github.com/PedroHenrique158/grao-assistente-financeiro/actions/workflows/testes.yml/badge.svg?branch=main)](https://github.com/PedroHenrique158/grao-assistente-financeiro/actions/workflows/testes.yml)

**Quanto dá pra gastar hoje?** O Grão responde em um número, para quem recebe valores diferentes a cada mês. A pessoa conta o que entrou e o que saiu, como numa mensagem, e o app refaz a conta até o fim do mês.

<img width="1440" height="900" alt="Página inicial do Grão com o título “Quanto dá pra gastar hoje?” e um celular mostrando R$ 62 por dia" src="public/caso/depois.webp" />

## O que vale olhar

- **A IA interpreta, o código calcula.** O modelo lê o valor na frase e escolhe a ação; somas, saldos e o valor do dia saem de funções testadas. Veja [`budget.ts`](src/lib/budget.ts) e [`chat.server.ts`](src/lib/ai/chat.server.ts).
- **A conta respeita as datas.** O valor do dia é o maior que não deixa faltar dinheiro em nenhum dia até o fim do mês, e renda futura não conta antes de entrar. Os casos estão em [`budget.test.ts`](src/lib/budget.test.ts).
- **O custo tem limite.** São 30 mensagens por pessoa por dia, contadas no banco. Se a contagem falha, a IA não é chamada.
- **A pessoa controla os dados.** Dá para baixar tudo ou excluir a conta, e a página de privacidade diz quais empresas recebem as mensagens.
- **As metas vieram antes do teste.** A [pesquisa com 5 a 10 pessoas](docs/teste/README.md) está preparada e ainda não começou.

A história completa, com antes e depois, está na página `/estudo-de-caso` do site. Defini o produto e as prioridades, prototipei com o Lovable e usei o Claude Code como par de programação.

## Como funciona

```mermaid
flowchart LR
    A["Mensagem: texto ou voz em pt-BR"] --> B["Chat autenticado"]
    B --> C{"Ferramenta escolhida pelo modelo"}
    C --> D["Registrar transação"]
    C --> E["Consultar gastos"]
    D --> F["Supabase"]
    E --> F
    F --> G["Resultado para o chat"]
```

- **Interface:** React, TypeScript e TanStack Start. A entrada por voz usa reconhecimento de fala do navegador; o texto continua disponível sem microfone.
- **Chat:** a aplicação valida a sessão, chama o gateway de IA do Lovable no servidor e usa ferramentas como `registrar_transacao` e `consultar_gastos`.
- **Dados:** Supabase Auth e PostgreSQL. As migrações versionadas definem políticas de acesso por usuário (RLS). As consultas usam dados registrados, mas a interpretação da pergunta e a redação da resposta ainda podem falhar.

## Por que o `.env` está no repositório

O Lovable versiona esse arquivo. Ele só tem o endereço e a chave **publicável** do Supabase, que o navegador de qualquer visitante já recebe. O que protege os dados são as políticas de acesso por usuário (RLS) no banco. A chave da IA e a chave administrativa do banco ficam no servidor, fora do Git.

## Como rodar

Você vai precisar de [Bun](https://bun.sh/), de um projeto Supabase de desenvolvimento e, para usar o chat, de acesso ao gateway de IA do Lovable.

```bash
git clone https://github.com/PedroHenrique158/grao-assistente-financeiro.git
cd grao-assistente-financeiro
bun install --frozen-lockfile
```

1. Use `.env.example` como referência para configurar a URL e a chave **publicável** do seu próprio projeto Supabase nas variáveis do servidor (`SUPABASE_*`) e do cliente (`VITE_SUPABASE_*`). Não use a instância publicada como banco de desenvolvimento.
2. Aplique em seu projeto de desenvolvimento os arquivos `.sql` de `drizzle/migrations`, em ordem numérica (sem o último, o chat não responde), e configure o Supabase Auth.
3. Para o chat, disponibilize `LOVABLE_API_KEY` apenas ao processo do servidor. Não use prefixo `VITE_` para essa credencial e não a envie ao Git.
4. Rode `bun run dev` e abra o endereço exibido pelo terminal.

## Testes

```bash
bun run test
```

A cada pull request e a cada mudança na `main`, o GitHub confere os tipos, roda os testes e faz o build.

O repositório inclui testes do valor por dia, da leitura de valores em português, do chat com um modelo falso, da cópia dos dados e das telas principais. Eles não usam o Supabase nem a IA reais. Em 30/12/2026, o fluxo completo foi conferido à mão no ambiente de prévia: cadastro, registro pelo chat, valor do dia, cópia dos lançamentos e exclusão da conta.

## Requisitos do produto (PRD)

O documento abaixo orientou a prototipagem. Os percentuais, tempos de resposta, requisitos de segurança e critérios de adoção são **metas de projeto**, não resultados medidos, certificações ou comprovação de conformidade.

<details>
<summary>Ler o PRD original</summary>

### 1. Visão Geral

Criar um aplicativo de finanças pessoais que permita ao usuário registrar, consultar e acompanhar sua vida financeira por meio de conversas em linguagem natural, eliminando a complexidade de planilhas e aplicativos tradicionais. O produto deve atuar como um assistente financeiro pessoal, ajudando usuários iniciantes a entenderem melhor seus hábitos financeiros, economizarem dinheiro e alcançarem metas financeiras.

### 2. O Problema

Muitas pessoas desistem de controlar suas finanças porque:

* Precisam preencher formulários manualmente.
* Não sabem categorizar despesas corretamente.
* Consideram relatórios financeiros difíceis de entender.
* Recebem pouca orientação personalizada.
* Perdem a motivação após alguns dias de uso.

*Consequência:* Perdem visibilidade sobre seus gastos e têm dificuldade em atingir objetivos financeiros.

### 3. Público-Alvo

* **Público Primário:** Pessoas iniciantes em educação financeira e organização pessoal.
* **Público Secundário:** Usuários que abandonaram apps tradicionais, pessoas que não gostam de planilhas, usuários com pouco conhecimento financeiro e pessoas que desejam criar o hábito de acompanhar gastos.

### 4. Proposta de Valor e Objetivo

Tornar a gestão financeira simples, intuitiva e acessível. O usuário deve conseguir registrar movimentações da mesma forma que conversa com uma pessoa. O aplicativo oferece:

* Registro de gastos por conversa com categorização automática.
* Acompanhamento de metas financeiras.
* Recomendações personalizadas e relatórios simples.
* Orientação contínua através de um agente financeiro virtual.

### 5. Funcionalidades do MVP

* **Chat Financeiro:** Permite registrar receitas e despesas. O sistema identifica *Valor, Tipo da transação, Categoria e Data*.
* *Ex:* Usuário: "Gastei R$ 45 no almoço hoje." -> Sistema: "Registrei uma despesa de R$ 45 na categoria Alimentação."


* **Categorização Automática:** Classificação (Alimentação, Transporte, Moradia, Saúde, Educação, Lazer, Salário, Outros). *Meta: >80% de precisão automática.*
* **Metas Financeiras:** Criação de objetivos (Reserva de emergência, Viagem) com Nome, Valor, Prazo e Progresso.
* **Agente Financeiro:** Análises e recomendações de hábitos (Ex: "Você gastou 18% a mais com delivery este mês.").
* **Dashboard Simplificado:** Indicadores de receitas, despesas, saldo atual, maiores gastos e evolução.

### 6. Design Universal e Acessibilidade

Garantir boa experiência independentemente de idade, limitações visuais/motoras ou cognitivas.

* **Usabilidade:** Linguagem simples, alto contraste, ícones textuais, botões amplos.
* **Inclusão Cognitiva:** Evitar excesso de informações; guiar o usuário em tarefas importantes.

### 7. Requisitos Não Funcionais

* **Performance:** Respostas do chat em até 3 segundos.
* **Segurança:** Dados criptografados e conformidade com LGPD.
* **Responsividade:** Abordagem Mobile-first.

### 8. Métricas e Validação do MVP

* **Validação Inicial:** Teste com 10 a 20 usuários (Hipótese: Usuários preferem chat a formulários).
* **Critérios de Sucesso:**
* Pelo menos 70% dos usuários conseguirem registrar sem ajuda.
* Pelo menos 50% de retenção no D7 (após 7 dias).
* Categorização automática atingir >80% de acerto.
* Maioria considerar o chat mais simples que planilhas.

</details>

## Próximos passos

- Testar com 5 a 10 pessoas de renda variável, seguindo o [roteiro do teste](docs/teste/README.md).
- Mostrar o valor e a categoria para confirmação antes de salvar um lançamento interpretado pelo chat.
- Evoluir os gráficos de acompanhamento mensal.
- Avaliar suporte a múltiplos idiomas e moedas.
