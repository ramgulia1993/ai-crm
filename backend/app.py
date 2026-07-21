import os
import socket
import sys
from pathlib import Path
from typing import Callable, List

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="AI-first CRM backend")

# Configure CORS to allow frontend requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_available_port(default_port: int = 8000) -> int:
    requested_port = int(os.getenv("PORT", default_port))
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        try:
            sock.bind(("127.0.0.1", requested_port))
            return requested_port
        except OSError:
            for candidate in range(requested_port + 1, requested_port + 10):
                try:
                    sock.bind(("127.0.0.1", candidate))
                    return candidate
                except OSError:
                    continue
    return requested_port


class InteractionPayload(BaseModel):
    hcpName: str
    topic: str
    outcome: str
    notes: str = ""


class InteractionResponse(BaseModel):
    id: int
    hcpName: str
    topic: str
    outcome: str
    notes: str


class DraftRequest(BaseModel):
    prompt: str


class DraftResponse(BaseModel):
    draft: str
    summary: str
    recommendedActions: List[str]


class DispatchRequest(BaseModel):
    prompt: str


class DispatchResponse(BaseModel):
    messages: List[str]
    formUpdates: dict


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/interactions", response_model=InteractionResponse)
def save_interaction(payload: InteractionPayload) -> InteractionResponse:
    return InteractionResponse(
        id=1000,
        hcpName=payload.hcpName.strip(),
        topic=payload.topic.strip(),
        outcome=payload.outcome,
        notes=payload.notes.strip() or "No additional notes captured.",
    )


@app.post("/api/agent/draft", response_model=DraftResponse)
def create_agent_draft(payload: DraftRequest) -> DraftResponse:
    prompt = payload.prompt.strip()
    summary = f"Captured follow-up context for: {prompt[:80]}"
    actions = ["Send a recap email", "Schedule a follow-up review"]
    if "follow" in prompt.lower():
        actions = ["Prepare the follow-up agenda", "Share supporting materials"]

    return DraftResponse(
        draft=f"LangGraph agent draft: {prompt} — captured as a follow-up action for the next HCP engagement.",
        summary=summary,
        recommendedActions=actions,
    )


def _map_sentiment_to_outcome(sentiment: str) -> str:
    s = sentiment.lower()
    if 'positive' in s or 'interested' in s or 'interest' in s:
        return 'Positive interest'
    if 'follow' in s or 'follow-up' in s or 'follow up' in s:
        return 'Follow-up needed'
    if 'negative' in s or 'object' in s or 'objection' in s:
        return 'Objection raised'
    return 'Positive interest'


def _parse_prompt_to_form(prompt: str) -> dict:
    """Simple heuristic parser to extract HCP name, topic, sentiment, date, and materials shared.

    NOTE: This is a placeholder for an LLM-driven LangGraph tool. Replace with real LLM/LangGraph calls.
    """
    import re
    from datetime import date

    form: dict[str, object] = {}

    # HCP name: look for explicit corrections or a doctor name mention.
    m = re.search(r"(?:name|hcp)(?:\s+was|\s+is|\s+was\s+actually|\s+is\s+actually)?\s+(?:Dr\.?\s+)?([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)", prompt, re.IGNORECASE)
    if m:
        form['hcpName'] = f"Dr. {m.group(1)}"
    else:
        m = re.search(r"Dr\.?\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)", prompt)
        if m:
            form['hcpName'] = f"Dr. {m.group(1)}"

    # topic: look for 'discussed X' or 'about X'
    m2 = re.search(r"discussed\s+([\w\s\-\,]+?)(?:\.|,| and |$)", prompt, re.IGNORECASE)
    if m2:
        form['topic'] = m2.group(1).strip()
    else:
        m3 = re.search(r"about\s+([\w\s\-\,]+?)(?:\.|,| and |$)", prompt, re.IGNORECASE)
        if m3:
            form['topic'] = m3.group(1).strip()

    # sentiment/outcome
    explicit_outcome = re.search(r"(?:sentiment|outcome)\s+was\s+(positive|negative|neutral)", prompt, re.IGNORECASE)
    if explicit_outcome:
        form['outcome'] = _map_sentiment_to_outcome(explicit_outcome.group(1))
    elif re.search(r"\bpositive\b|\binterested\b|\bpositively\b", prompt, re.IGNORECASE):
        form['outcome'] = _map_sentiment_to_outcome('positive')
    elif re.search(r"\bnegative\b|\bobjection\b|\bobjected\b", prompt, re.IGNORECASE):
        form['outcome'] = _map_sentiment_to_outcome('negative')

    # materials shared
    if re.search(r"brochur|brochure|brochures|sample|samples|material|materials shared|shared", prompt, re.IGNORECASE):
        form['materialsShared'] = True

    # date: if 'today' present, use today
    if re.search(r"\btoday\b", prompt, re.IGNORECASE):
        form['date'] = date.today().isoformat()
    else:
        mdate = re.search(r"(\d{4}-\d{2}-\d{2})", prompt)
        if mdate:
            form['date'] = mdate.group(1)

    return form


def _tool_log_interaction(prompt: str) -> tuple[str, dict]:
    return (
        "Logged the interaction using local fallback.",
        {"loggedInteraction": True},
    )


def _tool_edit_interaction(prompt: str) -> tuple[str, dict]:
    return (
        "Edited the interaction summary locally.",
        {"editedInteraction": True},
    )


