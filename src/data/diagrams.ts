/**
 * Diagramas SVG estáticos usados nos conteúdos. São dados confiáveis do próprio
 * projeto (não vêm do usuário), renderizados com dangerouslySetInnerHTML.
 * Paleta: fundo transparente, linhas #1E293B/#334155, texto #F8FAFC/#94A3B8.
 */

const FONT = `font-family="Inter Variable, Inter, system-ui, sans-serif"`;
const MONO = `font-family="JetBrains Mono Variable, JetBrains Mono, monospace"`;

const box = (x: number, y: number, w: number, h: number, stroke: string, label: string, sub = '', fill = '#0E131F') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>` +
  `<text x="${x + w / 2}" y="${y + (sub ? h / 2 - 4 : h / 2 + 5)}" text-anchor="middle" fill="#F8FAFC" font-size="14" font-weight="600" ${FONT}>${label}</text>` +
  (sub ? `<text x="${x + w / 2}" y="${y + h / 2 + 15}" text-anchor="middle" fill="#94A3B8" font-size="11.5" ${MONO}>${sub}</text>` : '');

const arrow = (x1: number, y1: number, x2: number, y2: number, color = '#475569', dashed = false) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="1.5" ${dashed ? 'stroke-dasharray="5 4"' : ''} marker-end="url(#gc-arrow)"/>`;

const defs = `<defs><marker id="gc-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#64748B"/></marker></defs>`;

const svg = (w: number, h: number, body: string, title: string) =>
  `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${title}"><title>${title}</title>${defs}${body}</svg>`;

export const strategyDiagram = svg(
  680,
  250,
  box(20, 95, 150, 60, '#00F5D4', 'ShippingRouter', 'cliente') +
    arrow(170, 125, 250, 125) +
    box(250, 95, 170, 60, '#3B82F6', 'createStrategy()', 'factory') +
    arrow(420, 115, 500, 45) +
    arrow(420, 125, 500, 125) +
    arrow(420, 135, 500, 205) +
    box(500, 18, 160, 54, '#334155', 'PAC', 'calculate()') +
    box(500, 98, 160, 54, '#334155', 'SEDEX', 'calculate()') +
    box(500, 178, 160, 54, '#334155', 'Expressa', 'calculate()'),
  'Strategy com Factory: o roteador pede uma estratégia à fábrica e só conhece o método calculate',
);

export const testPyramidDiagram = svg(
  640,
  260,
  `<polygon points="320,20 410,95 230,95" fill="#0E131F" stroke="#FF2A85" stroke-width="1.5"/>` +
    `<text x="320" y="78" text-anchor="middle" fill="#F8FAFC" font-size="13" font-weight="600" ${FONT}>E2E</text>` +
    `<polygon points="230,103 410,103 480,170 160,170" fill="#0E131F" stroke="#3B82F6" stroke-width="1.5"/>` +
    `<text x="320" y="142" text-anchor="middle" fill="#F8FAFC" font-size="13" font-weight="600" ${FONT}>Integração</text>` +
    `<polygon points="160,178 480,178 550,245 90,245" fill="#0E131F" stroke="#00E676" stroke-width="1.5"/>` +
    `<text x="320" y="217" text-anchor="middle" fill="#F8FAFC" font-size="13" font-weight="600" ${FONT}>Unitários</text>` +
    `<text x="575" y="60" fill="#94A3B8" font-size="12" ${FONT}>lentos, frágeis, poucos</text>` +
    `<text x="575" y="225" fill="#94A3B8" font-size="12" ${FONT}>rápidos, muitos</text>` +
    `<line x1="565" y1="70" x2="565" y2="210" stroke="#334155" stroke-width="1.5" marker-end="url(#gc-arrow)"/>`,
  'Pirâmide de testes: muitos testes unitários, alguns de integração e poucos ponta a ponta',
);

export const cleanArchitectureDiagram = svg(
  640,
  320,
  `<circle cx="320" cy="160" r="150" fill="#07090E" stroke="#334155" stroke-width="1.5"/>` +
    `<circle cx="320" cy="160" r="112" fill="#0B0F19" stroke="#3B82F6" stroke-width="1.5"/>` +
    `<circle cx="320" cy="160" r="74" fill="#0E131F" stroke="#00BBF9" stroke-width="1.5"/>` +
    `<circle cx="320" cy="160" r="38" fill="#141B2D" stroke="#00F5D4" stroke-width="1.5"/>` +
    `<text x="320" y="165" text-anchor="middle" fill="#F8FAFC" font-size="12" font-weight="600" ${FONT}>Entidades</text>` +
    `<text x="320" y="108" text-anchor="middle" fill="#F8FAFC" font-size="12" font-weight="600" ${FONT}>Casos de uso</text>` +
    `<text x="320" y="70" text-anchor="middle" fill="#F8FAFC" font-size="12" font-weight="600" ${FONT}>Adaptadores (controllers, gateways)</text>` +
    `<text x="320" y="30" text-anchor="middle" fill="#94A3B8" font-size="12" ${FONT}>Frameworks · banco · web · UI</text>` +
    `<line x1="520" y1="40" x2="380" y2="150" stroke="#00F5D4" stroke-width="1.5" marker-end="url(#gc-arrow)"/>` +
    `<text x="500" y="290" fill="#00F5D4" font-size="12" ${FONT}>dependências apontam</text>` +
    `<text x="500" y="306" fill="#00F5D4" font-size="12" ${FONT}>sempre para dentro</text>`,
  'Clean Architecture em círculos concêntricos: entidades no centro, casos de uso, adaptadores e frameworks na borda',
);

