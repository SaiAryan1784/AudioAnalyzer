import os

# Set before app modules are imported, so tests never pick up real credentials.
os.environ["GROQ_API_KEY"] = "test-key"
os.environ["GROQ_MODEL"] = ""
os.environ["LANGFUSE_PUBLIC_KEY"] = ""
os.environ["LANGFUSE_SECRET_KEY"] = ""
os.environ["LANGFUSE_TRACING_ENABLED"] = "false"
