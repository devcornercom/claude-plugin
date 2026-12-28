#!/bin/sh
# Passes a Claude Code hook event to devcorner. The event's name is the first
# argument, as hooks.json gives it.
#
# SessionStart, SessionEnd and SubagentStart are passed on as they are, with
# the repo and branch that only this side can read from git. devcorner answers
# the two starts with the JSON Claude Code adds to the model's context. A
# SessionStart also says the session its conversation states it runs as
# (dc-t588): the one the conversation's own start returned, which the
# plugin's module keeps in a file of its own (claimFile in register.tsx), so
# devcorner ties the window back to it before it briefs a resume or a
# compaction.
#
# A SessionStart has four hooks, since Claude Code cuts each hook's context
# at 10,000 characters on its own: the briefing in the first, the standing
# instructions alone in the other three, so the instructions never give way
# to what is in flight or the memories, at a start and after a compaction
# alike, and a set longer than one hook goes on in the next. Only the first
# asks devcorner, once, for all: devcorner answers a line a hook, the
# briefing's JSON and then the instructions', and the first hook prints its
# own and leaves each other in a file only its owner reads, by the
# conversation's id and the hook's number, with the time it was written.
# Each instructions hook, given `instructions` and its number after the
# event's name, waits for its file while the first runs, prints it and
# removes it; one written well before the event is no answer to it. A
# devcorner that answers one line gives everything in it, and the
# instructions hooks print nothing.
#
# PostToolUse, UserPromptSubmit and Stop ask devcorner for messages the session
# has not seen, and SubagentStop tells it a subagent stopped. For these, only
# the ids of the conversation and of the subagent are sent: the prompt, the
# tool's input and output and the model's last message never leave this
# machine. SubagentStop adds one number, how many background tasks the
# subagent started itself still run (dc-t576): a subagent that ends its turn to
# wait on its own background work, as one does for a check longer than a
# foreground command may run, has not stopped, and Claude Code resumes it when
# that work ends, so devcorner leaves its session and its run alone. Claude
# Code lists every task in flight in the conversation, with no word of whose it
# is, so a task counts when its id is in the subagent's own transcript, other
# than as the name of an agent's worktree or transcript, which this reads on
# this machine and never sends. With no such list (an older
# Claude Code) or no transcript to read, the number is left out, and devcorner
# takes the stop as one that may yet resume.
#
# PostToolUse runs after every tool call, so it asks devcorner at most once
# every DEVCORNER_HOOK_EVERY seconds (10 unless set, 0 for every call), and
# after a call to devcorner fails, none of the three asks again for a minute.
# When devcorner is not running, this prints nothing and Claude Code carries
# on as usual.
#
# PostToolUse never holds the next tool call up for devcorner. The hook
# route answered in 0.3 s typically and 0.8 s at the slow end, and Claude
# Code waited that long after every tool call that asked. So when it asks,
# it first prints {"async":true}, the answer by which Claude Code runs a hook
# on in the background and stops waiting for it, then asks, and keeps what
# came back in a file of the caller's own (`held`): devcorner has marked
# those messages as handed over, so they must reach the model from here. The
# caller's next hook gives them: the next PostToolUse at once, with no ask
# of its own; UserPromptSubmit and Stop, which still wait for devcorner,
# before their own answer, in their own event's name, once an ask still on
# its way has ended; and a subagent's SubagentStop, which has nothing else
# to give, as a block of its stop, so the subagent reads them and stops
# again after. At a stop, the plugin's module puts each hand-over in a row
# of the conversation of its own, which the person does not see, and leaves
# one line in this hook's answer (`handedAtStop` in register.tsx), since
# Claude Code shows a stop hook's answer to the person whole. Only one ask of
# a caller is on its way at a time (`asking`):
# parallel tool calls end together, and each would ask. Where nothing can be
# kept, PostToolUse asks and waits as before. A Claude Code that does not
# know the async answer waits for the script to end, which then gives what
# it kept at the next hook all the same.
#
# devcorner marks messages handed over as it answers, so an answer that never
# reaches this machine (one later than the call's 2 seconds, a script Claude
# Code stopped) would lose them. So the three name each ask with an id of its
# own, kept in a small file (`asks`) from before the ask until its answer was
# given or kept: a file still there is an ask that handed over nothing,
# whatever devcorner marked, on a prompt, a tool call and a stop alike.
# devcorner is told so and takes back what it handed on it, by the caller's
# next ask here, which is then handed it, and by the module before each of its
# Status reads (`tellUnread` in register.tsx), so an idle window hears of it too.
#
# In the main conversation the three ask only when something waits (dc-t173).
# The plugin's module (register.tsx) asks devcorner's Status event at the
# start of the session, every 30 s while a turn runs and as a turn ends, and
# writes what it says to a marker, one small file per conversation: how many
# messages a prompt's hook would hand over now, and when it heard. While the
# marker says none, the hooks stay quiet, and so they do while it counts only
# what an ask of theirs since then handed over: the module is the marker's one
# writer, and the hooks keep when they last handed everything over in their
# own stamp, so neither can write over what the other learnt later (dc-t179).
# Since the module cannot hear of a message that wakes nothing while the
# conversation is idle, they ask anyway
# once the marker and their own last ask are both DEVCORNER_HOOK_FALLBACK
# seconds old (300 unless set): the first prompt after five minutes' quiet
# asks, and nothing that waits is ever left for longer than that in a working
# conversation. With no marker (no module, as in a plain -p run, or an older
# Claude Code) or one that says it does not know, they ask as before. A
# subagent's events always ask: the module knows only the conversation's own
# session.
#
# The MCP connection signs in through the browser, and a hook cannot. So this
# sends a hook token, which works on the hook route alone: the one in
# DEVCORNER_TOKEN, which a person makes on devcorner's connections page,
# /settings/connections, and sets themselves; else the one the plugin's
# module was given when this machine signed in from Claude Code (dc-t224:
# /dc login, or Claude through its own connection); else the one the
# devcorner program kept at `devcorner login` (~/.devcorner/token). The
# module keeps the plugin's own in its own store and hands it to these
# hooks as one file readable by its owner alone,
# in their folder beside the markers (`tokenFile` in register.tsx), which it
# removes at sign-out. With no token this does nothing, since it could not
# say whose conversation it is; the module says so instead, at each
# session's start and in /dc, and on a machine's first run begins /dc login
# itself (dc-t576).
#
# A compaction drops what the conversation read, and devcorner forgets what it
# holds only when it hears of one. So a compaction's SessionStart is kept in a
# file of its caller's own (`compacted`) before it is posted, and removed once
# devcorner answered it. One it refused, as while devcorner updates, is told by
# the caller's next hook in place of what that hook asks: a prompt's, a tool
# call's, which waits for it this once, or PreToolUse, which runs before each
# call of a devcorner tool, so devcorner answers no such call on a set the
# conversation has lost. That hook gives the briefing the compaction's own
# would have, in its own event's name. A turn's end leaves it, since the
# briefing would carry the turn on for nothing, and so does a resume, which
# its next prompt follows. One whose answer ran out of time may have been
# taken all the same, so the hooks leave it alone for a minute, then tell it
# again. Each telling after the first says how many seconds ago the compaction
# was: devcorner owes nothing again for one it had recorded.
#
# DEVCORNER_URL overrides the local address, as it does in the plugin's
# .mcp.json.
#
# Claude Code waits for each hook but PostToolUse's ask, so a call to
# devcorner gets 2 seconds when it asks and 3 when it passes an event on, and
# is given up after that.
# DEVCORNER_HOOK_WAIT sets both, in whole seconds above 0, for a run outside
# Claude Code: devcorner's own tests, which call a server busy with the rest
# of their suite, give it longer. Under Claude Code the hook's own timeout in
# hooks.json (5 or 10 seconds) still ends the script first.

