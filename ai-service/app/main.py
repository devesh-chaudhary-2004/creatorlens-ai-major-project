
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from app.services.analyzer import analyze_comments


app = FastAPI(
    title="CreatorLens AI Service",
    description="AI-powered YouTube audience analysis service.",
    version="0.2.0",
)


class CommentAnalysisRequest(BaseModel):
    comments: list[str] = Field(min_length=1, max_length=1000)


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "creatorlens-ai-service",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/health/ready", tags=["health"])
def readiness() -> dict[str, str]:
    return {
        "status": "ready",
        "service": "creatorlens-ai-service",
    }


@app.post("/analyze/comments", tags=["analysis"])
def analyze_comment_data(request: CommentAnalysisRequest):
    try:
        result = analyze_comments(request.comments)

        return {
            "success": True,
            "message": "Comment analysis completed.",
            "data": result,
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

