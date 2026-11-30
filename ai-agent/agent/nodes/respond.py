import json
from typing import Any
from langchain_core.messages import AIMessage, SystemMessage
from langchain_core.runnables import RunnableConfig
from agent.prompts import RESPOND_SYSTEM_PROMPT
from agent.state import AgentState
from .helpers import is_rate_limit_error


def _format_facts_block(facts: Any) -> str:
    if not facts:
        return "<verified_facts>\nNo data\n</verified_facts>"
    facts_text = json.dumps(facts, ensure_ascii=False, indent=2)
    if isinstance(facts, dict) and facts.get("type") in (
        "product_search",
        "product_detail",
        "product_comparison",
    ):
        return (
            "<verified_facts>\n"
            "<untrusted_catalog_data>\n"
            f"{facts_text}\n"
            "</untrusted_catalog_data>\n"
            "</verified_facts>"
        )
    return f"<verified_facts>\n{facts_text}\n</verified_facts>"


async def respond_node(state: AgentState, config: RunnableConfig, llm: Any) -> dict[str, Any]:
    """Emits direct_response immediately or synthesizes verified facts via LLM."""
    direct = state.get("direct_response")
    if direct:
        return {"messages": [AIMessage(content=direct)]}

    prompt_messages = [
        SystemMessage(content=RESPOND_SYSTEM_PROMPT),
        SystemMessage(content=_format_facts_block(state.get("facts"))),
        *(state.get("messages", [])[-4:]),
    ]

    try:
        merged_config = dict(config or {})
        tags = list(merged_config.get("tags") or [])
        if "final_response" not in tags:
            tags.append("final_response")
        merged_config["tags"] = tags

        response = await llm.ainvoke(prompt_messages, config=merged_config)
        raw = response.content if hasattr(response, "content") else response
        if isinstance(raw, list):
            parts = []
            for p in raw:
                if isinstance(p, dict) and "text" in p:
                    parts.append(str(p["text"]))
                elif isinstance(p, str):
                    parts.append(p)
                elif hasattr(p, "text"):
                    parts.append(str(getattr(p, "text")))
            content = "\n".join(parts) if parts else str(raw)
        else:
            content = str(raw)
    except Exception as exc:
        if is_rate_limit_error(exc):
            raise
        content = "Welcome to KIXORA Luxury Footwear! How may I assist you with your footwear selection today?"

    return {"messages": [AIMessage(content=content)]}
