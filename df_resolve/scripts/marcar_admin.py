"""Marca (ou desmarca) uma conta como administradora. Exige a migração 0002.

Uso, a partir da raiz do projeto (o Flask pode estar ligado):
    .\\venv\\Scripts\\python.exe -I df_resolve\\scripts\\marcar_admin.py <caminho do banco> <usuario> [--remover]

No PythonAnywhere (console Bash, na pasta do projeto):
    python3 -I df_resolve/scripts/marcar_admin.py df_resolve/instance/denuncias.db <usuario>

Não mostra nem altera senha ou token. Para quem já está logado no app, o Painel aparece
na próxima abertura do app (ou depois de sair e entrar).
"""
import sqlite3
import sys
from pathlib import Path


def main():
    args = [a for a in sys.argv[1:] if a != '--remover']
    remover = '--remover' in sys.argv[1:]
    if len(args) != 2:
        print('Uso: marcar_admin.py <caminho do banco> <usuario> [--remover]')
        sys.exit(1)
    banco, usuario = Path(args[0]), args[1]
    if not banco.is_file():
        print(f'PARADO: {banco} não existe. Nada alterado.')
        sys.exit(1)

    con = sqlite3.connect(banco, timeout=5)
    try:
        if con.execute('PRAGMA user_version').fetchone()[0] < 2:
            print('PARADO: rode a migração 0002 antes. Nada alterado.')
            sys.exit(1)
        with con:
            alteradas = con.execute('UPDATE "user" SET is_admin = ? WHERE username = ?',
                                    (0 if remover else 1, usuario)).rowcount
        if alteradas != 1:
            print(f'PARADO: usuário {usuario!r} não encontrado. Nada alterado.')
            sys.exit(1)
        print(f'{usuario}: ' + ('não é mais admin.' if remover else 'agora é admin.'))
    finally:
        con.close()


if __name__ == '__main__':
    main()