url="${DEVCORNER_URL:-https://devcorner.devcorner.workers.dev}"
token="${DEVCORNER_TOKEN:-}"
endpoint="$url/mcp/hooks/claude-code"
event="$1"
limit="${DEVCORNER_HOOK_WAIT:-}"
case $limit in
'' | *[!0-9]*) limit= ;;
*) [ "$limit" -gt 0 ] || limit= ;;
esac

# A local launch belongs to the window the launcher opened, not to what its
# commands start: Claude Code runs the file named by CLAUDE_ENV_FILE ahead of
# each Bash command, so a Claude Code or other agent started there reads no
# launch and connects as an ordinary window. This window's own hooks and
# connection keep it, since they read Claude Code's own environment.
if [ "$event" = SessionStart ] && [ -z "${2:-}" ] &&
  [ -n "${DEVCORNER_LAUNCH:-}" ] && [ -n "${CLAUDE_ENV_FILE:-}" ]; then
  echo "export DEVCORNER_LAUNCH=" >>"$CLAUDE_ENV_FILE" 2>/dev/null || :
fi

# Sets `token` to the hook token file $1 keeps for this devcorner, else to
# nothing. The file holds the token, then the devcorner that made it: it is
# sent only to that one, and only of a hook token's shape: dch_ and 43
# letters of base64url.
kept_token() {
  token=
  token_url=
  [ -r "$1" ] && { read -r token && read -r token_url; } <"$1"
  [ "$token_url" = "${url%/}" ] || token=
  case $token in
  dch_*[!A-Za-z0-9_-]*) token= ;;
  dch_*) [ ${#token} -eq 47 ] || token= ;;
  *) token= ;;
  esac
}

if [ -z "$token" ]; then
  token_file="${DEVCORNER_HOOK_STATE:-${XDG_CACHE_HOME:-$HOME/.cache}/devcorner}/token"
  kept_token "$token_file"
  # With none of the plugin's own, the sign-in the devcorner program kept
  # (`devcorner login`, `launcherTokenFile` in its hook-token.mjs), by the
  # same rule: a laptop signed in once is one sign-in for its service and
  # its windows.
  [ -n "$token" ] || [ -z "${HOME:-}" ] || kept_token "$HOME/.devcorner/token"
fi

[ -n "$token" ] || exit 0

