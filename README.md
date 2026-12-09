# Knp Bussines

Aplicação web de **Gerenciamento Pessoal (Finanças)** e **Gerenciamento Profissional (Tarefas & Pomodoro)** construída com **Angular 22 (Zoneless + Signals)** e **Supabase (PostgreSQL + Auth + RLS)**.

---

## Arquitetura do Projeto

```text
src/app/
├── core/
│   ├── guards/         # authGuard e guestGuard
│   ├── models/         # Interfaces financeiras (finance.models.ts) e profissionais (tasks.models.ts)
│   ├── services/       # SupabaseService, AuthService, ThemeService, FinanceService,
│   │                   # GoalsService, ShoppingService, TasksService, PomodoroService
│   └── utils/          # Helpers de datas e formatação BRL (date.utils.ts)
├── shared/
│   └── components/     # ShellLayout, Sidebar, Topbar, KpiCard, PeriodSelector, FixedProjectionCards
└── features/           # Lazy loading via loadComponent
    ├── auth/           # Login exclusivo (contas provisionadas no Supabase)
    ├── dashboard/      # Resumo Conta Principal, Vale-Alimentação e gráficos (Pizza & Colunas)
    ├── transactions/   # CRUD de transações (Conta Principal vs VA, gasto fixo com data limite)
    ├── categories/     # CRUD de categorias financeiras
    ├── control/        # Projeção de gastos fixos (anteriores, próximos 6/12 meses, cards detalhados)
    ├── history/        # Sanfona mês a mês, comparativo entre meses e projeção de gastos fixos
    ├── reports/        # DRE Pessoal e gestão de Metas / Aportes / Rendimentos
    ├── shopping/       # Lista de compras rápida para supermercado
    ├── tasks-dashboard/# Dashboard analítico de tarefas por status, categoria e alta prioridade
    ├── tasks/          # Lista e Quadro Kanban (pública somente leitura; edição apenas logado)
    ├── task-categories/# CRUD de categorias de tarefas
    └── pomodoro/       # Timer de foco/pausa com vínculo opcional de tarefas e histórico
```

---

## Módulos e Regras de Acesso

### Gerenciamento Pessoal (Requer Login)
- **Dashboard (`/dashboard`)**: KPIs da Conta Principal (*Ganhos*, *Gastos*, *Saldo Livre*, *Rendimentos de Metas* — incluindo aportes/rendimentos em metas e despesas da categoria `Investimentos`), painel dedicado do Vale-Alimentação e gráficos Chart.js (comparativo mês a mês e gráfico de pizza completo por categoria).
- **Transações (`/transacoes`)**: Lançamentos separados por carteira (`main` e `meal`), filtros rápidos e opção de **Gasto Fixo** com data limite (`fixed_end_date`).
- **Categorias (`/categorias`)**: Cadastro de categorias de receita/despesa com cor e ícone.
- **Controle Financeiro (`/controle`)**: Cards mensais detalhados e gráfico de projeção de gastos fixos (6 meses anteriores, próximos 6/12 meses ou período personalizado).
- **Histórico (`/historico`)**: Visão em sanfona mês a mês, comparativo lado a lado entre dois meses (**Comparar Meses**) e visualização de gastos fixos.
- **Relatórios e Metas (`/relatorios`)**: DRE Pessoal estruturado da Conta Principal + informativo de VA + criação de metas, aportes, rendimentos e estorno automático via trigger.
- **Lista de Compras (`/lista-compras`)**: Checklist otimizado para celular com persistência imediata.

### Gerenciamento Profissional *(Exibição Pública Somente Leitura / Edição Apenas Logado)*
- Visitantes **não autenticados** visualizam apenas o menu de **Gerenciamento Profissional** (sem acesso ao *Gerenciamento Pessoal*), com todas as telas abaixo em modo **somente leitura**.
- Usuários **autenticados** têm acesso completo a criação, edição, exclusão e controle do Pomodoro:
  - **Dashboard de Tarefas (`/tarefas-dashboard`)**: Métricas por status, gráfico de distribuição, volume por categoria e lista de alta prioridade em aberto.
  - **Tarefas (`/tarefas`)**: Alternância entre **Lista** e **Quadros (Kanban)**, filtros por busca, categoria e data, status (`Concluído`, `Em andamento`, `Pendente usuário`, `Aguardando`, `Cancelado`), subtarefas, **Alta prioridade** e anotações.
  - **Categorias de Tarefas (`/tarefas-categorias`)**: CRUD de categorias com cor e ícone.
  - **Pomodoro (`/pomodoro`)**: Cronômetro persistente entre rotas com ciclos configuráveis (*Foco*, *Pausa Curta*, *Pausa Longa*), vínculo opcional a uma tarefa e registro das sessões em `pomodoro_sessions`.

### Tema Claro & Modo Escuro
- Alternância via switch **Modo escuro** no menu lateral (ou botão no cabeçalho público), persistida em `localStorage` (`knp_bussines_theme`) e aplicada aos componentes e gráficos Chart.js.

---

## Banco de Dados Supabase

Os scripts SQL ficam em `supabase/`:
- [schema.sql](file:///E:/Workspace/financeiro-dashboard/supabase/schema.sql): Script completo para criação do zero.
- [tasks_migration.sql](file:///E:/Workspace/financeiro-dashboard/supabase/tasks_migration.sql): Script incremental para quem já executou o schema financeiro anterior (adiciona `task_categories`, `tasks`, `task_subtasks`, `pomodoro_sessions` e atualiza a RPC `get_dashboard_summary` para somar despesas da categoria `Investimentos` em *Rendimentos de Metas*).

### Segurança (RLS)
- Tabelas financeiras (`categories`, `transactions`, `goals`, `goal_deposits`, `shopping_items`): acesso (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) restrito a `auth.uid() = user_id`.
- Tabelas profissionais (`task_categories`, `tasks`, `task_subtasks`, `pomodoro_sessions`): leitura pública (`FOR SELECT USING (true)`) para exibição aberta em modo somente leitura; gravação/alteração/exclusão restrita a `auth.uid() = user_id`.

---

## Configuração e Execução

1. Execute o SQL do banco no **SQL Editor** do Supabase (a pasta `supabase/` é ignorada pelo Git para não expor a estrutura do banco).
2. Crie sua conta de acesso diretamente em **Authentication → Users** no painel do Supabase (a tela `/auth` possui apenas login).
3. Configure as variáveis de ambiente copiando [.env.example](file:///E:/Workspace/financeiro-dashboard/.env.example) para `.env`:
   ```env
   SUPABASE_URL=https://SEU_PROJETO.supabase.co
   SUPABASE_KEY=SUA_CHAVE_ANON_PUBLICA_DO_SUPABASE
   ```
   Em ambientes de deploy (Vercel, Netlify, GitHub Actions), defina `SUPABASE_URL` e `SUPABASE_KEY` diretamente nas variáveis de ambiente do provedor. O script [set-env.mjs](file:///E:/Workspace/financeiro-dashboard/scripts/set-env.mjs) gera `src/environments/environment.ts` e `src/environments/environment.development.ts` automaticamente antes de `start` e `build`.
4. Instale dependências e inicie o servidor local:
   ```bash
   npm install
   npm start
   ```
   *(No Windows PowerShell com bloqueio de `ng.ps1`, use `npm.cmd start` ou `npm.cmd run build`.)*
