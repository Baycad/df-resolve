"""Fotos das denúncias (Fase 10).

- Uma foto por denúncia, enviada como multipart/form-data no campo "foto".
- Só JPEG ou PNG, conferidos pelos primeiros bytes (o nome e o Content-Type do cliente não contam).
- Até TAMANHO_MAXIMO bytes. O app comprime antes de enviar.
- O nome do arquivo é gerado pelo servidor (aleatório). Fica em instance/fotos/, fora do Git.
- Sem Pillow. Antes de gravar, os metadados são removidos (EXIF com GPS, fabricante, modelo e datas,
  XMP, IPTC, comentários e dados depois do fim da imagem). A imagem em si é copiada sem alteração.
  Motivo: no F1b da Fase 10, a foto da câmera chegou com a localização real no EXIF, sem o toque em
  "Usar minha localização" (contraria a D7 e a LGPD). Um arquivo que não dá para ler é recusado,
  nunca gravado com os metadados.
"""
import os
import re
import secrets
import struct
import zlib

from flask import abort, current_app, send_from_directory

TAMANHO_MAXIMO = 5 * 1024 * 1024
ASSINATURA_JPEG = b'\xff\xd8\xff'
ASSINATURA_PNG = b'\x89PNG\r\n\x1a\n'
ASSINATURAS = {
    ASSINATURA_JPEG: ('.jpg', 'image/jpeg'),
    ASSINATURA_PNG: ('.png', 'image/png'),
}
NOME_VALIDO = re.compile(r'[0-9a-f]{32}\.(jpg|png)')
MENSAGEM_ILEGIVEL = 'Não foi possível ler a foto. Envie outra foto JPEG ou PNG.'

# JPEG: blocos de aplicação (APPn) mantidos, pelo começo do conteúdo. Todos os outros APPn e os
# comentários (COM) são descartados.
APP_MANTIDOS = {
    0xE0: (b'JFIF\x00',),  # JFIF (o JFXX, com miniatura, sai)
    0xE2: (b'ICC_PROFILE\x00',),  # perfil de cor (o MPF, de várias imagens, sai)
    0xEE: (b'Adobe',),  # transformação de cor de alguns JPEGs; sem ele as cores podem mudar
}
# Marcadores de início de quadro (SOF): C0 a CF, menos DHT (C4), JPG (C8) e DAC (CC).
SOF = {m for m in range(0xC0, 0xD0)} - {0xC4, 0xC8, 0xCC}
# PNG: só estes blocos ficam (imagem, transparência, cor e densidade). Todos os outros saem, inclusive
# texto, EXIF, data e blocos desconhecidos (por exemplo caBX, com manifestos C2PA, ou de outros programas).
PNG_PERMITIDOS = {b'IHDR', b'PLTE', b'IDAT', b'IEND', b'tRNS', b'gAMA', b'cHRM', b'sRGB', b'iCCP', b'sBIT',
                  b'bKGD', b'pHYs'}


def pasta():
    caminho = current_app.config['PASTA_FOTOS']
    os.makedirs(caminho, exist_ok=True)
    return caminho


def _tipo(inicio):
    for assinatura, tipo in ASSINATURAS.items():
        if inicio.startswith(assinatura):
            return tipo
    return None


# ------------------------------------------------------------------
# JPEG
# ------------------------------------------------------------------
def _orientacao(tiff):
    """Valor da tag Orientation (0x0112) do IFD0 de um bloco EXIF (sem o prefixo "Exif\\0\\0"), ou None."""
    try:
        if tiff[:4] == b'II*\x00':
            ordem = '<'
        elif tiff[:4] == b'MM\x00*':
            ordem = '>'
        else:
            return None
        ifd0 = struct.unpack(ordem + 'I', tiff[4:8])[0]
        total = struct.unpack(ordem + 'H', tiff[ifd0:ifd0 + 2])[0]
        for k in range(total):
            e = ifd0 + 2 + 12 * k
            tag, tipo, quantidade = struct.unpack(ordem + 'HHI', tiff[e:e + 8])
            if tag == 0x0112 and tipo == 3 and quantidade == 1:
                return struct.unpack(ordem + 'H', tiff[e + 8:e + 10])[0]
    except struct.error:
        return None
    return None


def _exif_so_orientacao(valor):
    """Bloco APP1 mínimo, só com a Orientation (para a foto não aparecer girada)."""
    tiff = b'MM\x00*' + struct.pack('>IH', 8, 1) + struct.pack('>HHIHH', 0x0112, 3, 1, valor, 0) + b'\x00' * 4
    corpo = b'Exif\x00\x00' + tiff
    return b'\xff\xe1' + struct.pack('>H', len(corpo) + 2) + corpo


def _mantem_app(marcador, corpo):
    prefixos = APP_MANTIDOS.get(marcador)
    return bool(prefixos) and corpo.startswith(prefixos)


