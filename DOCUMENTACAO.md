# Barbearia MK duCorte — Apresentação da Plataforma Própria

**Endereço:** Quadra ARSO 121, Avenida LO 27, 20 — Plano Diretor Sul, Palmas/TO *(ao lado do Medalhão de Ouro)*  
**WhatsApp:** (63) 98428-5282  
**Acesso Online:** `https://mk-ducorte12.vercel.app`  
**Versão:** 2.1 — Plataforma Web & Celular (PWA Instalável)

---

## 1. Por que ter uma plataforma 100% própria?

O novo sistema da **MK duCorte** foi desenhado sob medida para substituir aplicativos de terceiros (como o AppBarber) e entregar autonomia total para a barbearia:

- **Marca 100% sua:** visual exclusivo criado a partir da logo oficial da **MK duCorte**, sem anúncios, banners ou barbearias concorrentes disputando atenção com seus clientes.
- **Seus dados são seus:** lista de clientes, histórico de cortes, faturamento, despesas e pontos de fidelidade ficam em banco próprio da barbearia — sem risco de perder a agenda por queda de aplicativos externos.
- **4 cadeiras trabalhando juntas:** suporte completo para **Mikael (Dono)** e mais **3 barbeiros**, cada um com sua própria agenda, login individual e cálculo automático de comissão.
- **Funciona no PC e no Celular:** adaptado para o computador da bancada e instalável como ícone na tela inicial do celular (Android e iPhone), já preparado para evoluir para **App Store e Google Play** na Fase 2.

---

## 2. A Experiência do Cliente

Quem acessa pelo link da bio do Instagram ou pelo Google Maps encontra uma vitrine moderna e rápida:

1. **Agendamento sem burocracia (em menos de 30 segundos):**
   - **Passo 1 — Serviços:** o cliente escolhe um ou mais serviços (ex.: *Corte + Barba*) com busca rápida, preço e duração somados automaticamente.
   - **Passo 2 — Barbeiro, Data e Horário:** escolhe o profissional preferido (**Mikael**, **Barbeiro 2**, **Barbeiro 3**, **Barbeiro 4** — destacados em amarelo com a nota média de avaliações de cada um) ou **"Sem preferência"** (o sistema encontra automaticamente o primeiro barbeiro livre), com horários disponíveis em tempo real até 30 dias à frente.
   - **Passo 3 — Confirmação:** informa Nome e WhatsApp (preenchidos automaticamente se tiver conta) e recebe um **Código de Consulta** exclusivo (ex.: `MK-4F9A`) com atalho direto para o WhatsApp da barbearia.
2. **Meus Agendamentos, Reagendamento e Avaliação do Barbeiro:**
   - O cliente pode acompanhar seus horários, **reagendar para outro dia/horário** em poucos cliques ou cancelar online respeitando o prazo mínimo definido pela barbearia (padrão: **2 horas**). Abaixo desse prazo, o sistema bloqueia o cancelamento automático e direciona o cliente para avisar no WhatsApp.
   - **Avaliação dos Barbeiros:** após o corte ser concluído, o cliente pode avaliar o barbeiro de **1 a 5 estrelas** e deixar um comentário opcional (1 avaliação por atendimento). As notas aparecem na escolha do profissional e na seção de depoimentos da página inicial.
3. **Conta do Cliente e Programa de Fidelidade Real:**
   - Cada atendimento concluído gera automaticamente **1 ponto por R\$ 1,00 pago**.
   - No perfil, o cliente acompanha seu saldo, extrato de pontos e quanto falta para resgatar prêmios reais — já configurados inicialmente com **Barba Grátis (200 pts)** e **Corte Grátis (300 pts)** *(pontuação 100% editável pelo dono a qualquer momento)*.

---

## 3. Gestão da Barbearia: Acesso do Dono vs. Acesso dos Barbeiros

Para manter total organização e sigilo financeiro, o painel possui **dois níveis de permissão**:

