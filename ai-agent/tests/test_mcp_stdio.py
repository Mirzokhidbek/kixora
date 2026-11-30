import pytest

from agent.mcp_client import StdioMCPClient


@pytest.mark.asyncio
async def test_mcp_stdio_catalog_smoke():
    """
    Smoke test for StdioMCPClient:
    Spawns catalog_server.py as a real FastMCP subprocess over stdio,
    calls check_size_availability and search_products via official MCP protocol.
    """
    stdio_client = StdioMCPClient(env={"MOCK_CATALOG": "1"})

    # 1. Search products via real stdio subprocess
    search_res = await stdio_client.search_products(
        query="Subprocess",
        size=42,
        max_price=150.0,
    )
    assert "products" in search_res
    assert len(search_res["products"]) == 1
    assert search_res["products"][0]["id"] == "stdio_shoe_1"

    # 2. Check size availability via real stdio subprocess
    size_res = await stdio_client.check_size_availability("stdio_shoe_1", size=42)
    assert size_res["is_available"] is True
    assert size_res["remaining_count"] == 4
