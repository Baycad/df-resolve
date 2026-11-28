"""Fotos das denúncias (Fase 10).

- Uma foto por denúncia, enviada como multipart/form-data no campo "foto".
- Só JPEG ou PNG, conferidos pelos primeiros bytes (o nome e o Content-Type do cliente não contam).
- Até TAMANHO_MAXIMO bytes. O app comprime antes de enviar.
- O nome do arquivo é gerado pelo servidor (aleatório). Fica em instance/fotos/, fora do Git.
- Sem Pillow: o arquivo é gravado como veio. Não é processado nem exibido como HTML.
"""
import os
import re
import secrets

from flask import abort, current_app, send_from_directory

TAMANHO_MAXIMO = 5 * 1024 * 1024
ASSINATURAS = {
    b'\xff\xd8\xff': ('.jpg', 'image/jpeg'),
    b'\x89PNG\r\n\x1a\n': ('.png', 'image/png'),
}
NOME_VALIDO = re.compile(r'[0-9a-f]{32}\.(jpg|png)')


def pasta():
    caminho = current_app.config['PASTA_FOTOS']
    os.makedirs(caminho, exist_ok=True)
    return caminho


def _tipo(inicio):
    for assinatura, tipo in ASSINATURAS.items():
        if inicio.startswith(assinatura):
            return tipo
    return None


def salvar(req):
    """Retorna (nome do arquivo, None) ou (None, mensagem de erro)."""
    arquivo = req.files.get('foto')
    if arquivo is None:
        return None, 'Envie a foto no campo "foto" (multipart/form-data).'

    conteudo = arquivo.stream.read(TAMANHO_MAXIMO + 1)
    if not conteudo:
        return None, 'A foto está vazia.'
    if len(conteudo) > TAMANHO_MAXIMO:
        return None, f'A foto deve ter no máximo {TAMANHO_MAXIMO // (1024 * 1024)} MB.'
    tipo = _tipo(conteudo[:8])
    if tipo is None:
        return None, 'Formato não aceito. Envie uma foto JPEG ou PNG.'

    nome = secrets.token_hex(16) + tipo[0]
    destino = os.path.join(pasta(), nome)
    temporario = destino + '.parcial'
    with open(temporario, 'wb') as saida:
        saida.write(conteudo)
    os.replace(temporario, destino)
    return nome, None


def apagar(nome):
    """Remove o arquivo, se existir. Nunca lança erro (a foto órfã não impede a operação)."""
    if not nome or not NOME_VALIDO.fullmatch(nome):
        return
    try:
        os.remove(os.path.join(pasta(), nome))
    except OSError:
        current_app.logger.warning('Não foi possível apagar a foto %s.', nome)


def enviar(nome):
    if not NOME_VALIDO.fullmatch(nome):
        current_app.logger.warning('Nome de foto inválido no banco: %r', nome)
        abort(404)
    mimetype = 'image/png' if nome.endswith('.png') else 'image/jpeg'
    resposta = send_from_directory(pasta(), nome, mimetype=mimetype, max_age=0)
    # A foto só é vista por quem tem login: não pode ficar em cache compartilhado.
    resposta.headers['Cache-Control'] = 'private, max-age=86400'
    resposta.headers['X-Content-Type-Options'] = 'nosniff'
    return resposta
