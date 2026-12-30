"""Build the Windows shell from the pinned Microsoft WebView2 SDK."""
import hashlib
import io
import os
from pathlib import Path
import struct
import subprocess
import sys
import urllib.request
import zipfile

VERSION = "1.0.4191.47"
SHA = "F492BBF547D0DA329553B6727435B677579B1E9F91CC9E4A1AD029366D5F23D0"
URL = f"https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/{VERSION}/microsoft.web.webview2.{VERSION}.nupkg"
ROOT = Path(__file__).resolve().parents[1]


def icon(path):
    # Three slanted lanes from ui/mark.svg on a dark teal square.
    pixels = bytearray()
    for y in range(63, -1, -1):
        for x in range(64):
            dx, dy = max(0, abs(x-31.5)-20), max(0, abs(y-31.5)-20)
            top = 10 <= y <= 50 and abs(x-32) <= (y-9)*.64+2
            mark = top and ((x+.635*y-33) % 16 < 10 or x+.635*y > 65)
            rgb = (194, 239, 145) if mark else (50, 47, 17)
            pixels.extend((*rgb, 255 if dx*dx+dy*dy < 132 else 0))
    bmp = struct.pack("<IiiHHIIiiII", 40, 64, 128, 1, 32, 0, len(pixels), 0, 0, 0, 0)
    bmp += pixels + bytes(512)
    path.write_bytes(struct.pack("<HHHBBBBHHII", 0, 1, 1, 64, 64, 0, 0, 1, 32, len(bmp), 22) + bmp)


def build(out):
    out.mkdir(exist_ok=True, parents=True)
    local = os.environ.get("WEBVIEW2_NUPKG")
    archive = Path(local).read_bytes() if local else urllib.request.urlopen(URL, timeout=90).read()
    if hashlib.sha256(archive).hexdigest().upper() != SHA:
        raise ValueError("Unexpected Microsoft SDK package")
    libs = ["Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll"]
    with zipfile.ZipFile(io.BytesIO(archive)) as sdk:
        for name in libs:
            (out / name).write_bytes(sdk.read("lib/net462/" + name))
        (out / "WebView2Loader.dll").write_bytes(sdk.read("runtimes/win-x64/native/WebView2Loader.dll"))
        (out / "WebView2-LICENSE.txt").write_bytes(sdk.read("LICENSE.txt"))
    icon(out / "app.ico")
    compiler = Path(os.environ['SystemRoot']) / "Microsoft.NET/Framework64/v4.0.30319/csc.exe"
    refs = libs + ["System.Drawing.dll", "System.Windows.Forms.dll", "System.Net.Http.dll",
                   "System.Web.Extensions.dll", "System.Security.dll", "System.IO.Compression.dll"]
    flags = [str(compiler), "/nologo", "/codepage:65001", "/platform:x64", "/optimize+", "/warnaserror+",
             "/target:winexe", "/win32icon:app.ico", "/out:Window.exe"]
    flags += ["/reference:" + lib for lib in refs]
    subprocess.run(flags + [str(p) for p in sorted((ROOT/"desktop").glob("*.cs"))], cwd=out, check=True)


if __name__ == "__main__":
    build(Path(sys.argv[1]).resolve())
