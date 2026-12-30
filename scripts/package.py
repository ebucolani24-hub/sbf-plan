"""Build a distributable archive after cargo build --release --locked."""
import argparse
import hashlib
import json
import os
import pathlib
import subprocess
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]


def package(destination):
    metadata = json.loads(subprocess.check_output(
        ["cargo", "metadata", "--format-version", "1", "--offline", "--locked"],
        cwd=ROOT))
    version = next(p["version"] for p in metadata["packages"] if p["name"] == "sbf-plan")
    tag = "v" + version
    if os.environ.get("GITHUB_REF_TYPE") == "tag" and os.environ.get("GITHUB_REF_NAME") != tag:
        raise ValueError(f"Tag does not match Cargo.toml ({tag})")
    exe = pathlib.Path(metadata["target_directory"]) / "release" / "sbf-plan.exe"
    blob = exe.read_bytes()
    offset = int.from_bytes(blob[60:64], "little")
    if blob[:2] != b"MZ" or blob[offset:offset+6] != b"PE\x00\x00\x64\x86":
        raise ValueError("Expected a 64-bit Windows executable")
    destination.mkdir(exist_ok=True, parents=True)
    history = (ROOT / "CHANGELOG.md").read_text(encoding="utf8")
    sections = history.split("\n## ")[1:]
    changes = next(part.split("\n", 1)[1].strip() for part in sections if part.startswith(version + " "))
    (destination / "notlar.md").write_text(
        "Windows 10/11 x64 · ZIP dosyasını çıkarıp SBF-Plan.exe dosyasını açın.\n\n" + changes + "\n",
        encoding="utf8")
    output = destination / f"SBF-Plan-{version}-Windows-x64.zip"
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        archive.writestr("SBF-Plan.exe", blob)
        archive.write(ROOT / "Kullanim.txt", "Kullanim.txt")
        archive.write(ROOT / "data" / "README.md", "Ders-kaynaklari.md")
        license_path = max((exe.parent / "build").rglob("WebView2-LICENSE.txt"), key=lambda p: p.stat().st_mtime)
        archive.write(license_path, "Lisanslar/WebView2-LICENSE.txt")
        archive.write(ROOT / "templates" / "Ders-Sablonu.csv", "Ders-Sablonu.csv")
        for dep in metadata["packages"]:
            if not dep["source"]:
                continue
            folder = pathlib.Path(dep["manifest_path"]).parent
            files = sorted(x for x in folder.iterdir() if x.is_file()
                           and x.name.upper().startswith(("LICENSE", "COPYING", "NOTICE")))
            if not files:
                raise ValueError("Missing license for " + dep["name"])
            for file in files:
                archive.write(file, f"Lisanslar/{dep['name']}-{dep['version']}/{file.name}")
    with zipfile.ZipFile(output) as archive:
        if archive.testzip() is not None or archive.read("SBF-Plan.exe") != blob:
            raise ValueError("ZIP verification failed")
    digest = hashlib.sha256(output.read_bytes()).hexdigest()
    output.with_suffix(".zip.sha256").write_text(f"{digest}  {output.name}\n", encoding="ascii")
    print(output.name, digest)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=pathlib.Path, default=ROOT / "dist")
    package(parser.parse_args().out)