# A directed session keeps its destination on every delivery, including
# prompts and stops that can consume mail before the first tool call. It is
# sent from the launch's root or a folder beneath it, as a worktree Claude
# Code makes for the session (.claude/worktrees/<name>) is.
launch=${DEVCORNER_LAUNCH:-}
if [ -n "$launch" ]; then
  case $launch in *[!A-Za-z0-9_-]*) exit 0 ;; esac
  [ -n "${DEVCORNER_LAUNCH_ROOT:-}" ] || exit 0
  root=$(git -C "${CLAUDE_PROJECT_DIR:-$PWD}" rev-parse --show-toplevel 2>/dev/null) || exit 0
  case $root in
  "$DEVCORNER_LAUNCH_ROOT" | "$DEVCORNER_LAUNCH_ROOT"/*) ;;
  *) exit 0 ;;
  esac
  idle=0
  [ "${DEVCORNER_LAUNCH_WAKES:-}" = 1 ] && idle=1
fi

# How much of an event is read to find its ids. They come first, before
# anything the model or a tool wrote.
HEAD_BYTES=8192
# Seconds to leave devcorner alone after a call to it failed.
DOWN_HOLD=60
# How curl exits when a call ran out of time.
OUT_OF_TIME=28
# One small file per session: when it last asked, how that call went, and
# when an ask last handed over all there was.
state="${DEVCORNER_HOOK_STATE:-${CLAUDE_PLUGIN_DATA:-${XDG_CACHE_HOME:-$HOME/.cache}/devcorner}}/hook-stamps"
# The module's markers: whether messages wait for a conversation. The module
# cannot read CLAUDE_PLUGIN_DATA, so both name the folder from the same
# variables (markerFile in register.tsx).
markers="${DEVCORNER_HOOK_STATE:-${XDG_CACHE_HOME:-$HOME/.cache}/devcorner}/waiting"

# Beside them, `<conversation>.here`: the module writes it before each prompt's
# hooks run (hereFile in wire.ts), and the prompt's hook takes it and notes in
# `<Claude Code's process>.ran` that a module ran there (by the conversation,
# where Claude Code does not name its process). A prompt with no such word where
# one ran has no module any more: Claude Code unloaded it for the rest of the
# session, a /clear included, while these hooks run on, and says no way back. So
# the person is told here, at each prompt until it is back.
STOPPED='devcorner: Claude Code stopped the devcorner plugin in this window, so nothing said here reaches its chat page, and nothing on devcorner wakes it. Type /reload-plugins to bring it back. If you cleared the conversation since, /dc continue with the id of its chat, such as me-k3, takes that up again.'

# The asks of the hooks with no answer yet, one empty file each, beside the
# markers for the module to read: `<caller>.<id>.ask` while an ask may still
# be answered, `.lost` once it failed. An id begins with the second by which
# its call has ended, so one whose script was stopped is known by its time.
asks="${DEVCORNER_HOOK_STATE:-${XDG_CACHE_HOME:-$HOME/.cache}/devcorner}/asks"
# The most of them told at once.
MAX_LOST=20
# Seconds past its end an ask with no answer is told again: devcorner may hand
# over on it still, once it gets to a call this machine gave up.
LOST_TOLD=120

# Sets `value` to the string held by key $2 in the JSON text $1. Fails if the
# key is missing, or holds anything an id or a name would not.
field() {
  value=
  case $1 in
  *"\"$2\":\""*) value=${1#*"\"$2\":\""} ;;
  *"\"$2\": \""*) value=${1#*"\"$2\": \""} ;;
  *) return 1 ;;
  esac
  value=${value%%\"*}
  case $value in
  '' | *[!A-Za-z0-9._:-]*)
    value=
    return 1
    ;;
  esac
}

# Prints how many background tasks the subagent $2 started itself are still in
# flight as it stops, read from what follows the name of its SubagentStop
# event, $1 (dc-t576): `background_tasks` lists every task in flight in the
# conversation, so each counts whose id its own transcript, at
# `agent_transcript_path`, names, as it names the tasks it started; the
# subagent's own entry, there when it runs in the background, never counts.
# An id is matched anywhere, not as a whole word: Claude Code's are random (a
# shell's or a monitor's 9 letters and digits, an agent's 17), so none is part
# of another, and a word's edge would miss one written right after an escape
# such as `\n`. A name right after `agent-` is not counted: that is an agent's
# worktree, its branch or its transcript file, which a tool's output shows for
# a sibling as well (`git worktree list`), and never how a launch names its
# task. A subagent's transcript keeps no structured task id of what it
# launched, only the words of each tool's result, which Claude Code does not
# promise; matching those words would take a wait for a stop the day they
# change, so every other mention counts. Each key is matched with its quotes,
# which a JSON string escapes, so nothing the model or a tool wrote can stand
# for one. Only the list's own entries are read, to its closing bracket: a
# scheduled task after it is no task in flight. The transcript is read once,
# however many tasks are in flight.
# Prints nothing when it cannot tell: no list, as from a Claude Code before
# it, or no transcript to read.
own_background() {
  self=$2
  case $1 in
  *'"background_tasks":['*) list=${1#*'"background_tasks":['} ;;
  *'"background_tasks": ['*) list=${1#*'"background_tasks": ['} ;;
  *) return 0 ;;
  esac
  case $list in
  '' | ' ' | ']'* | ' ]'*)
    echo 0
    return 0
    ;;
  esac
  # The list ends at its own closing bracket (dc-t582), found by depth outside
  # strings: an entry may carry an array or object of its own, or a string
  # with a bracket, whose `]` would end the list early, drop the ids after it
  # and read a wait as a stop; and what follows the list, as the scheduled
  # tasks, is no task in flight, so an id there that the transcript names
  # never counts. A list that never closes, as in an event cut short, is read
  # to the end, where an id counts only when the transcript names it.
  list=$(printf '%s' "$list" | awk '
    BEGIN { depth = 1; quoted = 0; escaped = 0 }
    {
      n = length($0)
      for (i = 1; i <= n; i++) {
        c = substr($0, i, 1)
        if (quoted) {
          if (escaped) escaped = 0
          else if (c == "\\") escaped = 1
          else if (c == "\"") quoted = 0
        } else if (c == "\"") quoted = 1
        else if (c == "[" || c == "{") depth++
        else if ((c == "]" || c == "}") && --depth == 0) {
          printf "%s", substr($0, 1, i - 1)
          exit
        }
      }
      print
    }')
  case $1 in
  *'"agent_transcript_path":"'*) transcript=${1#*'"agent_transcript_path":"'} ;;
  *'"agent_transcript_path": "'*) transcript=${1#*'"agent_transcript_path": "'} ;;
  *) return 0 ;;
  esac
  transcript=${transcript%%\"*}
  # A path JSON had to escape is not read.
  case $transcript in '' | *\\*) return 0 ;; esac
  [ -f "$transcript" ] && [ -r "$transcript" ] || return 0
  # The ids to look for, each as a pattern of grep's.
  set --
  while :; do
    case $list in
    *'"id":"'*) list=${list#*'"id":"'} ;;
    *'"id": "'*) list=${list#*'"id": "'} ;;
    *) break ;;
    esac
    id=${list%%\"*}
    case $id in '' | *[!A-Za-z0-9_-]*) continue ;; esac
    [ "$id" = "$self" ] && continue
    set -- "$@" -e "$id"
  done
  if [ $# -eq 0 ]; then
    echo 0
    return 0
  fi
  count=$(sed 's/agent-[A-Za-z0-9_-]*//g' "$transcript" 2>/dev/null |
    grep -oF "$@" | sort -u | wc -l)
  echo $((count))
}

