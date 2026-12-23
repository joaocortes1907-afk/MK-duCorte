# MK duCorte — Sistema Próprio de Agendamento e Gestão

![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat-square&logo=prisma)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-336791?style=flat-square&logo=postgresql&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-26_testes-6E9F18?style=flat-square&logo=vitest&logoColor=white)

Plataforma web responsiva e **PWA instalável** desenvolvida sob medida para a **Barbearia MK duCorte** (Palmas/TO), criada para substituir aplicativos de terceiros com **identidade visual 100% própria** (paleta monocromática baseada na logo oficial), posse integral do banco de dados e gestão unificada para PC (bancada) e celular.

- **Produção (Vercel):** `https://mk-ducorte12.vercel.app`
- **Documentação de Requisitos:** [`REQUISITOS.md`](./REQUISITOS.md)
- **Documentação Técnica e Operacional:** [`DOCUMENTACAO.md`](./DOCUMENTACAO.md)

---

## Principais Funcionalidades

### Área Pública (Cliente)
- **Vitrine da Barbearia (`/`):** logo oficial com marca d'água sutil, badge de status em tempo real (*Aberto para agendamentos* / *Fechado por imprevisto*), avaliação `5.0 ★`, endereço com link direto para o Google Maps (*Ao lado do Medalhão de Ouro*), expediente semanal, comodidades, formas de pagamento e atalho direto para o WhatsApp.
- **Agendamento em 3 Passos:**
  1. **Serviços:** seleção múltipla com busca, ordenação (padrão, nome ou valor) e soma automática de valor e duração.
  2. **Data e Horário:** calendário de até 30 dias com slots de 15 em 15 minutos calculados no servidor, respeitando expediente, almoço, bloqueios, agendamentos ativos e antecedência mínima de 30 min.
  3. **Confirmação:** autopreenchimento para clientes logados, máscara de telefone BR, proteção transacional contra *double-booking* (`409 Conflict`) e geração de código único (ex.: `MK-4F9A`).
- **Meus Agendamentos (`/meus-agendamentos`):** histórico isolado para clientes autenticados, consulta segura por **WhatsApp + Código** para visitantes e cancelamento online respeitando a janela mínima configurável (padrão: 2h).
- **Conta do Cliente & Fidelidade (`/perfil`):** cadastro/login com senha segura, edição de perfil, troca/exclusão de conta e cartão de **Pontos de Fidelidade** (1 ponto a cada R\$ 1,00 pago em atendimentos concluídos).

### Painel do Barbeiro (`/admin`)
- **Autenticação Segura (`/admin/login`):** login via e-mail/senha (`bcryptjs` + JWT assinado em cookie `HttpOnly`, `SameSite=Lax`) com middleware protegendo `/admin/*` e `/api/admin/*`.
- **Agenda do Dia e da Semana (`/admin/agenda`):** gestão de status (*Confirmado*, *Na cadeira*, *Concluído*, *Cancelado*), **Encaixe Manual**, **Bloqueio de Horários**, **Cancelamento por Imprevisto** (com motivo obrigatório e link pré-preenchido para avisar o cliente no WhatsApp) e **Fechamento de Emergência** da barbearia.
- **Fechamento de Comanda com Desconto / Valor Combinado:** permite ajustar serviços extras, selecionar o método de pagamento (*Pix, Crédito, Débito, Dinheiro*) e aplicar **Desconto (R\$)** ou informar diretamente o **Valor combinado (R\$)** (com observação opcional). O valor líquido pago reflete automaticamente no Financeiro e nos Pontos de Fidelidade.
- **Dashboard Financeiro (`/admin/financeiro`):** filtros por Dia, Semana, Mês e Ano no fuso `America/Araguaina`, KPIs (Lucro Líquido, Faturamento Bruto, Despesas, Atendimentos e Ticket Médio), gráfico comparativo (Recharts), detalhamento por método de pagamento e CRUD de despesas.
- **Serviços e Horários (`/admin/servicos` e `/admin/horarios`):** CRUD completo de serviços (ativação/pausa preservando histórico financeiro) e configuração de expediente semanal, almoço opcional e janela mínima de cancelamento.

---

## Estrutura do Projeto

