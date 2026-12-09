# BotFinanças Web

Um assistente de finanças pessoais que você usa conversando. Escreva, fale ou envie a foto de uma planilha, e o app registra seus gastos, acompanha as parcelas e mostra o balanço do mês em relação ao seu salário.

É a versão web do [BotFinancas](https://github.com/Mephisto-G/BotFinancas), que funcionava pelo WhatsApp.

## O que ele faz

- **Chat com IA:** escreva "comprei uma geladeira de 1200 em 10x" e as parcelas são lançadas mês a mês.
- **Voz:** grave um áudio em vez de digitar.
- **Imagens:** envie ou cole (Ctrl+V) uma planilha de gastos ou um comprovante Pix. Você confere o que foi lido, escolhe o nome e confirma antes de salvar.
- **Gráfico de colunas por ano**, com a linha do seu salário e destaque em vermelho nos meses em que o gasto passa dele.
- **Balanço:** pergunte "como está meu balanço esse mês?" e compare gastos e salário. Quando o salário muda, os meses anteriores continuam com o valor antigo.
- **Contas de outras pessoas:** registre o que alguém te deve, acompanhe pagamentos e veja o total a receber, sem misturar com os seus gastos.
- **Instalável:** funciona como aplicativo no computador e no celular (PWA).

## Comandos rápidos

Funcionam mesmo se a IA estiver indisponível:

| Para | Formato |
|---|---|
| Cadastrar | `Produto \| Valor \| Parcelas` |
| Consultar | `consulta \| Mês` |
| Somar | `calcular \| Mês` |
| Balanço | `balanço \| Mês` |
| Excluir | `excluir \| Produto` |
| Itens de alguém | `conta \| Nome \| Mês` |
| Quem está devendo | `conta \| Mês` |

O mês vai de 1 a 12. A aba **Ajuda** do app traz exemplos.

## Tecnologias

React (Vite), Supabase (login, Postgres com RLS e Edge Functions), ApexCharts e Gemini.

## Como rodar

Você precisa de Node.js, uma conta no [Supabase](https://supabase.com) e uma chave da [API do Gemini](https://aistudio.google.com).

1. Instale as dependências:

       npm install

2. Copie `.env.example` para `.env` e preencha a URL e a chave *publishable* do seu projeto Supabase.
3. Publique o banco e a função:

       npx supabase login
       npx supabase link --project-ref SEU_PROJECT_REF
       npx supabase db push --remote
       npx supabase secrets set GEMINI_API_KEY=sua_chave
       npx supabase functions deploy chat

4. Inicie:

       npm run dev

Para publicar o site, a Vercel funciona bem; adicione as duas variáveis do `.env` nela.

## Segurança e privacidade

- Cada usuário só acessa os próprios dados (Row Level Security).
- A chave do Gemini fica no servidor, nunca no navegador. Não coloque chaves secretas no `.env`.
- Mensagens, áudios e imagens são enviados ao Gemini para serem interpretados. Evite enviar dados sensíveis, como CPF.
- Se o site for público, desative o cadastro aberto no Supabase para que outras pessoas não usem a sua cota.

## Limitações

- O histórico da conversa não é guardado; os lançamentos, sim.
- Não há edição de compras: exclua e cadastre de novo.
- Não há "esqueci minha senha".
