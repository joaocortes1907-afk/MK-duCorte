# Documentação de Requisitos — Sistema MK duCorte

| Campo | Detalhe |
| :--- | :--- |
| **Projeto** | Sistema Próprio de Agendamento e Gestão — Barbearia MK duCorte |
| **Cliente** | Barbearia MK duCorte (Palmas/TO — Quadra ARSO 121, Av. LO 27, 20, ao lado do Medalhão de Ouro) |
| **Versão** | 1.1 (MVP Web + PWA + Conta/Fidelidade + Desconto na Comanda + Rebrand Oficial) |
| **Fuso Horário Oficial** | `America/Araguaina` (UTC-03:00) |
| **Ambiente de Produção** | Vercel + Neon PostgreSQL (`https://mk-ducorte12.vercel.app`) |

---

## 1. Objetivo e Contexto de Negócio

Substituir o aplicativo de terceiros (AppBarber) por uma plataforma **100% própria** da Barbearia MK duCorte, garantindo:
- Eliminação de dependência externa e de instabilidades/perda de agendamentos causadas por terceiros;
- Identidade visual autoral baseada na logo oficial (paleta monocromática em preto, grafite e branco de alto contraste, sem marcas de terceiros);
- Posse total do banco de dados de clientes, atendimentos e histórico financeiro;
- Operação unificada para **PC (bancada)** e **Celular (PWA instalável)**, preparada para evolução futura para aplicativo nativo (App Store e Google Play).

---

## 2. Escopo do Produto

### 2.1 Escopo Entregue (Fase 1 — MVP Web + PWA)
- Vitrine pública da barbearia e agendamento online em 3 passos;
- Consulta e cancelamento de agendamentos pelo cliente;
- Cadastro/login de clientes e programa de pontos de fidelidade;
- Painel administrativo autenticado com Agenda (Dia/Semana), Encaixe Manual, Bloqueio de Horários, Cancelamento por Imprevisto e Fechamento de Emergência;
- Fechamento de Comanda (Checkout) com ajuste de serviços, seleção de método de pagamento e **Desconto / Valor Combinado**;
- Dashboard Financeiro completo (KPIs, gráfico evolutivo, breakdown por método de pagamento e gestão de despesas);
- Gestão de catálogo de serviços e expediente semanal.

### 2.2 Fora de Escopo Atual (Fase 2 — Aplicativo Nativo)
- Envio automático de notificações push / lembretes automáticos (adiado para a fase de aplicativo nativo);
- Publicação nas lojas App Store e Google Play;
- Envio automático de mensagens via WhatsApp API paga (Evolution/Meta);
- Gateway de pagamento online (Pix/Cartão no app), pacotes/assinaturas e controle de estoque.

---

## 3. Atores (Perfis de Usuário)

| Ator | Descrição |
| :--- | :--- |
| **Cliente Visitante** | Pessoa que acessa o site público sem login para consultar serviços, agendar horário e acompanhar/cancelar reservas via código + WhatsApp. |
| **Cliente Autenticado** | Cliente com conta cadastrada (`/perfil`) que possui preenchimento automático no agendamento, histórico isolado em `/meus-agendamentos` e acúmulo de pontos de fidelidade. |
| **Barbeiro Administrador** | Gestor autenticado no painel (`/admin`) com controle total sobre agenda, encaixes, bloqueios, fechamento de comanda (com desconto), financeiro, serviços e horários. |

---

## 4. Requisitos Funcionais (RF)

