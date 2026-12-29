# MK duCorte — Sistema Próprio de Agendamento e Gestão

![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat-square&logo=prisma)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-336791?style=flat-square&logo=postgresql&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-65_testes-6E9F18?style=flat-square&logo=vitest&logoColor=white)

Plataforma web responsiva e **PWA instalável** desenvolvida sob medida para a **Barbearia MK duCorte** (Palmas/TO), substituindo aplicativos de terceiros com **identidade visual 100% própria** (visual editorial dark com fundo WebGL, tipografia Outfit/Plus Jakarta e destaques dourados baseados na logo oficial), operação simultânea para **4 barbeiros**, posse integral do banco de dados e gestão unificada para PC (bancada) e celular.

- **Produção (Vercel):** `https://mk-ducorte12.vercel.app`
- **Documentação de Requisitos:** [`REQUISITOS.md`](./REQUISITOS.md)
- **Apresentação do Sistema (para o Cliente):** [`DOCUMENTACAO.md`](./DOCUMENTACAO.md)

---

## Principais Funcionalidades

### Área Pública (Cliente)
- **Vitrine da Barbearia (`/`):** logo oficial com marca d'água sutil, fundo WebGL, status em tempo real (*Aberto para agendamentos* / *Fechado por imprevisto*), endereço com rota direta no Google Maps (*Ao lado do Medalhão de Ouro*), expediente semanal, comodidades, formas de pagamento e menu mobile compacto de 3 pontos (`⋮`).
- **Agendamento Multi-Barbeiro em 3 Passos:**
  1. **Serviços:** seleção múltipla com busca, ordenação e soma automática de valor e duração.
  2. **Barbeiro, Data e Horário:** escolha destacada em amarelo entre os **4 barbeiros** (**Mikael — Dono**, **Barbeiro 2**, **Barbeiro 3**, **Barbeiro 4**) — exibindo a nota média (`★`) de cada profissional — ou **"Sem preferência"** (primeiro barbeiro livre), com calendário de 30 dias e grade de 15 minutos calculada por profissional.
  3. **Confirmação:** autopreenchimento para clientes logados, máscara de telefone BR, proteção transacional contra *double-booking* (`409 Conflict`) e geração de código único (ex.: `MK-4F9A`).
- **Avaliações de Clientes:** seção na vitrine exibindo as avaliações mais recentes dos clientes; em `/meus-agendamentos`, todo atendimento concluído (`COMPLETED`) pode ser avaliado de **1 a 5 estrelas** + comentário opcional (1 avaliação por atendimento).
- **Meus Agendamentos (`/meus-agendamentos`):** histórico isolado para clientes autenticados, consulta segura por **WhatsApp + Código** para visitantes, exibição do profissional, **avaliação do barbeiro**, **reagendamento rápido** e cancelamento online respeitando a janela mínima configurável (padrão: 2h).
- **Conta do Cliente & Programa de Fidelidade (`/perfil`):** cadastro/login com senha segura, acúmulo automático (**1 ponto por R\$ 1,00 pago**), catálogo de prêmios com barra de progresso (**Barba Grátis · 200 pts** e **Corte Grátis · 300 pts**, editáveis) e extrato diferenciando créditos (`+`) e resgates (`-`).

### Painel de Gestão (`/admin` — RBAC: Dono vs. Barbeiro)
- **Acesso Seguro e Discreto:** sem botão público na vitrine, `public/robots.txt` + `noindex` bloqueando indexação, login via `bcryptjs` + JWT em cookie `HttpOnly` (`SameSite=Lax`) e isolamento real por perfil (`ADMIN` vs `BARBER`) nas rotas e APIs.
- **Agenda Multi-Barbeiro (`/admin/agenda`):**
  - Visão consolidada dos 4 barbeiros com filtro por profissional (Dono) ou agenda individual (Barbeiros);
  - **Encaixe Manual**, **Bloqueio de Horários**, **Reagendamento Rápido**, **Controle de Faltas (`NO_SHOW` / "Deu Bolo")** com alerta de histórico de faltas nos cards, **Cancelamento por Imprevisto** (link pronto de WhatsApp) e **Fechamento de Emergência** (exclusivo Dono).
