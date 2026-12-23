#!/bin/sh
# Claude Code's headersHelper for the plugin's devcorner server (.mcp.json):
# gives a signed-in machine's windows devcorner's tools on the machine's own
# sign-in, so a window needs no sign-in of its own, and a plugin update never
# signs one out.
#
# Claude Code runs it, through a shell, each time it connects the server (a
# session's start, a reconnect, /reload-plugins) and again once the server
# answers 401 or 403, gives it 10 seconds, and sends the headers it prints as
# one JSON object with each request, over the ones .mcp.json sets. It never
# caches them. What it prints is not part of the key Claude Code keeps the
# server's own OAuth sign-in under, so this helper changes no window's
# sign-in (test/plugin-mcp-key.test.ts).
#
# It also says the window's connection key (connection-key.sh) as
# X-Devcorner-Connection-Key, with a credential or with none, so devcorner
# knows a connection Claude Code opens anew for the window's own. Beside no
# Authorization, Claude Code's own OAuth goes on as it does with `{}`.
#
# It prints only JSON on standard output, and nothing else anywhere:
# - `{"Authorization":"Bearer dcm_…"}`, the machine's MCP credential, which
#   devcorner makes for the machine's hook token (the hook route's
#   McpCredential) and which lasts an hour;
# - no Authorization when this machine has no credential to give, so Claude
#   Code's own OAuth goes on as it always did: a stored sign-in is used, else
#   offered.
# Claude Code turns its OAuth off for a server once a helper gives an
# Authorization devcorner refuses, so this never prints one devcorner has
# refused: a refusal removes what it kept, and so does the plugin's module
# when it forgets a revoked token (`credentialFile` in register.tsx).
#
# The hook token is the one this machine signed in with, in the order the
# hooks read them: DEVCORNER_TOKEN's, else /dc login's, which the plugin's
# module hands the hooks (`tokenFile` in register.tsx), else `devcorner
# login`'s (~/.devcorner/token), each only for the devcorner it names.
# Claude Code strips DEVCORNER_TOKEN, as any variable named like a secret,
# from a plugin's helper, so the module hands it over in a file of its own
# (`envTokenFile`) at each window's start while the variable is set, removes
# it at a start without it, and it is removed here once devcorner says it is
# no longer good (401). The token reaches curl on standard input, never on
# its command line, so `ps` never shows it, and curl reads no ~/.curlrc
# (-q), so nothing there logs or changes a request that carries it.
#
# Each run asks devcorner for a credential: a run may be Claude Code's after
# the server refused the last one with 401, at any time after it was given,
# as when the machine was revoked while its token file stays, and nothing
# here tells that run from a window's first. The answer is kept for every
# window of the machine in `mcp-credential`, beside the hooks' token file:
# written by its owner alone, to a temporary file and renamed, holding the
# credential, the devcorner it is for, the sha256 of the hook token it was
# made for, when it runs out and when it was last given (seconds since the
# epoch). It is given only while devcorner cannot be reached, is updating, or
# asks to be left alone, only until it runs out, and never within 30 seconds
# of the last time it was given: a run that soon may be Claude Code's retry
# after the server refused that credential with 401, and a refused
# Authorization turns Claude Code's own OAuth off for the server. devcorner's
# refusal removes it first.
#
# A chat the devcorner service started (DEVCORNER_FORWARD) reaches devcorner
# through the service's forward with its launch's credential alone, so it is
# given none: no real credential goes to a started tool.

exec 2>/dev/null

key=$(sh "${0%/*}/connection-key.sh")

none() {
  printf '{%s}\n' "${key:+\"X-Devcorner-Connection-Key\":\"$key\"}"
  exit 0
}

give() {
  printf '{"Authorization":"Bearer %s"%s}\n' "$1" \
    "${key:+,\"X-Devcorner-Connection-Key\":\"$key\"}"
  exit 0
}

[ -z "${DEVCORNER_FORWARD:-}" ] || none

# The devcorner this server is: the address Claude Code connects, which
# .mcp.json makes from DEVCORNER_URL.
server=${CLAUDE_CODE_MCP_SERVER_URL:-${DEVCORNER_URL:-https://devcorner.devcorner.workers.dev}/mcp}
case $server in
*/mcp) base=${server%/mcp} ;;
*) none ;;
esac
while :; do
  case $base in
  */) base=${base%/} ;;
  *) break ;;
  esac
done

state="${DEVCORNER_HOOK_STATE:-${XDG_CACHE_HOME:-$HOME/.cache}/devcorner}"
kept="$state/mcp-credential"

