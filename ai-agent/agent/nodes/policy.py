from typing import Any
from langchain_core.messages import SystemMessage
from langchain_core.runnables import RunnableConfig
from agent.prompts import PolicyRewrite
from agent.state import AgentState
from schemas.contracts import UIActionType
from .helpers import extract_structured


async def policy_node(state: AgentState, config: RunnableConfig, llm: Any, retriever: Any) -> dict[str, Any]:
    """Rewrites policy questions into English and queries ChromaDB vector store."""
    history = state.get("messages", [])
    rewrite: PolicyRewrite | None = None

    # Check pre-extracted slots from unified router to eliminate redundant LLM call
    turn_plan = state.get("turn_plan")
    if turn_plan and turn_plan.get("policy_rewrite"):
        try:
            rewrite = PolicyRewrite(**turn_plan["policy_rewrite"])
        except Exception:
            rewrite = None

    if rewrite is None:
        messages = [
            SystemMessage(content="Rewrite the customer's policy question into a concise English search query matching store policies (sizing, shipping, returns, payment, authenticity)."),
            *history[-3:],
        ]
        rewrite = await extract_structured(llm, PolicyRewrite, messages)

    query_text = (
        getattr(rewrite, "english_query", None)
        or getattr(rewrite, "uzbek_query", None)
        or getattr(rewrite, "query", "")
    )
    if not query_text:
        query_text = str(history[-1].content) if history else "shipping policy"

    if hasattr(retriever, "aretrieve"):
        rag_result = await retriever.aretrieve(query=query_text, limit=3)
    else:
        rag_result = retriever.retrieve(query=query_text, limit=3)
    chunks = rag_result.get("chunks", [])
    sources = rag_result.get("sources", [])

    if chunks:
        top_title = sources[0].get("doc_title", "KIXORA Store Policies") if sources else "KIXORA Store Policies"
        return {
            "ui_action": UIActionType.SHOW_POLICY_CARD.value,
            "ui_payload": {"sources": sources, "title": top_title},
            "sources": sources,
            "facts": {"type": "policy", "chunks": [c["content"] for c in chunks]},
        }

    return {
        "ui_action": UIActionType.NONE.value,
        "sources": [],
        "direct_response": (
            "We could not find specific policy details regarding your inquiry. "
            "Please reach out to our concierge customer service team via the Help page for further assistance."
        ),
    }