- **Fechamento de Comanda Completo (Checkout) + Venda de Produtos:**
  - Ajuste de serviços, adição de **produtos vendidos** (pomadas, óleos, etc. com baixa atômica no estoque), método de pagamento obrigatório (*Pix, Crédito, Débito, Dinheiro*), **Desconto / Valor Combinado** (com observação opcional), **Resgate Atômico de Prêmios de Fidelidade** e **Calculadora de Troco (Dinheiro)** com atalhos rápidos de notas (**R\$ 50**, **R\$ 100**, **R\$ 200**).
  - Botão **"+ Venda Produto"** na Agenda para vendas avulsas de balcão (sem necessidade de agendamento).
- **Mini-CRM de Clientes (`/admin/clientes`):** base unificada por WhatsApp com visitas, LTV, pontos, faltas, filtro de **sumidos (+30 dias)** com WhatsApp pronto de reativação, **Ficha Técnica do Corte** (exibida também na agenda) e editor de **Prêmios de Fidelidade** (Dono).
- **Financeiro & Comissões de Serviços e Produtos (`/admin/financeiro`):**
  - **Dono (`ADMIN`):** KPIs (Lucro Líquido, Faturamento Bruto com quebra **Serviços vs. Produtos**, Despesas, Atendimentos, Ticket Médio), filtro por barbeiro, gráfico Recharts, breakdown por pagamento, CRUD de despesas e tabela **Produção & Comissão por Barbeiro** (comissão separada de **Serviços + Produtos**).
  - **Barbeiro (`BARBER`):** visão restrita à **própria produção e comissão** (detalhando comissão de serviços e **50% nos produtos vendidos**, sem despesas da loja nem caixa dos colegas).
- **Equipe, Serviços, Produtos e Horários (exclusivo Dono):** gestão dos 4 barbeiros em `/admin/equipe` (nome, e-mail, senha, `% comissão serviços`, `% comissão produtos`, nota média de avaliações e ativo/pausado), catálogo de **Serviços e Produtos** (`/admin/servicos`) e expediente semanal (`/admin/horarios`).

---

## Estrutura do Projeto