def _tool_materials_manage(prompt: str) -> tuple[str, dict]:
    return (
        "Managed shared materials for the interaction.",
        {"materialsShared": True},
    )


def _tool_attendee_resolve(prompt: str) -> tuple[str, dict]:
    return (
        "Resolved the attendee list locally.",
        {"attendeesResolved": True},
    )


def _tool_voice_transcribe(prompt: str) -> tuple[str, dict]:
    return (
        "Transcribed the spoken notes using local fallback.",
        {"voiceTranscribed": True},
    )


class LocalLangGraphOrchestrator:
    def __init__(self) -> None:
        self._tools: dict[str, Callable[[str], tuple[str, dict]]] = {}

    def register_tool(self, name: str, func: Callable[[str], tuple[str, dict]]) -> None:
        self._tools[name] = func

    def run(self, prompt: str) -> dict[str, object]:
        updates = _parse_prompt_to_form(prompt)
        messages: list[str] = []

        for name, tool in self._tools.items():
            if name.replace('_', ' ') in prompt.lower():
                msg, tool_updates = tool(prompt)
                messages.append(msg)
                updates.update(tool_updates)

        if not messages:
            messages.append("Local agent parsed the prompt and extracted form updates.")

        return {"messages": messages, "formUpdates": updates}


class LangGraphOrchestrator:
    def __init__(self, client: object, assistant_id: str) -> None:
        self.client = client
        self.assistant_id = assistant_id
        self._tools: dict[str, Callable[[str], tuple[str, dict]]] = {}

    def register_tool(self, name: str, func: Callable[[str], tuple[str, dict]]) -> None:
        self._tools[name] = func

    def run(self, prompt: str) -> dict[str, object]:
        messages, updates = _run_langgraph_flow(self.client, self.assistant_id, prompt)
        return {"messages": messages, "formUpdates": updates}


def _normalize_langgraph_stream_part(raw_part: object) -> dict[str, object]:
    if isinstance(raw_part, dict):
        return raw_part

    if hasattr(raw_part, 'event') and hasattr(raw_part, 'data'):
        try:
            from langgraph_sdk._shared.utilities import _sse_to_v2_dict

            return _sse_to_v2_dict(raw_part.event, raw_part.data) or {}
        except Exception:
            return {}

    return {}


def _run_langgraph_flow(client: object, assistant_id: str, prompt: str) -> tuple[list[str], dict]:
    try:
        stream = client.runs.stream(
            thread_id=None,
            assistant_id=assistant_id,
            input={"prompt": prompt},
            stream_mode=["messages", "values"],
            version="v2",
        )

        messages: list[str] = []
        form_updates: dict[str, object] = {}

        for raw_part in stream:
            part = _normalize_langgraph_stream_part(raw_part)
            event_type = part.get("type")
            data = part.get("data")

            if event_type == "messages" and data is not None:
                if isinstance(data, str):
                    messages.append(data)
                elif isinstance(data, dict):
                    text = data.get("message") or data.get("text") or data.get("content")
                    if text:
                        messages.append(str(text))

            elif event_type == "values" and isinstance(data, dict):
                updates = data.get("formUpdates") or data.get("form_updates") or data
                if isinstance(updates, dict):
                    form_updates.update(updates)

        if not messages:
            messages = ["LangGraph assistant completed with no explicit messages."]

        return messages, form_updates
    except Exception as exc:
        fallback_message = (
            f"LangGraph execution failed ({exc}); switching to local fallback."
        )
        return [fallback_message], _parse_prompt_to_form(prompt)


def _maybe_create_langgraph_orchestrator() -> LocalLangGraphOrchestrator | LangGraphOrchestrator | None:
    if os.getenv('LANGGRAPH_ENABLED', '').lower() not in ('1', 'true', 'yes'):
        return None
    try:
        from langgraph_sdk import get_sync_client

        client = get_sync_client(
            url=os.getenv('LANGGRAPH_API_URL'),
            api_key=os.getenv('LANGGRAPH_API_KEY'),
        )
        assistant_id = os.getenv('LANGGRAPH_ASSISTANT_ID', 'ai-first-crm')
        return LangGraphOrchestrator(client=client, assistant_id=assistant_id)
    except Exception:
        return None


@app.post('/api/agent/dispatch', response_model=DispatchResponse)
def agent_dispatch(payload: DispatchRequest) -> DispatchResponse:
    """Dispatch a user prompt to agent tools and return messages and form updates.

    This endpoint routes prompts to the real LangGraph sync client when enabled,
    or falls back to a local heuristic orchestrator when LangGraph is unavailable.
    """
    prompt = payload.prompt.strip()

    orchestrator = _maybe_create_langgraph_orchestrator() or LocalLangGraphOrchestrator()
    orchestrator.register_tool('log_interaction', _tool_log_interaction)
    orchestrator.register_tool('edit_interaction', _tool_edit_interaction)
    orchestrator.register_tool('materials_manage', _tool_materials_manage)
    orchestrator.register_tool('attendee_resolve', _tool_attendee_resolve)
    orchestrator.register_tool('voice_transcribe', _tool_voice_transcribe)

    result = orchestrator.run(prompt)

    messages = [str(m) for m in result.get('messages', [])]
    form_updates = result.get('formUpdates', {})

    return DispatchResponse(messages=messages, formUpdates=form_updates)


if __name__ == "__main__":
    import uvicorn

    port = get_available_port()
    print(f"Starting backend on http://127.0.0.1:{port}")
    uvicorn.run("backend.app:app", host="127.0.0.1", port=port, reload=False)
