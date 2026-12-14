from datetime import datetime, timezone

from flask import Blueprint, jsonify, request

from app.database import db
from app.helpers import bad_request, created, db_error_response, not_found, ok
from app.models import Obra, ObservacionObra
from .decorators import require_auth
from .propuestas import require_poblador

observaciones_bp = Blueprint("observaciones", __name__)

CATEGORIAS = {"COMENTARIO", "RETRASO", "CALIDAD", "SEGURIDAD", "SUGERENCIA", "OTRO"}
ESTADOS = {"RECIBIDO", "EN_REVISION", "RESPONDIDO", "CERRADO"}


@observaciones_bp.route("/api/observaciones", methods=["POST"])
@require_poblador
def crear_observacion(poblador):
    body = request.get_json(silent=True) or {}
    id_obra = str(body.get("obraId", "")).strip()
    categoria = str(body.get("categoria", "COMENTARIO")).strip().upper()
    comentario = str(body.get("comentario", "")).strip()

    if not id_obra or not comentario:
        return bad_request("Se requieren obraId y comentario.")
    if categoria not in CATEGORIAS:
        return bad_request(
            "La categoría debe ser COMENTARIO, RETRASO, CALIDAD, SEGURIDAD, "
            "SUGERENCIA u OTRO."
        )
    if len(comentario) < 5 or len(comentario) > 2000:
        return bad_request("El comentario debe tener entre 5 y 2000 caracteres.")
    if not db.session.get(Obra, id_obra):
        return not_found("La obra indicada no existe.")

    observacion = ObservacionObra(
        id_obra=id_obra,
        poblador_id=poblador.id,
        categoria=categoria,
        comentario=comentario,
        estado="RECIBIDO",
    )
    try:
        db.session.add(observacion)
        db.session.commit()
        return created(observacion.to_dict(), "Observación registrada.")
    except Exception as exc:
        db.session.rollback()
        return db_error_response(exc)


@observaciones_bp.route("/api/observaciones/mis", methods=["GET"])
@require_poblador
def listar_mis_observaciones(poblador):
    try:
        filas = (
            ObservacionObra.query
            .filter_by(poblador_id=poblador.id)
            .order_by(ObservacionObra.creado_en.desc())
            .limit(100)
            .all()
        )
        return ok([fila.to_dict() for fila in filas])
    except Exception as exc:
        return db_error_response(exc)


@observaciones_bp.route("/api/observaciones", methods=["GET"])
@require_auth("director", "supervisor", "secretario")
def listar_observaciones(current_user):
    estado = request.args.get("estado", "").strip().upper()
    if estado and estado not in ESTADOS:
        return bad_request("Estado inválido.")
    try:
        limite = min(max(int(request.args.get("limite", 100)), 1), 200)
    except ValueError:
        return bad_request("El límite debe ser un entero.")

    try:
        consulta = ObservacionObra.query
        if estado:
            consulta = consulta.filter_by(estado=estado)
        filas = consulta.order_by(
            ObservacionObra.creado_en.desc()
        ).limit(limite).all()
        return ok([fila.to_dict() for fila in filas])
    except Exception as exc:
        return db_error_response(exc)


@observaciones_bp.route(
    "/api/observaciones/<int:id_observacion>/seguimiento",
    methods=["PATCH"],
)
@require_auth("director", "supervisor", "secretario")
def actualizar_seguimiento(id_observacion, current_user):
    body = request.get_json(silent=True) or {}
    estado = str(body.get("estado", "")).strip().upper()
    respuesta = str(body.get("respuesta", "")).strip()

    if estado not in ESTADOS:
        return bad_request("Estado inválido.")
    if respuesta and len(respuesta) > 2000:
        return bad_request("La respuesta no puede exceder 2000 caracteres.")

    try:
        observacion = db.session.get(ObservacionObra, id_observacion)
        if not observacion:
            return not_found("La observación no existe.")

        if respuesta:
            observacion.respuesta = respuesta
            observacion.respuesta_por = current_user["id"]
        if estado in {"RESPONDIDO", "CERRADO"} and not observacion.respuesta:
            return bad_request(
                "Para responder o cerrar la observación primero registra una respuesta."
            )

        observacion.estado = estado
        observacion.actualizado_en = datetime.now(timezone.utc)
        db.session.commit()
        return ok(observacion.to_dict(), "Seguimiento actualizado.")
    except Exception as exc:
        db.session.rollback()
        return db_error_response(exc)
