"""Exercise the real Gradle provenance task in a disposable checkout (no database)."""
import pathlib
import shutil
import subprocess
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[2]


class ProvenanceTest(unittest.TestCase):
    def test_checkout_identity_and_refresh(self):
        with tempfile.TemporaryDirectory(prefix="goldys-provenance-") as directory:
            checkout = pathlib.Path(directory)
            for name in ("build.gradle", "settings.gradle", "gradle.properties"):
                shutil.copyfile(ROOT / "backend" / name, checkout / name)
            (checkout / ".gitignore").write_text("build/\n.gradle/\n")

            def git(*args):
                return subprocess.check_output(["git", "-C", directory, *args], text=True).strip()

            def generate():
                subprocess.run(
                    [str(ROOT / "backend/gradlew"), "-p", directory,
                     "generateGitProperties", "--offline", "--no-daemon"],
                    cwd=ROOT / "backend", check=True, stdout=subprocess.DEVNULL,
                )
                return dict(line.split("=", 1) for line in
                            (checkout / "build/generated/provenance/git.properties").read_text().splitlines())

            git("init", "-q")
            git("add", ".")
            git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "initial")
            first = git("rev-parse", "HEAD")
            self.assertEqual({"git.commit.id": first, "git.dirty": "false"}, generate())
            (checkout / "new-source.txt").write_text("changed source\n")
            self.assertEqual({"git.commit.id": first, "git.dirty": "true"}, generate())
            git("add", ".")
            git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "next")
            self.assertEqual({"git.commit.id": git("rev-parse", "HEAD"), "git.dirty": "false"}, generate())
            shutil.rmtree(checkout / ".git")
            self.assertEqual({"git.commit.id": "unknown", "git.dirty": "unknown"}, generate())


if __name__ == "__main__":
    unittest.main()
