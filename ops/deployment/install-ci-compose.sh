set -euo pipefail
compose_installer_dir=$(mktemp -d)
curl --fail --location --retry 3 \
  https://github.com/docker/compose/releases/download/v5.5.1/docker-compose-linux-x86_64 \
  --output "$compose_installer_dir/docker-compose"
printf '%s  %s\n' db1889184726840f75c4f9c001048430d4f25b3be3cb084d3ddd762bc0aed576 \
  "$compose_installer_dir/docker-compose" | sha256sum --check
sudo install -d -m 0755 /usr/local/lib/docker/cli-plugins
sudo install -m 0755 "$compose_installer_dir/docker-compose" /usr/local/lib/docker/cli-plugins/docker-compose
docker compose version
