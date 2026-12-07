"""Painel do administrador (Fase 10).

Só contas com user.is_admin. O admin vê todas as denúncias e muda o status; não edita o texto,
a categoria, a localização nem a foto de quem denunciou.
"""
from functools import wraps

from flask import Blueprint, abort, jsonify, request
from flask_login import current_user, login_required

from df_resolve.models.models import db, Denuncia
from df_resolve.routes.denuncia_routes import STATUS_VALIDOS, _como_json, _erro, _ler_json

bp = Blueprint('admin', __name__, url_prefix='/admin')


def admin_obrigatorio(funcao):
    @wraps(funcao)
    @login_required
    def envolvida(*args, **kwargs):
        if not current_user.is_admin:
            abort(403)
        return funcao(*args, **kwargs)
    return envolvida


@bp.route('/denuncias', methods=['GET'])
@admin_obrigatorio
def listar_todas():
    consulta = Denuncia.query
    status = request.args.get('status')
    if status is not None:
        if status not in STATUS_VALIDOS:
            return _erro('Status inválido. Use um destes: ' + ', '.join(STATUS_VALIDOS) + '.')
        consulta = consulta.filter_by(status=status)
    denuncias = consulta.order_by(Denuncia.id.desc()).all()
    return jsonify([_como_json(d, com_autor=True) for d in denuncias]), 200


@bp.route('/denuncias/<int:denuncia_id>', methods=['GET'])
@admin_obrigatorio
def detalhar(denuncia_id):
    denuncia = db.session.get(Denuncia, denuncia_id)
    if denuncia is None:
        abort(404)
    return jsonify(_como_json(denuncia, com_autor=True)), 200


@bp.route('/denuncias/<int:denuncia_id>/status', methods=['PATCH'])
@admin_obrigatorio
def mudar_status(denuncia_id):
    denuncia = db.session.get(Denuncia, denuncia_id)
    if denuncia is None:
        abort(404)
    dados = _ler_json()
    if dados is None:
        return _erro('Envie os dados em formato JSON.')
    if set(dados) != {'status'}:
        return _erro('Envie só o campo status.')
    status = dados['status']
    if not isinstance(status, str) or status not in STATUS_VALIDOS:
        return _erro('Status inválido. Use um destes: ' + ', '.join(STATUS_VALIDOS) + '.')
    denuncia.status = status
    db.session.commit()
    return jsonify(_como_json(denuncia, com_autor=True)), 200


@bp.route('/status', methods=['GET'])
@admin_obrigatorio
def listar_status():
    # Lista oficial para o app montar o seletor.
    return jsonify(list(STATUS_VALIDOS)), 200
