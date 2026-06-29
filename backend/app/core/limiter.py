from slowapi import Limiter
from slowapi.util import get_remote_address

# Share a single limiter instance across main.py and endpoint routes
limiter = Limiter(key_func=get_remote_address, default_limits=["200/minute"])
