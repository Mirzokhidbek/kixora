import asyncio
import json
import os
import sys
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

try:
    from config import settings
except ImportError:
    from ..config import settings

try:
    from mcp_servers.catalog_server import (
        check_size_availability_service,
        get_product_detail_service,
        get_products_batch_service,
        search_products_service,
    )
    from mcp_servers.orders_server import (
        cancel_order_service,
        create_order_service,
        get_member_profile_service,
        get_my_orders_service,
    )
except ImportError:
    from ..mcp_servers.catalog_server import (
        check_size_availability_service,
        get_product_detail_service,
        get_products_batch_service,
        search_products_service,
    )
    from ..mcp_servers.orders_server import (
        cancel_order_service,
        create_order_service,
        get_member_profile_service,
        get_my_orders_service,
    )

_IN_PROCESS_HANDLERS = {
    "search_products": search_products_service,
    "get_product_detail": get_product_detail_service,
    "get_products_batch": get_products_batch_service,
    "check_size_availability": check_size_availability_service,
    "get_member_profile": get_member_profile_service,
    "get_my_orders": get_my_orders_service,
    "create_order": create_order_service,
    "cancel_order": cancel_order_service,
}
_READ_ONLY_TOOLS = frozenset(
    {
        "search_products",
        "get_product_detail",
        "get_products_batch",
        "check_size_availability",
        "get_member_profile",
        "get_my_orders",
    }
)


class KixoraMCPClient(ABC):
    """Abstract interface for Kixora FastMCP catalog and orders tools."""

    @abstractmethod
    async def search_products(
        self,
        query: str | None = None,
        collection: str | None = None,
        color: str | None = None,
        size: int | None = None,
        max_price: float | None = None,
        min_price: float | None = None,
        sort_by: str = "productViews",
        limit: int = 8,
    ) -> dict[str, Any]:
        pass

    @abstractmethod
    async def get_product_detail(self, product_id: str) -> dict[str, Any]:
        pass

    @abstractmethod
    async def get_products_batch(self, product_ids: list[str]) -> dict[str, Any]:
        pass

    @abstractmethod
    async def check_size_availability(self, product_id: str, size: int) -> dict[str, Any]:
        pass

    @abstractmethod
    async def get_member_profile(self, auth_token: str) -> dict[str, Any]:
        pass

    @abstractmethod
    async def get_my_orders(
        self,
        auth_token: str,
        order_status: str | None = None,
        limit: int = 10,
    ) -> dict[str, Any]:
        pass

    @abstractmethod
    async def create_order(
        self,
        auth_token: str,
        items: list[dict[str, Any]],
        shipping: dict[str, Any],
    ) -> dict[str, Any]:
        pass

    @abstractmethod
    async def cancel_order(self, auth_token: str, order_id: str) -> dict[str, Any]:
        pass

    async def start(self) -> None:
        pass

    async def close(self) -> None:
        pass


class InProcessMCPClient(KixoraMCPClient):
    """Direct in-process client used by tests, offline evaluation, and read fallback."""

    async def search_products(
        self,
        query: str | None = None,
        collection: str | None = None,
        color: str | None = None,
        size: int | None = None,
        max_price: float | None = None,
        min_price: float | None = None,
        sort_by: str = "productViews",
        limit: int = 8,
    ) -> dict[str, Any]:
        return await search_products_service(
            query=query,
            collection=collection,
            color=color,
            size=size,
            max_price=max_price,
            min_price=min_price,
            sort_by=sort_by,
            limit=limit,
        )

    async def get_product_detail(self, product_id: str) -> dict[str, Any]:
        return await get_product_detail_service(product_id=product_id)

    async def get_products_batch(self, product_ids: list[str]) -> dict[str, Any]:
        return await get_products_batch_service(product_ids=product_ids)

    async def check_size_availability(self, product_id: str, size: int) -> dict[str, Any]:
        return await check_size_availability_service(product_id=product_id, size=size)

    async def get_member_profile(self, auth_token: str) -> dict[str, Any]:
        return await get_member_profile_service(auth_token=auth_token)

    async def get_my_orders(
        self,
        auth_token: str,
        order_status: str | None = None,
        limit: int = 10,
    ) -> dict[str, Any]:
        return await get_my_orders_service(auth_token=auth_token, order_status=order_status, limit=limit)

    async def create_order(
        self,
        auth_token: str,
        items: list[dict[str, Any]],
        shipping: dict[str, Any],
    ) -> dict[str, Any]:
        return await create_order_service(auth_token=auth_token, items=items, shipping=shipping)

    async def cancel_order(self, auth_token: str, order_id: str) -> dict[str, Any]:
        return await cancel_order_service(auth_token=auth_token, order_id=order_id)