```text
MK duCorte/
├── prisma/
│   ├── schema.prisma              # Modelagem PostgreSQL (Barber, Product, ProductSale, BarberReview, etc.)
│   ├── seed.ts                    # Seed inicial (Mikael + 3 barbeiros, serviços, produtos, prêmios e demo)
│   └── migrations/                # Histórico de migrações SQL
├── public/
│   ├── logo-mk.jpg                # Logo oficial da Barbearia MK duCorte
│   ├── manifest.json              # Manifesto PWA (instalação mobile/desktop)
│   ├── robots.txt                 # Bloqueio de indexação para /admin e /api
│   └── icons/                     # Ícones SVG (192x192 e 512x512)
├── src/
│   ├── middleware.ts              # Proteção de rotas /admin/* e /api/admin/*
│   ├── app/
│   │   ├── layout.tsx             # Layout raiz, fontes Outfit/Plus Jakarta e metadados PWA
│   │   ├── globals.css            # Design system editorial dark, WebGL e responsivo
│   │   ├── page.tsx               # Vitrine pública e fluxo de agendamento multi-barbeiro
│   │   ├── meus-agendamentos/     # Consulta, reagendamento rápido e cancelamento
│   │   ├── perfil/                # Conta do cliente, extrato e progresso de prêmios
│   │   ├── admin/
│   │   │   ├── layout.tsx         # Shell autenticado com RBAC + meta noindex
│   │   │   ├── login/             # Tela de autenticação dos barbeiros
│   │   │   ├── agenda/            # Agenda multi-barbeiro, NO_SHOW, reagendamento, checkout, produtos e troco
│   │   │   ├── clientes/          # Mini-CRM, ficha técnica de corte, sumidos +30d e prêmios
│   │   │   ├── financeiro/        # Dashboard financeiro, despesas e comissões (serviços + produtos)
│   │   │   ├── equipe/            # Gestão dos 4 barbeiros, comissões e notas médias (exclusivo Dono)
│   │   │   ├── servicos/          # Catálogo de Serviços e Produtos com estoque (exclusivo Dono)
│   │   │   └── horarios/          # Expediente semanal, almoço e regras (exclusivo Dono)
│   │   └── api/
│   │       ├── shop/              # Dados públicos da barbearia, serviços, barbeiros (com notas) e avaliações
│   │       ├── availability/      # Motor de slots (15 min) por barbeiro ou união ("ANY")
│   │       ├── appointments/      # Criação transacional, consulta, reagendamento, cancelamento e avaliação
│   │       ├── auth/              # Login, logout e sessão (/api/auth/*)
│   │       ├── client/            # Registro, login, perfil, prêmios ativos e agendamentos do cliente
│   │       └── admin/             # Endpoints protegidos com RBAC (agenda, checkout, products, product-sales, clients, barbers, finance...)
│   ├── components/
│   │   ├── ui/BrandMark.tsx       # Componente oficial da marca MK duCorte
│   │   ├── public/                # BookingClient, MyAppointmentsClient, ClientProfileClient
│   │   └── admin/                 # AdminShell, AgendaClient, ClientsClient, FinanceClient, TeamClient, ServicesClient, HoursClient
│   ├── domain/                    # Regras de negócio puras (testáveis sem banco)
│   │   ├── slots.ts               # Geração de slots (15 min), detecção de overlap e antecedência
│   │   ├── cancellation.ts        # Validação da janela mínima de cancelamento/reagendamento
│   │   ├── finance.ts             # Agregações financeiras em centavos e Ticket Médio
│   │   ├── phone.ts               # Normalização e formatação de telefone BR (DDI 55)
│   │   └── types.ts               # Tipagens compartilhadas (incl. NO_SHOW)
│   └── lib/                       # Infraestrutura e utilitários
│       ├── prisma.ts              # Singleton do Prisma Client
│       ├── auth.ts                # JWT (jose) + cookies HttpOnly do admin/barbeiros
│       ├── client-auth.ts         # JWT + cookies HttpOnly da conta do cliente
│       ├── validators.ts          # Schemas Zod de entrada da API
│       ├── finance.ts             # Cálculo e validação de desconto no checkout (centavos)
│       ├── timezone.ts            # Utilitários de data/hora no fuso America/Araguaina
│       ├── booking-code.ts        # Gerador de código de consulta (MK-XXXX)
│       ├── client-storage.ts      # Persistência local de reservas para visitantes
│       └── format.ts              # Formatação de moeda BRL, duração e links wa.me
├── tests/                         # Suíte de testes unitários (Vitest — 65 testes)
│   ├── slots.test.ts              # Grade de 15 min, almoço, bloqueios e overlap
│   ├── cancellation.test.ts       # Janela mínima de cancelamento (2h)
│   ├── finance.test.ts            # KPIs financeiros em centavos e Ticket Médio = 0
│   ├── checkout-discount.test.ts  # Desconto / valor combinado no checkout e Zod
│   ├── loyalty-and-reschedule.test.ts # Resgate de fidelidade, NO_SHOW, reagendamento e ficha técnica
│   ├── multi-barber.test.ts       # Schemas de equipe, agendamento multi-barbeiro e comissões
│   ├── products-and-reviews.test.ts # Produtos, venda avulsa, comissão 50% em produtos e avaliações
│   └── phone.test.ts              # Normalização e máscara de telefones BR
├── REQUISITOS.md                  # Especificação formal de requisitos v2.0 (RF, RNF e RN)
├── DOCUMENTACAO.md                # Apresentação executiva do sistema para o cliente
├── vercel.json                    # Pipeline de build/push Prisma na Vercel
└── vitest.config.ts               # Configuração do Vitest
```

---

## Stack Tecnológica

| Camada | Tecnologia |
| :--- | :--- |
| **Framework Full-Stack** | Next.js 15 (App Router) + React 19 + TypeScript (`strict: true`) |
| **Estilização & UI** | Tailwind CSS v4 + WebGL + `lucide-react` + Outfit / Plus Jakarta Sans |
| **Banco de Dados & ORM** | Prisma ORM + PostgreSQL (Neon em produção) / SQLite (opcional local) |
| **Validação** | Zod (payloads da API e regras de entrada) |
| **Autenticação & RBAC** | `bcryptjs` + JWT via `jose` em cookies `HttpOnly` (`ADMIN` / `BARBER` / `CLIENT`) |
| **Visualização de Dados** | Recharts |
| **Testes Automatizados** | Vitest (8 suítes / 65 testes) |
| **Hospedagem** | Vercel + Neon Serverless Postgres |