export const hexagonalDiagram = svg(
  700,
  300,
  `<polygon points="350,40 470,95 470,205 350,260 230,205 230,95" fill="#0E131F" stroke="#3B82F6" stroke-width="2"/>` +
    `<text x="350" y="145" text-anchor="middle" fill="#F8FAFC" font-size="15" font-weight="600" ${FONT}>Núcleo</text>` +
    `<text x="350" y="166" text-anchor="middle" fill="#94A3B8" font-size="12" ${MONO}>CheckoutService</text>` +
    `<circle cx="230" cy="125" r="7" fill="#00F5D4"/><circle cx="230" cy="175" r="7" fill="#00F5D4"/>` +
    `<circle cx="470" cy="125" r="7" fill="#FF2A85"/><circle cx="470" cy="175" r="7" fill="#FF2A85"/>` +
    box(20, 95, 150, 50, '#00F5D4', 'HTTP Controller', 'driving') +
    box(20, 155, 150, 50, '#00F5D4', 'CLI / Fila', 'driving') +
    arrow(170, 120, 222, 125, '#00F5D4') +
    arrow(170, 180, 222, 175, '#00F5D4') +
    box(530, 95, 150, 50, '#FF2A85', 'AlphaPay', 'driven') +
    box(530, 155, 150, 50, '#FF2A85', 'PostgreSQL', 'driven') +
    arrow(478, 125, 528, 120, '#FF2A85') +
    arrow(478, 175, 528, 180, '#FF2A85') +
    `<text x="95" y="240" text-anchor="middle" fill="#94A3B8" font-size="12" ${FONT}>quem chama o núcleo</text>` +
    `<text x="605" y="240" text-anchor="middle" fill="#94A3B8" font-size="12" ${FONT}>o que o núcleo usa</text>`,
  'Arquitetura hexagonal: adaptadores primários chamam portas de entrada do núcleo e o núcleo usa portas de saída implementadas por adaptadores secundários',
);

export const aggregateDiagram = svg(
  640,
  250,
  `<rect x="150" y="20" width="340" height="210" rx="16" fill="none" stroke="#00E676" stroke-width="1.5" stroke-dasharray="6 5"/>` +
    `<text x="166" y="42" fill="#00E676" font-size="12" ${FONT}>fronteira de consistência</text>` +
    box(230, 60, 180, 56, '#00E676', 'CarrinhoDeCompras', 'aggregate root') +
    box(175, 155, 130, 50, '#334155', 'ItemDoCarrinho', 'entidade') +
    box(335, 155, 130, 50, '#334155', 'Money', 'value object') +
    arrow(290, 116, 250, 153) +
    arrow(350, 116, 395, 153) +
    box(500, 75, 125, 50, '#FF2A85', 'Checkout', 'fora') +
    arrow(498, 98, 412, 90, '#FF2A85') +
    `<text x="562" y="148" text-anchor="middle" fill="#94A3B8" font-size="11.5" ${FONT}>só fala com a raiz</text>`,
  'Aggregate: código externo acessa apenas a raiz, que protege as entidades e value objects internos',
);

