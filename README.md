# Base DevSecOps + Biblioteca (Next.js + Python/FastAPI + PostgreSQL)

Estrutura reutilizável de **DevSecOps** preparada para receber qualquer `frontend/` e `backend/` (Node/Next.js/NestJS, Python ou Java/Maven), já configurada com o projeto **Estante (Biblioteca)**.

```text
.
├── .github/workflows/ci.yml   # Pipeline DevSecOps genérico (YAML, Compose, promtool, npm audit, bandit, pip-audit, Maven, GHCR)
├── backend/                   # API Python (FastAPI + PostgreSQL + Prometheus /metrics)
├── db/init.sql                # Schema PostgreSQL inicializado automaticamente
├── frontend/                  # Frontend Next.js 16 + Better Auth
├── infra/                     # Infraestrutura da VM
├── observability/             # Prometheus + Grafana (datasource pré-configurado) + cAdvisor
├── Dockerfile                 # Container com PostgreSQL 16, Node.js 22, npm e NestJS CLI
└── docker-compose.yml         # Sobe o container do banco (porta 5432)
```

## Como rodar após baixar do GitHub

### 1. Configurar variáveis de ambiente

```bash
cp .env.example .env
cp .env.example frontend/.env
```

### 2. Subir o container (PostgreSQL + Node + npm + NestJS)

```bash
docker compose up -d --build
```

Verifique as ferramentas no container:
```bash
docker exec biblioteca-postgres bash -c "psql --version && node -v && npm -v && nest --version"
```

### 3. Rodar o Backend Python (porta 8000)

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
cd backend && uvicorn api:app --host 0.0.0.0 --port 8000 --reload
```

- Health check: `http://localhost:8000/health`
- Métricas Prometheus: `http://localhost:8000/metrics`
- Documentação Swagger: `http://localhost:8000/docs`

### 4. Rodar o Frontend Next.js (porta 3000)

Em outro terminal:
```bash
cd frontend
npm install
npm run dev
```

Acesse `http://localhost:3000`.

### 5. Subir Observabilidade (Prometheus + Grafana + cAdvisor)

```bash
docker compose --env-file .env -f observability/docker-compose.observability.yml up -d
```

- Prometheus: `http://localhost:9090` (job `backend` coletando `host.docker.internal:8000/metrics`)
- Grafana: `http://localhost:3001` (usuário `admin`, senha `GRAFANA_ADMIN_PASSWORD`, datasource Prometheus já pré-configurado)

## Como reutilizar a base DevSecOps em outros projetos

1. Substitua o conteúdo de `frontend/` e/ou `backend/` pelo novo projeto (o `ci.yml` detecta automaticamente Node, Python ou Java/Maven e publica no GHCR usando o nome do seu repositório).
2. Exponha `/metrics` na porta `8000` no novo backend (ou ajuste a porta em `observability/prometheus.yml`).
3. Atualize `db/init.sql` (ou deixe vazio se o novo backend usar migrations) e reinicie o banco limpo com:
   ```bash
   docker compose down -v && docker compose up -d
   ```
