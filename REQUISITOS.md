# Documentação de Requisitos — Sistema MK duCorte

| Campo | Detalhe |
| :--- | :--- |
| **Projeto** | Sistema Próprio de Agendamento e Gestão — Barbearia MK duCorte |
| **Cliente** | Barbearia MK duCorte (Palmas/TO — Quadra ARSO 121, Av. LO 27, 20, ao lado do Medalhão de Ouro) |
| **Versão** | 2.1 (Multi-Barbeiro 4 Cadeiras + RBAC + Produtos & Comissão 50% + Avaliações de Barbeiros + Fidelidade com Resgate + `NO_SHOW` + Mini-CRM + Reagendamento) |
| **Fuso Horário Oficial** | `America/Araguaina` (UTC-03:00) |
| **Ambiente de Produção** | Vercel + Neon PostgreSQL (`https://mk-ducorte12.vercel.app`) |

---

## 1. Objetivo e Contexto de Negócio

Substituir o aplicativo de terceiros (AppBarber) por uma plataforma **100% própria** da Barbearia MK duCorte, garantindo:
- Eliminação de dependência externa e de instabilidades/perda de agendamentos causadas por terceiros;
- Identidade visual autoral baseada na logo oficial (visual editorial dark com fundo WebGL, tipografia Outfit/Plus Jakarta e destaques dourados refinados, sem marcas de terceiros);
- Operação completa para **4 barbeiros simultâneos** (**Mikael — Dono** + **3 barbeiros da equipe**), com permissões e comissões separadas;
- Posse total do banco de dados de clientes, histórico de atendimentos, fichas técnicas de corte, fidelidade e financeiro;
- Operação unificada para **PC (bancada)** e **Celular (PWA instalável)**, pronta para evolução para aplicativo nativo (App Store e Google Play).

---

## 2. Escopo do Produto

### 2.1 Escopo Entregue (Fase 1 — Plataforma Web + PWA)
- Vitrine pública da barbearia (desktop e mobile com menu compacto de 3 pontos) e agendamento online em 3 passos com **escolha de barbeiro** ou *"Sem preferência"*;
- Consulta, cancelamento e **reagendamento rápido** pelo cliente;
- Cadastro/login de clientes e **Programa de Fidelidade completo** (acúmulo + catálogo de prêmios + resgate real no checkout);
- Painel administrativo autenticado com **RBAC (Dono `ADMIN` vs. Barbeiro `BARBER`)**:
  - **Agenda (Dia/Semana)** por barbeiro ou visão consolidada (Dono), Encaixe Manual, Bloqueio de Horários, Controle de Faltas (`NO_SHOW`), **Reagendamento Rápido**, Cancelamento por Imprevisto (WhatsApp pronto) e Fechamento de Emergência;
  - **Fechamento de Comanda (Checkout) e Produtos:** ajuste de serviços, adição de **produtos vendidos** com baixa atômica no estoque, **Venda Avulsa de Balcão**, método de pagamento, **Calculadora de Troco (Dinheiro)**, **Desconto / Valor Combinado** e **Resgate de Pontos de Fidelidade**;
- **Avaliação dos Barbeiros pelos Clientes:** avaliação de 1 a 5 estrelas + comentário opcional em `/meus-agendamentos` após conclusão, com nota média exibida nos botões dos barbeiros na vitrine, seção de avaliações recentes e painel de Equipe;
  - **Mini-CRM (`/admin/clientes`)** com histórico unificado por WhatsApp, LTV, filtro de **sumidos (+30 dias)** com mensagem pronta de reativação, **Ficha Técnica do Corte** e configuração de prêmios de fidelidade;
  - **Dashboard Financeiro** com KPIs, gráfico evolutivo, breakdown por pagamento, despesas (Dono) e **Produção & Comissões por Barbeiro** (visão individual para cada barbeiro);
  - **Gestão de Equipe (`/admin/equipe`)**, Serviços (`/admin/servicos`) e Horários (`/admin/horarios`) exclusivas do Dono;