class _WarmMCPSession:
    """Maintains a persistent stdio subprocess and ClientSession without tearing down newer sessions."""

    def __init__(self, server_path: Path, get_env_cb: Any):
        self.server_path = server_path
        self.get_env_cb = get_env_cb
        self._lock = asyncio.Lock()
        self._stdio_ctx: Any = None
        self._session_ctx: Any = None
        self.session: ClientSession | None = None

    async def get_session(self) -> ClientSession:
        async with self._lock:
            if self.session is not None:
                return self.session
            server_params = StdioServerParameters(
                command=sys.executable,
                args=[str(self.server_path)],
                env=self.get_env_cb(),
            )
            self._stdio_ctx = stdio_client(server_params)
            read, write = await self._stdio_ctx.__aenter__()
            self._session_ctx = ClientSession(read, write)
            self.session = await self._session_ctx.__aenter__()
            await self.session.initialize()
            return self.session

    async def close(self, expected_session: ClientSession | None = None) -> None:
        async with self._lock:
            if expected_session is not None and self.session is not expected_session:
                return
            if self._session_ctx:
                try:
                    await self._session_ctx.__aexit__(None, None, None)
                except BaseException:
                    pass
                self._session_ctx = None
            if self._stdio_ctx:
                try:
                    await self._stdio_ctx.__aexit__(None, None, None)
                except BaseException:
                    pass
                self._stdio_ctx = None
            self.session = None


