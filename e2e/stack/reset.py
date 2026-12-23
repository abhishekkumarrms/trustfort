"""Prepares the test database. Run with the backend's Python.

  reset.py base    an empty database, ready for the starting content
  reset.py copy    a fresh copy of that database and its files, made before every run
"""

import os
import shutil
import sys
from pathlib import Path

from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

url = make_url(os.environ["TF_DATABASE_URL"])
storage = Path(os.environ["TF_LOCAL_STORAGE_DIR"])
# never touch anything that was not made for these tests
assert "_e2e" in url.database, "The test database name must contain _e2e"
assert storage.parts[-3:-1] == ("e2e", ".tmp")

source = sys.argv[1] == "copy" and f"{url.database}_base"
server = create_engine(url.set(database="postgres"), isolation_level="AUTOCOMMIT")
with server.connect() as c:
    c.execute(text(f'DROP DATABASE IF EXISTS "{url.database}" WITH (FORCE)'))
    c.execute(text(f'CREATE DATABASE "{url.database}"' + (f' TEMPLATE "{source}"' if source else "")))
shutil.rmtree(storage, ignore_errors=True)
if source:
    shutil.copytree(storage.with_name("storage_base"), storage)
