"""Kept so `python server.py` still starts the backend. The app lives in backend/."""
import os

import uvicorn

if __name__ == "__main__":
    uvicorn.run("backend.main:app", host="127.0.0.1", port=int(os.environ.get("PORT", 8000)),
                reload=os.environ.get("RELOAD", "1") == "1")