# Whether folder $1 is in a repo git cannot read, as one it holds unsafe
# (safe.directory), one with a broken config or HEAD, or a worktree whose repo
# is gone: a .git is in the folder or above it, and git reads none. Told by
# the .git, not by git's words (`gitUnread` in register.tsx).
unread() {
  at=${1%/}
  while [ ! -e "$at/.git" ]; do
    case $at in */*) at=${at%/*} ;; *) return 1 ;; esac
  done
  ! git -C "$1" rev-parse --git-dir >/dev/null 2>&1
}

# Prints the remote of origin in folder $1, whose host devcorner keeps when it
# is not GitHub, without a user or token an https remote may hold. A remote
# that is a folder on this machine, an absolute path as a clone of a folder
# keeps or a file:/// URL, names no repo to devcorner, so the remote that
# folder's repo came from is read in its place, up to three folders on
# (dc-t565), as the plugin's module does. Prints nothing when there is none,
# and fails when git could not read the repo of folder $1 (`unread`).
remote() {
  folder=$1
  for hop in 0 1 2 3; do
    if ! origin=$(git -C "$folder" remote get-url origin 2>/dev/null); then
      [ "$hop" = 0 ] && unread "$folder" && return 1
      return 0
    fi
    case $origin in
    file:///?*) folder=${origin#file://} ;;
    /?* | [A-Za-z]:[\\/]?*) folder=$origin ;;
    # A relative folder, which git reads from the repo's own top folder.
    ./* | ../*) return 0 ;;
    *)
      printf '%s\n' "$origin" |
        sed 's#^\([A-Za-z][A-Za-z0-9+.-]*://\)[^@/]*@#\1#'
      return 0
      ;;
    esac
  done
}

# The module's claims (dc-t588): the session each conversation's own start
# returned, one small file a conversation (claimFile in register.tsx).
claims="${DEVCORNER_HOOK_STATE:-${XDG_CACHE_HOME:-$HOME/.cache}/devcorner}/claims"

# Passes the whole event on, with the repo and branch from git, and the
# session the conversation states it runs as when $1 names one (dc-t588).
# With $2, the number of SessionStart hooks the instructions have, asks for
# them on lines of their own, one a hook. $3 is how many seconds ago the
# compaction it tells again was. A folder with no remote is in no repo, never
# in one of its own name, and that is said by an empty header; where git could
# not read the repo, no header says so, and the conversation keeps the repo it
# had. A launched session is of its checkout's repo alone, so with none
# nothing is sent. Fails as curl does when devcorner did not answer that it
# took it: with OUT_OF_TIME when it may have.
forward() {
  dir="${CLAUDE_PROJECT_DIR:-$PWD}"
  in_repo=
  if repo=$(remote "$dir"); then
    # curl sends a header with no value only when a semicolon ends its name.
    in_repo="X-Devcorner-Repo;"
    [ -z "$repo" ] || in_repo="X-Devcorner-Repo: $repo"
  fi
  [ -n "$repo" ] || [ -z "$launch" ] || return 1
  branch=$(git -C "$dir" branch --show-current 2>/dev/null)
  curl -sf --connect-timeout 1 -m "${limit:-3}" -X POST "$endpoint" \
    -H "Authorization: Bearer $token" \
    -H "Content-Type: application/json" \
    ${in_repo:+-H "$in_repo"} \
    -H "X-Devcorner-Branch: $branch" \
    ${launch:+-H "X-Devcorner-Launch: $launch"} \
    ${launch:+-H "X-Devcorner-Idle-Wakes: $idle"} \
    ${1:+-H "X-Devcorner-Claim: $1"} \
    ${2:+-H "X-Devcorner-Instruction-Hooks: $2"} \
    ${3:+-H "X-Devcorner-Compacted-Ago: $3"} \
    --data-binary @-
}

# The instructions the first SessionStart hook leaves for the others, one
# file a conversation and hook: the time it was written, then the hook's
# JSON line.
briefings="${DEVCORNER_HOOK_STATE:-${XDG_CACHE_HOME:-$HOME/.cache}/devcorner}/briefings"

# How many SessionStart hooks hooks.json gives the instructions, after the
# first: `SessionStart instructions 1` and on.
instruction_hooks=3

# Prints the session conversation $1 states it runs as (dc-t588): the one
# its own start returned, which the module keeps, or nothing. Only an id's
# shape is sent: me-s4, acm-s4 or dc-s4@acme.
claim_of() {
  [ -r "$claims/$1.claim" ] || return 0
  said=
  read -r said <"$claims/$1.claim" || :
  case $said in
  '' | *[!A-Za-z0-9@-]*) return 0 ;;
  *-s[0-9]*) printf '%s' "$said" ;;
  esac
}

# Keeps the compaction $chunk in the caller's file $compacted: when it was,
# $1, then when a telling of it last ran out of time, $2, 0 for none; then the
# event. Written whole and then moved in place, so a script killed as it
# writes never leaves a part of an event.
keep_compacted() {
  (
    umask 077
    mkdir -p "$state" &&
      printf '%s %s\n%s\n' "$1" "$2" "$chunk" >"$compacted.$$" &&
      mv -f "$compacted.$$" "$compacted"
  ) 2>/dev/null || rm -f "$compacted.$$"
}

# Passes a SessionStart on with the session its conversation states it runs
# as (dc-t588), so a resume or a compaction is briefed on that session when
# the window had drifted from it. The event holds no words of the model's,
# so its session_id is read wherever it stands.
start_event() {
  chunk=$(cat)
  said=
  conversation=
  if field "$chunk" session_id; then
    case $value in
    *[!A-Za-z0-9_-]*) ;;
    *)
      conversation=$value
      said=$(claim_of "$value")
      ;;
    esac
  fi
  source=
  field "$chunk" source && source=$value
  if [ -z "$conversation" ]; then
    printf '%s' "$chunk" | forward "$said"
    return 0
  fi
  file="$briefings/$conversation.instructions"
  i=1
  while [ "$i" -le "$instruction_hooks" ]; do
    rm -f "$file.$i"
    i=$((i + 1))
  done
  agent=
  field "$chunk" agent_id && agent=$value
  compacted="$state/$conversation${agent:+.$agent}.compacted"
  if [ "$source" = compact ]; then
    was=$(date +%s)
    keep_compacted "$was" 0
  fi
  answer=$(printf '%s' "$chunk" | forward "$said" "$instruction_hooks")
  went=$?
  if [ "$source" = compact ]; then
    if [ "$went" -eq 0 ]; then
      rm -f "$compacted"
    elif [ -s "$compacted" ]; then
      # Told again whole, so nothing of an answer cut short is given now.
      answer=
      [ "$went" -ne "$OUT_OF_TIME" ] || keep_compacted "$was" "$(date +%s)"
    fi
  fi
  first=${answer%%"$nl"*}
  # Each instructions hook's file, written whole and then moved in place;
  # empty when its hook has nothing to give, so it stops waiting either way.
  # From the first file that cannot be written, devcorner has already taken
  # the instructions as given, so this hook gives that line and each after
  # it itself, joined after its own context (`joined`), and each line goes
  # to one hook alone.
  rest=
  case $answer in *"$nl"*) rest=${answer#*"$nl"} ;; esac
  at=$(date +%s)
  written=yes
  joined=
  i=1
  while [ "$i" -le "$instruction_hooks" ]; do
    line=${rest%%"$nl"*}
    case $rest in
    *"$nl"*) rest=${rest#*"$nl"} ;;
    *) rest= ;;
    esac
    if [ "$written" = yes ] && (
      umask 077
      mkdir -p "$briefings" &&
        printf '%s\n%s\n' "$at" "$line" >"$file.$i.$$" &&
        mv -f "$file.$i.$$" "$file.$i"
    ) 2>/dev/null; then
      i=$((i + 1))
      continue
    fi
    written=no
    rm -f "$file.$i.$$"
    text=${line#"$opening"}
    [ -n "$line" ] && [ "$text" != "$line" ] && joined="$joined\\n\\n${text%"$closing"}"
    i=$((i + 1))
  done
  # Each line joined goes inside the one JSON string, after a blank line
  # (devcorner writes each line as exactly that object, with no other key).
  if [ -n "$joined" ] && [ "${first%"$closing"}" != "$first" ]; then
    printf '%s%s%s\n' "${first%"$closing"}" "$joined" "$closing"
  elif [ -n "$first" ]; then
    printf '%s\n' "$first"
  fi
  return 0
}

# How devcorner writes a SessionStart hook's answer: its start, up to the
# context's text, and its end after it.
opening='{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"'
closing='"}}'

# An instructions hook, the $1st: prints the instructions the first
# SessionStart hook left for it in this conversation, once it has. The first
# writes every such file whatever it heard, so this waits only as long as
# the first one runs: at most its call's time and six seconds more, inside
# the hooks' ten. A file written more than five seconds before this event
# began, by a first hook whose instructions hooks gave up before, is not
# taken.
instructions_event() {
  case $1 in '' | *[!0-9]*) return 0 ;; esac
  chunk=$(cat)
  field "$chunk" session_id || return 0
  case $value in *[!A-Za-z0-9_-]*) return 0 ;; esac
  file="$briefings/$value.instructions.$1"
  began=$(date +%s)
  deadline=$((began + ${limit:-3} + 6))
  while :; do
    if [ -r "$file" ]; then
      at=
      line=
      { read -r at && read -r line; } <"$file" || :
      case $at in '' | *[!0-9]*) at=0 ;; esac
      if [ "$at" -ge $((began - 5)) ]; then
        rm -f "$file"
        [ -n "$line" ] && printf '%s\n' "$line"
        return 0
      fi
    fi
    [ "$(date +%s)" -le "$deadline" ] || return 0
    sleep 0.1 2>/dev/null || sleep 1
  done
}

nl='
'

case $event in
SessionStart)
  if [ "${2:-}" = instructions ]; then
    instructions_event "${3:-}"
    exit 0
  fi
  start_event
  # Stamps and markers of conversations that ended a day or more ago are no
  # use; a claim is kept a month, for a resume, and so are a compaction
  # devcorner never took and an ask it never answered.
  find "$state" -maxdepth 1 -type f -name '*.stamp' -mtime +1 -delete 2>/dev/null
  find "$state" -maxdepth 1 -type f -name '*.held*' -mtime +1 -delete 2>/dev/null
  find "$state" -maxdepth 1 -type f -name '*.compacted*' -mtime +30 -delete 2>/dev/null
  find "$state" -maxdepth 1 -type d -name '*.asking' -mtime +1 -exec rm -rf {} + 2>/dev/null
  find "$markers" -maxdepth 1 -type f -name '*.waiting' -mtime +1 -delete 2>/dev/null
  find "$markers" -maxdepth 1 -type f '(' -name '*.here' -o -name '*.ran' ')' -mtime +1 -delete 2>/dev/null
  find "$asks" -maxdepth 1 -type f -mtime +30 -delete 2>/dev/null
  find "$claims" -maxdepth 1 -type f -name '*.claim' -mtime +30 -delete 2>/dev/null
  find "$briefings" -maxdepth 1 -type f -name '*.instructions*' -mtime +1 -delete 2>/dev/null
  exit 0
  ;;
SessionEnd | SubagentStart)
  forward
  exit 0
  ;;
SubagentStop)
  # Whole: the background tasks come after the model's last message.
  chunk=$(cat)
  ;;
PreToolUse | PostToolUse | UserPromptSubmit | Stop)
  # The start of each line is enough, and reading to the end lets Claude Code
  # finish writing.
  chunk=$(cut -b "1-$HEAD_BYTES")
  ;;
'')
  # With no name given, the event names itself.
  chunk=$(cat)
  case $chunk in
  *'"hook_event_name":"'*) event=${chunk#*'"hook_event_name":"'} ;;
  *'"hook_event_name": "'*) event=${chunk#*'"hook_event_name": "'} ;;
  esac
  event=${event%%\"*}
  case $event in
  SessionStart)
    printf '%s' "$chunk" | start_event
    exit 0
    ;;
  SessionEnd | SubagentStart)
    printf '%s' "$chunk" | forward
    exit 0
    ;;
  PreToolUse | PostToolUse | UserPromptSubmit | Stop | SubagentStop) ;;
  *) exit 0 ;;
  esac
  ;;
*) exit 0 ;;
esac

# The ids come before the event's name. What follows it can hold text the
# model or a tool wrote, so nothing after it is trusted to name the caller.
case $chunk in
*'"hook_event_name"'*) ;;
*) exit 0 ;;
esac
ids=${chunk%%'"hook_event_name"'*}
rest=${chunk#*'"hook_event_name"'}

field "$ids" session_id || exit 0
session=$value
case $session in *[!A-Za-z0-9_-]*) exit 0 ;; esac

agent=
agent_type=
case $ids in
*'"agent_id"'*)
  field "$ids" agent_id || exit 0
  agent=$value
  case $agent in *[!A-Za-z0-9_-]*) exit 0 ;; esac
  field "$ids" agent_type && agent_type=$value
  ;;
*)
  # A subagent is named among the ids. If one is named only further on, this
  # cannot tell who is calling, and a subagent must never be handed its
  # parent's messages. So it does nothing.
  case $rest in *'"agent_id"'*) exit 0 ;; esac
  ;;
esac

body="{\"hook_event_name\":\"$event\",\"session_id\":\"$session\"${agent:+,\"agent_id\":\"$agent\"}${agent_type:+,\"agent_type\":\"$agent_type\"}}"

# The caller's own files: when it last asked (stamp), what an ask in the
# background brought back for its next hook (held), and the folder that is
# there while such an ask is on its way (asking).
caller="$state/$session${agent:+.$agent}"
stamp="$caller.stamp"
held="$caller.held"
asking="$caller.asking"
# A compaction of the caller's that devcorner has not answered (`start_event`).
compacted="$caller.compacted"

# Whether the module ran in this Claude Code and does not any more.
stopped=
if [ "$event" = UserPromptSubmit ] && [ -z "$agent" ]; then
  ran=${CLAUDE_PID:-}
  case $ran in '' | *[!0-9]*) ran=$session ;; esac
  ran="$markers/$ran.ran"
  if rm "$markers/$session.here" 2>/dev/null; then
    { printf '' >"$ran"; } 2>/dev/null
  elif [ -e "$ran" ]; then
    stopped=yes
  fi
fi

# How devcorner writes a delivery for this event and for PostToolUse, up to
# the context's text, and the blank line between two deliveries' texts, as
# JSON writes it.
own="{\"hookSpecificOutput\":{\"hookEventName\":\"$event\",\"additionalContext\":\""
post_opening="{\"hookSpecificOutput\":{\"hookEventName\":\"PostToolUse\",\"additionalContext\":\""
gap='\n\n'

# Sets `kept` to what an ask in the background left for this caller (a
# delivery's text, as JSON writes it), and takes it, so no other hook of the
# caller gives it again.
take_held() {
  kept=
  mv -f "$held" "$held.$$" 2>/dev/null || return 0
  kept=$(cat "$held.$$" 2>/dev/null)
  rm -f "$held.$$"
}

# Keeps the delivery's text $1 for the caller's next hook, after any it
# already keeps. When it cannot, fails, with `text` all it was to keep.
keep() {
  text=$1
  take_held
  [ -n "$kept" ] && text="$kept$gap$text"
  (
    umask 077
    mkdir -p "$state" &&
      printf '%s\n' "$text" >"$held.new.$$" &&
      mv -f "$held.new.$$" "$held"
  ) 2>/dev/null && return 0
  rm -f "$held.new.$$"
  return 1
}

# Makes the folder of this hook's ask on its way, its own by the shell's pid
# in it, so the hook that ends it removes only a folder still its own.
claim_asking() {
  mkdir "$asking" 2>/dev/null || return 1
  { printf '%s\n' "$$" >"$asking/pid"; } 2>/dev/null && return 0
  rmdir "$asking" 2>/dev/null
  return 1
}

# Removes the folder of an ask on its way.
drop_asking() {
  rm -f "$asking/pid"
  rmdir "$asking" 2>/dev/null
}

# Whether the folder of an ask on its way is a minute old, left by an ask
# that never ended.
stale_asking() {
  [ -n "$(find "$asking" -prune -mmin +1 2>/dev/null)" ]
}

# Waits while an ask of this caller's is on its way, at most as long as one
# may take: its call's time, and two seconds more for the clock's whole
# seconds. One a minute old was left by an ask that never ended.
wait_asking() {
  [ -d "$asking" ] || return 0
  if stale_asking; then
    drop_asking
    return 0
  fi
  ends=$(($(date +%s) + ${limit:-2} + 2))
  while [ -d "$asking" ] && [ "$(date +%s)" -le "$ends" ]; do
    sleep 0.1 2>/dev/null || sleep 1
  done
}

# Prints the answer $1 to this hook's event with what was kept for the caller
# before it, as one answer in the event's own name. It takes what was kept
# only now, as it prints, so a hook stopped while it asked has taken nothing.
# An answer of a form this cannot join is printed as it is, and what was kept
# waits for the next hook. Where it cannot wait, what was kept is printed in
# the answer's place, and the answer is lost, since devcorner has marked both
# handed over: this needs an answer of an unknown form and a state folder
# that cannot be written.
say() {
  if [ -z "$stopped" ]; then
    answer "$1"
    return 0
  fi
  out=$(answer "$1")
  case $out in
  '{'*) printf '{"systemMessage":"%s",%s\n' "$STOPPED" "${out#?}" ;;
  *) printf '{"systemMessage":"%s"}\n' "$STOPPED" ;;
  esac
}

# `say`'s answer without the person's line.
answer() {
  take_held
  if [ -z "$kept" ]; then
    [ -n "$1" ] && printf '%s\n' "$1"
    return 0
  fi
  case $1 in
  '') printf '%s%s%s\n' "$own" "$kept" "$closing" ;;
  "$own"*"$closing")
    text=${1#"$own"}
    printf '%s%s%s%s%s\n' "$own" "$kept" "$gap" "${text%"$closing"}" "$closing"
    ;;
  *)
    if keep "$kept"; then
      printf '%s\n' "$1"
    else
      printf '%s%s%s\n' "$own" "$text" "$closing"
    fi
    ;;
  esac
}

# Notes this hook's ask before it is made, and sets `ask` to its id: to
# nothing where no file can be made, so nothing says it later.
note_ask() {
  ask="$((now + ${limit:-2} + 2))-$$"
  noted="$asks/${caller##*/}.$ask"
  # Never `:`: a shell ends where a redirection of a special builtin fails.
  { printf '' >"$noted.ask"; } 2>/dev/null ||
    { mkdir -p "$asks" && printf '' >"$noted.ask"; } 2>/dev/null || ask=
}

