"""
Internal ComfyUI backend API routes for MacOffload.
Proxies model listing and unloading from the remote Mac server using the local disk configuration.
"""
import asyncio
import os
from ._config import get_server_url

try:
    from aiohttp import web
    from server import PromptServer
    import requests
except Exception:
    PromptServer = None


def register_macoffload_routes():
    if PromptServer is None or not hasattr(PromptServer, "instance"):
        return
    if getattr(PromptServer.instance, "_macoffload_routes_registered", False):
        return
    PromptServer.instance._macoffload_routes_registered = True

    routes = PromptServer.instance.routes

    @routes.get("/macoffload/models")
    async def get_models_proxy(request):
        """
        Queries the remote macOS server using only the saved server address on disk.
        Returns strictly the list of model names.
        """
        saved_server_url = get_server_url()
        target_url = f"{saved_server_url}/v1/models"

        try:
            # Query remote Mac server in worker thread to prevent event loop blocking
            def _fetch():
                resp = requests.get(target_url, timeout=5)
                resp.raise_for_status()
                return resp.json()

            raw_data = await asyncio.to_thread(_fetch)
            models = raw_data.get("models", [])
            if not isinstance(models, list):
                models = []
            model_types = raw_data.get("model_types", {})
            if not isinstance(model_types, dict):
                model_types = {}
            resident_models = raw_data.get("resident_models", [])
            if not isinstance(resident_models, list):
                resident_models = []
            max_models = raw_data.get("max_models", 1)
            if not isinstance(max_models, int):
                max_models = 1

            return web.json_response({
                "models": models,
                "model_types": model_types,
                "resident_models": resident_models,
                "max_models": max_models,
            })
        except requests.exceptions.RequestException as err:
            err_msg = str(err)
            if "127.0.0.1" in target_url or "localhost" in target_url:
                err_msg += (
                    " (Target is set to 127.0.0.1/localhost. If te-server is running "
                    "on another Mac, please configure your Mac's LAN address in macoffload_config.json or MACOFFLOAD_SERVER_URL)"
                )
            return web.json_response(
                {
                    "error": f"Failed to connect to Mac server at '{target_url}': {err_msg}",
                    "models": [],
                    "resident_models": [],
                    "max_models": 1,
                },
                status=502,
            )

    @routes.post("/macoffload/load")
    async def load_model_proxy(request):
        """
        Proxies model pre-loading requests to the remote macOS server.
        """
        saved_server_url = get_server_url()
        target_url = f"{saved_server_url}/v1/load"

        try:
            body = await request.json()
        except Exception:
            body = {}

        raw_name = body.get("model_name")
        if not raw_name:
            return web.json_response({"error": "model_name is required"}, status=400)

        clean_name = os.path.basename(str(raw_name).strip())
        payload = {"model_name": clean_name}

        try:
            def _post():
                resp = requests.post(target_url, json=payload, timeout=60)
                resp.raise_for_status()
                return resp.json()

            data = await asyncio.to_thread(_post)
            return web.json_response(data)
        except requests.exceptions.RequestException as err:
            err_msg = str(err)
            return web.json_response(
                {
                    "error": f"Failed to load model on Mac server at '{target_url}': {err_msg}",
                },
                status=502,
            )

    @routes.post("/macoffload/unload")
    async def unload_model_proxy(request):
        """
        Proxies model eviction requests to the remote macOS server.
        """
        saved_server_url = get_server_url()
        target_url = f"{saved_server_url}/v1/unload"

        try:
            body = await request.json()
        except Exception:
            body = {}

        raw_name = body.get("model_name")
        payload = {}
        if raw_name:
            clean_name = os.path.basename(str(raw_name).strip())
            if clean_name:
                payload["model_name"] = clean_name

        try:
            def _post():
                resp = requests.post(target_url, json=payload, timeout=10)
                resp.raise_for_status()
                return resp.json()

            data = await asyncio.to_thread(_post)
            return web.json_response(data)
        except requests.exceptions.RequestException as err:
            err_msg = str(err)
            return web.json_response(
                {
                    "error": f"Failed to unload model on Mac server at '{target_url}': {err_msg}",
                },
                status=502,
            )
