"""
Audio processing pipeline: ffmpeg preprocessing → AssemblyAI transcription → Groq analysis.

All audio files are ephemeral — they live in /tmp for ~30 seconds and are deleted
immediately after transcription. Only text results are persisted to the database.

Accepts a framework_id to route the LLM analysis through the correct framework prompt.
"""

import asyncio
import glob
import logging
import os
import re
import subprocess
import uuid
from concurrent.futures import ThreadPoolExecutor
from difflib import SequenceMatcher

import assemblyai as aai
from sqlalchemy import select

from app.analysis import analyze_with_retry
from app.config import settings
from app.database import async_session
from app.frameworks import FRAMEWORKS
from app.jobs import INTERRUPTED, JobStopped, fail_job, set_status, tracked
from app.models import Analysis, DimensionScore, Job

aai.settings.api_key = settings.ASSEMBLYAI_API_KEY
logger = logging.getLogger(__name__)


def remove_temp_audio(job_id) -> None:
    """Remove any audio for a job that is still on disk."""
    for path in glob.glob(f"/tmp/{job_id}_raw.*") + [f"/tmp/{job_id}.mp3"]:
        if os.path.exists(path):
            os.remove(path)


# ffmpeg and the AssemblyAI SDK block their thread, so they run off the event loop.
# A separate pool keeps long transcriptions from starving the default one, which
# asyncio also needs for DNS lookups.
_blocking = ThreadPoolExecutor(max_workers=4, thread_name_prefix="pipeline")


async def _off_loop(func, *args):
    return await asyncio.get_running_loop().run_in_executor(_blocking, func, *args)


# ─── ffmpeg preprocessing ───────────────────────────────────────────────────────

def validate_and_compress(input_path: str, output_path: str) -> dict:
    """
    Validate the audio file and compress it to mono MP3 @ 64 kbps.
    Returns metadata dict with duration and file size.
    """
    ext = os.path.splitext(input_path)[1].lower()
    if ext not in settings.ALLOWED_EXTENSIONS:
        raise ValueError(
            f"Unsupported format: {ext}. Allowed: {', '.join(settings.ALLOWED_EXTENSIONS)}"
        )

    size_mb = os.path.getsize(input_path) / (1024 * 1024)
    if size_mb > settings.MAX_FILE_SIZE_MB:
        raise ValueError(f"File too large: {size_mb:.1f} MB (max {settings.MAX_FILE_SIZE_MB} MB)")

    # Compress to mono MP3 @ 64 kbps — optimal for speech transcription
    subprocess.run(
        [
            "ffmpeg", "-i", input_path,
            "-ar", "16000",   # 16 kHz sample rate
            "-ac", "1",       # mono
            "-b:a", "64k",    # 64 kbps
            "-f", "mp3",
            output_path, "-y",
        ],
        check=True,
        capture_output=True,
    )

    # Get actual duration
    result = subprocess.run(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            output_path,
        ],
        capture_output=True,
        text=True,
    )
    duration = float(result.stdout.strip())

    if duration > settings.MAX_DURATION_SECONDS:
        os.remove(output_path)
        raise ValueError(f"Audio too long: {duration / 60:.1f} min (max 60 min)")

    return {
        "duration_seconds": duration,
        "output_path": output_path,
        "size_mb": os.path.getsize(output_path) / (1024 * 1024),
    }


# ─── AssemblyAI transcription ───────────────────────────────────────────────────

def transcribe_and_diarize(audio_path: str, speakers_expected: int = 2) -> list[dict]:
    """
    Stream audio to AssemblyAI for transcription + speaker diarization.
    Deletes the local file immediately after transcription completes.
    """
    config = aai.TranscriptionConfig(
        speaker_labels=True,
        speakers_expected=speakers_expected,
        language_code="en",
        punctuate=True,
        format_text=True,
        speech_models=["universal-3-pro"],
    )

    transcriber = aai.Transcriber()
    transcript = transcriber.transcribe(audio_path, config)

    if transcript.status == aai.TranscriptStatus.error:
        raise RuntimeError(f"Transcription failed: {transcript.error}")

    segments = []
    for utterance in transcript.utterances:
        segments.append({
            "start": utterance.start / 1000,
            "end": utterance.end / 1000,
            "speaker": utterance.speaker,
            "text": utterance.text,
        })

    # AssemblyAI would otherwise keep the transcript; deleting it also deletes the
    # uploaded audio. Best effort: a failure here must not lose the analysis.
    try:
        aai.Transcript.delete_by_id(transcript.id)
    except Exception:
        logger.exception("Could not delete AssemblyAI transcript %s", transcript.id)

    # Delete temp file — no longer needed
    if os.path.exists(audio_path):
        os.remove(audio_path)

    return segments


