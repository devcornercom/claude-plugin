#!/bin/sh
# Prints this window's key: 64 hex digits, random, one for each running Claude
# Code process, so everything one window runs prints the same and no other
# window prints it. Prints nothing where it cannot tell.
#
# Claude Code connects devcorner's MCP server again each time its sign-in is
# renewed, about once an hour, and at each /reload-plugins, and devcorner then
# sees a new connection that says nothing of its window. Claude Code tells the
# server's headers helper nothing of it either (no session id). So both the
# helper (mcp-headers.sh, as a header of the connection) and the plugin's
# module (register.tsx, in its Status) say this key, and devcorner knows the
# new connection for the window's.
#
# The key is kept in a file its owner alone reads, in the hooks' folder, named
# for the process and when it started, since a process id comes round again.
# The process is the nearest one above this script that is no shell: Claude
# Code runs the helper through one, and the module's scripts with none.

exec 2>/dev/null

pid=$PPID
while :; do
  case $pid in '' | 0 | 1 | *[!0-9]*) exit 0 ;; esac
  if [ -r "/proc/$pid/stat" ]; then
    # The name is in brackets and may hold any character; what follows the
    # last one is the state, the parent and, 20th, when it started.
    line=$(cat "/proc/$pid/stat")
    name=${line#*\(}
    name=${name%\)*}
    # shellcheck disable=SC2086
    set -- ${line##*\)}
    parent=$2
    started=${20}
  else
    name=$(ps -o comm= -p "$pid")
    parent=$(ps -o ppid= -p "$pid" | tr -d ' ')
    started=$(LC_ALL=C TZ=UTC ps -o lstart= -p "$pid" | tr -cd '0-9A-Za-z')
  fi
  name=${name##*/}
  case ${name#-} in
  '') exit 0 ;;
  sh | bash | dash | zsh | ksh | ash | busybox) pid=$parent ;;
  *) break ;;
  esac
done
[ -n "$started" ] || exit 0

keys="${DEVCORNER_HOOK_STATE:-${XDG_CACHE_HOME:-$HOME/.cache}/devcorner}/connection-keys"
file="$keys/$pid.$started"

if [ -r "$file" ]; then
  # Read each time the window connects: about hourly on the machine's
  # credential, and seldom on Claude Code's own sign-in, where a window that
  # stays connected past the age below may lose its key. Its next connection
  # then says another, and needs a start, as an older plugin's does.
  touch "$file"
else
  umask 077
  mkdir -p "$keys" || exit 0
  # The keys of windows closed long ago, told by their age alone: a process
  # not found here may run in a container that shares this folder.
  find "$keys" -maxdepth 1 -type f -mtime +30 -exec rm -f {} +
  # Written whole, then linked in place, which fails when another of this
  # window's scripts was first: that one's stands.
  od -An -N32 -tx1 /dev/urandom | tr -d ' \n' >"$file.$$" &&
    ln "$file.$$" "$file"
  rm -f "$file.$$"
fi

key=
read -r key <"$file" || :
case $key in *[!0-9a-f]*) exit 0 ;; esac
[ ${#key} -eq 64 ] && printf '%s\n' "$key"
exit 0
