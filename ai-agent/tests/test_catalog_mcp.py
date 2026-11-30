import pytest
import respx
import httpx

from mcp_servers.catalog_server import (
    search_products_service,
    get_product_detail_service,
    check_size_availability_service,
    normalize_collection,
)

SAMPLE_CATALOG = [
    {
        "_id": "shoe_1",
        "productName": "Nike Air ZoomX",
        "productPrice": 120.0,
        "productCollection": "RUNNING",
        "productLeftCount": 10,
        "productSizes": [40, 41, 42, 43],
        "productSizeStock": [
            {"size": 40, "count": 2},
            {"size": 41, "count": 0},  # EU 41 sold out!
            {"size": 42, "count": 5},
            {"size": 43, "count": 3},
        ],
        "productImages": ["/img/shoe1.png"],
    },
    {
        "_id": "shoe_2",
        "productName": "Jordan Retro 1",
        "productPrice": 250.0,  # expensive
        "productCollection": "SNEAKERS",
        "productLeftCount": 4,
        "productSizes": [41, 42, 43],
        "productSizeStock": [
            {"size": 41, "count": 1},
            {"size": 42, "count": 2},
            {"size": 43, "count": 1},
        ],
        "productImages": ["/img/shoe2.png"],
    },
    {
        "_id": "shoe_3",
        "productName": "Classic Leather Boots",
        "productPrice": 95.0,
        "productCollection": "BOOTS",
        "productLeftCount": 0,  # OUT OF STOCK!
        "productSizes": [42, 43],
        "productSizeStock": [{"size": 42, "count": 0}],
        "productImages": ["/img/shoe3.png"],
    },
]


@pytest.mark.asyncio
@respx.mock
async def test_search_products_budget_filtering():
    respx.get("http://testserver/product/all").mock(
        return_value=httpx.Response(200, json=SAMPLE_CATALOG)
    )

    # Search with max_price = 150
    result = await search_products_service(
        max_price=150.0,
        api_url="http://testserver",
    )

    # shoe_1 ($120) should be included
    # shoe_2 ($250) exceeds budget
    # shoe_3 ($95) is out of stock (productLeftCount = 0)
    assert len(result["products"]) == 1
    assert result["products"][0]["id"] == "shoe_1"
    assert result["products"][0]["productPrice"] == 120.0


@pytest.mark.asyncio
@respx.mock
async def test_search_products_over_budget_transparency_flag():
    respx.get("http://testserver/product/all").mock(
        return_value=httpx.Response(200, json=SAMPLE_CATALOG)
    )

    # Search with max_price = 80 (no product is <= 80)
    result = await search_products_service(
        max_price=80.0,
        api_url="http://testserver",
    )

    # Exact matches are empty
    assert len(result["products"]) == 0
    # Over budget alternatives must be reported transparently
    assert result["has_over_budget_alternatives"] is True
    assert len(result["budget_exceeded_alternatives"]) >= 1


@pytest.mark.asyncio
@respx.mock
async def test_search_products_size_stock_check():
    respx.get("http://testserver/product/all").mock(
        return_value=httpx.Response(200, json=SAMPLE_CATALOG)
    )

    # EU 41 is sold out in shoe_1 (count: 0), but available in shoe_2 (count: 1)
    result_41 = await search_products_service(
        size=41,
        api_url="http://testserver",
    )
    product_ids_41 = [p["id"] for p in result_41["products"]]
    assert "shoe_1" not in product_ids_41
    assert "shoe_2" in product_ids_41

    # EU 42 is available in shoe_1 (count: 5) and shoe_2 (count: 2)
    result_42 = await search_products_service(
        size=42,
        api_url="http://testserver",
    )
    product_ids_42 = [p["id"] for p in result_42["products"]]
    assert "shoe_1" in product_ids_42
    assert "shoe_2" in product_ids_42


def test_collection_normalization():
    assert normalize_collection("sneakers") == "SNEAKERS"
    assert normalize_collection("SNEAKERS") == "SNEAKERS"
    assert normalize_collection("krossovkalar") == "SNEAKERS"
    assert normalize_collection("running") == "RUNNING"
    assert normalize_collection("yugurish") == "RUNNING"
    assert normalize_collection("etiklar") == "BOOTS"
    assert normalize_collection("limited_drop") == "LIMITED_DROP"
    assert normalize_collection("unknown_type") is None
    assert normalize_collection(None) is None


@pytest.mark.asyncio
@respx.mock
async def test_check_size_availability():
    respx.get("http://testserver/product/shoe_1").mock(
        return_value=httpx.Response(200, json=SAMPLE_CATALOG[0])
    )

    # Check EU 41 (sold out)
    res_41 = await check_size_availability_service("shoe_1", size=41, api_url="http://testserver")
    assert res_41["is_available"] is False
    assert res_41["remaining_count"] == 0
    assert 40 in res_41["available_alternative_sizes"]
    assert 42 in res_41["available_alternative_sizes"]

    # Check EU 42 (available with count 5)
    res_42 = await check_size_availability_service("shoe_1", size=42, api_url="http://testserver")
    assert res_42["is_available"] is True
    assert res_42["remaining_count"] == 5


@pytest.mark.asyncio
@respx.mock
async def test_search_products_generic_query_fallback():
    """
    When search='black sneakers' returns 0 results but dropping search
    and retaining collection='SNEAKERS' yields matches, the fallback must succeed.
    """
    # First call with search=black sneakers -> empty list
    respx.get("http://testserver/product/all", params__contains={"search": "black sneakers"}).mock(
        return_value=httpx.Response(200, json=[])
    )
    # Fallback call without search -> returns shoe_2
    respx.get("http://testserver/product/all").mock(
        return_value=httpx.Response(200, json=[SAMPLE_CATALOG[1]])
    )

    result = await search_products_service(
        query="black sneakers",
        collection="SNEAKERS",
        api_url="http://testserver",
    )

    assert len(result["products"]) == 1
    assert result["products"][0]["id"] == "shoe_2"
    assert result["products"][0]["productCollection"] == "SNEAKERS"
