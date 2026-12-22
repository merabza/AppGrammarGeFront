#!/usr/bin/env bash
# app.grammar.ge on riga: "სამუშაოები მიმდინარეობს" page on / off.
# Usage: maintenance.sh on | off      Run as merab; sudo asks for the password. Can be run again.
# on:  every address answers 503 with 1-tree.html
# off: the site is proxied to AppGrammarGeProd (localhost:5022) again
set -euo pipefail
MODE=${1:-}
case "$MODE" in on|off) ;; *) echo "usage: $0 on|off"; exit 1 ;; esac

D=app.grammar.ge
WORK=$(cd "$(dirname "$0")" && pwd)
CONF=/etc/nginx/sites-available/$D.conf
PAGES=/var/www/maintenance/$D
BACKUP=$WORK/backup-$(date +%Y%m%d-%H%M%S)-$MODE

if [ "$MODE" = off ]; then
  code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 http://localhost:5022/ || true)
  if [ "$code" != 200 ]; then
    echo "AppGrammarGeProd (localhost:5022) answers $code, not 200; nothing was changed"
    exit 1
  fi
fi

mkdir -p "$BACKUP"
sudo cat "$CONF" > "$BACKUP/before.conf"
python3 "$WORK/edit-conf.py" "$MODE" "$BACKUP/before.conf" "$BACKUP/after.conf"

if [ "$MODE" = on ]; then
  sudo install -d -m 755 /var/www/maintenance "$PAGES"
  sudo install -m 644 "$WORK/1-tree.html" "$PAGES/maintenance.html"
fi

# tee keeps the owner and the mode of the file
sudo tee "$CONF" < "$BACKUP/after.conf" > /dev/null
if ! sudo nginx -t; then
  sudo tee "$CONF" < "$BACKUP/before.conf" > /dev/null
  echo "nginx -t failed: the config is back, nginx was not reloaded"
  exit 1
fi
sudo systemctl reload nginx
sleep 1

want=$([ "$MODE" = on ] && echo 503 || echo 200)
code=$(curl -sk -o /dev/null -w "%{http_code}" --max-time 10 --resolve "$D:443:192.168.10.10" "https://$D/root/1" || true)
echo "https://$D/root/1 -> $code (expected $want)"
echo "previous config: $BACKUP/before.conf"
[ "$code" = "$want" ]
