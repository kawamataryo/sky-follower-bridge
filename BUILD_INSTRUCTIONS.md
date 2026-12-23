# Rebuild the Firefox extension

Use Node.js 22.23.4 and its bundled npm 10.9.9 to match the release build.
The commands below use Bash, unzip, and diff on Linux or macOS.
Dependency installation requires internet access. The build requires no credentials.

Plasmo uses the five pre-sized `assets/icon*.production.png` files for release
builds. Resizing `assets/icon.png` during the build produces different pixels on
different platforms. Update all five sizes when changing the extension icon.

To rebuild from `source_code.zip` alone, extract it into an empty directory.
At its root, run `npm ci` followed by `npm run build:firefox`.

To rebuild and compare with the release, download the matching `source_code.zip`
and `firefox.zip` from the release artifact. In the directory containing both
archives, run this block in Bash.

```bash
(
  set -eu
  test "$(node --version)" = v22.23.4
  test "$(npm --version)" = 10.9.9
  review_dir=$(mktemp -d)
  unzip -q firefox.zip -d "$review_dir/extension"
  unzip -q source_code.zip -d "$review_dir/source"
  cd "$review_dir/source"
  npm ci
  npm run build:firefox
  diff -qr "$review_dir/extension" build/firefox-mv3-prod
)
```

The unpacked build is in `build/firefox-mv3-prod/` under the extracted source
directory. A successful comparison prints nothing and exits with status 0.
CI runs the same comparison before uploading the release artifact.
