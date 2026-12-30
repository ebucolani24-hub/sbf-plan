"""Exercise the same update implementation used by the desktop host."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
csc = Path(os.environ["SystemRoot"]) / "Microsoft.NET/Framework64/v4.0.30319/csc.exe"
with tempfile.TemporaryDirectory() as out:
    target = Path(out) / "UpdateChecks.exe"
    subprocess.run([csc, "/nologo", "/codepage:65001", "/platform:x64", "/out:" + str(target),
                    "/r:System.Web.Extensions.dll", "/r:System.IO.Compression.dll", "/r:System.Net.Http.dll",
                    root / "desktop/Release.cs", root / "tests/UpdateChecks.cs"], check=True)
    subprocess.run([target, *sys.argv[1:]], check=True)