# Forgets this hook's ask: its answer was given, or is kept for the next hook.
answered() {
  [ -z "$ask" ] || rm -f "$noted.ask"
}

# Sets `lost` to the ids of the caller's asks that got no answer, as JSON
# writes a list of them, "" for none, and `told` to the same ids, a word each.
# The files of a subagent's asks begin as its conversation's do, with its own
# id after.
lost_asks() {
  lost=
  told=
  n=0
  for file in "$asks/${caller##*/}".*.ask "$asks/${caller##*/}".*.lost; do
    id=${file#"$asks/${caller##*/}."}
    id=${id%.*}
    case $id in *[!0-9-]* | '') continue ;; esac
    case $file in *.ask) [ "${id%%-*}" -lt "$now" ] || continue ;; esac
    [ "$n" -lt "$MAX_LOST" ] || return 0
    lost="$lost${lost:+,}\"$id\""
    told="$told $id"
    n=$((n + 1))
  done
}

# Forgets the asks in `told` that devcorner can hand nothing on any more.
forget_lost() {
  for id in $told; do
    [ "$now" -le "$((${id%%-*} + LOST_TOLD))" ] ||
      rm -f "$asks/${caller##*/}.$id.ask" "$asks/${caller##*/}.$id.lost"
  done
}

# Whether a compaction is to be told now: one is kept, and no telling of it
# ran out of time within the last DOWN_HOLD seconds. Sets `was`, when it was,
# and `now`.
compaction_waits() {
  [ -s "$compacted" ] || return 1
  was=
  late=
  read -r was late 2>/dev/null <"$compacted" || return 1
  case $was in '' | *[!0-9]*) was=0 ;; esac
  case $late in '' | *[!0-9]*) late=0 ;; esac
  now=$(date +%s)
  [ "$now" -ge "$((late + DOWN_HOLD))" ]
}