### Módulo A — Vitrine Pública e Fluxo de Agendamento
- **RF01 — Exibição institucional da barbearia:** O sistema deve exibir na página inicial (`/`) a logo oficial, nome *MK duCorte*, avaliação `5.0 ★`, status em tempo real (*Aberto para agendamentos* ou *Fechado por imprevisto*), endereço completo com referência (*Ao lado do Medalhão de Ouro*), link para Google Maps, expediente semanal, comodidades, formas de pagamento aceitas e botão direto para WhatsApp.
- **RF02 — Catálogo de serviços com busca e ordenação:** O cliente deve visualizar apenas serviços ativos (`isActive = true`), podendo filtrar por texto e ordenar por Padrão, Nome ou Valor, exibindo preço formatado em BRL e duração.
- **RF03 — Seleção múltipla de serviços (Passo 1):** O cliente deve poder selecionar 1 ou mais serviços no mesmo agendamento, com cálculo automático em tempo real do valor total e da duração total.
- **RF04 — Escolha de data e horário livre (Passo 2):** O sistema deve exibir datas disponíveis até **30 dias à frente** e listar apenas horários válidos calculados no backend conforme expediente, almoço, bloqueios e agendamentos ativos.
- **RF05 — Confirmação e geração de código (Passo 3):** O cliente deve informar Nome e WhatsApp (com máscara BR). Se estiver autenticado, os dados devem vir preenchidos automaticamente. Ao confirmar, o sistema deve gerar um código único (ex.: `MK-4F9A`), salvar a referência no `localStorage` (para visitantes) e oferecer atalho para falar no WhatsApp.
- **RF06 — Bloqueio de novos agendamentos em modo emergência:** Quando a barbearia estiver fechada por imprevisto, a UI pública deve exibir um aviso destacado e a API deve rejeitar novas reservas com status `409 Conflict`.

### Módulo B — Consulta e Cancelamento pelo Cliente
- **RF07 — Listagem de agendamentos do cliente:** Em `/meus-agendamentos`, clientes autenticados devem visualizar exclusivamente os agendamentos vinculados à sua conta; visitantes devem ver os agendamentos salvos no dispositivo (`localStorage`).
- **RF08 — Consulta manual segura:** O sistema deve permitir consultar um agendamento informando **WhatsApp + Código de Consulta**, impedindo que terceiros acessem ou cancelem reservas usando apenas o telefone de outra pessoa.
- **RF09 — Cancelamento online com janela mínima:** O cliente deve poder cancelar agendamentos futuros enquanto faltar pelo menos o tempo mínimo configurado (`minCancelNoticeMin`, padrão 2 horas). Abaixo desse prazo, o cancelamento online deve ser bloqueado e substituído por um botão direto para avisar o barbeiro no WhatsApp.

### Módulo C — Conta do Cliente e Programa de Fidelidade
- **RF10 — Cadastro e autenticação de cliente:** O sistema deve permitir criar conta em `/perfil` com Nome, E-mail, WhatsApp e Senha (armazenada com hash `bcryptjs`), além de login e logout via cookie `HttpOnly`.
- **RF11 — Gestão de perfil e conta:** O cliente autenticado deve poder editar nome/telefone, alterar a senha atual e excluir a própria conta mediante confirmação.
- **RF12 — Acúmulo automático de pontos:** Ao concluir um atendimento no checkout, caso o agendamento esteja vinculado a uma conta de cliente (por `clientId` ou telefone cadastrado), o sistema deve creditar pontos proporcionalmente ao valor efetivamente pago.
- **RF13 — Extrato de fidelidade:** O cliente deve visualizar em `/perfil` seu saldo atual de pontos, progresso de ciclo e histórico de transações de pontos (`LoyaltyTransaction`).
- **RF14 — Isolamento de dados entre contas:** O login com diferentes contas no mesmo navegador não deve misturar ou exibir agendamentos de outro cliente.