---

## Como Rodar Localmente

### Pré-requisitos
- **Node.js 20+** e **npm**
- Banco **PostgreSQL** (ex.: Neon) — ou SQLite local caso altere temporariamente o `provider` em `prisma/schema.prisma`.

### Passo a passo

1. Clone o repositório e instale as dependências:
```powershell
git clone https://github.com/joaocortes1907-afk/MK-duCorte.git
cd MK-duCorte
npm install
```

2. Configure as variáveis de ambiente copiando o modelo:
```powershell
copy .env.example .env
```
Preencha no `.env`:
```env
DATABASE_URL="postgresql://usuario:senha@host/banco?sslmode=require"
JWT_SECRET="sua-chave-secreta-forte-com-pelo-menos-32-caracteres"
```

3. Sincronize o schema do Prisma e popule os dados iniciais:
```powershell
npx prisma generate
npx prisma db push
npx tsx prisma/seed.ts
```

4. Inicie o servidor de desenvolvimento:
```powershell
npm run dev
```

5. Acesse no navegador:
- **Página do Cliente:** `http://localhost:3000`
- **Meus Agendamentos:** `http://localhost:3000/meus-agendamentos`
- **Conta & Fidelidade:** `http://localhost:3000/perfil`
- **Painel (Acesso Direto):** `http://localhost:3000/admin`

### Credenciais Iniciais do Seed *(senha padrão: `Mk@123456`)*

| Profissional | Perfil | E-mail | Comissões (Serv. / Prod.) |
| :--- | :--- | :--- | :---: |
| **Mikael** | Dono (`ADMIN`) | `admin@mkducorte.com.br` | 100% / 100% |
| **Barbeiro 2** | Barbeiro (`BARBER`) | `barbeiro2@mkducorte.com.br` | 50% / 50% |
| **Barbeiro 3** | Barbeiro (`BARBER`) | `barbeiro3@mkducorte.com.br` | 50% / 50% |
| **Barbeiro 4** | Barbeiro (`BARBER`) | `barbeiro4@mkducorte.com.br` | 50% / 50% |

> **Atenção em Produção:** altere as senhas padrão na aba **Equipe** (`/admin/equipe`) e configure um `JWT_SECRET` exclusivo nas variáveis de ambiente da Vercel antes de liberar o acesso para clientes reais.

---

## Deploy em Produção (Vercel + Neon)

O arquivo [`vercel.json`](./vercel.json) executa automaticamente a sincronização do Prisma antes do build do Next.js:
```json
{
  "buildCommand": "npx prisma generate && npx prisma db push && npx tsx prisma/seed.ts && next build"
}
```
Variáveis obrigatórias na Vercel (**Settings → Environment Variables**):
- `DATABASE_URL`: string de conexão PostgreSQL (Neon)
- `JWT_SECRET`: segredo aleatório para assinatura das sessões

---

## Scripts e Testes

| Comando | Descrição |
| :--- | :--- |
| `npm run dev` | Inicia o servidor de desenvolvimento |
| `npm run build` | Gera o build otimizado de produção |
| `npm start` | Sobe o servidor em modo produção |
| `npm test` | Executa as 8 suítes de testes unitários (**65 testes** via Vitest) |
| `npx tsc --noEmit` | Valida a tipagem TypeScript sem emitir arquivos |
| `npm run db:seed` | Executa o seed inicial da MK duCorte |
| `npm run db:studio` | Abre o Prisma Studio para inspeção visual do banco |

---

## Documentação Complementar

- **[`REQUISITOS.md`](./REQUISITOS.md):** especificação completa de Requisitos Funcionais (`RF`), Regras de Negócio (`RN`), Requisitos Não-Funcionais (`RNF`) e matriz de verificação (v2.0).
- **[`DOCUMENTACAO.md`](./DOCUMENTACAO.md):** apresentação executiva do sistema para o cliente, acessos e roteiro de demonstração.

---

<div align="center">

**TRILLO**

*Nós construímos a travessia.*

Desenvolvimento e tecnologia.

© 2026 TRILLO. Todos os direitos reservados.

</div>