# Tells devcorner of the compaction it has not answered, and sets `out` to the
# briefing it answers, in this event's own name; to nothing when another hook
# of the caller's told it meanwhile.
tell_compacted() {
  out=
  compaction_waits || return 0
  chunk=$(sed 1d "$compacted")
  out=$(printf '%s' "$chunk" |
    forward "$(claim_of "$session")" "" "$((now - was))")
  went=$?
  if [ "$went" -ne 0 ]; then
    [ "$went" -ne "$OUT_OF_TIME" ] || keep_compacted "$was" "$(date +%s)"
    return 1
  fi
  rm -f "$compacted"
  case $out in
  "$opening"*) out="$own${out#"$opening"}" ;;
  *) out= ;;
  esac
}

# Give the server fresh checkout evidence before it hands over any mail.
# Starts already include the remote in forward.
launch_repo=
if [ -n "$launch" ]; then
  launch_repo=$(remote "$root")
  case $launch_repo in '' | *[?#]* | *[[:cntrl:]]*) exit 0 ;; esac
fi

if [ "$event" = SubagentStop ]; then
  # What the subagent's last tool calls asked for in the background reaches
  # it here, its last hook, or never: its stop is blocked with it, as a Stop
  # hook carries a turn on, and devcorner hears of the stop when it stops
  # again. Once carried on it is blocked again only for messages its later
  # tool calls were handed, since devcorner holds none of them any more.
  if [ -n "$agent" ]; then
    wait_asking
    take_held
    if [ -n "$kept" ]; then
      printf '%s%s%s\n' '{"decision":"block","reason":"' "$kept" '"}'
      exit 0
    fi
  fi
  background=$(own_background "$rest" "$agent")
  [ -n "$background" ] && body="${body%\}},\"background\":$background}"
  # Claude Code is told nothing else: an answer here could keep the subagent
  # going.
  curl -sf --connect-timeout 1 -m "${limit:-3}" -X POST "$endpoint" \
    -H "Authorization: Bearer $token" \
    -H "Content-Type: application/json" \
    ${launch:+-H "X-Devcorner-Launch: $launch"} \
    ${launch_repo:+-H "X-Devcorner-Repo: $launch_repo"} \
    --data-binary "$body" >/dev/null 2>&1 || true
  exit 0
fi

# Before a call of a devcorner tool: a compaction devcorner has not answered is
# told first, though a call to it was refused a moment ago, since this one may
# reach it. Of calls made side by side one tells it, and the others wait.
if [ "$event" = PreToolUse ]; then
  compaction_waits || exit 0
  trap '[ "$(cat "$asking/pid" 2>/dev/null)" = "$$" ] && drop_asking' EXIT
  trap 'exit 1' HUP INT TERM PIPE
  claim_asking || {
    wait_asking
    claim_asking
  }
  tell_compacted && [ -n "$out" ] && printf '%s\n' "$out"
  exit 0
fi

# What an earlier ask kept for this caller. A tool call's hook gives it at
# once and asks nothing more this time. A prompt's or a turn's end gives it
# with its own answer, once an ask still on its way has ended, and still
# asks: devcorner keeps a quieted sender's messages for a turn's end alone.
if [ "$event" = PostToolUse ]; then
  take_held
  if [ -n "$kept" ]; then
    printf '%s%s%s\n' "$post_opening" "$kept" "$closing"
    exit 0
  fi
else
  wait_asking
fi

# A compaction still to be told: a turn's end leaves it to the hook after it,
# and so does one that gives what was kept, which the briefing would push past
# one hook's cap.
owed=
[ "$event" != Stop ] && [ ! -s "$held" ] && compaction_waits && owed=yes

ask=
every="${DEVCORNER_HOOK_EVERY:-10}"
case $every in '' | *[!0-9]*) every=10 ;; esac
# The longest the main conversation's hooks stay quiet on a marker that says
# nothing waits: they ask anyway once it and their own last ask are older.
fallback="${DEVCORNER_HOOK_FALLBACK:-300}"
case $fallback in '' | *[!0-9]*) fallback=300 ;; esac

