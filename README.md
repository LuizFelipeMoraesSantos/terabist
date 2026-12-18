# Base DevSecOps + Biblioteca (Next.js + Python/FastAPI + PostgreSQL)

Estrutura reutilizável de **DevSecOps** preparada para receber qualquer `frontend/` e `backend/` (Node/Next.js/NestJS, Python ou Java/Maven), já configurada com o projeto **Estante (Biblioteca)**.

> **Guia ilustrado em PDF para testes da equipe:** [docs/guia-testes-terabist.pdf](docs/guia-testes-terabist.pdf) ([download direto](https://github.com/LuizFelipeMoraesSantos/terabist/raw/main/docs/guia-testes-terabist.pdf))

```text
.
├── .github/workflows/ci.yml        # Pipeline DevSecOps genérico (YAML, Compose, promtool, npm audit, bandit, pip-audit, Maven, GHCR)
├── backend/                        # API Python (FastAPI + PostgreSQL + Prometheus /metrics)
├── db/init.sql                     # Schema PostgreSQL inicializado automaticamente
├── docs/guia-testes-terabist.pdf   # Guia visual de testes e aprovação
├── frontend/                       # Frontend Next.js 16 + Better Auth
├── infra/                          # Infraestrutura da VM
├── observability/                  # Prometheus + Grafana (datasource pré-configurado) + cAdvisor
├── Dockerfile                      # Container com PostgreSQL 16, Node.js 22, npm e NestJS CLI
└── docker-compose.yml              # Sobe o container do banco (porta 5432)
```

## Pré-requisitos

- **Docker Desktop / Docker Engine** (no Windows/Mac, abra o Docker Desktop e aguarde aparecer **Engine running**)
- **Node.js 22+** e **npm**
- **Python 3.11+**

> **Atenção ao baixar o `.zip` no Windows:** o botão "Extrair Tudo..." pode criar uma pasta dentro da outra (ex.: `terabist-main\terabist-main`). Confirme com `dir -Force` no PowerShell que você está na pasta raiz onde existem `.env.example`, `docker-compose.yml`, `backend` e `frontend`.

## Como rodar após baixar do GitHub

### 1. Configurar `.env` e subir o container (PostgreSQL + Node + npm + NestJS)

**Windows (PowerShell — linha única):**
```powershell
copy .env.example .env; copy .env.example frontend\.env; docker compose up -d --build
```

**Linux / macOS:**
```bash
cp .env.example .env && cp .env.example frontend/.env && docker compose up -d --build
```

Verifique as ferramentas e as 6 tabelas criadas automaticamente:
```bash
docker exec biblioteca-postgres bash -c "psql --version && node -v && npm -v && nest --version"
docker exec biblioteca-postgres psql -U biblioteca -d biblioteca -c "\dt"
```

### 2. Rodar o Backend Python (porta 8000 — Terminal 1)

**Windows (PowerShell — linha única, sem precisar de `Activate.ps1`):**
```powershell
python -m venv .venv; .\.venv\Scripts\pip.exe install -r backend\requirements.txt; cd backend; ..\.venv\Scripts\uvicorn.exe api:app --host 0.0.0.0 --port 8000 --reload
```

**Linux / macOS:**
```bash
python3 -m venv .venv && .venv/bin/pip install -r backend/requirements.txt && cd backend && ../.venv/bin/uvicorn api:app --host 0.0.0.0 --port 8000 --reload
```

- Health check: `http://localhost:8000/health`
- Métricas Prometheus: `http://localhost:8000/metrics`
- Documentação Swagger: `http://localhost:8000/docs`

### 3. Rodar o Frontend Next.js (porta 3000 — Terminal 2)

Encerre qualquer outro `npm run dev` antigo (`Ctrl+C`) e rode na raiz do projeto:

**Windows (PowerShell — linha única):**
```powershell
cd frontend; npm install; npm run dev
```

**Linux / macOS:**
```bash
cd frontend && npm install && npm run dev
```

Confirme que aparece `- Environments: .env` abaixo de `▲ Next.js 16.4.6` no terminal e acesse `http://localhost:3000`.

### 4. Subir Observabilidade (Opcional — Prometheus + Grafana + cAdvisor)

```bash
docker compose --env-file .env -f observability/docker-compose.observability.yml up -d
```

- Prometheus: `http://localhost:9090/targets` (job `backend` coletando `host.docker.internal:8000/metrics`)
- Grafana: `http://localhost:3001` (usuário `admin`, senha `GRAFANA_ADMIN_PASSWORD` / padrão `admin`, datasource Prometheus já pré-configurado)

## Como reutilizar a base DevSecOps em outros projetos

1. Substitua o conteúdo de `frontend/` e/ou `backend/` pelo novo projeto (o `ci.yml` detecta automaticamente Node, Python ou Java/Maven e publica no GHCR usando o nome do seu repositório).
2. Exponha `/metrics` na porta `8000` no novo backend (ou ajuste a porta em `observability/prometheus.yml`).
3. Atualize `db/init.sql` (ou deixe vazio se o novo backend usar migrations) e reinicie o banco limpo com:
   ```bash
   docker compose down -v && docker compose up -d
   ```
