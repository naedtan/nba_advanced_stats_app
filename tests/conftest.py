import os
import sys
from pathlib import Path

os.environ["WARM_CACHE"] = "0"
os.environ["SAMPLE_DATA"] = "1"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