now=$(date +%s)
last=0
mark=
cleared=0
if [ -r "$stamp" ]; then
  read -r last mark cleared <"$stamp" || :
  case $last in '' | *[!0-9]*) last=0 ;; esac
  case $cleared in '' | *[!0-9]*) cleared=0 ;; esac
fi

# What the module last heard: how many messages wait, and when. Only the
# conversation's own session has a marker.
pending=
heard=0
if [ -z "$agent" ] && [ -r "$markers/$session.waiting" ]; then
  read -r pending heard <"$markers/$session.waiting" || :
  case $pending in '' | *[!0-9]*) pending= ;; esac
  case $heard in '' | *[!0-9]*) heard=0 ;; esac
  # A count the module heard before an ask of the hooks began that handed
  # over all there was is spent: that ask took what it counted. One it heard
  # in the same second or later stands, so of the two the hooks would rather
  # ask once too often than miss a message.
  [ -n "$pending" ] && [ "$heard" -lt "$cleared" ] && pending=0
fi
fresh=$last
[ "$heard" -gt "$fresh" ] && fresh=$heard

due=yes
if [ "$mark" = down ]; then
  [ "$now" -lt "$((last + DOWN_HOLD))" ] && due=
elif [ -n "$owed" ]; then
  :
elif [ "$pending" = 0 ] && [ "$now" -lt "$((fresh + fallback))" ]; then
  due=