```text
MK duCorte/
├── prisma/
│   ├── schema.prisma              # Modelagem PostgreSQL (ShopSettings, Barber, Client, Appointment, etc.)
│   ├── seed.ts                    # Seed inicial com dados reais da MK duCorte e dados de demonstração
│   └── migrations/                # Histórico de migrações SQL
├── public/
│   ├── logo-mk.jpg                # Logo oficial da Barbearia MK duCorte
│   ├── manifest.json              # Manifesto PWA (instalação mobile/desktop)
│   └── icons/                     # Ícones SVG monocromáticos (192x192 e 512x512)
├── src/
│   ├── middleware.ts              # Proteção de rotas /admin/* e /api/admin/*
│   ├── app/
│   │   ├── layout.tsx             # Layout raiz, metadados PWA e tema monocromático
│   │   ├── globals.css            # Estilos globais Tailwind v4 e scrollbars dark
│   │   ├── page.tsx               # Página pública da barbearia e fluxo de agendamento
│   │   ├── meus-agendamentos/     # Consulta e cancelamento de agendamentos
│   │   ├── perfil/                # Conta do cliente e extrato de pontos de fidelidade
│   │   ├── admin/
│   │   │   ├── layout.tsx         # Shell autenticado do painel (Sidebar Desktop + Bottom Nav Mobile)
│   │   │   ├── login/             # Tela de autenticação do barbeiro
│   │   │   ├── agenda/            # Gestão de agenda, encaixes, bloqueios e fechamento de comanda
│   │   │   ├── financeiro/        # Dashboard financeiro, gráficos e gestão de despesas
│   │   │   ├── servicos/          # Catálogo e manutenção de serviços
│   │   │   └── horarios/          # Expediente semanal, almoço e regras de cancelamento
│   │   └── api/
│   │       ├── shop/              # Dados públicos da barbearia e serviços ativos
│   │       ├── availability/      # Motor de horários disponíveis (grade 15 min)
│   │       ├── appointments/      # Criação transacional, consulta segura e cancelamento pelo cliente
│   │       ├── auth/              # Login, logout e sessão do barbeiro (/api/auth/*)
│   │       ├── client/            # Registro, login, perfil, senha, exclusão e agendamentos do cliente
│   │       └── admin/             # Endpoints protegidos (agenda, checkout, cancelamento, financeiro, etc.)
│   ├── components/
│   │   ├── ui/BrandMark.tsx       # Componente oficial da marca MK duCorte
│   │   ├── public/                # BookingClient, MyAppointmentsClient, ClientProfileClient
│   │   └── admin/                 # AdminShell, AgendaClient, FinanceClient, ServicesClient, HoursClient
│   ├── domain/                    # Regras de negócio puras (testáveis sem banco)
│   │   ├── slots.ts               # Geração de slots (15 min), detecção de overlap e antecedência
│   │   ├── cancellation.ts        # Validação da janela mínima de cancelamento
│   │   ├── finance.ts             # Agregações financeiras em centavos e Ticket Médio
│   │   ├── phone.ts               # Normalização e formatação de telefone BR (DDI 55)
│   │   └── types.ts               # Tipagens compartilhadas de domínio
│   └── lib/                       # Infraestrutura e utilitários
│       ├── prisma.ts              # Singleton do Prisma Client
│       ├── auth.ts                # JWT (jose) + cookies HttpOnly do admin
│       ├── client-auth.ts         # JWT + cookies HttpOnly da conta do cliente
│       ├── validators.ts          # Schemas Zod de entrada da API
│       ├── finance.ts             # Cálculo e validação de desconto no checkout (centavos)
│       ├── timezone.ts            # Utilitários de data/hora no fuso America/Araguaina
│       ├── booking-code.ts        # Gerador de código de consulta (MK-XXXX)
│       ├── client-storage.ts      # Persistência local de reservas para visitantes
│       └── format.ts              # Formatação de moeda BRL, duração e links wa.me
├── tests/                         # Suíte de testes unitários (Vitest)
│   ├── slots.test.ts              # Grade de 15 min, almoço, bloqueios e overlap
│   ├── cancellation.test.ts       # Janela mínima de cancelamento (2h)
│   ├── finance.test.ts            # KPIs financeiros em centavos e Ticket Médio = 0
│   ├── checkout-discount.test.ts  # Desconto / valor combinado no checkout e Zod
│   └── phone.test.ts              # Normalização e máscara de telefones BR
├── REQUISITOS.md                  # Especificação formal de requisitos (RF, RNF e RN)
├── DOCUMENTACAO.md                # Guia técnico e roteiro de demonstração
├── vercel.json                    # Pipeline de build/push Prisma na Vercel
└── vitest.config.ts               # Configuração do Vitest
```

---

## Stack Tecnológica

| Camada | Tecnologia |
| :--- | :--- |
| **Framework Full-Stack** | Next.js 15 (App Router) + React 19 + TypeScript (`strict: true`) |
| **Estilização & UI** | Tailwind CSS v4 + `lucide-react` (Tema Monocromático `#070708` / `#111113` / `#FAFAFA`) |
| **Banco de Dados & ORM** | Prisma ORM + PostgreSQL (Neon em produção) / SQLite (opcional local) |
| **Validação** | Zod (payloads da API e regras de entrada) |
| **Autenticação** | `bcryptjs` + JWT via `jose` em cookies `HttpOnly` (`SameSite=Lax`) |
| **Visualização de Dados** | Recharts |
| **Testes Automatizados** | Vitest |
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
- **Painel do Barbeiro:** `http://localhost:3000/admin/login`

### Credenciais Padrão do Seed (Demonstração)
- **E-mail:** `admin@mkducorte.com.br`
- **Senha:** `Mk@123456`

> **Atenção em Produção:** altere a senha padrão e configure um `JWT_SECRET` exclusivo nas variáveis de ambiente da Vercel antes de liberar o acesso para clientes reais.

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
| `npm test` | Executa as 5 suítes de testes unitários (**26 testes** via Vitest) |
| `npx tsc --noEmit` | Valida a tipagem TypeScript sem emitir arquivos |
| `npm run db:seed` | Executa o seed inicial da MK duCorte |
| `npm run db:studio` | Abre o Prisma Studio para inspeção visual do banco |

---

## Documentação Complementar

- **[`REQUISITOS.md`](./REQUISITOS.md):** especificação completa de Requisitos Funcionais (`RF`), Regras de Negócio (`RN`), Requisitos Não-Funcionais (`RNF`) e matriz de verificação.
- **[`DOCUMENTACAO.md`](./DOCUMENTACAO.md):** visão técnica resumida e roteiro de demonstração do sistema.
---

<div align="center">

**TRILLO**

*Nós construímos a travessia.*

Desenvolvimento e tecnologia.

© 2026 TRILLO. Todos os direitos reservados.

</div>
