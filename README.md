# MK duCorte — Sistema Próprio de Agendamento e Gestão

Plataforma web e PWA instalável desenvolvida sob medida para a **Barbearia MK duCorte** (Palmas/TO), substituindo aplicativos de terceiros com identidade visual própria, controle total do banco de dados e gestão unificada para PC (bancada) e celular.

---

## Stack Tecnológica

- **Frontend / Backend:** Next.js 15 (App Router) + React 19 + TypeScript (`strict: true`)
- **Estilização:** Tailwind CSS v4 (Dark Mode Premium `#09090B` / `#141418` / Dourado `#E5A93B` / Roxo `#8B5CF6`)
- **Banco de Dados & ORM:** Prisma ORM + SQLite (desenvolvimento) — compatível com PostgreSQL/Supabase em produção
- **Validação:** Zod (API e formulários)
- **Autenticação:** `bcryptjs` + JWT (`jose`) em cookies `HttpOnly`
- **Gráficos:** Recharts
- **Testes:** Vitest

---

## Como Rodar Localmente (Notebook de Demonstração)

1. Entre na pasta do projeto:
```powershell
cd "C:\Users\joaoc\OneDrive\Documentos\MK duCorte"
```

2. Instale as dependências (caso ainda não tenha feito no notebook):
```powershell
npm install
```

3. Configure o banco de dados e popule os dados iniciais:
```powershell
npx prisma migrate dev
npx prisma db seed
```

4. Inicie o servidor:
```powershell
npm run dev
```

5. Acesse no navegador:
- **Página do Cliente (Agendamento):** `http://localhost:3000`
- **Meus Agendamentos:** `http://localhost:3000/meus-agendamentos`
- **Conta do Cliente & Fidelidade:** `http://localhost:3000/perfil`
- **Painel do Barbeiro (Admin):** `http://localhost:3000/admin/login`

---

## Credenciais de Acesso (Demonstração)

- **Painel do Barbeiro (`/admin/login`):**
  - **E-mail:** `admin@mkducorte.com.br`
  - **Senha:** `Mk@123456`

---

## Scripts Disponíveis

| Comando | Descrição |
| :--- | :--- |
| `npm run dev` | Inicia o servidor de desenvolvimento |
| `npm run build` | Gera o build de produção |
| `npm start` | Inicia o servidor em modo produção |
| `npm test` | Executa os testes unitários (Vitest) |
| `npx tsc --noEmit` | Verifica tipagem TypeScript |
| `npx prisma db seed` | Popula o banco com os dados iniciais da MK duCorte |