- Segurança de acesso administrativo (remoção do link público do painel, `robots.txt` + meta `noindex`).

### 2.2 Escopo Futuro (Fase 2 — Aplicativo Nativo & Evoluções)
- Publicação nas lojas **App Store** e **Google Play** com **Login Unificado por Permissão** (`CLIENT`, `BARBER`, `ADMIN`);
- Envio automático de notificações push (lembretes 24h/2h antes, alertas de reagendamento/cancelamento e ciclo de retorno);
- Pacote formal de **LGPD** (página `/privacidade`, consentimento registrado, exportação de dados e anonimização ao excluir conta);
- Clube de assinatura recorrente (*Clube MK*), fila de espera e sinal via Pix anti-no-show.

---

## 3. Atores (Perfis de Usuário)

| Ator | Perfil (`role`) | Responsabilidades e Permissões |
| :--- | :---: | :--- |
| **Cliente Visitante** | — | Consulta serviços, escolhe barbeiro/horário, agenda sem login obrigatório e acompanha/reagenda/cancela via **WhatsApp + Código**. |
| **Cliente Autenticado** | `CLIENT` | Possui autopreenchimento no agendamento, histórico isolado em `/meus-agendamentos`, saldo/extrato de pontos e acompanhamento de metas de prêmios em `/perfil`. |
| **Barbeiro da Equipe** | `BARBER` | Acessa exclusivamente a **própria agenda** (atendimentos, encaixes, bloqueios, `NO_SHOW`, reagendar e fechar comanda), **Clientes** (ficha técnica) e **Meu Financeiro** (apenas própria produção e comissão). Sem acesso a despesas da loja, caixa de colegas ou configurações gerais. |
| **Dono / Administrador** | `ADMIN` | Controle total: agenda dos 4 barbeiros com filtro, financeiro consolidado + despesas + comissões da equipe, Mini-CRM + prêmios de fidelidade, serviços, horários, modo emergência e gestão da **Equipe (`/admin/equipe`)**. |

---

## 4. Requisitos Funcionais (RF)

### Módulo A — Vitrine Pública e Fluxo de Agendamento Multi-Barbeiro
- **RF01 — Vitrine institucional da barbearia:** Exibir na página inicial (`/`) a logo oficial, marca *MK duCorte*, status em tempo real (*Aberto para agendamentos* / *Fechado por imprevisto*), endereço com referência (*Ao lado do Medalhão de Ouro*), mapa/rota no Google Maps, expediente semanal, comodidades, formas de pagamento e atalho direto para WhatsApp.
- **RF02 — Navegação limpa e segura (Desktop e Mobile):** Exibir menu desktop sem link público para `/admin`; no mobile (`<= 800px`), exibir apenas **Perfil** e um menu compacto de **3 pontos (`⋮`)** contendo *Meus Agendamentos*, *A barbearia*, *Serviços* e *Onde estamos*.
- **RF03 — Catálogo de serviços com busca e ordenação:** Listar apenas serviços ativos (`isActive = true`), com filtro por texto e ordenação por Padrão, Nome ou Valor, exibindo preço em BRL e duração.
- **RF04 — Seleção múltipla de serviços (Passo 1):** Permitir selecionar 1 ou mais serviços no mesmo agendamento, somando automaticamente valor e duração total.
- **RF05 — Escolha de barbeiro, data e horário livre (Passo 2):** Permitir escolher entre **"Sem preferência"** (primeiro barbeiro livre) ou um dos barbeiros ativos (**Mikael**, **Barbeiro 2**, **Barbeiro 3**, **Barbeiro 4**), exibindo datas até **30 dias à frente** e horários disponíveis calculados no backend conforme a agenda do(s) profissional(is).
- **RF06 — Confirmação e código de consulta (Passo 3):** Informar Nome e WhatsApp (autopreenchidos se logado), exibir resumo com profissional escolhido, gerar código único (ex.: `MK-4F9A`), salvar referência no `localStorage` (visitantes) e oferecer atalho para WhatsApp.
- **RF07 — Bloqueio em modo emergência:** Quando a barbearia estiver fechada por imprevisto, exibir aviso na vitrine e rejeitar novos agendamentos na API com `409 Conflict`.