### Módulo D — Autenticação e Gestão de Agenda do Barbeiro
- **RF15 — Login administrativo e proteção de rotas:** O acesso a `/admin/*` (exceto `/admin/login`) e `/api/admin/*` deve exigir sessão válida de barbeiro autenticado via cookie `HttpOnly`.
- **RF16 — Visualização da agenda (Dia e Semana):** O barbeiro deve visualizar agendamentos e bloqueios em modo **Dia** ou **Semana**, com navegação anterior/próximo e filtros por status (`CONFIRMED`, `IN_CHAIR`, `COMPLETED`, `CANCELLED_CLIENT`, `CANCELLED_BARBER`).
- **RF17 — Transição de status do atendimento:** O barbeiro deve poder marcar um agendamento confirmado como *Na cadeira* (`IN_CHAIR`) ou iniciar diretamente o fechamento da comanda.
- **RF18 — Encaixe manual:** O barbeiro deve poder registrar agendamentos presenciais ou recebidos por WhatsApp (`source = WALK_IN`), com validação de conflito de horário e opção consciente de confirmação em caso de sobreposição.
- **RF19 — Bloqueio de horários:** O barbeiro deve poder criar e remover bloqueios de intervalo (`TimeBlock`, ex.: almoço, folga, compromisso), removendo imediatamente esses horários da disponibilidade pública.
- **RF20 — Cancelamento por imprevisto:** Ao cancelar um agendamento pelo painel, o barbeiro deve selecionar um motivo obrigatório (*Imprevisto pessoal, Problema de saúde, Falta de energia/água, Atraso na agenda, Outro*), informar observação opcional, escolher se o horário fica livre ou bloqueado e receber um botão de WhatsApp com mensagem educada pré-preenchida.
- **RF21 — Fechamento de emergência da barbearia:** O barbeiro deve poder ativar/desativar o modo de fechamento por imprevisto (`isEmergencyClosed` + motivo opcional), mantendo os agendamentos já marcados acessíveis no painel.

### Módulo E — Fechamento de Comanda e Desconto / Valor Combinado
- **RF22 — Conferência e ajuste de serviços no checkout:** No modal de **Fechar Comanda**, o barbeiro deve poder adicionar ou remover serviços realizados, recalculando automaticamente o subtotal.
- **RF23 — Aplicação de desconto ou valor combinado:** O barbeiro deve poder conceder um desconto informando **Desconto (R\$)** ou digitando diretamente o **Valor combinado (R\$)** fechado com o cliente (campos sincronizados em tempo real), com opção de registrar uma **Observação do desconto** (ex.: *"Cliente parceiro"*).
- **RF24 — Seleção obrigatória de método de pagamento:** Para concluir a comanda, o barbeiro deve selecionar o método de pagamento (`PIX`, `CREDIT_CARD`, `DEBIT_CARD` ou `CASH`).
- **RF25 — Registro e exibição do desconto:** Ao confirmar, o sistema deve gravar `status = COMPLETED`, `paidAt`, `paymentMethod`, `discountCents`, `discountNote` e `totalCents` (valor líquido recebido), exibindo o badge de desconto e a observação diretamente no card do atendimento concluído (desktop e mobile).

### Módulo F — Dashboard Financeiro e Despesas
- **RF26 — Filtros de período financeiro:** O painel `/admin/financeiro` deve permitir filtrar por **Dia**, **Semana (segunda a domingo)**, **Mês** e **Ano** com navegação anterior/próximo no fuso `America/Araguaina`.
- **RF27 — Indicadores (KPIs):** Exibir Lucro Líquido (`Faturamento Bruto - Despesas`), Faturamento Bruto (soma de `totalCents` dos atendimentos `COMPLETED` pelo `paidAt`), Despesas Totais, Quantidade de Atendimentos e Ticket Médio (retornando `R$ 0,00` quando houver 0 atendimentos, sem `NaN`).
- **RF28 — Gráfico evolutivo e detalhamento por pagamento:** Exibir gráfico responsivo (Recharts) comparando faturamento e despesas no período e distribuição em R\$ e percentual (%) por método de pagamento.
- **RF29 — Gestão de despesas:** Permitir cadastrar, listar e excluir despesas informando descrição, categoria, valor em R\$ e data.

### Módulo G — Catálogo de Serviços e Expediente
- **RF30 — CRUD de serviços:** Permitir criar, editar (nome, preço, duração) e ativar/pausar serviços em `/admin/servicos`, utilizando desativação lógica (`isActive = false`) quando houver histórico para preservar a integridade financeira.
- **RF31 — Configuração de expediente semanal:** Permitir configurar para cada dia da semana (Domingo a Sábado) se está aberto/fechado, horário de abertura, fechamento e intervalo de almoço opcional.
- **RF32 — Configuração da política de cancelamento:** Permitir alterar a janela mínima de cancelamento online pelo cliente (`minCancelNoticeMin`).

