# Pesquisa com 5 a 10 pessoas

**Pergunta:** quem tem renda variável volta a anotar no Grão depois de uma semana?

**Situação:** preparada, ainda sem participantes. Tudo o que o projeto diz sobre o público é hipótese até aqui.

- [Cartão de conversas](conversas.md): convite, triagem e perguntas. É o que você abre na hora.
- [Ficha](ficha.csv): uma linha por pessoa.
- `quem-voltou.sql` e `acerto-da-ia.sql`: as medidas.

## Hipóteses

| | Eu acredito que | Fica em dúvida se |
| --- | --- | --- |
| H1 | Quem tem renda variável decide o gasto do dia no palpite | a maioria já tem um método que funciona |
| H2 | Um valor por dia ajuda a decidir | ninguém lembra de uma decisão que mudou por causa dele |
| H3 | Contar por mensagem é fácil o bastante para virar hábito | as pessoas anotam no primeiro dia e param |

## O que conta como sucesso

As metas vêm do PRD e foram fixadas antes da pesquisa. Não mude depois de ver os números.

| Medida | Meta | De onde vem |
| --- | --- | --- |
| Anotou um gasto sem ajuda | 70% | ficha, `anotou_gasto` = `sozinha` |
| Voltou a anotar entre o 7º e o 13º dia | 50% | `quem-voltou.sql` |
| Lançamentos que a pessoa não corrigiu nem apagou | 80% | `acerto-da-ia.sql` |

Com tão pouca gente, os números indicam um caminho, não provam nada. Escreva "4 de 8 pessoas", não "50% dos usuários".

| O que aconteceu | O que fazer |
| --- | --- |
| Metade ou mais voltou | Fechar o estudo de caso e chamar mais gente |
| Anotaram, mas não voltaram | Procurar o motivo nas conversas antes de criar função nova |
| Não conseguiram anotar sozinhas | Corrigir a entrada e repetir com outras pessoas |

## Quem chamar

Pessoas adultas com renda variável: motorista de aplicativo, manicure, diarista, freelancer, vendedor por comissão. No máximo 3 da mesma profissão. Prefira conhecidos de conhecidos, porque amigo próximo elogia por educação. Chame 10 para terminar com pelo menos 5.

Equilibre as idades: 5 pessoas de 18 a 30 anos e 5 acima de 30. Grupos tão pequenos não mostram qual idade usa mais. Servem para notar se as **dificuldades** são diferentes, então compare as conversas, não os percentuais. As metas continuam valendo para o grupo todo.

## Antes do primeiro convite

- [x] As migrações foram aplicadas no banco (30/12/2026).
- [ ] A versão nova está no ar.
- [x] Uma conta nova foi criada, anotou um gasto e foi excluída, na prévia (30/12/2026).
- [ ] O mesmo caminho foi repetido no link público.
- [x] O convite avisa que o e-mail de confirmação vem em inglês, com o nome “grao-app-financeiro”. Entrar com o Google evita esse passo.
- [ ] Há crédito de IA para o período. O limite é de 10 mensagens por pessoa por dia.
- [x] A página de privacidade mostra um contato.
- [ ] Você ensaiou a primeira conversa com alguém que não entra na conta.

## Calendário de cada pessoa

O dia 0 é o do primeiro lançamento, então cada pessoa tem o seu.

| Dia | O que fazer |
| --- | --- |
| 0 | Primeira conversa, 15 minutos |
| 1 a 13 | **Nenhum lembrete.** Se você cobrar, mede a sua insistência, não o app. Responda só se a pessoa chamar. |
| 14 | Conversa final, 10 minutos |

Se algo quebrar para todos, corrija, avise e anote a data, porque isso afeta o resultado.

## Registrar

Copie `ficha.csv` para `ficha-preenchida.csv`, que o Git ignora. Preencha logo depois de cada conversa. **Este repositório é público:** use P1, P2, P3 e não envie nomes, valores nem respostas identificáveis.

Nas três colunas de tarefa, use só estas palavras:

- `sozinha`: conseguiu sem você falar nada sobre a tela.
- `com ajuda`: você deu qualquer dica.
- `não conseguiu`: desistiu ou você fez por ela.

## Medir

No Supabase, abra o SQL Editor e cole um arquivo por vez. Os dois só leem dados. No começo de cada um, troque a data de início e o e-mail da sua própria conta, sem salvar essa troca no repositório.

- `quem-voltou.sql`: uma linha por pessoa, com a situação dela.
- `acerto-da-ia.sql`: o acerto real pode ser menor, porque um erro que ninguém percebeu conta como acerto.

Quem exclui a conta some das duas consultas. Compare com a ficha e conte essa pessoa como "não voltou".

## Contar o resultado

Preencha e leve para o estudo de caso, mesmo que o resultado seja ruim:

> Convidei __ pessoas e __ participaram, entre [mês] e [mês].
> __ de __ anotaram um gasto sem ajuda. __ de __ voltaram a anotar depois de uma semana.
> A IA fez __ lançamentos, e __ ficaram sem correção.
> O que mais ajudou foi ___. O que mais atrapalhou foi ___.
> Por causa disso, mudei ___.
