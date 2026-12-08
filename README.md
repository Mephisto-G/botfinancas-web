# BotFinanças Web

React (Vite) + Supabase (Auth, Postgres, Edge Function) + Gemini.

## 1. Supabase
1. Crie um projeto em supabase.com.
2. No terminal, dentro desta pasta:

       npx supabase login
       npx supabase link --project-ref SEU_PROJECT_REF
       npx supabase db push
       npx supabase secrets set GEMINI_API_KEY=sua_chave
       npx supabase functions deploy chat

Sem a chave do Gemini, o chat aceita só os comandos com `|` (e não aceita áudio).
Para trocar o modelo: `npx supabase secrets set GEMINI_MODEL=nome-do-modelo`.

## 2. React
1. Copie `.env.example` para `.env` e preencha com a URL e a chave *publishable* do projeto.
2. Rode:

       npm install
       npm run dev

Nunca coloque a chave do Gemini nem a chave *secret* do Supabase no `.env` do React.

## O que mudou em relação ao bot do WhatsApp
- Usuário vem do login (antes era o número de telefone).
- SQLite virou Postgres, com RLS: cada um só vê os próprios gastos.
- Áudio vai direto para o Gemini, sem FFmpeg.
- Parcelas fecham exatamente o valor total e não pulam mês em compras feitas no dia 31.
- Consultar um mês separa os anos (antes somava dezembro de anos diferentes).

## Falta
- Gráfico com ApexCharts em `src/pages/Graficos.jsx`.
- Ao publicar, configurar o servidor para devolver `index.html` em qualquer rota.