| O que cada perfil acessa | **Mikael (Dono)** | **Barbeiros 2, 3 e 4** |
| :--- | :---: | :---: |
| **Agenda** | Vê e gerencia a agenda dos **4 barbeiros** (com filtro por profissional) | Vê e gerencia **apenas a própria agenda** |
| **Encaixes, Bloqueios, Faltas e Reagendamento** | Para qualquer barbeiro da equipe | Apenas na própria agenda |
| **Fechar Comanda (Desconto, Produtos, Troco e Fidelidade)** | Sim | Sim (nos próprios atendimentos + venda avulsa de produtos) |
| **Clientes & Ficha Técnica do Corte** | Acesso completo + configuração de prêmios | Consulta e edita ficha técnica dos cortes |
| **Financeiro & Comissões (Serviços + Produtos 50%)** | Faturamento total (Serviços + Produtos), despesas, lucro líquido e **comissão detalhada de cada barbeiro** | Vê apenas a **própria produção e comissão (serviços + 50% em produtos)**, sem ver despesas nem o caixa dos colegas |
| **Serviços, Produtos, Horários, Emergência e Equipe** | Controle total (inclui estoque de produtos e notas médias dos barbeiros) | Oculto e bloqueado |

---

## 4. Principais Recursos do Painel no Dia a Dia

- **Agenda Inteligente (Dia e Semana):**
  - Controle visual de cada atendimento (*Confirmado*, *Na cadeira*, *Concluído*, *Cancelado* e *Faltou*).
  - **Encaixe Manual:** cadastra clientes presenciais ou de WhatsApp em segundos.
  - **Bloquear Horário:** trava almoço, folga ou compromisso na agenda do barbeiro.
  - **Controle de Faltas ("Deu Bolo"):** registra faltas liberando o horário na hora e exibe um alerta discreto (*"⚠ 1 falta anterior"*) caso o cliente volte a agendar.
  - **Cancelamento por Imprevisto:** registra o motivo e gera na hora uma mensagem educada pronta no WhatsApp para avisar o cliente.
  - **Fechar por Imprevisto (Emergência):** pausa instantaneamente novos agendamentos no site em caso de imprevisto na loja.
- **Fechamento de Comanda Flexível & Venda de Produtos:**
  - Permite adicionar ou remover serviços extras, incluir **produtos vendidos** (pomadas, óleos, balms, etc. com baixa automática no estoque), escolher a forma de pagamento (*Pix, Crédito, Débito ou Dinheiro*), aplicar **Desconto** ou digitar direto o **Valor Combinado** para clientes de afinidade (com observação opcional) e **Resgatar Prêmios de Fidelidade** com débito automático dos pontos.
  - **Venda Avulsa de Balcão ("+ Venda Produto"):** para registrar rapidamente a venda de uma pomada ou produto mesmo quando o cliente não agendou corte.
  - **Calculadora de Troco (Dinheiro):** ao selecionar *Dinheiro*, permite digitar o valor entregue pelo cliente (ou tocar nos atalhos de **R$ 50**, **R$ 100** e **R$ 200**) e exibe na hora o **troco a devolver** já considerando descontos e resgates.
- **Mini-CRM de Clientes (`/admin/clientes`):**
  - Mostra quantas vezes cada cliente já veio, quanto já gastou, última visita, saldo de pontos e histórico de faltas.
  - **Ficha Técnica do Corte:** anotações do barbeiro (ex.: *"Mid fade navalhado, topo na tesoura"*) que aparecem automaticamente no card da agenda quando o cliente volta.
  - **Reativação de Sumidos (+30 dias):** filtra clientes que não aparecem há mais de 30 dias e oferece botão de WhatsApp com mensagem pronta para trazê-los de volta.
- **Financeiro, Despesas e Comissões de Serviços + Produtos (`/admin/financeiro`):**
  - Visão por **Dia, Semana, Mês e Ano** com gráfico evolutivo, quebra de faturamento **Serviços vs. Produtos**, divisão por forma de pagamento, controle de despesas, cálculo real de **Lucro Líquido** e tabela automática de **repasse/comissão por barbeiro** (calculando separadamente comissão de serviços e **50% nos produtos vendidos**).
