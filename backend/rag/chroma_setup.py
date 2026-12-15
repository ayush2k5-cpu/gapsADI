"""
chroma_setup.py — ChromaDB initialisation for Scriptoria RAG pipeline.

Creates a persistent local ChromaDB collection using ChromaDB's built-in ONNX
embeddings (all-MiniLM-L6-v2). Call get_collection() from load_scripts.py and retriever.py.
"""

import logging
from pathlib import Path

import chromadb
from chromadb.utils.embedding_functions import DefaultEmbeddingFunction, ONNXMiniLM_L6_V2

logger = logging.getLogger(__name__)

_CHROMA_PATH: str = "./chroma_db"
_COLLECTION_NAME: str = "screenplays"

# Keep the model next to the data (not in the home directory) so a copy fetched
# during the deploy build is still there at run time.
ONNXMiniLM_L6_V2.DOWNLOAD_PATH = Path(_CHROMA_PATH).resolve() / "onnx_model"

def get_collection() -> chromadb.Collection:
    """Return the persistent ChromaDB 'screenplays' collection.

    Initialises the PersistentClient and retrieves (or creates) the
    'screenplays' collection with ONNX embeddings.
    The embedding function is instantiated lazily on first call to avoid
    triggering model downloads at import time.

    Returns:
        chromadb.Collection: The 'screenplays' collection instance.
    """
    embedding_fn = DefaultEmbeddingFunction()
    client = chromadb.PersistentClient(path=_CHROMA_PATH)
    collection = client.get_or_create_collection(
        name=_COLLECTION_NAME,
        embedding_function=embedding_fn,
    )
    logging.info(
        "get_collection: connected to collection '%s' at '%s'",
        _COLLECTION_NAME,
        _CHROMA_PATH,
    )
    return collection
