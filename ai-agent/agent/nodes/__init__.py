from typing import Any
from langchain_core.runnables import RunnableConfig

from agent.mcp_client import KixoraMCPClient, get_mcp_client
from agent.state import AgentState
from domain.store_rules import StoreRulesClient, store_rules_client
from rag.retriever import PolicyRetriever

from .action import action_node
from .cart import cart_node
from .handoff import chitchat_node, handoff_node
from .helpers import extract_structured, get_default_llm, get_router_llm
from .order import order_node
from .policy import policy_node
from .product import product_node
from .reset_turn import reset_turn_node
from .respond import respond_node
from .router import router_node


class AgentNodes:
    """Encapsulates all LangGraph nodes with full dependency injection."""

    def __init__(
        self,
        llm: Any = None,
        router_llm: Any = None,
        mcp_client: KixoraMCPClient | None = None,
        policy_retriever: PolicyRetriever | None = None,
        rules_client: StoreRulesClient | None = None,
        catalog_index: Any = None,
    ):
        self.llm = llm if llm is not None else get_default_llm()
        self.router_llm = router_llm if router_llm is not None else (llm if llm is not None else get_router_llm())
        self.mcp = mcp_client if mcp_client is not None else get_mcp_client()
        self.retriever = policy_retriever if policy_retriever is not None else PolicyRetriever()
        self.rules_client = rules_client if rules_client is not None else store_rules_client
        self.catalog_index = catalog_index

    async def _extract_structured(self, schema_cls: Any, messages: list[Any]) -> Any:
        return await extract_structured(self.llm, schema_cls, messages)

    async def reset_turn_node(self, state: AgentState, config: RunnableConfig) -> dict[str, Any]:
        return await reset_turn_node(state, config)

    async def router_node(self, state: AgentState, config: RunnableConfig) -> dict[str, Any]:
        return await router_node(state, config, self.router_llm, vision_llm=self.llm)

    async def product_node(self, state: AgentState, config: RunnableConfig) -> dict[str, Any]:
        return await product_node(state, config, self.llm, self.mcp, catalog_index=self.catalog_index)

    async def policy_node(self, state: AgentState, config: RunnableConfig) -> dict[str, Any]:
        return await policy_node(state, config, self.llm, self.retriever)

    async def cart_node(self, state: AgentState, config: RunnableConfig) -> dict[str, Any]:
        return await cart_node(state, config, self.llm, self.mcp, self.rules_client)

    async def order_node(self, state: AgentState, config: RunnableConfig) -> dict[str, Any]:
        return await order_node(state, config, self.mcp)

    async def action_node(self, state: AgentState, config: RunnableConfig) -> dict[str, Any]:
        return await action_node(state, config, self.llm, self.mcp, self.rules_client)

    async def chitchat_node(self, state: AgentState, config: RunnableConfig) -> dict[str, Any]:
        return await chitchat_node(state, config)

    async def handoff_node(self, state: AgentState, config: RunnableConfig) -> dict[str, Any]:
        return await handoff_node(state, config)

    async def respond_node(self, state: AgentState, config: RunnableConfig) -> dict[str, Any]:
        return await respond_node(state, config, self.llm)


__all__ = [
    "AgentNodes",
    "get_default_llm",
    "reset_turn_node",
    "router_node",
    "product_node",
    "policy_node",
    "cart_node",
    "order_node",
    "action_node",
    "chitchat_node",
    "handoff_node",
    "respond_node",
]