export const queueDiagram = svg(
  720,
  250,
  box(20, 90, 130, 56, '#00F5D4', 'Produtor', 'publish()') +
    arrow(150, 118, 210, 118) +
    `<rect x="210" y="88" width="220" height="60" rx="10" fill="#0E131F" stroke="#3B82F6" stroke-width="1.5"/>` +
    [0, 1, 2, 3, 4].map((i) => `<rect x="${222 + i * 41}" y="100" width="33" height="36" rx="5" fill="#141B2D" stroke="#334155"/>`).join('') +
    `<text x="320" y="170" text-anchor="middle" fill="#94A3B8" font-size="12" ${FONT}>fila: orders</text>` +
    arrow(430, 118, 500, 118) +
    box(500, 90, 140, 56, '#00E676', 'Consumidor', 'ack / nack') +
    `<path d="M570,146 C570,210 330,215 330,150" fill="none" stroke="#FFB020" stroke-width="1.5" stroke-dasharray="5 4" marker-end="url(#gc-arrow)"/>` +
    `<text x="450" y="212" text-anchor="middle" fill="#FFB020" font-size="12" ${FONT}>nack: volta para a fila</text>` +
    arrow(570, 90, 570, 40, '#FF2A85') +
    box(500, 2, 140, 38, '#FF2A85', 'orders.dlq') +
    `<text x="660" y="70" fill="#FF2A85" font-size="11.5" ${FONT}>esgotou</text>` +
    `<text x="660" y="85" fill="#FF2A85" font-size="11.5" ${FONT}>tentativas</text>`,
  'Fila com ack e nack: mensagens rejeitadas voltam para a fila até esgotar as tentativas e então vão para a dead letter queue',
);

export const pipelineDiagram = svg(
  720,
  220,
  box(10, 80, 110, 50, '#00F5D4', 'install') +
    arrow(120, 105, 160, 60) +
    arrow(120, 105, 160, 150) +
    box(160, 35, 110, 50, '#3B82F6', 'lint') +
    box(160, 125, 110, 50, '#3B82F6', 'test') +
    arrow(270, 60, 320, 100) +
    arrow(270, 150, 320, 110) +
    box(320, 80, 110, 50, '#3B82F6', 'build') +
    arrow(430, 105, 470, 105) +
    box(470, 80, 110, 50, '#FFB020', 'image') +
    arrow(580, 105, 600, 105) +
    box(600, 80, 110, 50, '#00E676', 'deploy') +
    `<text x="215" y="210" text-anchor="middle" fill="#94A3B8" font-size="12" ${FONT}>lint e test rodam em paralelo (mesma onda)</text>`,
  'Pipeline de CI/CD como grafo acíclico: install, depois lint e test em paralelo, build, imagem e deploy',
);

export const loadBalancerDiagram = svg(
  700,
  270,
  box(20, 105, 120, 56, '#94A3B8', 'Clientes') +
    arrow(140, 133, 200, 133) +
    box(200, 105, 150, 56, '#00F5D4', 'Load Balancer', 'WRR + health') +
    arrow(350, 120, 450, 45) +
    arrow(350, 133, 450, 133) +
    arrow(350, 146, 450, 221, '#FF2A85', true) +
    box(450, 18, 190, 54, '#00E676', 'app-1', 'peso 5 · saudável') +
    box(450, 106, 190, 54, '#00E676', 'app-2', 'peso 1 · saudável') +
    box(450, 194, 190, 54, '#FF2A85', 'app-3', 'fora de rotação'),
  'Balanceador de carga distribuindo requisições por peso e ignorando instâncias não saudáveis',
);

export const hashRingDiagram = (() => {
  const nodes = [
    { a: -90, label: 'A', color: '#00F5D4' },
    { a: 10, label: 'B', color: '#3B82F6' },
    { a: 130, label: 'C', color: '#FF2A85' },
    { a: 200, label: 'A', color: '#00F5D4' },
    { a: 300, label: 'C', color: '#FF2A85' },
    { a: 60, label: 'B', color: '#3B82F6' },
  ];
  const keys = [{ a: -40 }, { a: 100 }, { a: 250 }];
  const cx = 200;
  const cy = 140;
  const r = 100;
  const pt = (deg: number, rr = r) => [cx + rr * Math.cos((deg * Math.PI) / 180), cy + rr * Math.sin((deg * Math.PI) / 180)];
  let body = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#334155" stroke-width="2"/>`;
  for (const n of nodes) {
    const [x, y] = pt(n.a);
    const [lx, ly] = pt(n.a, r + 20);
    body += `<circle cx="${x}" cy="${y}" r="9" fill="#0E131F" stroke="${n.color}" stroke-width="2"/><text x="${lx}" y="${ly + 4}" text-anchor="middle" fill="${n.color}" font-size="12" font-weight="600" ${FONT}>${n.label}</text>`;
  }
  for (const k of keys) {
    const [x, y] = pt(k.a);
    body += `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" fill="#F8FAFC" transform="rotate(45 ${x} ${y})"/>`;
  }
  body +=
    `<text x="400" y="80" fill="#F8FAFC" font-size="13" font-weight="600" ${FONT}>Anel de hash (0 … 2³²−1)</text>` +
    `<text x="400" y="104" fill="#94A3B8" font-size="12" ${FONT}>● nós virtuais (cada servidor aparece várias vezes)</text>` +
    `<text x="400" y="126" fill="#94A3B8" font-size="12" ${FONT}>◆ chaves: vão para o próximo nó no sentido horário</text>` +
    `<text x="400" y="148" fill="#94A3B8" font-size="12" ${FONT}>remover um nó move só as chaves dele</text>`;
  return svg(700, 280, body, 'Anel de hash consistente com nós virtuais e chaves atribuídas ao próximo nó no sentido horário');
})();

