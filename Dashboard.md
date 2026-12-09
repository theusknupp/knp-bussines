

# Visualização de Dados

Crie visualizações de dados claras, acessíveis e impactantes. Esta habilidade reúne os princípios para projetar gráficos e dashboards que transformam números e estatísticas em padrões, tendências e insights fáceis de entender e agir.

## Princípios Fundamentais

### 1. Design Orientado aos Dados (Data-First)
- Compreenda a estrutura dos dados antes de desenhar a interface.
- Deixe a natureza do dado definir o tipo de visualização, e não o contrário.
- Considere atualizações dinâmicas dos dados e transições suaves.

### 2. Codificação Visual
- **Posição**: Mais precisa para leitura humana (eixos X e Y).
- **Comprimento**: Gráficos de barras, ideais para comparações diretas.
- **Ângulo**: Gráficos de pizza/rosca (use com extrema moderação).
- **Área**: Gráficos de bolhas.
- **Cor**: Diferenciação de categorias ou gradientes para intensidade de valores.

### 3. Acessibilidade
- Nunca dependa exclusivamente da cor para transmitir significado (combine com ícones, sinais `+`/`-` ou rótulos).
- Adicione rótulos diretos e tooltips detalhados.
- Garanta contraste adequado ($\ge 4.5:1$), navegação por teclado e textos alternativos nos elementos gráficos.

## Guia de Seleção de Gráficos

Comece sempre pela pergunta que você quer responder:
- **"Quanto?" (Comparação de valores)** $\rightarrow$ Gráfico de Barras horizontais ou Colunas.
- **"Ao longo do tempo?" (Tendência/Projeção)** $\rightarrow$ Gráfico de Linha ou Área.
- **"Partes de um todo?" (Composição)** $\rightarrow$ Barras empilhadas, Treemap ou Rosca (máximo 5 categorias).
- **"Como se relacionam?"** $\rightarrow$ Gráfico de Dispersão (*Scatter*).
- **"Como os dados se distribuem?"** $\rightarrow$ Histograma ou Box plot.

## Diretrizes de Design e Implementação (Chart.js / Angular)

### Paleta de Cores
- Limite o uso a no máximo **5 a 7 cores** distintas para categorias; agrupe o excedente em "Outros".
- Utilize paletas sequenciais para dados contínuos e cores semânticas consistentes para positivo/negativo.

### Tipografia
- **12px a 14px** para rótulos de eixos e legendas.
- **16px a 18px** para títulos de gráficos e cards.
- Utilize sempre números tabulares (`font-variant-numeric: tabular-nums`) para alinhamento perfeito de valores monetários.
- Garanta taxa de contraste mínima de **4.5:1**.

### Interatividade e Responsividade
- **Tooltips interativos**: Exiba detalhes precisos (valor exato em `R$` e percentual correspondente) ao passar o mouse ou tocar no ponto/barra.
- **Filtros e Drill-down**: Permita clicar para filtrar ou alternar períodos/carteiras sem recarregar a página.
- **Transições**: Animações suaves de **300ms a 400ms** ao atualizar filtros ou carregar os gráficos.
- **Responsividade**: Configure `responsive: true` e `maintainAspectRatio: false` nos containers dos gráficos, ajustando a quantidade de marcações (*ticks*) nos eixos em telas menores e garantindo áreas de toque de no mínimo **44px** no mobile.

## Boas Práticas Obrigatórias

- **Mostre os dados com clareza:** Remova toda poluição visual desnecessária (*chart junk* — grades pesadas, bordas redundantes, efeitos 3D ou sombras excessivas dentro dos gráficos). Use escalas consistentes (começando em zero para gráficos de barras) e forneça contexto (o que aquele número significa em relação à meta ou ao mês anterior).
- **Legendas e Rótulos:** Posicione legendas de forma limpa (topo ou base) e formate os eixos com abreviações monetárias claras (`R$ 1,5 mil`).