### Módulo B — Consulta, Reagendamento e Cancelamento pelo Cliente
- **RF08 — Listagem de agendamentos do cliente:** Em `/meus-agendamentos`, exibir o nome do profissional (`barberName`) e status (incluindo `NO_SHOW` — *Faltou*). Clientes autenticados veem apenas seus agendamentos; visitantes veem reservas do `localStorage`.
- **RF09 — Consulta manual segura:** Permitir localizar reserva informando **WhatsApp + Código de Consulta**, impedindo visualização ou alteração por terceiros apenas com o telefone.
- **RF10 — Cancelamento online com janela mínima:** Permitir cancelamento enquanto faltar pelo menos `minCancelNoticeMin` (padrão 2h); abaixo desse prazo, desabilitar o botão e exibir atalho para avisar no WhatsApp.
- **RF11 — Reagendamento rápido pelo cliente:** Em agendamentos futuros `CONFIRMED` dentro do prazo permitido (`minCancelNoticeMin`), exibir botão **"Reagendar"** que abre modal com datas de 30 dias e horários livres do barbeiro vinculado (`POST /api/appointments/[code]/reschedule`), atualizando `startAt` e `endAt` atomicamente sem duplicar reserva.
- **RF11b — Avaliação dos barbeiros pelos clientes:** Em atendimentos com status `COMPLETED` ainda não avaliados em `/meus-agendamentos`, exibir botão **"Avaliar Barbeiro"** (1 a 5 estrelas + comentário opcional de até 300 caracteres → `POST /api/appointments/[code]/review`), validando posse (sessão autenticada ou telefone + código) e unicidade (1 avaliação por atendimento). Exibir nota média (`★ X.X`) nos botões dos barbeiros na vitrine (`/`), seção de avaliações recentes e na aba **Equipe**.

### Módulo C — Conta do Cliente e Programa de Fidelidade (Acúmulo + Resgate)
- **RF12 — Cadastro, login e gestão da conta:** Permitir criar conta em `/perfil` (Nome, E-mail, WhatsApp, Senha `bcryptjs`), editar perfil, trocar senha e excluir conta.
- **RF13 — Acúmulo automático de pontos:** Ao concluir atendimento no checkout, creditar **1 ponto por R\$ 1,00 efetivamente pago** (`Math.floor(totalCents / 100)`) na conta vinculada por `clientId` ou telefone.
- **RF14 — Catálogo de prêmios e progresso de resgate:** Exibir em `/perfil` os prêmios ativos (ex.: *Barba Grátis — 200 pts* e *Corte Grátis — 300 pts*) com barra de progresso individual, pontos faltantes e selo *"Disponível!"* quando o cliente atingir a meta.
- **RF15 — Extrato auditável de fidelidade:** Exibir histórico diferenciando visualmente pontos ganhos (`+pts`) e resgates realizados (`-pts`).
- **RF16 — Isolamento de dados entre contas:** Logins diferentes no mesmo navegador não devem misturar agendamentos ou saldos.

### Módulo D — Autenticação, Permissões (RBAC) e Gestão de Equipe
- **RF17 — Login administrativo e proteção de rotas:** Exigir sessão JWT (`HttpOnly`) em `/admin/*` e `/api/admin/*`, identificando o barbeiro e seu perfil (`ADMIN` ou `BARBER`).
- **RF18 — Menu e telas adaptadas ao perfil:** O **Dono (`ADMIN`)** acessa *Agenda, Clientes, Financeiro, Serviços, Horários e Equipe*; o **Barbeiro (`BARBER`)** acessa apenas *Agenda, Clientes e Meu Financeiro*.
- **RF19 — Gestão de Equipe (`/admin/equipe` — exclusivo `ADMIN`):** Permitir listar, cadastrar, editar (nome, e-mail, nova senha opcional, `% de comissão`, perfil `ADMIN`/`BARBER`) e ativar/pausar barbeiros, impedindo desativar ou rebaixar o último administrador ativo.

