# Documentação do Sistema — Barbearia MK duCorte

**Versão:** MVP 1.0 (Primeira Entrega)  
**Cliente:** Barbearia MK duCorte — Palmas/TO  
**Fuso Horário:** `America/Araguaina`

---

## 1. Objetivo do Projeto

Substituir a dependência de aplicativos de terceiros (como o AppBarber) por uma **plataforma 100% própria**, com:
- Identidade visual exclusiva da **MK duCorte** (sem banners, marcas ou anúncios de terceiros).
- Posse total dos dados dos clientes, agendamentos e histórico financeiro.
- Experiência unificada no **PC da bancada** e no **celular** (PWA instalável na tela inicial, pronto para evolução para App Store e Play Store).

---

## 2. Funcionalidades Entregues

### A) Visão do Cliente (Pública)
1. **Página da Barbearia (`/`):**
   - Cabeçalho com marca **MK duCorte**, avaliação `5.0 ★`, status em tempo real (**Aberto para agendamentos** ou **Fechado por imprevisto**), endereço com link direto para o Google Maps, expediente semanal, comodidades, formas de pagamento e botão direto para WhatsApp.
   - Catálogo de serviços ativos com busca por texto e ordenação por Nome ou Valor.
   - **Fluxo de Agendamento em 3 passos:**
     - *Passo 1 — Serviços:* seleção múltipla com soma automática de valor e duração.
     - *Passo 2 — Data e Horário:* calendário até 30 dias à frente com horários livres calculados em tempo real na grade de 15 minutos.
     - *Passo 3 — Confirmação:* preenchimento automático quando o cliente está logado, geração de **Código de Consulta** (ex.: `MK-4F9A`) e botão para falar no WhatsApp.
2. **Meus Agendamentos (`/meus-agendamentos`):**
   - Quando logado, lista automaticamente apenas os agendamentos da conta do cliente.
   - Quando visitante, lista os agendamentos salvos no dispositivo e permite consulta segura informando **WhatsApp + Código**.
   - Cancelamento online permitido até **2 horas** antes do horário (configurável); abaixo desse prazo, orienta o cliente a avisar pelo WhatsApp.
3. **Conta do Cliente e Programa de Fidelidade (`/perfil`):**
   - Cadastro e login com celular, e-mail e senha.
   - Acúmulo automático de **1 ponto por R$ 1,00** sempre que o barbeiro conclui e fecha a comanda do atendimento.
   - Exibição do saldo de pontos, histórico de movimentações, edição de perfil, alteração de senha e exclusão de conta.

---

### B) Painel do Barbeiro (`/admin`)
Protegido por login seguro (`bcryptjs` + cookie `HttpOnly` JWT), com **Sidebar fixa no Desktop** e **Bottom Navigation no Mobile**.

1. **Agenda (`/admin/agenda`):**
   - Visualização por **Dia** e **Semana** com filtros por status (`Confirmado`, `Na cadeira`, `Concluído`, `Cancelado`).
   - **Novo Encaixe:** agendamento rápido para clientes presenciais ou de WhatsApp, com aviso caso sobreponha outro horário.
   - **Bloquear Horário:** trava intervalos específicos (almoço, folga, compromisso).
   - **Cancelar por Imprevisto:** exige motivo, permite manter o horário bloqueado e gera link pronto do WhatsApp com mensagem educada para o cliente.
   - **Fechar Barbearia por Imprevisto:** botão de emergência que bloqueia instantaneamente novos agendamentos no site e na API.
   - **Fechar Comanda (Checkout):** permite ajustar serviços, exige método de pagamento (`Pix`, `Cartão de Crédito`, `Cartão de Débito`, `Dinheiro`), conclui o atendimento, atualiza o financeiro e credita os pontos de fidelidade do cliente.
2. **Dashboard Financeiro (`/admin/financeiro`):**
   - Filtros por **Dia**, **Semana**, **Mês** e **Ano**.
   - KPIs: **Lucro Líquido**, **Faturamento Bruto**, **Despesas**, **Atendimentos** e **Ticket Médio**.
   - Gráfico de evolução (Recharts) e detalhamento em R$ e `%` por método de pagamento.
   - CRUD completo de **Despesas**.
3. **Serviços (`/admin/servicos`):**
   - Criar, editar nome/preço/duração e ativar ou pausar serviços sem alterar o histórico financeiro passado.
4. **Horários e Regras (`/admin/horarios`):**
   - Configuração do expediente semanal (aberto/fechado, abertura, intervalo de almoço opcional, fechamento), janela mínima de cancelamento e modo emergência.

---

## 3. Regras Técnicas e Segurança

- **Anti Double-Booking:** `POST /api/appointments` revalida expediente, modo emergência e ausência de conflito dentro de `prisma.$transaction`, retornando `409 Conflict` se o horário acabou de ser ocupado.
- **Precisão Monetária:** todos os valores são armazenados em centavos (`Int`), nunca em `Float`, com snapshot histórico dos serviços em `AppointmentService`.
- **Normalização de Telefone:** telefones brasileiros validados (10 ou 11 dígitos) e armazenados com DDI `55`.

---

## 4. Roteiro Rápido de Demonstração (5 minutos)

1. **Mostrar a Página Pública (`http://localhost:3000`):** destacar a identidade visual própria, status "Aberto", serviços, e fazer um agendamento rápido em 3 passos.
2. **Mostrar Conta & Fidelidade (`http://localhost:3000/perfil`):** criar uma conta ou entrar, mostrar o saldo de pontos e o preenchimento automático na hora de agendar.
3. **Mostrar o Painel do Barbeiro (`http://localhost:3000/admin/login`):**
   - Na **Agenda**, mostrar o agendamento recém-criado, clicar em **Na Cadeira** e depois em **Fechar Comanda** (escolhendo Pix).
   - Voltar em `/perfil` e mostrar que os pontos de fidelidade entraram automaticamente.
   - Mostrar o **Dashboard Financeiro** (`/admin/financeiro`) atualizado em tempo real com o novo faturamento.
   - Mostrar o botão **Fechar por Imprevisto** e a aba **Serviços** / **Horários**.