def limpar_jpeg(dados):
    """Devolve o JPEG sem metadados, ou None se o arquivo não puder ser lido com segurança.

    Percorre os blocos: SOI, tabelas e blocos de aplicação, SOS e os dados da imagem (que podem ter
    vários SOS, no JPEG progressivo, com tabelas entre eles), até o EOI. Tudo depois do EOI é
    descartado (alguns celulares anexam ali um vídeo ou outros dados).
    """
    if not dados.startswith(b'\xff\xd8'):
        return None
    saida = bytearray(b'\xff\xd8')
    n = len(dados)
    i = 2
    orientacao = None
    viu_sof = False
    viu_sos = False
    em_dados = False  # depois de um SOS: dados da imagem até o próximo marcador

    while True:
        if em_dados:
            inicio = i
            while True:
                j = dados.find(b'\xff', i)
                if j < 0 or j + 1 >= n:
                    return None  # acabou sem EOI
                seguinte = dados[j + 1]
                if seguinte == 0x00 or 0xD0 <= seguinte <= 0xD7:
                    i = j + 2  # byte 0xFF escapado ou marcador RST: parte dos dados
                    continue
                if seguinte == 0xFF:
                    i = j + 1  # preenchimento antes de um marcador
                    continue
                break
            saida += dados[inicio:j]
            i = j
            em_dados = False

        if i + 1 >= n or dados[i] != 0xFF:
            return None
        while i + 1 < n and dados[i + 1] == 0xFF:
            i += 1  # bytes 0xFF de preenchimento antes do marcador
        if i + 1 >= n:
            return None
        marcador = dados[i + 1]

        if marcador == 0xD9:  # EOI
            if not (viu_sof and viu_sos):
                return None
            saida += b'\xff\xd9'
            break
        if marcador in (0x00, 0xD8):
            return None  # 0xFF00 fora dos dados, ou um segundo SOI
        if marcador == 0x01 or 0xD0 <= marcador <= 0xD7:
            saida += dados[i:i + 2]  # TEM e RST não têm tamanho
            i += 2
            continue

        if i + 4 > n:
            return None
        tamanho = struct.unpack('>H', dados[i + 2:i + 4])[0]
        if tamanho < 2 or i + 2 + tamanho > n:
            return None
        bloco = dados[i:i + 2 + tamanho]
        corpo = dados[i + 4:i + 2 + tamanho]
        i += 2 + tamanho

        if 0xE0 <= marcador <= 0xEF or marcador == 0xFE:
            if marcador == 0xE1 and corpo.startswith(b'Exif\x00\x00') and orientacao is None:
                orientacao = _orientacao(corpo[6:])
            if marcador != 0xFE and _mantem_app(marcador, corpo):
                saida += bloco
            continue

        if marcador in SOF:
            viu_sof = True
        if marcador == 0xDA:
            if not viu_sof:
                return None
            viu_sos = True
            em_dados = True
        saida += bloco

    if orientacao is not None and 2 <= orientacao <= 8:
        # O EXIF mínimo vai logo depois do JFIF (se houver), como manda a ordem usual dos dois padrões.
        posicao = 2
        if saida[2:4] == b'\xff\xe0':
            posicao = 4 + struct.unpack('>H', saida[4:6])[0]
        saida[posicao:posicao] = _exif_so_orientacao(orientacao)
    return bytes(saida)


# ------------------------------------------------------------------
# PNG
# ------------------------------------------------------------------
def limpar_png(dados):
    """Devolve o PNG só com os blocos de PNG_PERMITIDOS, ou None se o arquivo não puder ser lido.

    Confere o CRC de cada bloco. Exige IHDR no começo e IEND no fim; o que vier depois do IEND sai.
    """
    if not dados.startswith(ASSINATURA_PNG):
        return None
    saida = bytearray(ASSINATURA_PNG)
    n = len(dados)
    i = len(ASSINATURA_PNG)
    primeiro = True
    while True:
        if i + 12 > n:
            return None  # acabou sem IEND
        tamanho = struct.unpack('>I', dados[i:i + 4])[0]
        tipo = dados[i + 4:i + 8]
        fim = i + 12 + tamanho
        if fim > n:
            return None
        conteudo = dados[i + 8:i + 8 + tamanho]
        crc = struct.unpack('>I', dados[i + 8 + tamanho:fim])[0]
        if zlib.crc32(tipo + conteudo) & 0xFFFFFFFF != crc:
            return None
        if primeiro and tipo != b'IHDR':
            return None
        primeiro = False
        if tipo in PNG_PERMITIDOS:
            saida += dados[i:fim]
        i = fim
        if tipo == b'IEND':
            return bytes(saida)


def sem_metadados(conteudo, extensao):
    return limpar_jpeg(conteudo) if extensao == '.jpg' else limpar_png(conteudo)


# ------------------------------------------------------------------
# Gravação, remoção e envio
# ------------------------------------------------------------------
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

    limpo = sem_metadados(conteudo, tipo[0])
    if limpo is None:
        return None, MENSAGEM_ILEGIVEL

    nome = secrets.token_hex(16) + tipo[0]
    destino = os.path.join(pasta(), nome)
    temporario = destino + '.parcial'
    with open(temporario, 'wb') as saida:
        saida.write(limpo)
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
    # A foto só é vista pela dona e pelo admin: nenhum cache pode guardá-la, nem o do aparelho. No A2 da
    # Fase 10, com "private, max-age=86400", a miniatura apareceu para a admin_df sem nenhum GET da foto no
    # log. Causa provável (não verificada no Expo Go): o cache HTTP em disco do Android (OkHttp do React
    # Native) reaproveitou a cópia baixada pela comum_df, sem passar pela autorização do servidor. As fotos
    # também ficariam no celular até 24 h depois do Sair. O app já guarda as fotos em memória (components/Foto.js).
    resposta.headers['Cache-Control'] = 'no-store'
    resposta.headers['X-Content-Type-Options'] = 'nosniff'
    return resposta