### Módulo E — Agenda, Controle `NO_SHOW`, Reagendamento e Emergência
- **RF20 — Agenda multi-barbeiro (Dia e Semana):** O Dono pode visualizar todos os barbeiros (com filtro por profissional e badge do barbeiro nos cards) ou um específico; cada Barbeiro vê exclusivamente a própria agenda.
- **RF21 — Encaixe manual e bloqueio de horários:** Permitir criar encaixes (`WALK_IN`) e bloqueios (`TimeBlock`). O Dono escolhe o barbeiro alvo; o Barbeiro cria sempre na própria agenda. Conflitos são validados por barbeiro.
- **RF22 — Transição de status e Controle de Faltas (`NO_SHOW`):** Permitir marcar `CONFIRMED` como *Na cadeira* (`IN_CHAIR`) ou **Faltou (`NO_SHOW`)** mediante confirmação. `NO_SHOW` libera o horário imediatamente e exibe alerta **`⚠ X falta(s)`** em agendamentos futuros do mesmo cliente.
- **RF23 — Reagendamento rápido pelo barbeiro:** Permitir reagendar atendimentos `CONFIRMED` ou `IN_CHAIR` (`PATCH /api/admin/appointments/[id]/reschedule`) com validação de conflito no barbeiro dono da reserva e opção consciente de *"Reagendar mesmo assim"*.
- **RF24 — Cancelamento por imprevisto:** Exigir motivo pré-definido + observação opcional, opção de manter o horário bloqueado para aquele barbeiro e geração imediata de link WhatsApp com mensagem educada pré-preenchida.
- **RF25 — Fechamento de emergência (exclusivo `ADMIN`):** Toggle em `ShopSettings` para pausar instantaneamente novos agendamentos públicos mantendo os já marcados acessíveis.

### Módulo F — Fechamento de Comanda (Desconto + Resgate de Fidelidade)
- **RF26 — Ajuste de serviços, pagamento e troco em dinheiro:** Conferir/alterar serviços no checkout e selecionar obrigatoriamente o método (`PIX`, `CREDIT_CARD`, `DEBIT_CARD`, `CASH`). Quando `CASH` (*Dinheiro*) for selecionado, exibir calculadora de troco (valor entregue pelo cliente + atalhos de notas R$ 50 / R$ 100 / R$ 200) calculando em tempo real o troco a devolver sobre o total líquido.
- **RF27 — Desconto ou Valor Combinado:** Permitir informar **Desconto (R\$)** ou **Valor combinado (R\$)** (campos sincronizados) + observação opcional, exibindo o desconto e a observação no card do atendimento concluído.
- **RF28 — Resgate de Prêmio de Fidelidade no Checkout:** Quando o cliente possuir conta cadastrada, exibir seu saldo de pontos e os prêmios ativos (desabilitando os sem saldo suficiente). Ao selecionar um prêmio, aplicar automaticamente o desconto correspondente, debitar os pontos e registrar a transação negativa em `LoyaltyTransaction`.

### Módulo G — Mini-CRM (`/admin/clientes`) e Prêmios
- **RF29 — Base unificada de clientes:** Agrupar clientes cadastrados e visitantes por telefone normalizado exibindo visitas concluídas, total gasto (LTV), última visita, saldo de pontos, faltas (`NO_SHOW`) e próximo agendamento.
- **RF30 — Busca, filtros e reativação de sumidos:** Filtrar por **Todos**, **Fidelidade**, **Sumidos (+30 dias)** e **Com faltas**, com botão de **WhatsApp** contendo mensagem pronta de reativação para clientes inativos há 30+ dias.
- **RF31 — Ficha Técnica do Corte (`CustomerNote`):** Permitir salvar observações técnicas de corte por telefone (ex.: *"Mid fade navalhado, barba alinhada"*), exibindo um resumo diretamente nos cards da agenda.
- **RF32 — Configuração de Prêmios de Fidelidade (exclusivo `ADMIN`):** Permitir alterar nome, descrição, custo em pontos, valor de desconto em R\$ e status ativo/pausado dos prêmios (`PATCH /api/admin/rewards/[id]`).

