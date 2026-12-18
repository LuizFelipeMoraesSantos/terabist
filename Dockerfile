FROM postgres:16-bookworm

ENV POSTGRES_USER=biblioteca \
    POSTGRES_DB=biblioteca

# Instala apenas Node.js, npm e NestJS CLI sobre a imagem oficial do PostgreSQL
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    gnupg \
    && curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
    && apt-get install -y --no-install-recommends nodejs \
    && npm install -g @nestjs/cli \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Aplica automaticamente o schema do banco na inicialização do PostgreSQL
COPY db/init.sql /docker-entrypoint-initdb.d/01-init.sql

EXPOSE 5432