- **Gestão de Equipe e Avaliações (`/admin/equipe`):**
  - O Mikael edita livremente o nome real dos barbeiros, e-mail de login, senha, `% de comissão em serviços`, `% de comissão em produtos`, ativa/pausa profissionais e acompanha a **nota média de avaliação (`★`)** de cada barbeiro.

---

## 5. Segurança e Como Acessar o Painel

Por segurança e estética, **não existe botão "Painel" visível no site público** e a área administrativa é bloqueada para não aparecer nas buscas do Google.

### Como acessar no PC da bancada e no celular dos barbeiros
- **Endereço direto do Painel:** `https://mk-ducorte12.vercel.app/admin`
- **Dica no PC:** abra o link acima e aperte **`Ctrl + D`** para salvar nos Favoritos (ou instale como aplicativo no Chrome).
- **Dica no Celular:** abra o link no Chrome (Android) ou Safari (iPhone) e toque em **"Adicionar à Tela de Início"** — vira um ícone exclusivo do painel no celular de cada barbeiro.

### Acessos Iniciais Configurados *(senha padrão inicial: `Mk@123456`)*

| Profissional | Perfil | E-mail de Acesso | Comissões (Serv. / Prod.) |
| :--- | :--- | :--- | :---: |
| **Mikael** | Dono (Administrador) | `admin@mkducorte.com.br` | 100% / 100% |
| **Barbeiro 2** | Barbeiro | `barbeiro2@mkducorte.com.br` | 50% / 50% |
| **Barbeiro 3** | Barbeiro | `barbeiro3@mkducorte.com.br` | 50% / 50% |
| **Barbeiro 4** | Barbeiro | `barbeiro4@mkducorte.com.br` | 50% / 50% |

> *Recomendação antes da abertura oficial: acessar a aba **Equipe** com a conta do Mikael para personalizar os nomes reais dos 3 barbeiros, ajustar as comissões e definir senhas individuais fortes.*

---

## 6. Roteiro Rápido de Demonstração (5 minutos)

1. **Página Pública (`https://mk-ducorte12.vercel.app`):** mostrar a identidade visual exclusiva, o catálogo de serviços e fazer um agendamento escolhendo **Mikael** (ou outro barbeiro).
2. **Perfil & Fidelidade (`/perfil`):** mostrar o saldo de pontos e as barras de progresso para **Barba Grátis (200 pts)** e **Corte Grátis (300 pts)**.
3. **Meus Agendamentos (`/meus-agendamentos`):** demonstrar o botão **Reagendar** mudando o horário em segundos.
4. **Painel do Dono (`/admin` com `admin@mkducorte.com.br`):**
   - Na **Agenda**, mostrar o filtro por barbeiro, marcar um atendimento como **Na Cadeira** e abrir **Fechar Comanda** (demonstrando o **Valor Combinado / Desconto** e o **Resgate de Fidelidade**).
   - Mostrar a aba **Clientes** (ficha técnica de corte, sumidos +30d e botão **Configurar Prêmios**).
   - Mostrar o **Financeiro** atualizado em tempo real com a tabela de **Comissões por Barbeiro** e a aba **Equipe**.
5. **Painel de Barbeiro (`/admin` com `barbeiro2@mkducorte.com.br`):** mostrar na prática que o barbeiro vê apenas a própria agenda e a própria comissão, sem acesso às despesas nem ao caixa da loja.

---

## 7. Próximos Passos — Fase 2 (Evolução para Aplicativo Oficial)

Com a base web e o banco de dados já consolidados, a próxima etapa prevista inclui:
- **Publicação na App Store e Google Play** com login unificado (o mesmo app identifica automaticamente se quem entrou é Cliente, Barbeiro ou Dono);
- **Notificações Push automáticas** (confirmação de agendamento, lembrete 24h/2h antes do corte e avisos de retorno);
- **Adequação formal à LGPD** (Política de Privacidade pública, aceite registrado e exportação/anonimização de dados);
- **Recursos extras opcionais:** Clube de Assinatura Mensal (*Clube MK*), fila de espera para sexta/sábado e fotos oficiais da barbearia na vitrine.
