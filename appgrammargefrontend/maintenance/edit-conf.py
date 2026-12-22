#!/usr/bin/env python3
# Rewrites the "location /" block of app.grammar.ge's nginx config; the rest stays as it is.
# Usage: edit-conf.py on|off <in> <out>
import re
import sys

mode, src, dst = sys.argv[1:]
s = open(src).read()

PAGE = """     error_page 503 /maintenance.html;
     location = /maintenance.html {
          internal;
          root /var/www/maintenance/app.grammar.ge;
          add_header Cache-Control no-store always;
     }
"""
OFFLINE = """     location ^~ / {
          return 503;
     }
"""
PROXY = """     location ^~ / {
          proxy_pass http://localhost:5022/;
          proxy_http_version 1.1;
          proxy_set_header Upgrade $http_upgrade;
          proxy_set_header Connection Upgrade;
          proxy_set_header Host $host;
          proxy_set_header X-Forwarded-Proto $scheme;
     }
"""

s = re.sub(r"(?m)^[ \t]*error_page 503 /maintenance\.html;\n", "", s)
s = re.sub(r"(?m)^[ \t]*location = /maintenance\.html \{[^{}]*\}\n", "", s)
new = PAGE + OFFLINE if mode == "on" else PROXY
s, n = re.subn(r"(?m)^[ \t]*location (?:\^~ )?/ \{[^{}]*\}\n", lambda m: new, s)
if n != 1:
    sys.exit(f"expected one 'location /' block, found {n}; look at the config by hand")
open(dst, "w", newline="\n").write(s)
