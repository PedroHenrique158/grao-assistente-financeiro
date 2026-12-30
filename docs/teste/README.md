# Teste com 5 a 10 pessoas

**Pergunta:** quem tem renda variável volta a anotar no Grão depois de uma semana?

## O que conta como sucesso

As metas vêm do PRD e foram fixadas antes do teste. Não mude depois de ver os números.

| Medida | Meta | De onde vem |
| --- | --- | --- |
| Anotou um gasto sem ajuda | 70% | sua ficha da primeira conversa |
| Voltou a anotar entre o 7º e o 13º dia | 50% | `quem-voltou.sql` |
| Lançamentos que a pessoa não corrigiu nem apagou | 80% | `acerto-da-ia.sql` |

Com tão pouca gente, os números indicam um caminho, não provam nada. Escreva sempre "4 de 8 pessoas", não "50% dos usuários". O motivo de cada uma vale mais que a porcentagem.

**Depois do resultado:**

- **Metade ou mais voltou:** siga para o estudo de caso e chame mais gente.
- **Anotaram, mas não voltaram:** o problema é hábito ou utilidade. Procure o motivo nas conversas antes de criar função nova.
- **Não conseguiram anotar sozinhas:** corrija a entrada e repita com outras pessoas.

## Quem chamar

Pessoas adultas que recebem valores diferentes a cada mês: motorista de aplicativo, manicure, diarista, freelancer, vendedor por comissão, autônomo. Misture as profissões. Prefira conhecidos de conhecidos: amigo próximo elogia por educação.

Chame 10 para terminar com pelo menos 5.

## Antes do primeiro convite

- [ ] Os dois arquivos de `drizzle/pendentes` foram aplicados no banco.
- [ ] A versão nova está no ar.
- [ ] Você criou uma conta, anotou um gasto pelo celular e excluiu a conta.
- [ ] Há crédito de IA para o período. O limite é de 30 mensagens por pessoa por dia.
- [ ] A página de privacidade mostra um contato.

## Calendário de cada pessoa

O dia 0 é o do primeiro lançamento, então cada pessoa tem o seu.

| Dia | O que fazer |
| --- | --- |
| 0 | Primeira conversa, 15 minutos |
| 1 a 13 | **Nenhum lembrete.** Se você cobrar, mede a sua insistência, não o app. Responda só se a pessoa chamar. |
| 14 | Conversa final, 10 minutos |

Se algo quebrar para todos, corrija e avise. Anote a data, porque isso afeta o resultado.

## Convite

> Oi, [nome]! Estou criando um app para quem ganha valores diferentes a cada mês. Você conta o que gastou, como numa mensagem, e ele responde quanto dá pra gastar por dia.
>
> Topa testar por duas semanas? É grátis e não precisa conectar banco. Começa com uma conversa de 15 minutos comigo e termina com outra de 10.
>
> Suas mensagens passam por um serviço de IA. Eu vejo em que dias você usou e quanto a IA acertou, para saber se o app ajuda. Você pode parar e apagar tudo quando quiser. Os detalhes estão em [endereço]/privacidade.

Diga só que quer entender se o app ajuda. Se a pessoa souber que você mede a volta depois de uma semana, pode voltar só para agradar.

## Primeira conversa (15 min)

Peça para a pessoa usar o próprio celular e pensar em voz alta. **Não explique as telas.** Se ela perguntar "onde clico?", responda "o que você faria se eu não estivesse aqui?". Só ajude depois de 2 minutos parada, e marque na ficha que ajudou.

Antes de abrir o app:

1. Como você sabe hoje se pode gastar?
2. Conte a última vez que o dinheiro acabou antes do esperado.

Com o app aberto:

3. Olhe esta página. O que você acha que isso faz?
4. Crie sua conta.
5. Descubra quanto dá pra gastar hoje.
6. Anote o último gasto que você teve.
7. O que esse número quer dizer para você? *(não corrija; anote a resposta)*

Para encerrar, agradeça e diga: "use se fizer sentido para você". Não peça para usar todo dia.

## Conversa final (10 min)

Pergunte sobre o que aconteceu, não sobre o futuro. "Você usaria?" quase sempre recebe um sim educado.

1. Conte a última vez que você abriu o Grão. O que estava acontecendo?
2. *Se parou:* o que você fez em vez de anotar?
3. O número do dia mudou alguma decisão? Qual?
4. Teve algo que ele anotou errado? O que você fez?
5. Se ele sumisse amanhã, o que faria falta?
6. Posso usar uma frase sua, sem seu nome, no texto sobre o projeto?

## Registrar

Copie `ficha.csv` para `ficha-preenchida.csv`, que o Git ignora. Use P1, P2, P3 no lugar dos nomes. **Este repositório é público:** não envie nomes, valores nem respostas identificáveis.

## Medir

No Supabase, abra o SQL Editor e cole um arquivo por vez. Os dois só leem dados. No começo de cada um, troque a data de início e o e-mail da sua própria conta, sem salvar essa troca no repositório.

- `quem-voltou.sql`: uma linha por pessoa, com a situação dela.
- `acerto-da-ia.sql`: quantos lançamentos do chat ficaram como a IA anotou. O acerto real pode ser menor, porque um erro que ninguém percebeu conta como acerto.

Quem exclui a conta some das duas consultas. Compare com a ficha e conte essa pessoa como "não voltou".