class StdioMCPClient(KixoraMCPClient):
    """Connects to catalog_server.py and orders_server.py over persistent stdio sessions."""

    def __init__(self, ai_agent_dir: Path | str | None = None, env: dict[str, str] | None = None):
        self.base_dir = Path(__file__).resolve().parent.parent if ai_agent_dir is None else Path(ai_agent_dir)
        self.custom_env = env or {}
        self.catalog_server_path = self.base_dir / "mcp_servers" / "catalog_server.py"
        self.orders_server_path = self.base_dir / "mcp_servers" / "orders_server.py"
        self._catalog_session = _WarmMCPSession(self.catalog_server_path, self._build_env)
        self._orders_session = _WarmMCPSession(self.orders_server_path, self._build_env)

    def _build_env(self) -> dict[str, str]:
        env = os.environ.copy()
        env.update(self.custom_env)
        current_pythonpath = env.get("PYTHONPATH", "")
        base_dir_str = str(self.base_dir)
        env["PYTHONPATH"] = f"{base_dir_str}:{current_pythonpath}" if current_pythonpath else base_dir_str
        return env

    async def start(self) -> None:
        await asyncio.gather(
            self._catalog_session.get_session(),
            self._orders_session.get_session(),
            return_exceptions=True,
        )

    async def close(self) -> None:
        await asyncio.gather(
            self._catalog_session.close(),
            self._orders_session.close(),
            return_exceptions=True,
        )

    async def _fallback_in_process(self, tool_name: str, arguments: dict[str, Any]) -> dict[str, Any]:
        handler = _IN_PROCESS_HANDLERS.get(tool_name)
        if handler is None:
            return {"error": "UNKNOWN_TOOL", "message": f"Unknown tool {tool_name}"}
        return await handler(**arguments)

    async def _call_mcp_tool(
        self,
        server_path: Path,
        tool_name: str,
        arguments: dict[str, Any],
    ) -> dict[str, Any]:
        warm_session = self._catalog_session if "catalog" in str(server_path) else self._orders_session
        is_read_only = tool_name in _READ_ONLY_TOOLS
        max_attempts = 2 if is_read_only else 1

        for attempt in range(max_attempts):
            active_session: ClientSession | None = None
            try:
                active_session = await warm_session.get_session()
                result = await active_session.call_tool(tool_name, arguments=arguments)

                if result.isError:
                    return {"error": "MCP_TOOL_ERROR", "message": str(result.content)}

                for item in result.content:
                    if hasattr(item, "text"):
                        try:
                            return json.loads(item.text)
                        except Exception:
                            return {"text": item.text}
                return {"content": [str(c) for c in result.content]}
            except Exception:
                await warm_session.close(expected_session=active_session)
                if not is_read_only:
                    return {
                        "error": "MCP_TRANSPORT_ERROR",
                        "message": "The action could not be verified safely. Please check your orders before retrying.",
                    }
                if attempt == max_attempts - 1:
                    return await self._fallback_in_process(tool_name, arguments)

        return {"error": "MCP_CALL_FAILED", "message": "Unable to complete request."}

    async def search_products(
        self,
        query: str | None = None,
        collection: str | None = None,
        color: str | None = None,
        size: int | None = None,
        max_price: float | None = None,
        min_price: float | None = None,
        sort_by: str = "productViews",
        limit: int = 8,
    ) -> dict[str, Any]:
        return await self._call_mcp_tool(
            self.catalog_server_path,
            "search_products",
            {
                "query": query,
                "collection": collection,
                "color": color,
                "size": size,
                "max_price": max_price,
                "min_price": min_price,
                "sort_by": sort_by,
                "limit": limit,
            },
        )

    async def get_product_detail(self, product_id: str) -> dict[str, Any]:
        return await self._call_mcp_tool(self.catalog_server_path, "get_product_detail", {"product_id": product_id})

    async def get_products_batch(self, product_ids: list[str]) -> dict[str, Any]:
        return await self._call_mcp_tool(self.catalog_server_path, "get_products_batch", {"product_ids": product_ids})

    async def check_size_availability(self, product_id: str, size: int) -> dict[str, Any]:
        return await self._call_mcp_tool(
            self.catalog_server_path,
            "check_size_availability",
            {"product_id": product_id, "size": size},
        )

    async def get_member_profile(self, auth_token: str) -> dict[str, Any]:
        return await self._call_mcp_tool(self.orders_server_path, "get_member_profile", {"auth_token": auth_token})

    async def get_my_orders(
        self,
        auth_token: str,
        order_status: str | None = None,
        limit: int = 10,
    ) -> dict[str, Any]:
        return await self._call_mcp_tool(
            self.orders_server_path,
            "get_my_orders",
            {"auth_token": auth_token, "order_status": order_status, "limit": limit},
        )

    async def create_order(
        self,
        auth_token: str,
        items: list[dict[str, Any]],
        shipping: dict[str, Any],
    ) -> dict[str, Any]:
        return await self._call_mcp_tool(
            self.orders_server_path,
            "create_order",
            {"auth_token": auth_token, "items": items, "shipping": shipping},
        )

    async def cancel_order(self, auth_token: str, order_id: str) -> dict[str, Any]:
        return await self._call_mcp_tool(
            self.orders_server_path,
            "cancel_order",
            {"auth_token": auth_token, "order_id": order_id},
        )


def get_mcp_client(use_stdio: bool | None = None) -> KixoraMCPClient:
    """Factory returning configured MCP client implementation."""
    should_use_stdio = use_stdio if use_stdio is not None else settings.use_mcp_stdio
    return StdioMCPClient() if should_use_stdio else InProcessMCPClient()
