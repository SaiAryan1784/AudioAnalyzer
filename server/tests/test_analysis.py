"""Scoring step, run through the real Groq SDK against a stand-in HTTP response."""

import asyncio
import json

import httpx
import pytest
from groq import Groq

from app import analysis
from app.config import settings
from app.frameworks import FRAMEWORKS

SEGMENTS = [{"start": 0.0, "speaker": "A", "text": "Yesterday we looked at fractions."}]

SCORED = {
    "overall_score": 0.7,
    "dimensions": [
        {
            "dimension_number": 1,
            "dimension_name": "Daily Review",
            "score": 0.8,
            "evidence": [
                {"text": "Yesterday we looked at fractions.", "timestamp": 0.0,
                 "speaker": "A", "note": "Recaps prior learning."}
            ],
            "improvement_suggestion": "Ask a student to recap.",
        }
    ],
    "summary": "A clear opening review.",
    "dominant_speaker": "A",
    "teacher_talk_ratio": 1.0,
}


def completion(content, finish_reason="stop"):
    return httpx.Response(200, json={
        "id": "chatcmpl-test", "object": "chat.completion", "created": 0,
        "model": "stand-in",
        "choices": [{"index": 0, "finish_reason": finish_reason,
                     "message": {"role": "assistant", "content": content}}],
        "usage": {"prompt_tokens": 10, "completion_tokens": 20, "total_tokens": 30},
    })


def api_error(status, code, message="provider detail"):
    return httpx.Response(status, json={"error": {"message": message, "code": code}})


@pytest.fixture
def groq_says(monkeypatch):
    """Answer Groq calls with the given responses; returns the request bodies sent."""
    async def no_sleep(_):
        pass

    monkeypatch.setattr(analysis.asyncio, "sleep", no_sleep)

    def install(*responses):
        sent = []
        queue = list(responses)

        def handler(request):
            sent.append(json.loads(request.content))
            return queue.pop(0) if len(queue) > 1 else queue[0]

        monkeypatch.setattr(analysis, "groq_client", Groq(
            api_key="test-key", max_retries=0,
            http_client=httpx.Client(transport=httpx.MockTransport(handler)),
        ))
        return sent

    return install


def score():
    return asyncio.run(analysis.analyze_with_retry(SEGMENTS, FRAMEWORKS["rosenshine"]))


def test_stand_in_response_becomes_scores(groq_says):
    groq_says(completion(json.dumps(SCORED)))
    result = score()
    assert result.overall_score == 0.7
    assert result.dimensions[0].score == 0.8
    assert result.dimensions[0].evidence[0].speaker == "A"


def test_default_model_is_the_supported_replacement(groq_says):
    sent = groq_says(completion(json.dumps(SCORED)))
    score()
    assert sent[0]["model"] == "openai/gpt-oss-120b"


def test_model_is_configurable(groq_says, monkeypatch):
    monkeypatch.setattr(settings, "GROQ_MODEL", "qwen/qwen3.8-27b")
    sent = groq_says(completion(json.dumps(SCORED)))
    score()
    assert sent[0]["model"] == "qwen/qwen3.8-27b"
    # reasoning settings are specific to the gpt-oss family
    assert "reasoning_effort" not in sent[0]


def test_requests_strict_schema_matching_the_result_shape(groq_says):
    sent = groq_says(completion(json.dumps(SCORED)))
    score()
    fmt = sent[0]["response_format"]["json_schema"]
    assert fmt["strict"] is True
    schema = fmt["schema"]
    objects = [schema, *schema["$defs"].values()]
    assert len(objects) == 3
    for obj in objects:
        assert obj["additionalProperties"] is False
        assert set(obj["required"]) == set(obj["properties"])


@pytest.mark.parametrize("status,code", [
    (404, "model_not_found"),
    (400, "model_decommissioned"),
])
def test_unavailable_model_fails_once_with_clear_message(groq_says, status, code):
    sent = groq_says(api_error(status, code))
    with pytest.raises(analysis.AnalysisError, match="model is unavailable") as err:
        score()
    assert "provider detail" not in str(err.value)
    assert len(sent) == 1


def test_request_too_large_says_to_try_a_shorter_recording(groq_says):
    sent = groq_says(api_error(413, "rate_limit_exceeded"))
    with pytest.raises(analysis.AnalysisError, match="shorter recording"):
        score()
    assert len(sent) == 1


def test_bad_api_key_is_not_retried(groq_says):
    sent = groq_says(api_error(401, "invalid_api_key"))
    with pytest.raises(analysis.AnalysisError, match="not set up correctly"):
        score()
    assert len(sent) == 1


@pytest.mark.parametrize("status", [429, 500])
def test_transient_error_is_retried_then_succeeds(groq_says, status):
    sent = groq_says(api_error(status, "transient"), completion(json.dumps(SCORED)))
    assert score().overall_score == 0.7
    assert len(sent) == 2


def test_persistent_rate_limit_gives_busy_message(groq_says):
    sent = groq_says(api_error(429, "rate_limit_exceeded"))
    with pytest.raises(analysis.AnalysisError, match="busy"):
        score()
    assert len(sent) == 3


@pytest.mark.parametrize("response", [
    completion("not json"),
    completion('{"overall_score": 0.5}'),
    completion(None),
])
def test_unusable_reply_gives_clear_message(groq_says, response):
    groq_says(response)
    with pytest.raises(analysis.AnalysisError, match="could not be read"):
        score()


def test_cut_off_reply_says_to_try_a_shorter_recording(groq_says):
    sent = groq_says(completion('{"overall_score": 0.', finish_reason="length"))
    with pytest.raises(analysis.AnalysisError, match="shorter recording"):
        score()
    assert len(sent) == 1


@pytest.mark.parametrize("blank", ["", "   ", '""', "..."])
def test_quotes_with_no_words_are_dropped(groq_says, blank):
    reply = json.loads(json.dumps(SCORED))
    reply["dimensions"][0]["evidence"].append(
        {"text": blank, "timestamp": 0.0, "speaker": "A", "note": "Nothing observed."}
    )
    groq_says(completion(json.dumps(reply)))
    evidence = score().dimensions[0].evidence
    assert [e.text for e in evidence] == ["Yesterday we looked at fractions."]