elif [ "$event" = PostToolUse ]; then
  [ "$now" -lt "$((last + every))" ] && due=
fi
# A turn that a stop hook already carried on asks devcorner nothing: what it
# holds waits for the next turn. What the turn's tool calls' asks brought is
# still given, as it would have reached the model at that tool call had the
# ask not gone on in the background; devcorner has marked it handed over, so
# nothing else would bring it before the person's next prompt. Only a later
# tool call's ask that brought more carries the turn on again.
if [ "$event" = Stop ]; then
  case ${rest%%'"last_assistant_message"'*} in
  *'"stop_hook_active":true'* | *'"stop_hook_active": true'*) due= ;;
  esac
fi
if [ -z "$due" ]; then
  say ""
  exit 0
fi

# A tool call's ask goes on in the background, one a caller at a time: with
# another on its way this one leaves it to that. Where no folder can be made
# for it, nothing could be kept either, so it asks and waits as before.
aside=
if [ "$event" = PostToolUse ]; then
  if claim_asking ||
    { [ ! -d "$asking" ] && mkdir -p "$state" 2>/dev/null && claim_asking; }; then
    aside=yes
  elif [ -d "$asking" ]; then
    stale_asking && drop_asking && claim_asking && aside=yes
    [ -n "$aside" ] || exit 0
  fi
  if [ -n "$aside" ]; then
    # Its folder goes however the script ends, but for a kill no shell can
    # hear, which the minute's takeover covers; one taken over is left to
    # the hook that took it.
    trap '[ "$(cat "$asking/pid" 2>/dev/null)" = "$$" ] && drop_asking' EXIT
    trap 'exit 1' HUP INT TERM PIPE
    # A compaction is told while Claude Code waits, once: kept for the next
    # hook, its briefing could reach a turn's end and carry the turn on.
    if [ -n "$owed" ]; then aside=; else printf '{"async":true}\n'; fi
  fi
fi

if [ -n "$owed" ]; then
  # The briefing alone: what waits stays devcorner's until the next hook asks.
  if tell_compacted; then went=ok; else went=down; fi
elif lost_asks && note_ask &&
  body="${body%\}}${ask:+,\"ask\":\"$ask\"}${lost:+,\"unanswered\":[$lost]}}" &&
  out=$(curl -sf --connect-timeout 1 -m "${limit:-2}" -X POST "$endpoint" \
    -H "Authorization: Bearer $token" \
    -H "Content-Type: application/json" \
    ${launch:+-H "X-Devcorner-Launch: $launch"} \
    ${launch_repo:+-H "X-Devcorner-Repo: $launch_repo"} \
    --data-binary "$body" 2>/dev/null); then
  # Once it has asked, nothing the module counted before the ask began waits
  # for the hooks: PostToolUse and UserPromptSubmit hand over all there is
  # (past the hourly limit, check has it), and Stop has handed over what it
  # carried the turn on for. A Stop that handed nothing leaves the rest for
  # the next turn, so what the module counted stands. The marker is the
  # module's alone: a message it hears of while this ask is on its way is
  # never marked spent by it.
  if [ "$event" != Stop ] || [ -n "$out" ]; then cleared=$now; fi
  went=ok
  forget_lost
else
  # A call that never connected asked devcorner nothing.
  case $? in
  6 | 7) answered ;;
  *) [ -z "$ask" ] || mv -f "$noted.ask" "$noted.lost" 2>/dev/null ;;
  esac
  went=down
fi
[ "$went" = ok ] || out=
line="$now $went $cleared"
{ printf '%s\n' "$line" >"$stamp"; } 2>/dev/null ||
  { mkdir -p "$state" && printf '%s\n' "$line" >"$stamp"; } 2>/dev/null ||
  true

if [ -n "$aside" ]; then
  # Kept for the next hook. What cannot be kept is printed after all, as
  # the background hook's late answer, which Claude Code gives the model
  # itself.
  case $out in
  '') ;;
  "$post_opening"*"$closing")
    text=${out#"$post_opening"}
    keep "${text%"$closing"}" || printf '%s%s%s\n' "$post_opening" "$text" "$closing"
    ;;
  *) printf '%s\n' "$out" ;;
  esac
  [ "$went" = down ] || answered
  exit 0
fi

say "$out"
[ "$went" = down ] || answered
exit 0