### Módulo H — Financeiro, Comissões, Serviços e Horários
- **RF33 — Dashboard Financeiro do Dono (`ADMIN`):** Filtros por Dia, Semana, Mês e Ano + filtro opcional por barbeiro; KPIs (Lucro Líquido, Faturamento Bruto somando serviços + produtos vendidos, Despesas, Atendimentos, Ticket Médio), gráfico Recharts, detalhamento por método de pagamento, CRUD de despesas e tabela **Produção & Comissão por Barbeiro** (separando comissão de serviços e comissão de produtos).
- **RF34 — Financeiro Individual do Barbeiro (`BARBER`):** Exibir apenas **Minha Comissão Total** (com detalhamento de comissão de serviços e **50% em produtos vendidos**), **Faturamento Gerado**, **Meus Atendimentos** e **Ticket Médio**, ocultando despesas da loja e faturamento dos demais barbeiros.
- **RF35 — Gestão de Serviços, Produtos e Horários (exclusivo `ADMIN`):** CRUD completo de serviços e **Produtos** (preço, estoque opcional ou ilimitado, ativar/pausar) em `/admin/servicos`, venda avulsa de produtos em `/admin/agenda` (`POST /api/admin/product-sales`) e configuração do expediente semanal, almoço opcional e janela mínima de cancelamento.

---

## 5. Regras de Negócio (RN)

- **RN01 — Grade fixa de 15 minutos:** Geração de slots em incrementos de 15 minutos (`09:00`, `09:15`, `09:30`...) para suportar serviços de 15 min (Barba).
- **RN02 — Disponibilidade multi-barbeiro:**
  - Com barbeiro específico selecionado: um slot `[S, S + D]` é válido se estiver dentro do expediente, fora do almoço, com `S >= agora + 30 min` (no dia atual) e sem sobrepor `TimeBlock` nem agendamentos `CONFIRMED`/`IN_CHAIR` **daquele barbeiro**;
  - Com *"Sem preferência"* (`ANY`): retorna a união dos slots livres onde **pelo menos um barbeiro ativo** está disponível; na confirmação, aloca automaticamente no primeiro barbeiro livre ordenado por `sortOrder`.
- **RN03 — Proteção contra concorrência (Double-Booking):** Criação (`POST /api/appointments`) e reagendamento (`POST /api/appointments/[code]/reschedule`) revalidam disponibilidade e conflitos dentro de `prisma.$transaction`, retornando `409 Conflict` em caso de disputa simultânea.
- **RN04 — Precisão monetária em centavos:** Todos os valores monetários (`priceCents`, `totalCents`, `discountCents`, `amountCents`, `commissionCents`) são inteiros em centavos (`Int`) — nunca `Float`.
- **RN05 — Snapshot histórico de serviços:** `AppointmentService` persiste `serviceName`, `priceCents` e `durationMin` do momento, blindando o histórico financeiro contra reajustes futuros.
- **RN06 — Regras de desconto no checkout:** `0 <= discountCents <= subtotalCents`; valores inválidos retornam `400 Bad Request`; `totalCents = subtotalCents - discountCents`.
- **RN07 — Acúmulo e resgate atômico de fidelidade:**
  - Resgate debita pontos via `updateMany` condicional (`loyaltyPoints >= pointsCost`) e trava `redeemedPoints === 0` dentro de `$transaction`, impedindo duplo resgate e saldo negativo;
  - Pontos ganhos = `Math.floor(totalCents / 100)` sobre o valor efetivamente pago (cortesia `R$ 0,00` gera 0 pontos e atendimentos já concluídos não pontuam novamente).
