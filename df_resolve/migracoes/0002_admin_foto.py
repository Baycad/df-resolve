"""Migração 0002: adiciona user.is_admin e denuncia.foto.

Uso, com o Flask DESLIGADO, a partir da raiz do projeto:
    .\\venv\\Scripts\\python.exe -I df_resolve\\migracoes\\0002_admin_foto.py <caminho do banco>

- user.is_admin: BOOLEAN NOT NULL DEFAULT 0 (ninguém vira admin pela migração).
- denuncia.foto: VARCHAR(64), aceita NULL (as denúncias existentes ficam sem foto).
- Grava PRAGMA user_version = 2 na mesma transação.
- Estados aceitos antes:
    * user_version 1 com as colunas da 0001 (banco migrado pela 0001);
    * user_version 0 com as colunas da 0001 (banco criado do zero pelo create_all, pendência da 0001).
  As colunas da 0002 podem já existir num banco criado do zero depois desta fase: nesse caso só a
  versão é marcada.
- Idempotente: com user_version 2 e as duas colunas, não faz nada.
- Qualquer outro estado para sem alterar nada.
- Antes de gravar, confere que as colunas antigas de todas as linhas ficaram iguais (hash). Se algo não
  bater, desfaz tudo.
"""
import hashlib
import sqlite3
import sys
from pathlib import Path

VERSAO_DEPOIS = 2
VERSOES_ANTES = (0, 1)
COLUNAS_0001 = ('categoria', 'latitude', 'longitude')
COLUNAS_NOVAS = (
    ('user', 'is_admin', 'BOOLEAN', 'BOOLEAN NOT NULL DEFAULT 0'),
    ('denuncia', 'foto', 'VARCHAR(64)', 'VARCHAR(64)'),
)
ANTIGAS = {
    'user': ('id', 'username', 'password'),
    'denuncia': ('id', 'titulo', 'descricao', 'endereco', 'status', 'user_id') + COLUNAS_0001,
}


def parar(mensagem, codigo=1):
    print(mensagem)
    sys.exit(codigo)


def colunas(con, tabela):
    return {c[1]: c[2].upper() for c in con.execute(f'PRAGMA table_info("{tabela}")')}


def impressao_digital(con):
    h = hashlib.sha256()
    total = 0
    for tabela, cols in ANTIGAS.items():
        lista = ', '.join(cols)
        for linha in con.execute(f'SELECT {lista} FROM "{tabela}" ORDER BY id'):
            h.update(repr((tabela, linha)).encode('utf-8'))
            total += 1
    return total, h.hexdigest()


def main():
    if len(sys.argv) != 2:
        parar('Uso: 0002_admin_foto.py <caminho do banco>')
    banco = Path(sys.argv[1])
    if not banco.is_file():
        parar(f'PARADO: {banco} não existe. Nada alterado.')

    con = sqlite3.connect(banco, isolation_level=None, timeout=5)
    try:
        con.execute('BEGIN IMMEDIATE')
        versao = con.execute('PRAGMA user_version').fetchone()[0]
        atuais = {t: colunas(con, t) for t in ANTIGAS}
        if not all(atuais.values()):
            con.execute('ROLLBACK')
            parar('PARADO: tabela user ou denuncia não encontrada. Nada alterado.')
        presentes = [(t, c) for t, c, _, _ in COLUNAS_NOVAS if c in atuais[t]]

        if versao == VERSAO_DEPOIS and len(presentes) == len(COLUNAS_NOVAS):
            con.execute('ROLLBACK')
            parar('Migração 0002 já aplicada (user_version 2). Nada alterado.', 0)
        faltam_0001 = [c for c in COLUNAS_0001 if c not in atuais['denuncia']]
        if versao not in VERSOES_ANTES or faltam_0001:
            con.execute('ROLLBACK')
            parar(f'PARADO: estado inesperado (user_version {versao}, colunas da 0001 faltando: '
                  f'{faltam_0001 or "nenhuma"}). Rode a 0001 antes. Nada alterado.')

        antes = impressao_digital(con)
        for tabela, coluna, _, definicao in COLUNAS_NOVAS:
            if coluna not in atuais[tabela]:
                con.execute(f'ALTER TABLE "{tabela}" ADD COLUMN {coluna} {definicao}')
        con.execute(f'PRAGMA user_version = {VERSAO_DEPOIS}')

        for tabela, coluna, tipo, _ in COLUNAS_NOVAS:
            if colunas(con, tabela).get(coluna) != tipo:
                con.execute('ROLLBACK')
                parar(f'PARADO: a coluna {tabela}.{coluna} não ficou como {tipo}. Desfeito.')
        if impressao_digital(con) != antes:
            con.execute('ROLLBACK')
            parar('PARADO: as linhas existentes mudaram. Desfeito.')
        con.execute('COMMIT')
    except BaseException:
        if con.in_transaction:
            con.execute('ROLLBACK')
        raise

    integridade = con.execute('PRAGMA integrity_check').fetchall()
    versao_final = con.execute('PRAGMA user_version').fetchone()[0]
    admins = con.execute('SELECT count(*) FROM "user" WHERE is_admin = 1').fetchone()[0]
    con.close()
    print(f'Migração 0002 aplicada. user_version {versao_final}. Integridade: {integridade[0][0]}. '
          f'Admins: {admins}.')


if __name__ == '__main__':
    main()
