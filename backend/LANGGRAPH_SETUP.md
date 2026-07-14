LangGraph + LLM integration (optional)
=====================================

This project includes an optional LangGraph + LLM integration used to orchestrate tools
for the agent. The backend will fall back to a local orchestrator if LangGraph or the
LLM SDKs are not installed or if `LANGGRAPH_ENABLED` is not set.

Environment variables
- `LANGGRAPH_ENABLED` - set to `1`, `true`, or `yes` to enable LangGraph mode.
- `LANGGRAPH_API_KEY` - API key for LangGraph (if applicable).
- `LLM_PROVIDER` - optional LLM provider name (e.g., `openai`).
- `OPENAI_API_KEY` - API key for OpenAI (if using OpenAI).

Installation (optional)

```bash
python -m pip install -r requirements.txt
# or just the optional packages when you're ready:
python -m pip install langgraph openai
```

Notes
- The code attempts to import `langgraph` and create a client; if that fails it uses a
  local orchestrator implementing five tools: `log_interaction`, `edit_interaction`,
  `materials_manage`, `attendee_resolve`, and `voice_transcribe`.
- Replace the `client.run_flow` calls with the concrete LangGraph API calls for your setup.

Security
- Keep API keys out of source control and set them in your environment or a secure secrets store.

Examples
- To enable LangGraph mode for local testing: `export LANGGRAPH_ENABLED=1` (or on Windows PowerShell:`$env:LANGGRAPH_ENABLED='1'`).
