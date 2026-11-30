from typing import Any
from langchain_core.runnables import RunnableConfig
from agent.state import AgentState


async def reset_turn_node(state: AgentState, config: RunnableConfig) -> dict[str, Any]:
    """Resets transient state from previous turn to prevent stale UI commands."""
    return {
        "ui_action": "NONE",
        "ui_payload": None,
        "sources": [],
        "facts": None,
        "direct_response": None,
        "turn_plan": None,
    }