- **RN08 — Comportamento de `NO_SHOW`:** `NO_SHOW` não ocupa agenda (`ACTIVE_OCCUPYING_STATUSES` contém apenas `CONFIRMED` e `IN_CHAIR`) e não entra no faturamento.
- **RN09 — Isolamento estrito por perfil (RBAC):** Rotas `/api/admin/**` validam `session.role` e `barberId` no servidor; tentativas de um `BARBER` acessar/alterar recursos de outro barbeiro ou configurações do Dono retornam `403 Forbidden`.
- **RN10 — Cálculo de comissão por barbeiro (Serviços + Produtos):** Para cada barbeiro, `serviceCommissionCents = Math.round((serviceRevenueCents * commissionPct) / 100)` e `productCommissionCents = Math.round((productRevenueCents * productCommissionPct) / 100)` (padrão `50%` para barbeiros e `100%` para o dono), com `commissionCents = serviceCommissionCents + productCommissionCents`.
- **RN10b — Baixa atômica de estoque de produtos:** Produtos com `stockQty` preenchido têm estoque decrementado atomicamente via `updateMany` condicional (`stockQty >= quantity`) dentro de `prisma.$transaction`, impedindo estoque negativo em vendas simultâneas; produtos com `stockQty = null` possuem estoque ilimitado.
- **RN10c — Unicidade e autenticidade de avaliações:** Somente atendimentos concluídos (`COMPLETED`) podem ser avaliados, limitados a 1 avaliação por `appointmentId` (`@unique` no banco) e nota inteira de `1` a `5`.
- **RN11 — Janela mínima de cancelamento e reagendamento:** Ações online do cliente exigem `(startAt - agora) >= minCancelNoticeMin`.
- **RN12 — Normalização de telefone BR:** Validação de 10 ou 11 dígitos brasileiros via Zod e persistência normalizada com DDI `55` (ex.: `5563984285282`).

---

## 6. Requisitos Não-Funcionais (RNF)