# ─── Evidence timestamp reconciliation ─────────────────────────────────────────

def _normalise_quote(text: str) -> str:
    """Make LLM quotes and transcript segments comparable without punctuation noise."""
    text = text.lower()
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def _match_evidence_to_segment(evidence_text: str, segments: list[dict]) -> dict | None:
    """
    Find the transcript segment that best contains an LLM evidence quote.
    Uses multi-pass scoring: exact containment → word overlap → sequence similarity.
    Word overlap handles paraphrased evidence better than SequenceMatcher alone.
    """
    quote = _normalise_quote(evidence_text)
    if not quote:
        return None

    best_segment = None
    best_score = 0.0
    quote_words = set(quote.split())

    for seg in segments:
        seg_text = _normalise_quote(seg.get("text", ""))
        if not seg_text:
            continue

        # Pass 1: exact containment
        if quote in seg_text or seg_text in quote:
            score = 1.0
        else:
            # Pass 2: word overlap ratio (handles paraphrased evidence)
            seg_words = set(seg_text.split())
            overlap = (
                len(quote_words & seg_words) / max(len(quote_words), len(seg_words))
                if quote_words and seg_words else 0.0
            )
            # Pass 3: sequence similarity
            seq = SequenceMatcher(None, quote, seg_text).ratio()
            score = max(overlap, seq)

        if score > best_score:
            best_score = score
            best_segment = seg

    return best_segment if best_score >= 0.35 else None


def reconcile_evidence_timestamps(result, segments: list[dict]):
    """
    Replace model-supplied evidence timestamps/speakers with transcript-backed values.
    Returns the same FullAnalysis object for convenient pipeline usage.
    """
    for dim in result.dimensions:
        for ev in dim.evidence:
            segment = _match_evidence_to_segment(ev.text, segments)
            if segment:
                ev.timestamp = round(float(segment["start"]), 2)
                ev.speaker = str(segment["speaker"])
    return result


# ─── Full pipeline ───────────────────────────────────────────────────────────────

async def run_pipeline(job_id: str, raw_path: str, user_id: str, framework_id: str = "rosenshine"):
    """
    Background task: preprocess → transcribe → analyse → persist.
    All temp files are cleaned up in the finally block.
    """
    jid = uuid.UUID(job_id)
    uid = uuid.UUID(user_id)
    compressed_path = f"/tmp/{job_id}.mp3"

    # Resolve framework (validated in route before task is enqueued)
    framework = FRAMEWORKS.get(framework_id) or FRAMEWORKS["rosenshine"]

    async with tracked(jid), async_session() as db:
        try:
            # Step 0: Validate + compress with ffmpeg
            await set_status(jid, "preprocessing", db)
            meta = await _off_loop(validate_and_compress, raw_path, compressed_path)

            # Step 1: Stream to AssemblyAI
            await set_status(jid, "transcribing", db)
            segments = await _off_loop(
                transcribe_and_diarize, compressed_path, framework.speakers_expected
            )

            # Step 2: LLM analysis with the selected framework
            await set_status(jid, "analyzing", db)
            result = await analyze_with_retry(segments, framework)
            result = reconcile_evidence_timestamps(result, segments)

            # Step 3: Persist analysis to database
            await set_status(jid, "saving", db)

            # Locked until the final commit, so a delete cannot slip in between.
            status = (await db.execute(
                select(Job.status).where(Job.id == jid).with_for_update()
            )).scalar_one_or_none()
            if status is None or status == "deleted":
                await db.rollback()
                return

            analysis = Analysis(
                job_id=jid,
                user_id=uid,
                framework_id=framework.id,
                framework_name=framework.name,
                duration_seconds=meta["duration_seconds"],
                overall_score=result.overall_score,
                teacher_talk_ratio=result.teacher_talk_ratio,
                dominant_speaker=result.dominant_speaker,
                summary=result.summary,
            )
            db.add(analysis)
            await db.flush()

            for dim in result.dimensions:
                # Serialise evidence list to JSON-serialisable dicts
                evidence_dicts = [ev.model_dump() for ev in dim.evidence]
                db.add(
                    DimensionScore(
                        analysis_id=analysis.id,
                        principle_number=dim.dimension_number,
                        principle_name=dim.dimension_name,
                        score=dim.score,
                        evidence=evidence_dicts,
                        improvement=dim.improvement_suggestion,
                    )
                )

            await set_status(jid, "complete", db)

        except JobStopped:
            return  # deleted or already failed; leave the status as it is

        except asyncio.CancelledError:
            await fail_job(jid, INTERRUPTED)
            raise

        except Exception as e:
            await db.rollback()
            await fail_job(jid, str(e))
            raise

        finally:
            # Always clean up temp files
            for path in [raw_path, compressed_path]:
                if os.path.exists(path):
                    os.remove(path)
