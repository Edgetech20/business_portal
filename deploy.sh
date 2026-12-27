#!/usr/bin/env bash
# Installs or updates the Joy Guru portal and website on an Ubuntu 24.04 server with 2 GB of memory or more.
#   bash deploy.sh
# Run it again at any time. What is already installed is left alone, and packages are downloaded only when package-lock.json changes.
# A new version is tested and built beside the running one. If it does not start, the old one comes back.
set -Eeuo pipefail

REPO=git@github.com:Edgetech20/business_portal.git
BRANCH=main
APP=joyguru                      # the Linux user it runs as
ROOT=/opt/joy-guru               # code: releases/<commit>, and current pointing to the live one
DATA=/var/lib/joy-guru           # uploaded documents and the WhatsApp login. Never touched by an update
BACKUPS=/var/backups/joy-guru
CONF=/etc/joy-guru               # config: the answers given below. env: the database password
AUTO_RUN=; [[ ${1:-} == --auto ]] && AUTO_RUN=1

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
warn() { printf '\033[33mNote: %s\033[0m\n' "$*"; }
die() { printf '\033[31mStopped: %s\033[0m\n' "$*" >&2; exit 1; }
as_app() { runuser -u "$APP" -- env HOME="$DATA" PUPPETEER_SKIP_DOWNLOAD=1 NEXT_TELEMETRY_DISABLED=1 "$@"; }
can_ask() { [[ -z $AUTO_RUN && -t 0 ]]; }

# Writes a file from stdin. Succeeds only when that changed it.
put() {
  local new; new=$(mktemp)
  cat >"$new"
  if cmp -s "$new" "$1"; then rm -f "$new"; return 1; fi
  install -D -m "${2:-644}" "$new" "$1"
  rm -f "$new"
}

