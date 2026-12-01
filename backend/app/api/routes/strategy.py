"""AI application strategy and recommendation actions.

Text is produced by :mod:`app.services.strategy` (``local-strategy-v1`` today) and
persisted as ``AIApplicationStrategy`` rows with nested recommendations, so an
external model can replace the local engine without changing this API.
"""

from typing import Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select

from app.api.dependencies import DatabaseDep, UserDep
from app.api.routes.common import commit
from app.models import AIApplicationStrategy, AIRecommendation
from app.schemas.profmat import (
    AIApplicationStrategyDetailRead,
    AIApplicationStrategyRead,
    AIRecommendationRead,
)
from app.services.strategy import generate_strategies

router = APIRouter(tags=["Strategy"])


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid")


class RecommendationPatch(Payload):
    status: Literal["OPEN", "ACCEPTED", "DISMISSED"]


def _details(session, strategies) -> list[AIApplicationStrategyDetailRead]:
    ids = [strategy.id for strategy in strategies]
    grouped: dict[UUID, list[AIRecommendation]] = {}
    if ids:
        for recommendation in session.scalars(
            select(AIRecommendation)
            .where(AIRecommendation.strategy_id.in_(ids))
            .order_by(AIRecommendation.priority, AIRecommendation.id)
        ):
            grouped.setdefault(recommendation.strategy_id, []).append(recommendation)
    return [
        AIApplicationStrategyDetailRead(
            **AIApplicationStrategyRead.model_validate(strategy).model_dump(),
            recommendations=[
                AIRecommendationRead.model_validate(item) for item in grouped.get(strategy.id, [])
            ],
        )
        for strategy in strategies
    ]


def list_strategies(user: UserDep, session: DatabaseDep) -> list[AIApplicationStrategyDetailRead]:
    rows = list(
        session.scalars(
            select(AIApplicationStrategy)
            .where(AIApplicationStrategy.user_id == user.id)
            .order_by(AIApplicationStrategy.generated_at.desc(), AIApplicationStrategy.id)
        )
    )
    return _details(session, rows)


def generate(user: UserDep, session: DatabaseDep) -> list[AIApplicationStrategyDetailRead]:
    return _details(session, generate_strategies(session, user.id))


def update_recommendation(
    recommendation_id: UUID,
    data: RecommendationPatch,
    user: UserDep,
    session: DatabaseDep,
) -> AIRecommendationRead:
    recommendation = session.scalars(
        select(AIRecommendation)
        .join(
            AIApplicationStrategy,
            AIRecommendation.strategy_id == AIApplicationStrategy.id,
        )
        .where(
            AIRecommendation.id == recommendation_id,
            AIApplicationStrategy.user_id == user.id,
        )
    ).first()
    if recommendation is None:
        raise HTTPException(status_code=404, detail="Recommendation not found")
    recommendation.status = data.status
    return commit(session, recommendation)


router.add_api_route(
    "/me/strategy",
    list_strategies,
    methods=["GET"],
    response_model=list[AIApplicationStrategyDetailRead],
)
router.add_api_route(
    "/me/strategy/generate",
    generate,
    methods=["POST"],
    status_code=201,
    response_model=list[AIApplicationStrategyDetailRead],
)
router.add_api_route(
    "/me/recommendations/{recommendation_id}",
    update_recommendation,
    methods=["PATCH"],
    response_model=AIRecommendationRead,
)
