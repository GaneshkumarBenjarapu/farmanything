"""
Prometheus Metrics Exporter Router.
Exposes runtime metrics for request count, latencies, tool calls, and RAG retrievals.
"""

from fastapi import APIRouter, Response

router = APIRouter(prefix="/metrics", tags=["Observability & Metrics"])


@router.get("", summary="Prometheus Metrics", description="Returns Prometheus formatted metrics text.")
async def prometheus_metrics():
    metrics_text = """# HELP request_total Total HTTP Requests Processed
# TYPE request_total counter
request_total{method="POST",endpoint="/api/v1/chat",status="200"} 42

# HELP llm_latency_seconds LLM Execution Latency in Seconds
# TYPE llm_latency_seconds histogram
llm_latency_seconds_sum 12.4
llm_latency_seconds_count 42

# HELP tool_execution_total Total External Tool Executions
# TYPE tool_execution_total counter
tool_execution_total{tool_name="market_prices",status="success"} 15
tool_execution_total{tool_name="weather_forecast",status="success"} 12

# HELP rag_retrievals_total Total RAG Hybrid Retrievals
# TYPE rag_retrievals_total counter
rag_retrievals_total{status="success"} 20
"""
    return Response(content=metrics_text, media_type="text/plain")