---

## 5. Regras de Negócio (RN)

- **RN01 — Grade fixa de 15 minutos:** O motor de disponibilidade deve gerar horários em incrementos fixos de 15 minutos (`09:00`, `09:15`, `09:30`...) para suportar serviços de 15 minutos (ex.: Barba).
- **RN02 — Validade de slot:** Um horário inicial `S` com duração total `D` só é válido se:
  1. `S >= abertura` e `S + D <= fechamento`;
  2. Não sobrepor o intervalo de almoço configurado;
  3. Não sobrepor nenhum `TimeBlock` nem agendamento com status `CONFIRMED` ou `IN_CHAIR` (`startA < endB && endA > startB`);
  4. Para o dia atual, `S >= agora + 30 min` no fuso `America/Araguaina`.
- **RN03 — Proteção contra concorrência (Double-Booking):** A rota `POST /api/appointments` deve revalidar expediente, modo emergência e ausência de conflito dentro de uma transação de banco (`prisma.$transaction`), retornando `409 Conflict` caso o horário tenha sido ocupado simultaneamente.
- **RN04 — Precisão monetária em centavos:** Todos os valores monetários (`priceCents`, `totalCents`, `discountCents`, `amountCents`) devem ser armazenados e calculados exclusivamente como inteiros em centavos (`Int`) — nunca `Float`.
- **RN05 — Snapshot histórico de serviços:** Ao criar ou atualizar os itens de um agendamento (`AppointmentService`), o sistema deve gravar `serviceName`, `priceCents` e `durationMin` do momento, garantindo que futuras alterações de preço no catálogo não alterem o faturamento passado.
- **RN06 — Regras de desconto no checkout:**
  - `discountCents` deve ser um inteiro `>= 0` e `<= subtotalCents` (suportando inclusive cortesia total de 100%, resultando em `totalCents = 0`);
  - Descontos negativos, fracionários ou superiores ao subtotal devem ser rejeitados pela API com `400 Bad Request`;
  - Quando `discountCents === 0`, `discountNote` deve ser salvo como `null`;
  - `totalCents` persiste sempre o valor efetivamente pago (`subtotalCents - discountCents`).
- **RN07 — Regra de pontuação de fidelidade:** O cliente ganha `Math.floor(totalCents / 100)` pontos (1 ponto a cada R\$ 1,00 efetivamente pago após desconto). Em cortesias de `R$ 0,00`, nenhum ponto é creditado, e atendimentos já concluídos não podem pontuar em duplicidade.
- **RN08 — Janela mínima de cancelamento:** Cancelamentos pelo cliente são permitidos somente se `(startAt - agora) >= minCancelNoticeMin`.
- **RN09 — Normalização de telefone brasileiro:** O sistema aceita entrada com máscara no frontend, valida 10 ou 11 dígitos brasileiros via Zod e persiste normalizado com DDI `55` (ex.: `5563984285282`) para uso consistente em buscas e links `wa.me`.
- **RN10 — Integridade de despesas e lucro:** O lucro líquido do período é calculado estritamente como `Faturamento Bruto (COMPLETED por paidAt) - Despesas (por date)`.

---

## 6. Requisitos Não-Funcionais (RNF)