packages() {
  export DEBIAN_FRONTEND=noninteractive
  local name missing=()
  for name in ca-certificates curl git gnupg openssh-client openssl rsync ufw nginx certbot mariadb-server unattended-upgrades; do
    [[ $(dpkg-query -W -f='${db:Status-Status}' "$name" 2>/dev/null) == installed ]] || missing+=("$name")
  done
  if ((${#missing[@]})); then
    say "Installing ${missing[*]}"
    apt-get update -q
    apt-get install -yq "${missing[@]}"
  fi
  if [[ $(node -v 2>/dev/null) != v24.* ]]; then
    say "Installing Node.js 24"
    curl -fsSL https://deb.nodesource.com/gpgkey/nodesource.gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/nodesource.gpg
    echo "deb [signed-by=/usr/share/keyrings/nodesource.gpg] https://deb.nodesource.com/node_24.x nodistro main" >/etc/apt/sources.list.d/nodesource.list
    apt-get update -q
    apt-get install -yq nodejs
  fi
  if ! command -v google-chrome-stable >/dev/null; then
    say "Installing Google Chrome, which WhatsApp needs"
    local folder; folder=$(mktemp -d)
    chmod 755 "$folder"
    curl -fsSL -o "$folder/chrome.deb" https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
    apt-get install -yq "$folder/chrome.deb"
    rm -rf "$folder"
  fi
}

questions() {
  mkdir -p "$CONF"
  DOMAIN=; EMAIL=; AUTO=
  # shellcheck source=/dev/null
  [[ -f $CONF/config ]] && . "$CONF/config"
  if can_ask; then
    if [[ -z $DOMAIN ]]; then
      read -rp "Domain name, such as example.com (press Enter if you do not have it yet): " DOMAIN
      DOMAIN=${DOMAIN,,}; DOMAIN=${DOMAIN#http*://}; DOMAIN=${DOMAIN#www.}; DOMAIN=${DOMAIN%%/*}
      [[ -z $DOMAIN || $DOMAIN =~ ^([a-z0-9-]+\.)+[a-z]{2,}$ ]] || die "$DOMAIN is not a domain name."
    fi
    if [[ -n $DOMAIN && -z $EMAIL ]]; then
      read -rp "Email for HTTPS certificate notices: " EMAIL
      [[ $EMAIL =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+$ ]] || die "That is not an email address."
    fi
    if [[ -z $AUTO ]]; then
      read -rp "Update by itself within 5 minutes of each push to GitHub? [Y/n] " AUTO
      [[ ${AUTO,,} == n* ]] && AUTO=no || AUTO=yes
    fi
  fi
  printf 'DOMAIN=%s\nEMAIL=%s\nAUTO=%s\n' "$DOMAIN" "$EMAIL" "$AUTO" >"$CONF/config"
}

# The repository is private, so the server gets its own read-only key.
fetch() {
  local key=$CONF/github_key
  [[ -f $key ]] || ssh-keygen -q -t ed25519 -N '' -C joy-guru-server -f "$key"
  # From https://api.github.com/meta
  echo "github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl" >"$CONF/known_hosts"
  export GIT_SSH_COMMAND="ssh -i $key -o IdentitiesOnly=yes -o BatchMode=yes -o UserKnownHostsFile=$CONF/known_hosts"
  until git ls-remote "$REPO" "$BRANCH" >/dev/null 2>&1; do
    can_ask || die "GitHub cannot be reached with this server's key."
    say "Let this server read the code"
    echo "Open https://github.com/Edgetech20/business_portal/settings/keys/new, paste this key, leave write access off and save:"
    echo; cat "$key.pub"; echo
    read -rp "Press Enter when it is added. "
  done
  mkdir -p "$ROOT"
  [[ -d $ROOT/repo ]] || git init -q --bare "$ROOT/repo"
  git -C "$ROOT/repo" fetch -q "$REPO" "+refs/heads/$BRANCH:refs/heads/$BRANCH"
  COMMIT=$(git -C "$ROOT/repo" rev-parse "refs/heads/$BRANCH")
}

# Carries on with the version of this script that belongs to the code being installed.
newest_script() {
  local new=$ROOT/deploy.sh.new
  git -C "$ROOT/repo" show "$COMMIT:deploy.sh" >"$new" 2>/dev/null || { rm -f "$new"; return 0; }
  if [[ -z ${JOY_GURU_FRESH:-} ]] && ! cmp -s "$new" "$0"; then
    mv "$new" "$ROOT/deploy.sh"
    JOY_GURU_FRESH=1 exec bash "$ROOT/deploy.sh" "$@"
  fi
  mv "$new" "$ROOT/deploy.sh"
}

server() {
  timedatectl set-timezone Asia/Kolkata || warn "The time zone could not be set, so backups run at another hour."

  # Building needs more memory than 2 GB leaves free
  if [[ -z $(swapon --show --noheadings) ]]; then
    say "Adding 4 GB of swap"
    [[ -f /swapfile ]] || { fallocate -l 4G /swapfile; chmod 600 /swapfile; mkswap /swapfile >/dev/null; }
    if swapon /swapfile; then
      grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >>/etc/fstab
    else
      warn "This server does not allow swap, so updates may run out of memory."
    fi
  fi

  # Every port SSH listens on is let in first, so turning the firewall on cannot lock you out
  local port ports
  ports=$({ sshd -T 2>/dev/null | awk '$1 == "port" { print $2 }'; ss -tlnpH | awk '/"sshd"/ { sub(/.*:/, "", $4); print $4 }'; } | sort -u)
  if [[ -n $ports ]]; then
    for port in $ports 80 443; do ufw allow "$port/tcp" >/dev/null; done
    ufw --force enable >/dev/null
  else
    warn "The SSH port was not found, so the firewall was left alone."
  fi

  id "$APP" >/dev/null 2>&1 || useradd --system --home-dir "$DATA" --shell /usr/sbin/nologin "$APP"
  install -d -m 750 -o "$APP" -g "$APP" "$DATA" "$DATA/files" "$DATA/whatsapp"
  install -d -o "$APP" -g "$APP" "$ROOT/releases"
  install -d -m 700 "$BACKUPS"
}

database() {
  if put /etc/mysql/mariadb.conf.d/90-joy-guru.cnf <<'CNF'
# Sized for a small office on a 2 GB server
[mysqld]
bind-address = 127.0.0.1
innodb_buffer_pool_size = 128M
max_connections = 30
performance_schema = OFF
CNF
  then systemctl restart mariadb; fi
  systemctl enable -q --now mariadb

  if [[ ! -f $CONF/env ]]; then
    local password; password=$(openssl rand -hex 24)
    mariadb <<SQL
CREATE DATABASE IF NOT EXISTS joy_guru CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'joy_guru'@'127.0.0.1' IDENTIFIED BY '$password';
ALTER USER 'joy_guru'@'127.0.0.1' IDENTIFIED BY '$password';
GRANT ALL ON joy_guru.* TO 'joy_guru'@'127.0.0.1';
SQL
    put "$CONF/env" 640 <<ENV
DATABASE_URL="mysql://joy_guru:$password@127.0.0.1:3306/joy_guru"
API_PORT=4000
FILES_DIR=$DATA/files
WHATSAPP_DIR=$DATA/whatsapp
CHROME_PATH=/usr/bin/google-chrome-stable
ENV
  fi
  chgrp "$APP" "$CONF/env"
}

services() {
  put /usr/local/sbin/joy-guru-backup 755 <<BACKUP || true
#!/usr/bin/env bash
# Copies the database and the uploaded documents, and keeps 14 days. The WhatsApp login is left out on purpose.
set -euo pipefail
umask 077
cd $BACKUPS
now=\$(date +%Y-%m-%d_%H%M%S)
mariadb-dump --single-transaction joy_guru | gzip >"database_\$now.partial"
mv "database_\$now.partial" "database_\$now.sql.gz"
# Unchanged documents share their space with the copy before
last=\$(find . -maxdepth 1 -type d -name 'files_*' | sort | tail -1)
rsync -a \${last:+--link-dest="$BACKUPS/\${last#./}"} $DATA/files/ "files_\$now/"
touch "files_\$now"
find . -maxdepth 1 \\( -name 'database_*' -o -name 'files_*' \\) -mtime +14 -exec rm -rf {} +
BACKUP

  UNIT_CHANGED=
  if put /etc/systemd/system/joy-guru.service <<UNIT
[Unit]
Description=Joy Guru portal and website
After=network-online.target mariadb.service
Wants=network-online.target mariadb.service

[Service]
User=$APP
WorkingDirectory=$ROOT/current
Environment=NODE_ENV=production HOME=$DATA
ExecStart=/usr/bin/node scripts/run.mjs start -H 127.0.0.1 -p 3000
Restart=always
RestartSec=5
# If memory runs out and Chrome is closed, the portal stays up
OOMPolicy=continue

[Install]
WantedBy=multi-user.target
UNIT
  then UNIT_CHANGED=1; fi

  put /etc/systemd/system/joy-guru-backup.service <<UNIT || true
[Unit]
Description=Back up Joy Guru

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/joy-guru-backup
UNIT
  put /etc/systemd/system/joy-guru-backup.timer <<UNIT || true
[Unit]
Description=Back up Joy Guru every night

[Timer]
OnCalendar=*-*-* 02:30
Persistent=true

[Install]
WantedBy=timers.target
UNIT
  put /etc/systemd/system/joy-guru-deploy.service <<UNIT || true
[Unit]
Description=Update Joy Guru when GitHub has a new version

[Service]
Type=oneshot
ExecStart=/bin/bash $ROOT/deploy.sh --auto
UNIT
  put /etc/systemd/system/joy-guru-deploy.timer <<UNIT || true
[Unit]
Description=Look for a new Joy Guru version every 5 minutes

[Timer]
OnActiveSec=5min
OnUnitInactiveSec=5min

[Install]
WantedBy=timers.target
UNIT
  systemctl daemon-reload
  systemctl enable -q joy-guru
  systemctl enable -q --now joy-guru-backup.timer
}

# Backend and frontend both answer. The backend starts only after the database is up to date.
healthy() {
  local tries
  for ((tries = 0; tries < 60; tries++)); do
    if curl -fs -m 10 -o /dev/null http://127.0.0.1:3000/login && [[ $(curl -s -m 10 -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/api/account) == 401 ]]; then return 0; fi
    sleep 2
  done
  return 1
}

point_to() { ln -sfn "$1" "$ROOT/current.new" && mv -T "$ROOT/current.new" "$ROOT/current"; }

release() {
  local new=$ROOT/releases/$COMMIT old
  old=$(readlink -e "$ROOT/current") || old=
  if [[ $old == "$new" ]]; then
    say "Already on the newest version, ${COMMIT:0:7}"
    if [[ -n $UNIT_CHANGED ]] || ! systemctl is-active -q joy-guru; then systemctl restart joy-guru; fi
    healthy || die "The portal is not answering. See: journalctl -u joy-guru -n 50"
    return
  fi

  say "Preparing version ${COMMIT:0:7}"
  echo "$COMMIT" >"$ROOT/failed" # until it is live, so an automatic update does not repeat a failure
  rm -rf "$new"
  as_app mkdir "$new"
  git -C "$ROOT/repo" archive "$COMMIT" | as_app tar -x -C "$new"
  as_app ln -s "$CONF/env" "$new/backend/.env"
  cd "$new"
  if [[ -n $old && -d $old/node_modules ]] && cmp -s package-lock.json "$old/package-lock.json"; then
    echo "Packages have not changed, so they are used again."
    as_app cp -al "$old/node_modules" node_modules
    as_app npm run --silent postinstall
  else
    as_app npm ci --no-audit --no-fund
  fi
  if [[ -d $old/.next/cache ]]; then
    as_app mkdir .next
    as_app cp -a "$old/.next/cache" .next/cache
  fi

  say "Testing and building. This can take several minutes"
  as_app node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test --test-reporter=dot "modules/**/*.test.ts"
  as_app nice -n 10 npm run build

  say "Backing up, then switching over"
  /usr/local/sbin/joy-guru-backup
  point_to "$new"
  systemctl restart joy-guru || true
  if ! healthy; then
    journalctl -u joy-guru -n 40 --no-pager || true
    [[ -n $old ]] || die "The portal did not start. The reason is above."
    point_to "$old"
    systemctl restart joy-guru || true
    healthy || die "Neither the new nor the old version started. The database copy from just before is in $BACKUPS."
    die "The new version did not start, so the old one is running again. The reason is above."
  fi
  rm -f "$ROOT/failed"
  cd "$ROOT"
  # The one before stays, for going back
  find "$ROOT/releases" -mindepth 1 -maxdepth 1 ! -path "$new" ! -path "${old:-$new}" -exec rm -rf {} +
}

points_here() {
  local address
  address=$(getent ahostsv4 "$1" | awk 'NR == 1 { print $1 }') || true
  [[ -n $address ]] && [[ " $(hostname -I) $(curl -4fs -m 10 https://api.ipify.org || true) " == *" $address "* ]]
}

web() {
  local cert=/etc/letsencrypt/live/joy-guru/fullchain.pem names="$DOMAIN www.$DOMAIN admin.$DOMAIN"
  mkdir -p /var/www/letsencrypt
  nginx_config "$names" "$cert"
  [[ -n $DOMAIN && -z $AUTO_RUN ]] || return 0
  if ! points_here "$DOMAIN" || ! points_here "admin.$DOMAIN"; then
    warn "$DOMAIN and admin.$DOMAIN do not both point to this server yet, so HTTPS is waiting. Add A records for them, then run this again."
    return 0
  fi
  local wanted=(-d "$DOMAIN" -d "admin.$DOMAIN")
  if points_here "www.$DOMAIN"; then wanted+=(-d "www.$DOMAIN"); fi
  if certbot certonly -n --quiet --agree-tos -m "$EMAIL" --webroot -w /var/www/letsencrypt --cert-name joy-guru --keep-until-expiring --renew-with-new-domains --deploy-hook "systemctl reload nginx" "${wanted[@]}"; then
    nginx_config "$names" "$cert"
  else
    warn "The HTTPS certificate was not issued. The reason is above. Run this again to retry."
  fi
}

nginx_config() {
  local names=$1 cert=$2 listen="listen 80" extra=
  [[ -n $DOMAIN ]] || { names=_; listen="listen 80 default_server"; }
  if [[ -n $DOMAIN ]]; then
    extra="server { listen 80 default_server; server_name _; return 444; }"
    if [[ -f $cert ]]; then
      extra+="
server {
  listen 80;
  server_name $names;
  location /.well-known/acme-challenge/ { root /var/www/letsencrypt; }
  location / { return 301 https://\$host\$request_uri; }
}"
      listen="listen 443 ssl http2;
  ssl_certificate $cert;
  ssl_certificate_key ${cert%/*}/privkey.pem"
    fi
  fi
  rm -f /etc/nginx/sites-enabled/default
  put /etc/nginx/conf.d/joy-guru.conf <<NGINX || true
# Written by deploy.sh. Changes made here are lost.
proxy_cache_path /var/cache/nginx-joy-guru keys_zone=joyguru:5m max_size=200m inactive=30d;
limit_req_zone \$binary_remote_addr zone=login:5m rate=30r/m;
limit_req_status 429;
server_names_hash_bucket_size 128;
$extra
server {
  $listen;
  server_name $names;
  client_max_body_size 16m;
  proxy_http_version 1.1;
  proxy_set_header Host \$host;
  proxy_set_header X-Forwarded-For \$remote_addr;
  proxy_set_header X-Forwarded-Proto \$scheme;
  # The first WhatsApp message waits for Chrome to open
  proxy_read_timeout 130s;
  location /.well-known/acme-challenge/ { root /var/www/letsencrypt; }
  location / { proxy_pass http://127.0.0.1:3000; }
  location = /api/session { limit_req zone=login burst=15 nodelay; proxy_pass http://127.0.0.1:3000; }
  # Kept ready by Nginx, so a rush of visitors does not reach the app for these
  location /_next/static/ { proxy_cache joyguru; proxy_cache_valid 200 30d; proxy_pass http://127.0.0.1:3000; }
}
NGINX
  nginx -t -q || die "The Nginx settings are not right. The reason is above."
  systemctl enable -q --now nginx
  systemctl reload nginx
}

# The first owner has no password until one is made here, so nobody else can claim the account.
first_login() {
  can_ask || return 0
  [[ $(mariadb -N joy_guru -e "SELECT COUNT(*) FROM users WHERE role = 'SUPER_ADMIN' AND password <> ''") == 0 ]] || return 0
  say "Owner login. Write it down, as it is shown only once"
  cd "$ROOT/current"
  as_app npm run --silent set-password
}

main() {
  if ((EUID)); then exec sudo bash "$0" "$@"; fi
  # shellcheck source=/dev/null
  [[ $(. /etc/os-release && echo "$ID $VERSION_ID") == "ubuntu 24.04" && $(dpkg --print-architecture) == amd64 ]] || die "This needs Ubuntu 24.04 on an Intel or AMD server."
  exec 9>/run/joy-guru-deploy.lock
  flock -n 9 || { [[ -n $AUTO_RUN ]] && exit 0; die "Another update is running. Try again in a few minutes."; }

  packages
  questions
  fetch
  newest_script "$@"
  if [[ -n $AUTO_RUN ]] && { [[ $(readlink -e "$ROOT/current") == "$ROOT/releases/$COMMIT" ]] || [[ $(cat "$ROOT/failed" 2>/dev/null) == "$COMMIT" ]]; }; then exit 0; fi
  server
  database
  services
  release
  web
  first_login
  if [[ $AUTO == yes ]]; then systemctl enable -q --now joy-guru-deploy.timer; else systemctl disable -q --now joy-guru-deploy.timer; fi

  say "Done. Version ${COMMIT:0:7} is live"
  if [[ -z $DOMAIN ]]; then
    warn "Without a domain there is no HTTPS, so use http://$(hostname -I | awk '{ print $1 }')/login for testing only."
  elif [[ -f /etc/letsencrypt/live/joy-guru/fullchain.pem ]]; then
    echo "Website: https://$DOMAIN"
    echo "Portal:  https://admin.$DOMAIN"
  fi
}

main "$@"
exit
