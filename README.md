# FIT TRACK AI — Bunker Edition
**Disciplina. Evolução. Resultado.**

PWA em HTML, CSS e JavaScript, sem etapa de build. Banco, login e fotos no Supabase.

## 1. Criar o projeto no Supabase
Em supabase.com, crie um projeto (região São Paulo). Em **SQL Editor**, cole todo o `supabase/schema.sql` e execute.
Ele cria as 20 tabelas, o RLS, o cálculo de XP no servidor e o bucket privado de fotos.

## 2. Ligar o app ao projeto
Em **Project Settings → API**, copie a *Project URL* e a chave **anon / publishable** para o `config.js`
(ou cole na tela que aparece no primeiro acesso, válida só naquele aparelho).
Nunca use a chave `service_role` / secret.

## 3. Publicar (precisa de HTTPS)
Envie esta pasta (menos `supabase/`) para Netlify (arrastar e soltar), Vercel, Cloudflare Pages ou GitHub Pages.
Depois, no Supabase, **Authentication → URL Configuration**: coloque o endereço publicado em *Site URL* e *Redirect URLs*
(necessário para confirmar e-mail e recuperar senha).

No celular: iPhone, Safari → Compartilhar → **Adicionar à Tela de Início**. Android, Chrome → **Instalar app**.

## 4. Ativar o Fit AI (opcional, a API de IA é paga)
Com a CLI do Supabase:

    supabase login
    supabase link --project-ref SEU_REF
    supabase secrets set AI_PROVIDER=anthropic AI_API_KEY=sua-chave
    supabase functions deploy fit-ai

Para outro provedor compatível com OpenAI: `AI_PROVIDER=openai`, `AI_MODEL=...` e, se preciso, `AI_BASE_URL=...`.
Sem isso, o botão **Relatório** continua funcionando (calculado no próprio app).

## Uso só pessoal
Depois de criar sua conta, desative novos cadastros em **Authentication → Sign In / Providers**.
Para atender alunos, reative: cada um só enxerga os próprios dados.

## Como funciona
- **Offline:** tudo é salvo no aparelho e entra numa fila, enviada quando a internet volta. O primeiro acesso e o envio de fotos exigem conexão.
  Se dois aparelhos editarem o mesmo registro, vale o último envio.
- **XP:** calculado pela função `sync_xp` (sem duplicar; aceita registros dos últimos 14 dias).
  É uma proteção contra pontuação duplicada ou forjada, não contra o próprio usuário registrar algo que não fez.
- **Nível:** nível 2 com 100 XP, 3 com 300, 4 com 600.
- **Progressão:** sugere +2,5 kg (superiores) ou +5 kg (inferiores) só quando todas as séries planejadas bateram o máximo de repetições. Nunca altera sozinho.
- **Descanso:** o tempo é recalculado ao voltar ao app. Com a tela bloqueada o alerta pode não tocar. iPhone não vibra por apps web.
- **Ficha inicial:** é um modelo editável. Valide os exercícios com um profissional, principalmente por causa do joelho.

## Estrutura
    index.html · config.js · manifest.webmanifest · sw.js
    css/style.css
    js/app.js        rotas e login
    js/supa.js       API do Supabase
    js/store.js      cache offline e sincronização
    js/domain.js     ficha, progressão, XP, métricas
    js/views-*.js    telas
    js/timer.js      cronômetro
    js/games.js      FIT BREAK
    js/ui.js         componentes e gráficos
    supabase/        schema.sql e função fit-ai

Ao atualizar os arquivos publicados, o app busca a versão nova quando há internet.