# The machine's hook token for this devcorner: dch_ and 43 letters of
# base64url, from the first file that names this devcorner.
hook=
handed="$state/env-token"
from=
for file in "$handed" "$state/token" "${HOME:+$HOME/.devcorner/token}"; do
  [ -n "$file" ] && [ -r "$file" ] || continue
  token=
  named=
  { read -r token && read -r named; } <"$file" || [ -n "$named" ] || continue
  [ "$named" = "$base" ] || continue
  case $token in
  dch_*[!A-Za-z0-9_-]*) continue ;;
  dch_*) [ ${#token} -eq 47 ] || continue ;;
  *) continue ;;
  esac
  hook=$token
  from=$file
  break
done

if [ -z "$hook" ]; then
  rm -f "$kept"
  none
fi

# The sha256 of standard input in hex, by whichever tool the system has;
# empty with none, when nothing is kept.
digest() {
  sum=$({ sha256sum || shasum -a 256 || openssl dgst -sha256 -r; } | {
    read -r hex _
    printf '%s' "$hex"
  })
  case $sum in
  *[!0-9a-f]*) ;;
  ????????????????????????????????????????????????????????????????) printf '%s' "$sum" ;;
  esac
}

# Whether $1 has a machine credential's shape: dcm_ and 43 letters.
credential() {
  case $1 in
  dcm_*[!A-Za-z0-9_-]*) return 1 ;;
  dcm_*) [ ${#1} -eq 47 ] ;;
  *) return 1 ;;
  esac
}

print=$(printf '%s' "$hook" | digest)
now=$(date +%s)

# Keeps credential $1, running out at $2, given now.
keep() {
  [ -n "$print" ] || return 0
  (
    umask 077
    mkdir -p "$state" &&
      printf '%s\n%s\n%s\n%s\n%s\n' "$1" "$base" "$print" "$2" "$now" >"$kept.$$" &&
      mv -f "$kept.$$" "$kept"
  ) || rm -f "$kept.$$"
}

# What is kept, when it was made for this hook token and this devcorner:
# `held` the credential, `until` when it runs out, `given` when it was last
# given.
held=
until=0
given=0
if [ -n "$print" ] && [ -r "$kept" ]; then
  k_token=
  k_base=
  k_print=
  k_until=
  k_given=
  {
    read -r k_token
    read -r k_base
    read -r k_print
    read -r k_until
    read -r k_given
  } <"$kept"
  case $k_until in
  '' | *[!0-9]*) ;;
  *)
    if [ "$k_base" = "$base" ] && [ "$k_print" = "$print" ] &&
      credential "$k_token"; then
      held=$k_token
      until=$k_until
      case $k_given in '' | *[!0-9]*) ;; *) given=$k_given ;; esac
    fi
    ;;
  esac
fi

# Gives the kept credential while it lives and was not given in the last 30
# seconds, which it then counts as given; else nothing.
fallback() {
  if [ -n "$held" ] && [ "$until" -gt "$now" ] && [ $((now - given)) -ge 30 ]; then
    keep "$held" "$until"
    give "$held"
  fi
  none
}

# Asked of the hook route with the hook token in a header curl reads from
# its configuration on standard input. Claude Code gives the helper 10
# seconds; devcorner is given 5, so a stalled devcorner leaves time to answer.
answer=$(printf 'header = "Authorization: Bearer %s"\n' "$hook" |
  curl -q -s --connect-timeout 2 -m 5 -K - -X POST \
    -H "Content-Type: application/json" \
    --data-binary '{"hook_event_name":"McpCredential"}' \
    -w '\n%{http_code}' "$base/mcp/hooks/claude-code")
status=${answer##*
}
body=${answer%"$status"}

case $status in
200)
  token=
  case $body in
  *'"token":"'*)
    token=${body#*'"token":"'}
    token=${token%%\"*}
    ;;
  esac
  credential "$token" || fallback
  life=3600
  case $body in
  *'"expires_in":'*)
    life=${body#*'"expires_in":'}
    life=${life%%[!0-9]*}
    ;;
  esac
  case $life in '' | *[!0-9]*) life=3600 ;; esac
  keep "$token" "$((now + life))"
  give "$token"
  ;;
401 | 403)
  # This machine is signed out, its token is no hook token's, or its sign-in
  # was not approved in its person's browser: Claude Code's own sign-in goes
  # on. A DEVCORNER_TOKEN devcorner no longer knows is no longer handed.
  rm -f "$kept"
  [ "$status" = 401 ] && [ "$from" = "$handed" ] && rm -f "$handed"
  none
  ;;
*)
  # devcorner could not be reached, is updating, or asked to be left alone.
  fallback
  ;;
esac
