"""
Groq LLM analysis with Pydantic structured output and Langfuse tracing.

Accepts an AnalysisFramework object to dynamically use the correct system prompt
and return dimensions appropriate to the selected use case.
"""

import asyncio
import logging
from functools import wraps

from groq import (
    APIConnectionError,
    APIError,
    APIStatusError,
    AuthenticationError,
    Groq,
    InternalServerError,
    NotFoundError,
    PermissionDeniedError,
    RateLimitError,
)
from langfuse import Langfuse
from pydantic import ValidationError

from app.config import settings
from app.frameworks.base import AnalysisFramework
from app.schemas import FullAnalysis

logger = logging.getLogger(__name__)

groq_client = Groq(api_key=settings.GROQ_API_KEY)

# Langfuse client for observability tracing
langfuse = Langfuse(
    secret_key=settings.LANGFUSE_SECRET_KEY,
    public_key=settings.LANGFUSE_PUBLIC_KEY,
    host=settings.LANGFUSE_HOST,
)


def format_transcript(segments: list[dict]) -> str:
    """Format diarised segments into a readable transcript with timestamps."""
    return "\n".join(
        f"[{seg['start']:.1f}s] Speaker {seg['speaker']}: {seg['text']}"
        for seg in segments
    )


# ─── Errors ─────────────────────────────────────────────────────────────────────

class AnalysisError(Exception):
    """Scoring failed. The message is shown to the user as the job's error."""


class UnusableReply(AnalysisError):
    """The model answered with something that is not a result; worth retrying."""


_TOO_LONG = "This recording is too long to score. Please try a shorter recording."
_UNAVAILABLE = (
    "Scoring failed because the AI model is unavailable. "
    "This is a problem on our side; please try again later."
)


def _user_message(exc: APIError) -> str:
    """Turn a Groq error into text that is safe and useful to show a user."""
    status = exc.status_code if isinstance(exc, APIStatusError) else None
    body = getattr(exc, "body", None)
    error = body.get("error") if isinstance(body, dict) else None
    code = error.get("code") if isinstance(error, dict) else None

    if isinstance(exc, NotFoundError) or code in ("model_decommissioned", "model_not_found"):
        return _UNAVAILABLE
    if isinstance(exc, (AuthenticationError, PermissionDeniedError)):
        return (
            "Scoring failed because the AI service is not set up correctly. "
            "This is a problem on our side; please try again later."
        )
    if status == 413 or code == "context_length_exceeded":
        return _TOO_LONG
    if isinstance(exc, (RateLimitError, InternalServerError, APIConnectionError)):
        return "The AI scoring service is busy or unreachable. Please try again in a few minutes."
    return "The AI scoring service rejected the request. Please try again later."


# ─── Response schema ────────────────────────────────────────────────────────────

def _strict_schema(node):
    """Groq strict mode needs every property required and no extra properties."""
    if isinstance(node, list):
        return [_strict_schema(item) for item in node]
    if not isinstance(node, dict):
        return node
    out = {key: _strict_schema(value) for key, value in node.items()}
    if out.get("type") == "object":
        out["required"] = list(out["properties"])
        out["additionalProperties"] = False
    return out


RESPONSE_FORMAT = {
    "type": "json_schema",
    "json_schema": {
        "name": "full_analysis",
        "strict": True,
        "schema": _strict_schema(FullAnalysis.model_json_schema()),
    },
}


# ─── Retry decorator ────────────────────────────────────────────────────────────

def retry(
    max_attempts: int = 3,
    delay: float = 2.0,
    backoff: float = 2.0,
    retry_on: tuple = (Exception,),
):
    """Exponential-backoff retry for transient API errors."""

    def decorator(func):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            current_delay = delay
            for attempt in range(max_attempts):
                try:
                    return await func(*args, **kwargs)
                except retry_on as exc:
                    if attempt == max_attempts - 1:
                        raise
                    await asyncio.sleep(current_delay)
                    current_delay *= backoff
            return None  # unreachable

        return wrapper

    return decorator


# ─── Core analysis ───────────────────────────────────────────────────────────────

def analyze_transcript(segments: list[dict], framework: AnalysisFramework) -> FullAnalysis:
    """Run Groq analysis using the framework's system prompt, with Langfuse tracing."""
    transcript = format_transcript(segments)

    model = settings.GROQ_MODEL
    params = {"temperature": 0.1, "max_completion_tokens": settings.GROQ_MAX_COMPLETION_TOKENS}
    if model.startswith("openai/gpt-oss"):
        # Reasoning tokens come out of the same completion budget as the answer.
        params.update(reasoning_effort="low", include_reasoning=False)

    metadata = {
        "framework_id": framework.id,
        "framework_name": framework.name,
        "segment_count": len(segments),
        "model": model,
        "provider": "groq",
        "transcript_length": len(transcript),
        "dimension_count": len(framework.dimensions),
    }

    messages = [
        {"role": "system", "content": framework.system_prompt},
        {"role": "user", "content": f"Transcript:\n{transcript}"},
    ]

    # Langfuse v3 API: use start_as_current_span for top-level trace
    with langfuse.start_as_current_span(
        name=f"{framework.id}-analysis",
        input=metadata,
    ):
        with langfuse.start_as_current_generation(
            name="groq-llm-call",
            model=model,
            input=messages,
            model_parameters=params,
        ) as generation:
            response = groq_client.chat.completions.create(
                model=model,
                messages=messages,
                response_format=RESPONSE_FORMAT,
                **params,
            )

            choice = response.choices[0]
            raw = choice.message.content

            generation.update(
                output=raw,
                usage_details={
                    "input": response.usage.prompt_tokens,
                    "output": response.usage.completion_tokens,
                },
            )

    langfuse.flush()

    if choice.finish_reason == "length":
        raise AnalysisError(_TOO_LONG)
    try:
        return FullAnalysis.model_validate_json(raw or "")
    except ValidationError as exc:
        raise UnusableReply(
            "The AI model's reply could not be read. Please try again."
        ) from exc


_TRANSIENT = (RateLimitError, InternalServerError, APIConnectionError, UnusableReply)


@retry(max_attempts=3, delay=2.0, retry_on=_TRANSIENT)
async def _analyze_in_thread(segments: list[dict], framework: AnalysisFramework) -> FullAnalysis:
    return await asyncio.to_thread(analyze_transcript, segments, framework)


async def analyze_with_retry(segments: list[dict], framework: AnalysisFramework) -> FullAnalysis:
    """Score a transcript, retrying transient failures; raises AnalysisError."""
    try:
        return await _analyze_in_thread(segments, framework)
    except APIError as exc:
        # A 413 is reported as too long rather than retried: resending cannot help.
        logger.error("Groq scoring failed with model %s: %s", settings.GROQ_MODEL, exc)
        raise AnalysisError(_user_message(exc)) from exc
