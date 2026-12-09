import { DatePipe, DecimalPipe } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  OnInit,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  PieController,
  Tooltip,
} from 'chart.js';
import { AuthService } from '../../core/services/auth.service';
import { TasksService } from '../../core/services/tasks.service';
import { ThemeService } from '../../core/services/theme.service';

Chart.register(
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  PieController,
  Tooltip,
  Legend
);

@Component({
  selector: 'app-tasks-dashboard',
  imports: [DatePipe, DecimalPipe, RouterLink],
  template: `
    <section class="page-container">
      <header class="page-header">
        <div>
          <h1 class="page-title">Dashboard de Tarefas</h1>
          <p class="page-subtitle">
            Visão analítica de produtividade: concluídas, em andamento, aguardando e canceladas
          </p>
        </div>

        <a routerLink="/tarefas" class="btn btn-primary">
          <i class="bi bi-check2-square"></i>
          <span>{{ canEdit() ? 'Gerenciar Tarefas' : 'Ver Tarefas' }}</span>
        </a>
      </header>

      @if (!canEdit()) {
        <div class="alert alert-warning" role="status">
          <i class="bi bi-eye"></i>
          <div>
            <strong>Modo somente leitura:</strong> esta tela é aberta para visualização.
            <a routerLink="/auth" class="inline-login-link">Faça login</a> para alterar tarefas ou iniciar ciclos Pomodoro.
          </div>
        </div>
      }

      @if (tasksService.error()) {
        <div class="alert alert-error" role="alert">
          <i class="bi bi-exclamation-circle-fill"></i>
          <span>{{ tasksService.error() }}</span>
        </div>
      }

      <!-- KPIs por status -->
      <div class="kpi-grid">
        <article class="card task-kpi">
          <div class="kpi-top">
            <span class="kpi-label">Concluídas</span>
            <span class="kpi-icon kpi-icon--income"><i class="bi bi-check-circle"></i></span>
          </div>
          <strong class="kpi-value tabular-nums text-income">{{ counts().concluido }}</strong>
          <span class="kpi-sub tabular-nums">
            {{ completionRate() | number: '1.0-1' }}% de conclusão geral
          </span>
        </article>

        <article class="card task-kpi">
          <div class="kpi-top">
            <span class="kpi-label">Em andamento</span>
            <span class="kpi-icon kpi-icon--progress"><i class="bi bi-play-circle"></i></span>
          </div>
          <strong class="kpi-value tabular-nums">{{ counts().em_andamento }}</strong>
          <span class="kpi-sub">Em execução ativa</span>
        </article>

        <article class="card task-kpi">
          <div class="kpi-top">
            <span class="kpi-label">Aguardando / Pendente</span>
            <span class="kpi-icon kpi-icon--meal"><i class="bi bi-hourglass-split"></i></span>
          </div>
          <strong class="kpi-value tabular-nums text-meal">
            {{ counts().aguardando + counts().pendente_usuario }}
          </strong>
          <span class="kpi-sub tabular-nums">
            {{ counts().aguardando }} aguardando · {{ counts().pendente_usuario }} pend. usuário
          </span>
        </article>

        <article class="card task-kpi">
          <div class="kpi-top">
            <span class="kpi-label">Canceladas</span>
            <span class="kpi-icon kpi-icon--expense"><i class="bi bi-x-circle"></i></span>
          </div>
          <strong class="kpi-value tabular-nums text-expense">{{ counts().cancelado }}</strong>
          <span class="kpi-sub">Demandas encerradas</span>
        </article>
      </div>

      <!-- Gráficos -->
      <div class="charts-grid">
        <article class="card card-padded chart-card">
          <div class="chart-header">
            <h2>Distribuição por Status</h2>
            <p>Proporção do volume total de tarefas ({{ tasksService.tasks().length }} no total)</p>
          </div>

          @if (tasksService.tasks().length === 0) {
            <div class="empty-state">
              <i class="bi bi-pie-chart"></i>
              <p>Nenhuma tarefa cadastrada ainda.</p>
            </div>
          } @else {
            <div class="chart-canvas-box">
              <canvas #statusCanvas></canvas>
            </div>
          }
        </article>

        <article class="card card-padded chart-card">
          <div class="chart-header">
            <h2>Tarefas por Categoria</h2>
            <p>Volume de tarefas distribuído por área profissional</p>
          </div>

          @if (byCategory().length === 0) {
            <div class="empty-state">
              <i class="bi bi-bar-chart"></i>
              <p>Nenhuma tarefa cadastrada ainda.</p>
            </div>
          } @else {
            <div class="chart-canvas-box">
              <canvas #categoryCanvas></canvas>
            </div>
          }
        </article>
      </div>

      <!-- Alta prioridade em aberto -->
      <article class="card table-card">
        <div class="table-header">
          <div>
            <h2>Foco Prioritário (Alta Prioridade em Aberto)</h2>
            <p>Tarefas marcadas com alta prioridade ainda não concluídas ou canceladas</p>
          </div>
          <a routerLink="/pomodoro" class="btn btn-secondary btn-sm">
            <i class="bi bi-stopwatch"></i>
            <span>{{ canEdit() ? 'Iniciar Pomodoro' : 'Ver Pomodoro' }}</span>
          </a>
        </div>

        @if (highPriorityOpen().length === 0) {
          <div class="empty-state">
            <i class="bi bi-flag"></i>
            <p>Nenhuma tarefa de alta prioridade pendente no momento.</p>
          </div>
        } @else {
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Tarefa</th>
                  <th>Categoria</th>
                  <th>Status</th>
                  <th>Prazo</th>
                </tr>
              </thead>
              <tbody>
                @for (t of highPriorityOpen(); track t.id) {
                  <tr>
                    <td><strong>{{ t.title }}</strong></td>
                    <td>
                      @if (t.category) {
                        <span class="cat-chip">
                          <span class="cat-dot" [style.background-color]="t.category.color"></span>
                          {{ t.category.name }}
                        </span>
                      } @else {
                        <span class="muted">Sem categoria</span>
                      }
                    </td>
                    <td>
                      <span class="badge badge-meal">{{ statusLabel(t.status) }}</span>
                    </td>
                    <td class="tabular-nums">
                      {{ t.due_date ? (t.due_date | date: 'dd/MM/yyyy') : 'Sem data' }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </article>
    </section>
  `,
  styles: `
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 1rem;
    }

    .task-kpi {
      padding: 1.125rem 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .kpi-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .kpi-label {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--text-secondary);
    }

    .kpi-icon {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 1rem;

      &--income {
        background-color: var(--color-income-bg);
        color: var(--color-income);
      }

      &--expense {
        background-color: var(--color-expense-bg);
        color: var(--color-expense);
      }

      &--meal {
        background-color: var(--color-meal-bg);
        color: var(--color-meal);
      }

      &--progress {
        background-color: #dbeafe;
        color: #1d4ed8;
      }
    }

    .kpi-value {
      font-family: var(--font-display);
      font-size: 1.75rem;
      font-weight: 700;
      color: var(--text-strong);
    }

    .kpi-sub {
      font-size: 0.75rem;
      color: var(--text-secondary);
    }

    .charts-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }

    .chart-card {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .chart-header h2,
    .table-header h2 {
      font-size: 1rem;
      font-weight: 700;
      color: var(--text-strong);
    }

    .chart-header p,
    .table-header p {
      font-size: 0.75rem;
      color: var(--text-secondary);
      margin-top: 0.125rem;
    }

    .chart-canvas-box {
      position: relative;
      height: 270px;
      width: 100%;
    }

    .table-header {
      padding: 1rem 1.25rem;
      border-bottom: 1px solid var(--border-hairline);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.75rem;
    }

    .btn-sm {
      min-height: 36px;
      padding: 0.35rem 0.75rem;
      font-size: 0.8125rem;
    }

    .inline-login-link {
      color: inherit;
      font-weight: 700;
      text-decoration: underline;
    }

    @media (max-width: 1100px) {
      .kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    @media (max-width: 900px) {
      .charts-grid {
        grid-template-columns: 1fr;
      }
    }

    @media (max-width: 640px) {
      .kpi-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class TasksDashboardComponent implements OnInit {
  private readonly auth = inject(AuthService);
  readonly tasksService = inject(TasksService);
  readonly theme = inject(ThemeService);
  private readonly destroyRef = inject(DestroyRef);

  readonly canEdit = this.auth.isAuthenticated;

  private readonly statusCanvas =
    viewChild<ElementRef<HTMLCanvasElement>>('statusCanvas');
  private readonly categoryCanvas =
    viewChild<ElementRef<HTMLCanvasElement>>('categoryCanvas');

  private statusChart: Chart | null = null;
  private categoryChart: Chart | null = null;

  readonly counts = computed(() => {
    const res = {
      concluido: 0,
      em_andamento: 0,
      pendente_usuario: 0,
      aguardando: 0,
      cancelado: 0,
    };

    for (const t of this.tasksService.tasks()) {
      res[t.status] = (res[t.status] ?? 0) + 1;
    }
    return res;
  });

  readonly completionRate = computed(() => {
    const total = this.tasksService.tasks().length;
    if (total === 0) return 0;
    return (this.counts().concluido / total) * 100;
  });

  readonly highPriorityOpen = computed(() =>
    this.tasksService
      .tasks()
      .filter(
        (t) =>
          t.is_high_priority &&
          t.status !== 'concluido' &&
          t.status !== 'cancelado'
      )
  );

  readonly byCategory = computed(() => {
    const map = new Map<string, { name: string; color: string; count: number }>();
    for (const t of this.tasksService.tasks()) {
      const name = t.category?.name ?? 'Sem categoria';
      const color = t.category?.color ?? '#64748b';
      const row = map.get(name) ?? { name, color, count: 0 };
      row.count += 1;
      map.set(name, row);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  });

  constructor() {
    effect(() => {
      const canvas = this.statusCanvas()?.nativeElement;
      const c = this.counts();
      const dark = this.theme.isDark();

      if (!canvas || this.tasksService.tasks().length === 0) {
        this.statusChart?.destroy();
        this.statusChart = null;
        return;
      }

      this.renderStatusChart(canvas, c, dark);
    });

    effect(() => {
      const canvas = this.categoryCanvas()?.nativeElement;
      const cats = this.byCategory();
      const dark = this.theme.isDark();

      if (!canvas || cats.length === 0) {
        this.categoryChart?.destroy();
        this.categoryChart = null;
        return;
      }

      this.renderCategoryChart(canvas, cats, dark);
    });

    this.destroyRef.onDestroy(() => {
      this.statusChart?.destroy();
      this.categoryChart?.destroy();
    });
  }

  ngOnInit(): void {
    void Promise.all([
      this.tasksService.loadCategories(),
      this.tasksService.loadTasks(),
    ]);
  }

  statusLabel(status: string): string {
    switch (status) {
      case 'concluido':
        return 'Concluído';
      case 'em_andamento':
        return 'Em andamento';
      case 'pendente_usuario':
        return 'Pendente usuário';
      case 'aguardando':
        return 'Aguardando';
      case 'cancelado':
        return 'Cancelado';
      default:
        return status;
    }
  }

  private renderStatusChart(
    canvas: HTMLCanvasElement,
    c: {
      concluido: number;
      em_andamento: number;
      pendente_usuario: number;
      aguardando: number;
      cancelado: number;
    },
    isDark: boolean
  ): void {
    this.statusChart?.destroy();

    const textColor = isDark ? '#cbd5e1' : '#334155';
    const borderColor = isDark ? '#111827' : '#ffffff';

    this.statusChart = new Chart(canvas, {
      type: 'pie',
      data: {
        labels: [
          'Concluídas',
          'Em andamento',
          'Pendente usuário',
          'Aguardando',
          'Canceladas',
        ],
        datasets: [
          {
            data: [
              c.concluido,
              c.em_andamento,
              c.pendente_usuario,
              c.aguardando,
              c.cancelado,
            ],
            backgroundColor: [
              '#16a34a',
              '#2563eb',
              '#d97706',
              '#64748b',
              '#dc2626',
            ],
            borderColor,
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 350 },
        plugins: {
          legend: {
            position: 'right',
            labels: {
              usePointStyle: true,
              boxWidth: 8,
              color: textColor,
              font: { family: "'DM Sans', sans-serif", size: 12, weight: 600 },
            },
          },
          tooltip: {
            backgroundColor: '#0f172a',
            padding: 10,
          },
        },
      },
    });
  }

  private renderCategoryChart(
    canvas: HTMLCanvasElement,
    cats: { name: string; color: string; count: number }[],
    isDark: boolean
  ): void {
    this.categoryChart?.destroy();

    const textColor = isDark ? '#cbd5e1' : '#334155';
    const tickMuted = isDark ? '#94a3b8' : '#5b6776';
    const gridColor = isDark ? '#1f2a3e' : '#e3e8e5';

    this.categoryChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: cats.map((x) => x.name),
        datasets: [
          {
            label: 'Tarefas',
            data: cats.map((x) => x.count),
            backgroundColor: cats.map((x) => x.color),
            borderRadius: 6,
            barThickness: 22,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 350 },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0f172a',
            padding: 10,
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: gridColor },
            ticks: {
              stepSize: 1,
              color: tickMuted,
              font: { family: "'DM Sans', sans-serif", size: 12 },
            },
          },
          y: {
            grid: { display: false },
            ticks: {
              color: textColor,
              font: { family: "'DM Sans', sans-serif", size: 12, weight: 600 },
            },
          },
        },
      },
    });
  }
}