export const circuitBreakerDiagram = svg(
  700,
  250,
  box(30, 95, 150, 60, '#00E676', 'CLOSED', 'chamadas passam') +
    box(275, 95, 150, 60, '#FF2A85', 'OPEN', 'falha rápido') +
    box(520, 95, 150, 60, '#FFB020', 'HALF_OPEN', 'teste controlado') +
    `<path d="M180,110 C220,70 240,70 273,110" fill="none" stroke="#FF2A85" stroke-width="1.5" marker-end="url(#gc-arrow)"/>` +
    `<text x="226" y="62" text-anchor="middle" fill="#FF2A85" font-size="11.5" ${FONT}>N falhas seguidas</text>` +
    `<path d="M425,110 C465,70 485,70 518,110" fill="none" stroke="#FFB020" stroke-width="1.5" marker-end="url(#gc-arrow)"/>` +
    `<text x="472" y="62" text-anchor="middle" fill="#FFB020" font-size="11.5" ${FONT}>tempo de espera</text>` +
    `<path d="M520,145 C470,190 420,190 425,150" fill="none" stroke="#FF2A85" stroke-width="1.5" marker-end="url(#gc-arrow)"/>` +
    `<text x="472" y="205" text-anchor="middle" fill="#FF2A85" font-size="11.5" ${FONT}>falhou no teste</text>` +
    `<path d="M595,155 C595,240 105,240 105,157" fill="none" stroke="#00E676" stroke-width="1.5" marker-end="url(#gc-arrow)"/>` +
    `<text x="350" y="236" text-anchor="middle" fill="#00E676" font-size="11.5" ${FONT}>M sucessos seguidos</text>`,
  'Máquina de estados do circuit breaker: fechado, aberto e meio aberto',
);

export const sagaDiagram = svg(
  720,
  220,
  box(10, 30, 150, 50, '#00E676', 'Reservar estoque') +
    arrow(160, 55, 200, 55) +
    box(200, 30, 150, 50, '#00E676', 'Cobrar cartão') +
    arrow(350, 55, 390, 55) +
    box(390, 30, 150, 50, '#FF2A85', 'Emitir NF', 'falhou') +
    arrow(465, 80, 465, 120, '#FF2A85') +
    box(390, 125, 150, 50, '#FFB020', 'Estornar cartão') +
    arrow(390, 150, 352, 150, '#FFB020') +
    box(200, 125, 150, 50, '#FFB020', 'Liberar estoque') +
    `<text x="610" y="58" fill="#94A3B8" font-size="12" ${FONT}>ações</text>` +
    `<text x="610" y="154" fill="#FFB020" font-size="12" ${FONT}>compensações</text>` +
    `<text x="610" y="170" fill="#FFB020" font-size="12" ${FONT}>(ordem reversa)</text>`,
  'Saga orquestrada: quando um passo falha, as compensações dos passos concluídos rodam em ordem reversa',
);

export const traceDiagram = (() => {
  const rows = [
    { name: 'GET /checkout', start: 0, end: 420, depth: 0, color: '#00F5D4' },
    { name: 'auth.verify', start: 10, end: 60, depth: 1, color: '#3B82F6' },
    { name: 'cart.load', start: 70, end: 140, depth: 1, color: '#3B82F6' },
    { name: 'payment.charge', start: 150, end: 400, depth: 1, color: '#FF2A85' },
    { name: 'gateway.http', start: 170, end: 390, depth: 2, color: '#FF2A85' },
  ];
  const scale = 1.05;
  let body = '';
  rows.forEach((r, i) => {
    const y = 20 + i * 38;
    body +=
      `<text x="${16 + r.depth * 14}" y="${y + 17}" fill="#F8FAFC" font-size="12" ${MONO}>${r.name}</text>` +
      `<rect x="${200 + r.start * scale}" y="${y + 4}" width="${(r.end - r.start) * scale}" height="18" rx="4" fill="${r.color}" fill-opacity="0.22" stroke="${r.color}"/>` +
      `<text x="${206 + r.start * scale}" y="${y + 17}" fill="#F8FAFC" font-size="11" ${MONO}>${r.end - r.start} ms</text>`;
  });
  body += `<text x="200" y="215" fill="#94A3B8" font-size="12" ${FONT}>caminho crítico: GET /checkout → payment.charge → gateway.http</text>`;
  return svg(660, 230, body, 'Árvore de spans de um trace distribuído em formato de cascata');
})();