- **RNF01 — Segurança e Autenticação:** Senhas criptografadas com `bcryptjs`; sessões separadas para barbeiro e cliente assinadas com JWT (`jose`) em cookies `HttpOnly`, `SameSite=Lax` e `Secure` em produção.
- **RNF02 — Validação rigorosa de entradas:** Todos os payloads de API devem ser validados com **Zod** no servidor antes de qualquer operação de banco.
- **RNF03 — Fuso horário determinístico:** Todos os cálculos de agenda, disponibilidade, cancelamento e filtros financeiros devem operar de forma consistente no fuso `America/Araguaina`, independentemente do fuso do servidor (ex.: UTC na Vercel).
- **RNF04 — Responsividade Mobile-First:** Layout adaptado para desktop (2 colunas na vitrine e sidebar fixa no `/admin`) e smartphone (bottom navigation fixa no `/admin`, sem overflow horizontal em telas de `375px` e alvos de toque `>= 44px`).
- **RNF05 — Identidade Visual Própria:** Tema Dark Mode monocromático (`#070708`, `#111113`, `#242428`, destaque `#FAFAFA`) derivado da logo oficial `/logo-mk.jpg`, com marca d'água sutil e cores semânticas restritas a estados funcionais (`#22C55E`, `#F59E0B`, `#EF4444`).
- **RNF06 — PWA Instalável:** Manifesto web (`public/manifest.json`), metadados iOS/Android e ícones monocromáticos configurados para instalação direta na tela inicial.
- **RNF07 — Localização:** Interface 100% em `pt-BR`, valores monetários formatados via `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })` e ícones padronizados (`lucide-react`).
- **RNF08 — Compatibilidade de Banco de Dados:** Schema Prisma compatível com **PostgreSQL (Neon)** em produção, utilizando valores padrão seguros (`@default(0)` / campos opcionais) para evolução sem perda de dados.
- **RNF09 — Testabilidade e Qualidade de Código:** TypeScript com `strict: true` (zero erros no `tsc --noEmit`) e cobertura de testes unitários automatizados (Vitest) para as regras críticas de domínio.
- **RNF10 — Disponibilidade em Nuvem:** Deploy contínuo automatizado via GitHub → Vercel com banco gerenciado Neon.

---

## 7. Modelo de Dados (Resumo das Entidades)

| Entidade | Responsabilidade |
| :--- | :--- |
| `ShopSettings` | Configurações da barbearia (nome, endereço, telefone, janela de cancelamento, modo emergência, comodidades e pagamentos). |
| `Barber` | Profissionais administradores com acesso autenticado ao painel. |
| `BusinessHours` | Expediente semanal (dia da semana, abertura, fechamento e almoço opcional). |
| `Service` | Catálogo de serviços com preço em centavos, duração em minutos e status `isActive`. |
| `Client` | Contas de clientes autenticados com saldo acumulado de `loyaltyPoints`. |
| `LoyaltyTransaction` | Extrato auditável de créditos de pontos vinculados a atendimentos concluídos. |
| `Appointment` | Agendamentos com código único, horários, status, método de pagamento, `discountCents`, `discountNote` e `totalCents`. |
| `AppointmentService` | Snapshot imutável dos serviços executados em cada atendimento. |
| `TimeBlock` | Bloqueios manuais de agenda do barbeiro. |
| `Expense` | Lançamentos de despesas operacionais para apuração do lucro líquido. |

---

## 8. Matriz de Verificação (Regras Críticas vs. Testes Automatizados)

| Regra / Requisito | Suíte de Teste | Status |
| :--- | :--- | :--- |
| `RN01`, `RN02` — Grade 15 min, almoço, bloqueios, antecedência e overlap | [`tests/slots.test.ts`](./tests/slots.test.ts) | Aprovado (6 testes) |
| `RN08` — Janela mínima de cancelamento (2h) | [`tests/cancellation.test.ts`](./tests/cancellation.test.ts) | Aprovado (3 testes) |
| `RN04`, `RN10` — KPIs financeiros em centavos e Ticket Médio com 0 atendimentos | [`tests/finance.test.ts`](./tests/finance.test.ts) | Aprovado (2 testes) |
| `RN04`, `RN06`, `RF23` — Desconto / valor combinado no checkout e validação Zod | [`tests/checkout-discount.test.ts`](./tests/checkout-discount.test.ts) | Aprovado (12 testes) |
| `RN09` — Normalização e máscara de telefone BR (DDI 55) | [`tests/phone.test.ts`](./tests/phone.test.ts) | Aprovado (3 testes) |
