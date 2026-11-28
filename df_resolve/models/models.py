from flask_sqlalchemy import SQLAlchemy
from flask_login import UserMixin

db = SQLAlchemy()

class User(UserMixin, db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password = db.Column(db.String(255), nullable=False)
    # Migração 0002 (Fase 10). Só um script no servidor marca alguém como admin; o app nunca muda isso.
    is_admin = db.Column(db.Boolean, nullable=False, default=False, server_default='0')

class Denuncia(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    titulo = db.Column(db.String(100), nullable=False)
    descricao = db.Column(db.Text, nullable=False)
    endereco = db.Column(db.String(200), nullable=False)
    status = db.Column(db.String(50), default='Pendente')
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    # Migração 0001 (Fase 7). Aceitam NULL: as denúncias antigas não têm esses dados.
    categoria = db.Column(db.String(30))
    latitude = db.Column(db.Float)
    longitude = db.Column(db.Float)
    # Migração 0002 (Fase 10): nome do arquivo da foto em instance/fotos/ (gerado pelo servidor), ou NULL.
    foto = db.Column(db.String(64))
    autor = db.relationship('User', lazy='joined')

class AuthToken(db.Model):
    # Tokens do app mobile. Guarda só o hash; o token em texto nunca vai para o banco.
    __tablename__ = 'auth_token'
    id = db.Column(db.Integer, primary_key=True)
    token_hash = db.Column(db.String(64), unique=True, nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False, index=True)
    created_at = db.Column(db.DateTime, nullable=False)
    expires_at = db.Column(db.DateTime, nullable=False)
    revoked_at = db.Column(db.DateTime, nullable=True)