- **RNF01 — Segurança, Autenticação e Ocultação de Admin:** Senhas em `bcryptjs`, sessões JWT (`jose`) em cookies `HttpOnly` (`SameSite=Lax`, `Secure` em produção), ausência de link público para `/admin` na vitrine, `public/robots.txt` bloqueando `/admin` e `/api`, e meta tag `noindex, nofollow` em `/admin/*`.
- **RNF02 — Validação rigorosa de entradas:** Todos os payloads validados com **Zod** no servidor.
- **RNF03 — Fuso horário determinístico:** Todos os cálculos de agenda, disponibilidade e filtros financeiros operam no fuso `America/Araguaina`.
- **RNF04 — Responsividade Mobile-First:** Alvos de toque `>= 44px`, zero overflow horizontal em `375px`, menu mobile de 3 pontos na vitrine e barra inferior adaptativa no `/admin` (6 itens para `ADMIN`, 3 para `BARBER`).
- **RNF05 — Identidade Visual Própria:** Visual editorial dark baseado na logo `/logo-mk.jpg` (tipografia Outfit / Plus Jakarta Sans, fundo WebGL + marca d'água sutil e acentos dourados `#F2B632`).
- **RNF06 — PWA Instalável:** Manifesto web (`public/manifest.json`) e ícones configurados para instalação no celular e PC.
- **RNF07 — Localização:** 100% em `pt-BR`, moeda via `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })` e ícones `lucide-react`.
- **RNF08 — Compatibilidade PostgreSQL (Neon):** Schema Prisma com campos opcionais ou `@default` seguros para evolução contínua sem perda de dados.
- **RNF09 — Qualidade e Testes Automatizados:** TypeScript `strict: true` (0 erros no `tsc --noEmit`) e cobertura de regras de domínio com **Vitest**.
- **RNF10 — Deploy Contínuo:** Pipeline automatizado GitHub → Vercel com `prisma generate && prisma db push && seed && next build`.

---

## 7. Modelo de Dados (Entidades Prisma)

| Entidade | Responsabilidade |
| :--- | :--- |
| `ShopSettings` | Configurações gerais (nome, endereço, telefone, janela de cancelamento, modo emergência, comodidades e pagamentos). |
| `Barber` | Profissionais da barbearia (`name`, `email`, `passwordHash`, `role` `ADMIN`/`BARBER`, `commissionPct`, `productCommissionPct`, `sortOrder`, `isActive`). |
| `BusinessHours` | Expediente semanal (dia, abertura, fechamento e almoço opcional). |
| `Service` | Catálogo de serviços (`priceCents`, `durationMin`, `isActive`). |
| `Product` | Catálogo de produtos de barbearia (`name`, `priceCents`, `stockQty` opcional, `isActive`). |
| `AppointmentProduct` | Snapshot imutável dos produtos vendidos dentro de uma comanda (`productName`, `unitPriceCents`, `quantity`). |
| `ProductSale` | Registro de vendas avulsas de produtos no balcão vinculadas ao barbeiro (`barberId`, `totalCents`, `paymentMethod`, `soldAt`). |
| `BarberReview` | Avaliações de clientes por atendimento concluído (`appointmentId @unique`, `barberId`, `rating` 1..5, `comment`). |
| `Client` | Contas de clientes autenticados com saldo acumulado de `loyaltyPoints`. |
| `LoyaltyReward` | Prêmios configuráveis de fidelidade (`name`, `description`, `pointsCost`, `discountCents`, `isActive`). |
| `LoyaltyTransaction` | Extrato auditável de créditos (`+`) e resgates (`-`) de pontos. |
| `CustomerNote` | Ficha técnica do corte por telefone normalizado (atende clientes com e sem conta). |
| `Appointment` | Agendamentos vinculados a `barberId`, código único, status (incl. `NO_SHOW`), `discountCents`, `discountNote`, `redeemedRewardId`, `redeemedPoints` e `totalCents`. |
| `AppointmentService` | Snapshot imutável dos serviços executados em cada atendimento. |
| `TimeBlock` | Bloqueios manuais de agenda por barbeiro. |
| `Expense` | Lançamentos de despesas da barbearia (acesso exclusivo `ADMIN`). |

---

## 8. Matriz de Verificação (Regras Críticas vs. Testes Automatizados)

| Regra / Requisito | Suíte de Teste | Status |
| :--- | :--- | :---: |
| `RN01`, `RN02` — Grade 15 min, almoço, bloqueios, antecedência e overlap | [`tests/slots.test.ts`](./tests/slots.test.ts) | Aprovado (6 testes) |
| `RN11` — Janela mínima de cancelamento/reagendamento (2h) | [`tests/cancellation.test.ts`](./tests/cancellation.test.ts) | Aprovado (3 testes) |
| `RN04` — KPIs financeiros em centavos e Ticket Médio com 0 atendimentos | [`tests/finance.test.ts`](./tests/finance.test.ts) | Aprovado (2 testes) |
| `RN04`, `RN06`, `RF27` — Desconto / valor combinado no checkout e Zod | [`tests/checkout-discount.test.ts`](./tests/checkout-discount.test.ts) | Aprovado (12 testes) |
| `RN07`, `RN08`, `RF11`, `RF31` — Resgate de fidelidade, `NO_SHOW`, reagendamento e ficha técnica | [`tests/loyalty-and-reschedule.test.ts`](./tests/loyalty-and-reschedule.test.ts) | Aprovado (13 testes) |
| `RN02`, `RN09`, `RN10`, `RF19` — Multi-barbeiro, schemas de equipe e comissões em centavos | [`tests/multi-barber.test.ts`](./tests/multi-barber.test.ts) | Aprovado (10 testes) |
| `RN10`, `RN10b`, `RN10c`, `RF11b`, `RF35` — Produtos, venda avulsa, comissão 50% e avaliações 1–5 | [`tests/products-and-reviews.test.ts`](./tests/products-and-reviews.test.ts) | Aprovado (16 testes) |
| `RN12` — Normalização e máscara de telefone BR (DDI 55) | [`tests/phone.test.ts`](./tests/phone.test.ts) | Aprovado (3 testes) |
| **Total Geral** | **8 arquivos de teste (Vitest)** | **65/65 Aprovados** |
