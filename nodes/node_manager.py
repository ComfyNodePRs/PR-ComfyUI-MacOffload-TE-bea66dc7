"""
MacOffload Model Manager Node
Allows visual inspection and manual unloading of models resident on the remote Mac server.
"""

class RemoteModelManager:
    """
    Independent management node to inspect and unload models resident on the remote Mac server.
    """
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {},
            "optional": {},
        }

    RETURN_TYPES = ("STRING",)
    RETURN_NAMES = ("status",)
    FUNCTION = "get_status"
    CATEGORY = "⚡ MacOffload/Management"
    OUTPUT_NODE = True

    def get_status(self):
        return ("MacOffload Remote Model Manager Active",)


NODE_CLASS_MAPPINGS = {
    "MACOFFLOAD_RemoteModelManager": RemoteModelManager,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "MACOFFLOAD_RemoteModelManager": "⚡ MacOffload Remote Model Manager",
}
