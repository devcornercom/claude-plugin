# Changelog

The devcorner plugin for Claude Code. A new version comes with a release of devcorner, tagged `plugin-vX.Y.Z`.

## 0.136.0 — 2026-12-30

- A permission you took back is gone from Claude Code's settings also where you had pressed Always allow for it in a chat its window left at that very moment. It could stay in the settings and be on no list until that chat was shown again. A window that is restarted within ten seconds of leaving the chat, or before it shows any chat again, still waits until that chat is shown.

## 0.135.0 — 2026-12-30

- A window that shows no chat hears mail to its conversation again within a minute, once devcorner takes a connection it had refused for more than half a minute, or later where it had refused it for more than five minutes. It could go on unheard until something else closed the window's connections.
- A check for messages that gets no answer is given up after a minute and made again. It could leave an idle window that hears nothing else silent.
- A window that compacts its conversation tells its chat's page, which then does not call a message that waits behind it late.
- Words you typed in the window while Claude was still answering no longer mark that answer as seen on its chat's page.

## 0.134.0 — 2026-12-30

- A permission you always allowed from a chat's page is on devcorner's list, or gone from Claude Code's settings. In a few rare moments it could stay in the settings and be on no list: a second press of the same rule as the window went to another chat, two presses of it at once as the window left, a press while an earlier one of the same rule was being told as not kept, a press for two rules of which another chat of the window had one, and a press taken back as it was on its way while another chat of the window had held the same rule.
- A permission you took back and then allowed again in another window stays allowed when the first window comes back to its chat.
- A file named in other upper and lower case, with its accent written the other way or by `/System/Volumes/Data` is shown on the page as the disk has it. It was called a link.
- A chat started in no repo changes files in its own folder without asking once you said on devcorner that changing a file in the project may not ask. It asked every time. This holds where `~/.devcorner` is a link too.
- A settings folder of an agent tool that its environment names through a link and then `..` is known by where it leads, so a change in it always asks.
- An open, idle chat keeps hearing its messages. A window could stop hearing what other sessions, runs and you sent its session, after a night idle or once one of its connections was refused, while words from its page still arrived. It asks for a refused connection again, a few times within half a minute, and gives up a connection that starts and says nothing.

## 0.132.0 — 2026-12-29

- A message sent from a chat's page is answered though Claude Code crashes, or is killed for memory, while it answers. A window that comes back and leaves the turn says so, and devcorner hands it the message again, once, with a line telling Claude that it was cut off.
- A message from another session or chat that was cut off so wakes the window again.
- It works with the devcorner program 0.6.29 on the machine.

## 0.131.0 — 2026-12-28

- A message you take back on a chat's page no longer reaches Claude after it waited in the window, behind a draft, a dialog such as /config, a shell line or a reply. The window asks devcorner what still waits, and types only that. One taken back just as it is on its way there can still go in.
- A message still waiting goes in as soon as you clear the prompt or close the dialog, not up to 15 seconds later.

## 0.130.0 — 2026-12-28

- A very slow or stalled connection no longer makes Claude Code turn the plugin off. No hook waits on devcorner longer than about 3 seconds, and the prompt is free again as soon.
- What was said meanwhile reaches the chat's page once the connection is better, once and in order, after a `/clear` too. What a closed window had not sent is lost.
- Messages from the page, and its Stop, go ahead of what only catches up.
- If Claude Code turns the plugin off all the same, the window says so at your next message, with how to get it back: `/reload-plugins`.

## 0.129.0 — 2026-12-28

- After an Esc, a message from the chat's page goes in as soon as you enter anything in the window, a command such as /context or a `!` line too. So does a wake. The window asks devcorner first what still waits, so a message you took back, or one its chat's new window answered, is not sent. Between the Esc and what you enter next, Claude Code itself takes nothing from the page.
- A picture sent alone into a running reply, from an editor or a desktop client, shows on the chat's page.
- Words that begin with a tag Claude Code uses for its own lines show on the chat's page when another message waits after them.

## 0.128.0 — 2026-12-27

- A window wakes once for one message, such as a run that finished. Where another turn took the message first, the wake begins no turn: the window shows a short notice and Claude is not asked.
- A message devcorner handed over too late for a hook, or to a turn that ended before Claude's first word or tool call, waits again and reaches the next turn.
- While a dialog such as /config is open, one wake waits under it, not a new one every two minutes.
- A teammate's notice or message, a schedule and another plugin's prompt show on the chat's page as what woke the chat, never as your words. Your own words stay yours, also when they quote such a notice or come from an editor or a desktop client.
- With an older devcorner a message handed over too late is lost as before.

## 0.127.0 — 2026-12-27

- A window chat's page shows the messages you type that Claude takes into the reply it is giving, as when you write while it runs a tool. They were answered and shown nowhere. Each shows once, in order, above that reply, with the images you pasted.
- If the chat moves during that reply, before devcorner has the message, it is back at this session's prompt.
- An image pasted with a message that waited more than five minutes is kept. It was left out.
- With an older devcorner the page shows the words without their images.

## 0.126.0 — 2026-12-27

- A window chat's page shows every message you typed while Claude was answering, each once, in order and with its own images, with the reply after them. It showed only the last of those Claude Code takes together.
- Each message stays with its own reply, also when the connection to devcorner is slow or stalls for a while.
- If the chat moves just as those messages begin their turn, all of them are back at this session's prompt, not the last alone.
- With an older devcorner the page shows them as one message, with nothing left out.

## 0.125.0 — 2026-12-27

- A session that holds something you typed is not ended as its chat moves elsewhere or devcorner refuses it: a draft, words put aside with Ctrl+S, or messages you sent while Claude was answering and it had not come to, or just as the chat moved. They stay at that session's prompt, with nothing asked there, and the chat says how to open the session or end it. An image sent with waiting messages has to be attached again.
- The devcorner program asks the plugin what is at a chat's prompt before it restarts the chat, so your idle chats can move to a new version of this plugin by themselves without losing a draft. The first chats to do so are those already on this version: one on an older version starts on it after its next pause, or by `/restart` from its page.
- A window on a copy of a conversation, from another computer or another Claude Code folder, takes the chat once no other window has it. On a computer with no Node it was told so every 15 seconds and never did.
- A window that loses its network again and again has its chat back each time, not three times alone.
- It works best with version 0.6.24 of the devcorner program.

## 0.124.0 — 2026-12-26

- A window that is open on a conversation has its chat again by itself. When two windows are open on one conversation and the one with the chat closes, is killed or leaves by `/resume`, the other takes it within seconds. The window it was taken from has it back as soon as it can reach devcorner again.
- A `/clear` or a `/resume` while devcorner cannot be reached no longer loses the chat: it is back seconds after devcorner answers, and Claude gets the start of the conversation it missed. On a computer with no Node this can take up to 5 minutes.
- A reply that begins just as the window reloads its plugin reaches its page.
- A chat's page names the `claude attach` line that opens the session it is in, also after another chat's conversation was resumed in that session with `/resume`.
- A session devcorner started ends when its chat refuses it, and so does the background session of a chat you move elsewhere, unless a terminal is attached to it: then it stays open with what you typed, and answers none of the words of the chat that moved.
- It needs the devcorner that comes with it.

## 0.123.0 — 2026-12-25

- A message sent from a chat's page is asked once, in its own chat, when the window reloads its plugin or goes to another conversation just then. It could be asked twice, or in the other conversation.
- A reply that ends as you switch conversation, or as the window reloads its plugin, reaches its own chat's page however slow devcorner is. One gap is left: a reload that lands just as the turn of a page's message begins can still lose that reply on the page, while the window has it.
- With two windows open on one conversation, the one you came to last has its chat, also after both reload. `/dc continue <chat>` in the other brings the chat there, and a window that loses its chat says so.
- It needs the devcorner that comes with it. An older devcorner lets two such windows take the chat from each other.

## 0.122.0 — 2026-12-25

- A permission asked in a window whose chat is on devcorner's page can now be allowed there for good, not only once. The page offers what Claude Code's own dialog offers to keep, such as every `git push` in this project, and Claude Code keeps it in its own settings. You take it back from devcorner. It is offered only while the devcorner program runs on that computer and is new enough to take it back. The page says all that the rule would let through, for a command that it holds in any folder and outside Claude Code's sandbox too, and a rule no words say whole, such as one for every command, is not offered. Nor is one Claude Code keeps only for the session, such as reading a folder outside the project, since it would hold in the next chat the window shows too.
- A press of Always allow belongs to the chat it was made in: its rule goes along with that chat through a `/clear`, and a press still on its way as the window goes to another chat is not applied there.
- When you say on devcorner that a kind of ask may not ask you, such as commands or web pages, the window allows it at once and the page says your settings did. Nothing is set so until you do. Claude Code's own safety checks, your own `ask` rules, and files that hold a tool's or git's settings, a project's `.agents` folder among them, still ask every time.
- The page is told what an ask would do in words, such as "Run a command", with the command's own description. It is given every line of the command, and one longer than 300 characters ends with "…". It had the first line alone. A file reached through a link is shown by where it really is, and another server's tool by its whole name and whether the server is yours or the project's. A command that runs in another folder than the window's, or outside Claude Code's sandbox, says so, and one watched in the background (Monitor) is shown by the command, where the page had only the words Claude wrote about it. Any part of a call the page is not shown is said to be missing, and a change of a file that the text it writes is not shown.
- On Claude Code 2.1.358 a window you are not looking at sends a subagent's ask to the page again. It took such a window for one you could see.

## 0.121.0 — 2026-12-25

- After `/clear`, a window that mirrors a chat keeps it: what you do there next shows on the page, the page's messages and Stop reach it, and a message that waited is answered once.
- A `/resume` in the window shows the chat of the conversation you go to and leaves the other with its own, there and back, however quickly one switch follows another. A conversation with no chat takes the window's along, and so does a `/branch`. A `/clear` or `/branch` typed before the chat of a conversation you just resumed is back may show no chat; that chat stays with its own conversation.
- An offer you hid with `/dc hide` stays hidden after a `/clear`.
- It needs the devcorner that comes with it.

## 0.119.0 — 2026-12-24

- A Claude Code that is killed while it works leaves its chat within about two seconds: the page says the window left, and shows the unfinished reply as ended. It went on saying online and answering for two minutes. A window that only lost its network, reloaded its plugin or slept is not taken for one that left, and goes on with its reply.
- It needs the devcorner that comes with it. With that one, `claude stop`, or a terminal you close in the middle of a reply, shows at once with an older plugin too.

## 0.117.0 — 2026-12-23

- Stop on the chat's page ends what the window runs within about a second. While Claude Code ran a command it could take up to 30 seconds, since the window heard of it only at its next post.
- What you send, answer or press on the page reaches a working window at once, where it waited for the window's next post.
- A window that mirrors a chat asks devcorner nothing on a timer to hear its page. It holds one sleeping connection, as every other window does, where it asked every 25 seconds. A machine with no Node 22 or later asks as before.
- A command that begins before Claude's response has ended is shown on the page as it begins, with what it printed, and offers Run in background once it ran 10 seconds. The page could miss all three.
- A window in a folder with no repo hears you and its messages at once, as one in a repo does. It never listened: a chat started in an empty folder took its first message minutes later, and other sessions' messages did not wake the window.
- A folder with no git remote is no longer taken for a repo of its own name. A chat started in one could not open its devcorner session: devcorner said its project could no longer be reached.
- A window whose repo git cannot read, such as one git holds unsafe, hears you too, and `/dc` says what git said.

## 0.116.0 — 2026-12-23

- When Claude Code cannot rule out that a command removes files, it asks you itself, and in auto and plan mode it takes your yes in the window alone. The chat's page used to offer Allow there, which did nothing, and the window showed no dialog while the page waited. Now the window shows its dialog at once, and the page says to answer it there. In auto mode it also says how long you have: Claude Code refuses the command after two minutes. In plan mode it says no time, since Claude Code has a limit in some plan-mode sessions only.
- In bypass mode the page's Allow and Deny stay for such a command, with the time left.
- In plan mode Claude Code takes no yes from the page to any other command or edit either, so the page no longer offers Allow there and says to answer in the window. A read-only call, such as a web fetch, and the plan itself are still yours to answer from the page.
- A command Claude Code refused with no answer says so on the page, where it said it was answered in the window. A yes from the page that Claude Code took no notice of is no longer shown as allowed: after 10 seconds, with its dialog still waiting, the page says to answer in the window.

## 0.115.0 — 2026-12-22

- A compaction is no longer missed when devcorner cannot be reached, as while it updates. The plugin tells devcorner of it at your next prompt or tool call, and always before the next call of a devcorner tool. Claude is then given its rules and memories to read again, where devcorner said it held them still. When devcorner's answer comes too late, the plugin waits a minute before it tells it again.
- A message you send from the page as Claude Code compacts shows as read only once Claude read it. One that was left only in the compaction's summary was shown as read. It now reaches Claude again after its next step, or begins a turn of its own.

## 0.114.0 — 2026-12-22

- A message you send from the page is no longer lost when it says again, or begins with, one that Claude had not read as its turn stopped: "yes", then "yes, and deploy it". The later one was left out of what Claude is sent along with the first, while the chat showed both as read. What another plugin's or your own hook added after the same step stays too.

## 0.113.0 — 2026-12-22

- A window chat that asks your permission no longer says that the tool runs while it waits for you. Its "The window runs … in the foreground" comes 10 seconds after the tool began to run, where it counted the time the permission waited too.
- A permission or a plan you answer in the window closes on the chat's page as the tool begins to run, where it stayed open until the tool ended. With the devcorner that comes with it, the chat list says "waits on you" from the ask until your answer, and no longer.
- A background command or subagent that ends while a permission or a question waits for you leaves the chat's list of what runs at once. Claude Code hands its end to the conversation only once you answer, and the list said it was running until then.
- A permission a background subagent waits on stays on the chat's page, and in the chat list, when a stop hook or a message from devcorner carries the turn on. The page lost it until that turn ended.

## 0.112.0 — 2026-12-22

- Words you send from the page while the window works ask for a brief answer now, before the work goes on, as they do in Codex and OpenCode chats. They show as read only once Claude read them: when a turn stops or fails first, or Claude Code is killed and restarts, they begin a turn of their own and are read once, where they used to show as read and were never answered. They reach Claude as the calls of a step are over, also when the last of them was denied.
- A subagent's reply shows under its call in the chat once it ends. One that ends after its turn, as a subagent in the background often does, shows its reply in the turn its end begins.
- The chat's head names the model that answers while the turn runs. When Claude Code goes to its fallback model, as while the one you picked is overloaded, it names that one with yours beside it, until a turn runs on yours again.
- The page's Stop ends the commands and subagents the window left running in the background, and the command the stopped turn itself ran, which Claude Code used to move to the background and leave running. A Stop pressed in the window leaves them running, as before.
- A chat started from the page ends what it left running on the laptop when you terminate it. A window you opened yourself keeps running, with what it runs.
- When Claude Code ends unexpectedly and restarts a background session by itself, the chat says that Claude Code restarted and goes on with the work, where it said "A message Claude Code made".
- A window stays itself when Claude Code connects devcorner again, as it does each hour when the machine's sign-in is renewed and at each `/reload-plugins`. devcorner used to forget which window the new connection was: runs and questions it sent were missing from its window chat, a hand-off on your word was refused, and its subagents could not update their own pull requests, until the agent called `start` again. The plugin now says a key of the window's own, random and kept on your machine alone, both in its status and with the connection. It needs the devcorner that reads it, which comes before it; an older one works as before.

## 0.111.0 — 2026-12-21

- A window chat goes by what Claude Code says a `/fast` came to. One it did not do ("Fast mode unavailable: …") used to count as the speed asked, whether sent from the page or typed in the window: a `/fast off` that did not take was then never tried again. Now the speed asked before it stands, and one sent from the page says Claude Code's own words.
- When the window's own `/fast off` has not finished after 3 seconds, the chat says so, and that your messages go on meanwhile and may run at Fast.

## 0.110.0 — 2026-12-21

- A plan, a permission or a question answered on devcorner's page reaches its window chat hours after it was asked, through a lost network, a devcorner update or the laptop's sleep. One request lost while it waited used to end the plugin's wait about 40 seconds later with nothing said: the page kept its buttons, and an answer spun for good.
- Where the window can no longer take the page's answer, the page says so and offers Stop, for a plan and the model's questions as for a permission; and the window tells the page as soon as it takes an answer, before the command it allowed ends.

## 0.109.0 — 2026-12-21

- A window chat says when Claude Code tries a failed request to Claude again by itself, as while Claude is overloaded: the chat's head says "A request failed; retrying (attempt 2)" until the answer begins, where it said only "Thinking". Claude Code tells a plugin that a retry begins and nothing more, so the line names neither why nor how many tries Claude Code makes. A subagent's retries are not said.

## 0.108.1 — 2026-12-21

- The how-we-work skill sends work you approved in one call: a session names where each step runs, or leaves it to the place you last chose, and tells you where each step went. It still shows you the plan first when you have not agreed, when nobody chose a place, or when a step would take a dearer model, a bigger box or another machine than you chose. It needs the devcorner that sends it so, which comes before it.

## 0.108.0 — 2026-12-20

- A window chat shows what a command run in the foreground prints while it runs, its latest lines under the line of calls, updated about once a second, as Codex and OpenCode chats do; its whole output still comes once it ends. Claude Code tells a plugin nothing of a command's output until it ends, so the plugin reads the file Claude Code writes that output to as it prints. A command that runs while another runs elsewhere in the window (a subagent's, or a second one at once) shows its output once it is the only one, since nothing says which file is whose; a command in the background, and a subagent's, show none.

## 0.107.0 — 2026-12-19

- A window chat's plan waiting for approval (Claude Code's `ExitPlanMode`) is shown on its page by its words, with Approve and Keep planning, where it said only that the plan waits in the window: a chat started from the page, which runs in the background with no window anyone watches, no longer stalls until a terminal attaches to it. Approve goes back to the mode the session had before planning; Keep planning keeps plan mode on and has the model ask what to change and end its turn, so words written on the page reach it as the next message. The window's own dialog still answers it too, whichever comes first. A subagent's plan, and one longer than the page keeps, are approved in the window alone, as before.

## 0.106.0 — 2026-12-19

- A window chat tells its page when each tool call ends, also one that printed nothing or whose permission was denied, so the chat's head names what is running and says "Thinking" once nothing runs, where it said only "Working".

## 0.105.0 — 2026-12-19

- A window chat's page sets Claude Code's speed: Fast or Standard from the message box's model control, or `/fast on` and `/fast off` typed there, which the window runs as it runs `/model` and `/effort` (a bare `/fast`, which opens Claude Code's toggle in the window, is not sent). A chat the devcorner service starts at Fast or Standard starts at it.
- The window says the speed its last reply was served at, read from the end of its conversation file as far back as that reply, since Claude Code tells a plugin none: the chat's head says Fast, "Speed unknown" when the file could not say, a speed asked since that reply began as waiting for the next reply, and a speed asked before it that did not serve with the plain word that Claude Code gave no reason. A `/fast` typed in the window is read from the same file as an ask, a bare `/fast` by what its own output says it left (Standard when it says nothing readable), and the window's own newest ask, typed or run from the page, is said to devcorner with when it ran, as the chat's speed choice when it ran after the one devcorner holds, which its next start or revive takes.
- While a chat's speed choice is Standard, devcorner says so in its answer to the window's posts, and a window whose own newest ask is not Standard runs `/fast off` itself between turns, before any of the page's words that answer carried, kept on the chat as the window's own act and never as the person's message. An answer to a post sent before the window's newest ask changed, as a `/fast on` typed there meanwhile, is not acted on, and one that fails is tried again at a later answer. The window also says whether its session has a reply yet, so a session with none is never taken as running at Standard.
- A turn of a window chat that Claude Code ended because it is signed out (its sign-in ran out) is told to devcorner as signed out, so the chat's page names Claude Code and the laptop, and devcorner offers to sign it in again from any device.
- A window chat's line for a call of devcorner's own tools no longer carries the call's text, so a code handed to a sign-in, or a message's words, never travel with it.

## 0.104.0 — 2026-12-17

- The helper that gives Claude Code's devcorner tools the machine's sign-in no longer hands back the credential it kept when devcorner answers "too many requests" or cannot be reached right after Claude Code refused that credential, which would have switched Claude Code's own sign-in off for the window.

## 0.101.0 — 2026-12-17

- A laptop whose Claude Code windows and devcorner service signed in apart is one machine to devcorner: each window says this computer's id (`~/.devcorner/computer`, which the devcorner program keeps too), so the service brings back the windows' paused chats by Revive, by writing to them and by opening them, and the New menu lists the laptop once. Each chat comes back on the computer its own window ran on, so a sign-in used on two computers sends each chat to its own; a chat from before comes back once a window of its sign-in on that computer holds with this version, when that sign-in is used there alone.
- With no sign-in of its own, the plugin uses the one the devcorner program kept (`devcorner login`), so `/dc login` has nothing to ask on a laptop signed in that way, and `/dc logout` says that `devcorner logout` ends that sign-in.

## 0.100.0 — 2026-12-17

- On a machine signed in to devcorner (`devcorner login` or `/dc login`), the plugin's devcorner tools use that sign-in: a small `sh` helper asks devcorner for a credential that lasts an hour as Claude Code connects, so a window needs no sign-in from `/mcp` of its own, and updating the plugin no longer signs open windows out of devcorner's tools. A machine that is not signed in signs in from `/mcp` as before.
- When devcorner's tools are signed out in a window anyway, the model is told so as it calls `authenticate` in their place, and the page of a window chat says so with Reconnect, which reloads the window's plugins once it is idle. A machine an agent signed in gets its tools once you press Confirm on its row on devcorner's connections page.
- A machine signed in with `DEVCORNER_TOKEN` alone gets the same: the plugin hands that token to its helper in an owner-only file, since Claude Code keeps the variable from it.
- `/dc login` leads with approving the code in your browser, which also connects the machine's Claude Code tools.

## 0.99.1 — 2026-12-17

- A chat started from devcorner's page takes your first message as soon as its window is ready, not up to a minute later: the window holds its request for the chat's words the moment it becomes the chat's, also after Revive, a restart or a reload of the plugin, whatever it was waiting on before.

## 0.99.0 — 2026-12-17

- A window of this plugin no longer starts, moves or revives chats for devcorner's page: the devcorner program's service on your machine does all of it, so `/dc launcher` is gone, and an idle window no longer tells devcorner its checkouts. Install the program with its one curl line, then `devcorner login`, `devcorner add <checkout>` and `devcorner service install`. Window chats, messages during a turn, the line above the prompt and idle wakes work as before. A background launcher started with `/dc launcher on` takes nothing now: stop it with `claude stop devcorner-launcher`.
- devcorner's subagents on your laptop run only in the devcorner program: the plugin no longer installs `@devcorner/agent` with npm, and a machine without the program is told the curl line that installs it.

## 0.98.1 — 2026-12-17

- A Claude Code chat started from devcorner's page, by the devcorner service or `devcorner open`, keeps reaching devcorner when Claude Code moves it into a worktree of its own beneath the chat's folder (`.claude/worktrees/<name>`): its messages, wakes and status go on as from the chat's folder. Before, it went quiet there.

## 0.98.0 — 2026-12-16

- A Claude Code chat the devcorner service starts from devcorner's page reaches devcorner through the service's own connection for that chat, on the machine's one sign-in: the plugin's devcorner connection carries the address and the stand-in the service gives the session, so it asks for no sign-in of its own. Windows you open yourself connect as before.

## 0.97.0 — 2026-12-16

- With the devcorner program installed, devcorner's subagents on your laptop run in it: the plugin runs `devcorner agent run`, and the program fetches the pinned Pi once into `~/.devcorner/tools/` and runs it itself, so the laptop needs no Node and nothing is installed with npm. Your first yes, or `/dc local-agent install`, has the program fetch Pi then; a fetch that fails says why and runs nothing. Without the program, subagents run as before.

## 0.96.0 — 2026-12-14

- devcorner's New chat page now lets you pick the checkout and the model a chat on your laptop starts with. Each Claude Code window tells devcorner which checkouts of this machine it has opened (several worktrees of one repo each count) and that it can start Opus, Sonnet or Haiku. A chat started from the page opens only in the checkout you picked, and only while it is still on the origin and branch the page showed you; otherwise nothing starts, and the page says what changed and shows the checkout as it is now. A checkout's origin is told with no user name, token, query or fragment.

## 0.95.4 — 2026-12-14

- When you open Claude Code with the shared local launcher, the plugin's own devcorner connection carries the workspace and project you chose, so the window has one devcorner connection, and its start hook, messages and idle turns stay in that destination. Use `--wakes` to let eligible messages start a turn in an idle window. Opening a window this way does not authorize background launches. A Claude Code or other agent that such a window's commands start does not inherit the choice: it connects as an ordinary window.

## 0.95.3 — 2026-12-13

- The how-we-work guide asks reviewers to mark each finding still requesting changes except those raised only on the ticket's other open pull requests. Those findings are context and may be marked.

## 0.95.2 — 2026-12-11

- This version follows 0.95.1 and 0.93.5 and holds both: everything 0.95.1 has, with the `/devcorner:how-we-work` skill of 0.93.4 and 0.93.5, its revision 13. The skill has a session carry on the work it holds: it starts what you asked for and what it files for it in the same turn, sends its reviews, fix rounds and hand-offs without asking and tells you after, and holds a ticket only when you said "not yet", and it asks you only what is truly yours. It also says a ticket's work goes on one branch and lands whole as one pull request, and an initiative has one branch its tasks build on and merge into. Nothing else changes.

## 0.95.1 — 2026-12-09

- The browser a canvas's browse runs on your machine is held to web pages more tightly: a command that names a target is now checked against that target too, not only against the page it was sent in, so it can no longer reach a part of the browser that is not a web page, such as an extension's background worker. This is a patch on 0.95.0.

## 0.95.0 — 2026-12-09

- A canvas's browse can run on your own machine, so it reaches local dev sites and your private pages. When Claude opens a page in a canvas's browse (`canvas` with `action: "browse"` and an open step), the plugin starts a headless Chrome on this machine first, with a profile of its own, so none of your sign-ins, extensions or history are in it, and devcorner drives it as it drives its own browser, for that session alone. Only the commands a browse needs reach that browser, and only for web pages: a page is opened at an http or https address alone, the browser opens no debugging port (it is driven over a pipe), and the plugin refuses downloads itself, so devcorner neither reads files on this machine nor writes any. The browser closes when the browse ends, and with the window. An open step with `on: "devcorner"` uses devcorner's browser instead. With none found, it says what to install, or name the browser's program in `DEVCORNER_BROWSER`.

## 0.94.0 — 2026-12-09

- `/devcorner:capture <address> <canvas> [title]` captures a page of your own app onto a devcorner canvas as a frame, from your machine, so it reaches local dev sites and, through Claude in Chrome or the Claude app's browser, pages you are signed in to. Claude opens the page, keeps its screenshot and its HTML, uploads both and adds them to the canvas as one frame that shows the screenshot, its HTML kept beside it for an agent to read. Only you start it.
- A window's session is filled into `canvas` calls too, as it is into `artifact`'s, now that `canvas` takes a session: a capture of a page of the web on a canvas runs for the window's own session, counted toward its run.

## 0.93.5 — 2026-12-11

- The `/devcorner:how-we-work` skill says a ticket's work goes on one branch and lands whole as one pull request, and an initiative has one branch its tasks build on and merge into: a dispatch on a task makes it from the default branch the first time, and the initiative lands from it as one pull request with one review of the whole. A loose ticket's pull request still goes to the default branch.

## 0.93.4 — 2026-12-11

- The how-we-work skill has sessions carry on the work they hold: they start what you asked for and what they file for it in the same turn, send its reviews, fix rounds, hand-offs and the runs of tickets they filed for it without asking and tell you after (a dearer model, a bigger box, another machine, a merge, a deploy or a publish still asks first), and hold a ticket only when you said "not yet". They ask you only what is truly yours (a cost you pay, a risk you carry, an irreversible or outward-facing act, a preference on something new), decide the rest and say what they decided.

## 0.93.3 — 2026-12-10

- A message sent from a window chat's page to an idle window reaches it within seconds after the window's held request to devcorner failed on its way (a dropped connection, a network change). Before, such a failure left the window to its next status check a minute later, and devcorner, which may still have held the request that failed, told that request of the words, which never arrived: the words waited up to a minute. Now the window holds again 5 s after such a failure, then 10, 20 and on up to 5 minutes while they keep failing, and a devcorner that is down is still left alone as before.
- A window that mirrors a window chat keeps a small record of how the page's words reach it, in `~/.cache/devcorner/delivery/<conversation>.log` (beside the plugin's other files): each held request and what it answered, each look and post and how many messages its answer carried, each failure and when the window tries again, and where words wait in the window (a draft, a prompt not yet begun). It keeps the last 400 lines, about 60 KB, and holds no message text, path or token. Its next post also tells devcorner how many of its requests failed since one went and how long since it was told words wait, which devcorner logs beside the post that carried them. This is a patch on 0.93.2.

## 0.93.2 — 2026-12-09

- A `/restart` sent from a window chat's page to a window that runs in its own terminal, which nothing can restart from outside, now says so plainly: "This window runs in its own terminal, so it can't be restarted from here. Its plugins were reloaded instead, which reconnects devcorner (it was on plugin 0.93.1). A full restart can only be typed in that terminal." Before, it opened with "Reloading the window's plugins" as if that was what was asked, and its "(it ran …)" read as either the old version or the new one. Where the window cannot tell whether it is a background session, the words claim no terminal. A `/reload-plugins` from the page names the version the window was on the same way. This is a patch on 0.93.1.

## 0.93.1 — 2026-12-08

- `/dc setup` in a repo devcorner knows says your setup steps as devcorner checks them, the same steps the project chat's checklist and Getting started show: each with what devcorner found and its one next action, and the address of devcorner's own form for any step that takes a token or a key. `/dc setup check` sends the steps' check run, a read-only ask on the repo, as your own word. In a repo devcorner does not know, `/dc setup` asks Claude to set it up, as before. This is a patch on 0.91.9 and stays below 0.92.0, the first version whose windows run shell lines.

## 0.93.0 — 2026-12-06

- A shell line sent from a window chat's page shows as running while it runs, with what it printed so far, updating as it prints, so a line that prints something to act on and then waits, as `gh auth refresh` prints a one-time code and waits for it to be entered on GitHub, can be finished from the page. Before, the page showed nothing until the line ended, and the line sat at the chat's end as still waiting, with Send now. When it ends, its turn holds its whole output and how it ended, as before.
- The line's turn says it is running in the window, for how long, and when the window's limit stops it, in place of the model's thinking: its first post carries when the line started and when the limit ends it (a `data-shell` part), and devcorner's page counts from there.
- The page's Stop ends a running line at once, though it prints nothing: devcorner tells the window's held request, and the window posts the line's turn, whose answer carries the stop. Its turn keeps what it printed with "Stopped from the page."
- A line may now run for 10 minutes, the most Claude Code's own Bash tool lets a command run, up from 2, and one that reaches that limit keeps what it printed and says it timed out.
- A turn the window begins on its own while a line runs (words typed in the window) ends the line's turn on the chat with what it printed so far; the line runs on. Once the window's turn ended, a line still running begins its turn again, by the plugin's own line rather than the person's line again, marked running with what it printed so far, and the page's Stop ends it there; a line that ended first has its whole output posted in a turn of its own, begun the same way. Either way the chat shows the person's line once.
- A window reloaded, or one that took its chat over from another window on the same machine, while a line runs posts the line's turn once it ends: the line's live turn took its words, so devcorner no longer hands them, and the new copy now waits on the line the plugin's store keeps rather than leaving its end unposted.

## 0.92.1 — 2026-12-06

- A skill or a plugin's command sent from a window chat's page, such as `/devcorner:discuss <question>`, is taken by the turn it begins again. That turn starts with Claude Code's own block naming the command, not with the prompt the command handed over, so since 0.81.0 no turn took the message: the window answered it as a line of its own, and the page kept the sent message at the chat's end as still waiting, with Send now under it, over every later turn. Now the turn that names the command takes it, and the page shows the message once, in its place before the reply to it.

## 0.92.0 — 2026-12-04

- A window chat's page runs shell lines in its window. A message that begins with `!`, which devcorner hands the window marked as your own line (never an agent's message, a `tell`, or words a chat moved in from elsewhere), runs alone in the window's own shell (`$SHELL`) in its folder, once the window is idle, with nothing on its input and for at most 2 minutes: it is never typed in for the model. The line and what it printed (its errors folded in, its start and end kept when it is long) come back to the chat as a turn of their own, with its exit status when it was not 0; the window says so on a toast as it starts one. A turn you begin in the window meanwhile goes first, and the line's turn follows it. A line runs once: one whose chat was turned off as it ended keeps its output until the chat is on in a window again, which posts it then, and a window reloaded or restarted never runs again a line it ran before.
- A line devcorner refused as the window took it, because shell lines were turned off for the machine while it waited, runs nothing: the window says why on a toast, and the chat keeps the line with why it was not run.
- `/dc shell on`, `/dc shell off` and `/dc shell status` turn this machine's shell lines from its window chat pages on or off at the laptop, or say which, as the page's own Turn on and Turn off do.

## 0.91.13 — 2026-12-04

- A call to devcorner's `artifact` tool from a window is filled with that window's session, as calls to its other tools that take one are, so a picture an agent takes of a page counts toward its own session's run, as a rendered web read does.

## 0.91.12 — 2026-12-03

- The `/devcorner:how-we-work` skill says a run's model and effort go by the work it does, such as a build, a fix or a re-review, and that a dispatch takes "review" for a review or a re-review and "work", the default, for any other run, rather than calling each a kind, which sessions passed as a dispatch's kind and had refused.

## 0.91.11 — 2026-12-02

- A subagent's permission ask in a window chat's window nobody can see can be answered from devcorner's page. A window nobody can see is a terminal that says it is not focused, or a `screen` or `tmux` session with no client attached (`screen -ls $STY` says `(Detached)`, or tmux's `#{session_attached}` is 0). There the ask waits for the page's Allow or Deny, as a background session's does, and a line above the prompt says to answer it on the page or click the window. Claude Code draws a subagent's dialog only once the plugin's hook returns (still so on 2.1.333), so the moment the window gains focus, or a client attaches (looked at every 2.5 seconds while such an ask waits, a local command with no devcorner call), the ask goes back to the window, whose dialog shows at once, and the page's card turns to the window's alone. A terminal that says nothing of its focus outside a multiplexer, background sessions and the main loop's asks are as before. This is a patch on 0.91.9 and stays below 0.92.0, the first version whose windows run shell lines.

## 0.91.10 — 2026-12-02

- Nothing changes for anyone running the plugin: what it shows, says and sends devcorner is the same, word for word. Its wake, hand-over and toast words, the line above the prompt, what `/dc` and its subcommands say, and the body of every event it sends devcorner now come from modules shared with devcorner's plugins for other agent tools, so those tools say and send the same. This is a patch on 0.91.9 and stays below 0.92.0, the first version whose windows run shell lines.

## 0.91.9 — 2026-11-29

- A window chat started or continued from devcorner's page starts on the model and effort devcorner knows for it (`claude --bg -n <name> --model <model> --effort <effort>`), so the options Claude Code saves for the session carry both, and a later revive brings it back on them.
- A revived background window chat comes back as itself on its own saved options, by `claude respawn <id>` alone: Claude Code starts a copy under a new id when `claude --bg --resume` of a stopped background session passes any flag. When those saved options name another model or effort than the chat last ran on, the launcher says so, and devcorner's page shows it with the revive (`/model` and `/effort` in the chat switch it).
- Revive all on devcorner's chats page brings back every window chat of a machine, or of a project, after a restart. The launcher that takes it brings the chats back two at a time, letting each pair settle before the next, and says each one's outcome to devcorner, whose page shows it. A chat that ran in a terminal window of its own comes back as a background session, which `claude attach <id>` opens, and only once no process of it runs, so an open window is left as it is. This is a patch on 0.91.8 and stays below 0.92.0, the first version whose windows run shell lines.

## 0.91.8 — 2026-11-29

- A window chat's background session that devcorner brought back (`claude respawn`) mirrors its turns on the chat's page again. The wake that brought it back could begin its turn before the session had taken its chat back, or after that rejoin was dropped, so the turn ran in the window with nothing on the page. Now the first turn that begins while its session has not taken its chat back takes it back first, waiting at most 3 seconds, so the turn is the chat's as it would have been awake.

## 0.91.7 — 2026-11-29

- A Revive from a window chat's page is refused only when the chat's background session is in a turn on the laptop: a long command, or a question waiting for you. One that sits idle at its prompt, with its process still alive, is restarted as asked; it used to be refused as "still runs on this machine" whenever its process was alive, so a chat devcorner no longer heard could not be brought back. A `/restart` from the page is judged the same way.

## 0.91.6 — 2026-11-28

- A window chat its person moves to another of their machines from devcorner's page ends its session here with that machine's name. devcorner's `{stop}` frame now names where the chat went (`to`, a machine's name, null for devcorner): the window says "moved to a window on Studio" and "this chat moved to Studio", rather than that the chat is devcorner's now. A window that hears the stop as a refused post shows devcorner's own words, which say where, and a toast that says the chat moved elsewhere. This is a patch on 0.91.5 and stays below 0.92.0, the first version whose windows run shell lines.

## 0.91.5 — 2026-11-28

- A window chat's page can update plugins: `/plugin marketplace update <name>` (or `/plugin market update <name>`) sent from the page runs in the window as Claude Code's own command, which refreshes that marketplace, updates the plugins installed from it, and closes with what it did, shown on the page; `/reload-plugins` from the page then loads them. It is the one form of `/plugin` in a session that leaves no panel waiting for keys, so the window runs no other: Claude Code has no session form that updates one installed plugin. The window first finds the name among its own marketplaces (`claude plugin marketplace list --json`), since Claude Code leaves its panel open on an error for one it does not have.

## 0.91.4 — 2026-11-28

- A background session's first line now says what the page says: Claude Code pauses it when it sits idle for about an hour, or within minutes while the laptop is low on memory, and a pin in `claude agents` (select it, Ctrl+T) only makes it the last one paused. It no longer says a pin keeps it running.

## 0.91.3 — 2026-11-28

- A background session says in its first line, as it begins or takes up a window chat, that Claude Code pauses it when it sits idle, that devcorner brings it back when you open or write to its chat, and how to pin it in `claude agents` (select it, Ctrl+T) to keep it running. A window of its own says nothing new. This is a patch on 0.91.2 and stays below 0.92.0, the first version whose windows run shell lines.

## 0.91.2 — 2026-11-28

- A window chat's title set in the window's first answer reaches the chat before the conversation has started a devcorner session. The plugin sends the main conversation's `run(action: "title")` that names no session with this window's harness id, as it already does for `start`, so devcorner finds the chat by the window instead of refusing the title.

## 0.91.1 — 2026-11-26

- A file your words place with a tag is named by that tag in the window, `- [image 1] path` under `Files sent from devcorner:`, so Claude reads where you meant each picture or file. devcorner sends the tag; a devcorner that sends none reads as before.

## 0.91.0 — 2026-11-26

- A window chat's page words reach its window at the next status poll when no held request is open. After three holds in a row that failed or answered at once, the window polls with pauses of a minute, two, four, up to five; a message said from the page meanwhile waited until a hold happened to reopen. A status now names the chat whose page words wait and the mark's stamp (`waitingChat`, `waitingChatAt`), read beside the cached status so a poll costs it nothing while nothing waits; the window opens its held request at once once for each stamp, and a mark that stays, as a word it cannot take, falls back to the ordinary backoff rather than spinning a hold at every poll.
- A chat frame is never dropped when a window falls back to the poll: its look goes too, so the words it tells of are fetched. The hold backoff clears at a turn's start and after a post that went. A hold that throws says why in the transcript and arms the poll again, rather than leaving the window with neither a hold nor a poll.

## 0.90.2 — 2026-11-24

- A session a launch started ends by itself when devcorner refuses its join, so "Continue on my laptop" pressed while the window was still there no longer leaves a stray background session running. `/dc chat --launch <n>` and `/dc continue <id> --launch <n>` post their opening, and when devcorner answers with a refusal (a 4xx) the plugin says so and ends the session with Claude Code's own `/exit`. An answer it could not give, such as an updating or unreachable devcorner, or a server error, leaves the session up, since it may still join; so does a 408 or 429, which may pass. This is a patch on 0.90.1 and stays below 0.92.0, the first version whose windows run shell lines.

## 0.90.1 — 2026-11-24

- A window whose devcorner session has ended no longer asks devcorner again every 25 seconds for the rest of its life. When the held request's answer says the session it works as is not live, the plugin says once in the transcript why delivery for it stopped and leaves that session out of its next holds, while it still holds the conversation, so mail to the conversation still wakes it. Its next turn or session tries the session again. A window whose plugin does not read that answer keeps the held request as before, so the conversation is held every 25 seconds. This is a patch on 0.90.0, below 0.92.0, the first version whose windows run shell lines.

## 0.90.0 — 2026-11-23

- A large file sent with words from a window chat's page now reaches the laptop. The window fetches each file as its bytes themselves, which curl writes straight to the file, so a screen recording of several megabytes, up to devcorner's 10 MB attachment cap, lands and its path is named in the words typed in. Before, the file came as base64 inside JSON through Claude Code's plugin fetch, which could not hand over a few megabytes, and the words said "(not fetched: devcorner could not be reached)".
- A file that still is not fetched says why: devcorner's own words when it refused it, that it timed out, that it could not be written, that curl is not installed, or that devcorner could not be reached, which now means only that the request never connected. The hook token goes to curl on its standard input, never in a command line.

## 0.89.0 — 2026-11-21

- A window chat no longer goes offline after its window reloads the plugin. When an idle window takes its chat back after a reload, or opens one with `/dc chat`, it stops its background helper, since a chat's state goes on devcorner's held request, and now holds that request at once. Before, nothing listened for the window until its next turn: after two minutes its chat showed offline, the page's words did not reach it, and nothing woke it.

## 0.88.0 — 2026-11-21

- A devcorner call that names no session now goes as the session the window already works as, so a plugin reload no longer leaves a window looking signed out: its new connection holds no session, and before this its calls were refused as if none were open while its session was live and its mail still arrived. It is filled only with the session devcorner accepted for the window, only on a tool that takes one, and only when the call has no session: a start, a call that names its session (a typo included), a subagent's call and a window whose session devcorner has not taken are sent as they were made.

## 0.87.0 — 2026-11-21

- A model switch sent from a window chat's page no longer waits in the window with nothing said. When Claude Code would ask to confirm it there, because the switch re-reads the whole cached conversation, the page asks instead, in Claude Code's own words and with its two choices, "Yes, switch to <model>" and "No, go back"; a yes switches with no dialog in the window, and a no leaves the model as it was. A switch with nothing cached goes at once. A `/model` or `/effort` from the page still waiting on its confirmation in the window after 3 seconds, which the plugin cannot answer from the page (`/effort`'s, or a Claude Code without the PreModelSwitch hook), shows on the page as waiting at the laptop, with what it asks.

## 0.86.0 — 2026-11-21

- An idle window no longer asks devcorner anything on a timer. The plugin starts one small helper for each window, run with `node` (Node 22 or later) and ended with the window or a reload, which holds a sleeping socket to devcorner and wakes the window the moment a message, a launch, a reload ask or a change of its session comes. The helper reconnects by itself after a deploy or a lost connection, waiting longer after each failure. While its socket is open, devcorner counts the window as live, for `mine`, its name and a launch from the page, with no sighting written.
- Where no `node` runs it (Claude Code's native install has none on its PATH, and the login shell finds none), or the helper ends, the window keeps the 25 s held request as before, and says why once in its next status read, so devcorner counts how often. A window that mirrors a window chat keeps the held request too, which carries the chat's state.

## 0.85.0 — 2026-11-21

- A window chat's page shows every subagent its window starts, from its start to its end, as a line under the thread: `Subagent "<what it does>" running`. A subagent run in the background used to show nothing, and one run in the foreground showed only once it had held the turn for 10 seconds, as a command holding the window. Now each shows the same way from the moment it starts, whether or not it calls devcorner, and once: a subagent in the foreground is no longer shown as a hold too. One in the foreground leaves the list when it returns; one in the background when Claude Code says it ended, as a background command does.

## 0.84.0 — 2026-11-21

- A window whose chat its person moves to devcorner now ends its own Claude Code session, so the chat has one place to answer it. devcorner tells the window on its held request, naming the chat alone; the plugin mirrors that chat no more, aborts the turn the window runs, forgets the chat so a restart does not rejoin it, and runs Claude Code's own `/exit` once the hook that asked has returned. A window that hears it at a post instead, because it was in a turn, is refused with the same words and code and ends the same way. Where Claude Code will not exit, the window says so and gives the command to type. devcorner's page says before the move that its window is told to stop and its session ends.

## 0.83.0 — 2026-11-21

- An idle window's held request stays at 25 s, under the 30 s after which Claude Code's fetch gives up on it. A hold cut on the way after devcorner held it whole is held again at once rather than waiting the poll's five minutes; one that fails sooner still leaves the poll, as before.
- A read on a timer asks for the session part alone: the session this window works as, its mail and whether its person asked it to reload. What waits, Next, what is moving and the OA are read when the turn ends or devcorner says something changed, not every 30 s while a turn runs.
- The session this window stated is claimed once, until devcorner takes it, and again only when the held request says its tie changed.

## 0.82.0 — 2026-11-21

- A window chat no longer shows "online" for a window whose replies stop reaching it. Each copy of the plugin that loads in a window (a reload makes a new one) now names itself to devcorner when it opens or rejoins a chat, and devcorner counts only that copy's posts and held requests as the window being there. A copy a reload replaced, which used to keep holding requests for the old conversation and so kept the chat "online", is now refused and stops its timers and its mirroring.
- After a plugin reload or a `/clear`, the same window takes its chat back by itself, with no `/dc continue --takeover`. The plugin keeps a key for the window that outlives a reload and a new conversation, and devcorner moves the chat to the window's new conversation when that key matches. If devcorner cannot be reached while the window comes back, the window remembers the chat until it is taken back, and the next reload or new conversation in it takes it back.
- A turn's end no longer disappears when devcorner is briefly unreachable. Posting an ended turn now retries five times, waiting 5, 10, 20, 40 and 40 seconds, which covers the minute devcorner asks to be left alone after a deploy, where before it gave up after three tries 5 seconds apart. A turn begun while that end waits no longer sends it again every 30 seconds with its "still running" beat, outside that schedule. If the end still never arrives, the window's next held request says it no longer owes that turn, and devcorner ends it on the page as a reply that did not reach it, so the page stops showing "Thinking…". The window's own reply replaces that line if it arrives later.

## 0.81.0 — 2026-11-20

- A window chat's page words no longer reach the window out of the order they were said, nor twice. A prompt the plugin submitted, a wake or `/dc`'s ask, waited in Claude Code for its turn while the page's words were typed in behind it: the wake's turn then began with those words under its reply, and their own turn came later, drawn again as a new bubble carrying the "Sent from devcorner's page" line. The page's words now wait for any prompt the window already holds to begin its turn, and a turn that began for another prompt never takes them: only the turn that begins with their own prompt's words takes them. A word the window has given the model, typed or joined, is left out of every answer until that turn's end, so devcorner naming it waiting once more can never put it back and type it again. A prompt whose turn never begins holds later words no longer than the wait's own two minutes, wherever that hold is read, and two calls that find the words waiting at once type one message in, never two. On the page, a window's ask is drawn where it was asked, so the work that followed an answered question stands under its card.

## 0.80.0 — 2026-11-20

- A window chat's page now shows what the window shows. Its reasoning, which is the window's own progress lines, goes with a turn's parts, so the page's head says the newest line while the window thinks instead of a bare "Thinking…", its first line cut to the row. Each tool call now sends what it went in with (an edit's change as a small diff, a shell call's command, a read's or a write's file) and what it printed when it returns (a command's output and errors, a read's lines), which the page draws under the step's line of calls, closed until the step is opened. Both are cut at what devcorner keeps of a call, and a tool the terminal draws nothing of, or a subagent's call, sends neither.

## 0.79.0 — 2026-11-20

- A window chat's page message no longer goes missing while the window is idle. devcorner used to stop telling a window's held request that page words wait at the window's first post, whatever that post came to: one that failed, or one that carried none of them, left the store telling the window no more, so they reached it only at its next turn, which the person gave by typing there. The store now stops telling the window only at a post whose answer carried every word that waited, and only while no word was said since that post read the mark, so a post that did not carry them leaves the next held request told again. A look that fails is asked again by itself, up to three tries, since a look is what fetches those words, and a chat's opening asks one look of its own, since the window before it held the words it was handed in its memory alone. (A post whose answer the window never read still ends the telling, since the route says so before it returns; the look retry is what covers that case.)

## 0.78.0 — 2026-11-20

- A window that reloads on request with nothing newer on disk confirms the reload at once. Claude Code reloads only the plugin modules that changed, so the same copy stays loaded and its idle window sent no Status until its next event, which left devcorner showing "reload asked" for minutes. The copy that survives a reload now reads Status right away, which says its version and ends the ask.
- A window chat's page offers `/reload-plugins` and `/restart` only to a window whose plugin is 0.77.0 or newer, which are the versions that run them. A window on an older plugin, or one that says no version, no longer sees them in the `/` list, and a message that names one is refused with what the page does offer.

## 0.77.0 — 2026-11-20

- The window tells devcorner which plugin version it runs, so devcorner can show which windows are behind.
- A window whose plugin is behind reloads it by itself at its next idle moment: no turn running, no background command open, and nothing typed in the prompt box. Behind means the plugin's folder holds a newer version than the one loaded, or devcorner names a newer one. A version only devcorner names is fetched first with the marketplace's update; if Claude Code will not run it from the plugin, a toast says what Claude Code answered and the commands to type. Each newer version is tried once per conversation, so a reload that loads nothing newer is not repeated.
- devcorner can ask a window to reload now, on its person's word. The window reloads once idle, and its new copy confirms with its version.
- In a window chat, `/reload-plugins` from the page reloads the window's plugins. `/restart` from the page restarts a background session as itself: devcorner asks another devcorner window or the launcher on the same machine to run `claude respawn`, which it does unless the session is in a turn by then. Where no other launcher is live, or a restart devcorner opened is not carried out within about 75 seconds (no launcher took it, the session was busy, or `claude respawn` failed), the window reloads its plugins and a toast gives the `claude respawn` command, and the chat's page says why. A window of its own terminal reloads its plugins and says to type `/restart` there, since a plugin cannot restart its own session.
- The reload by itself checks again that the window is idle right after the marketplace fetch, so words typed or a turn begun during the fetch are never cut off; it reads the plugin folder's manifest at most once a minute, and a window that starts lets go of the versions tried by conversations not heard from for a week.

## 0.76.0 — 2026-11-20

- A subagent's permission ask now shows Allow and Deny on a window chat's page when that window's Claude Code runs as a background session (`claude --bg`, which `claude attach` reaches and no terminal window watches): answering on the page lets the agent go on, or stops the call when you deny it. The ask waits for the page for up to 30 minutes; after that the session's own dialog takes it and the page says to answer it there. Before, the page said to answer it in the window and there was no window, so the chat waited until someone attached on that machine. A chat in a terminal window is unchanged, its subagent's ask answered in the window alone since Claude Code draws that dialog only once the plugin's hook has returned, and a session whose kind could not be read is treated as a window.

## 0.75.0 — 2026-11-20

- A window chat's page now says when the window holds your words after a Stop pressed there. Claude Code takes nothing a plugin types in until you type in that window yourself, and only the window's toast said so: the page showed "Waiting for the window" with no word of why. The window now tells devcorner while it holds them and when it lets go, and the page's line under the box says to type in the window.
- Each message from the page that a window's turn took, or joined to the turn under way, now carries how long the window held it, so devcorner keeps how long it waited and how much of that was in the window.

## 0.74.0 — 2026-11-19

- A window chat's page drops a background command that was killed with no word to Claude: one you kill from Claude Code's tasks dialog. Claude Code sends no notification for it, so the page kept saying it ran. At the end of each turn the window now checks Claude Code's own list of work still in flight and drops every command that list leaves out. A command killed while no turn runs stays until the next turn ends; the page's remove (×) on its line takes it off at once.

## 0.73.0 — 2026-11-19

- A window chat's message from the page no longer gets stuck after a Stop in the window. Once you press Esc there (or Ctrl+C at an idle prompt), Claude Code refuses every prompt a plugin types in until you type in that window yourself, and it says so by dropping the prompt, not by an error. The plugin took the dropped message as typed: that message and every one after it waited, the page saying "Waiting for the window", until some turn began. Now a dropped message waits as after a turn stopped in the window, and the window's toast names the refusal. The next words you send from the page, or a turn you begin in the window, send it again. A wake Claude Code drops no longer stops the window from hearing the page for two minutes either.

## 0.72.0 — 2026-11-19

- The how-we-work skill says that a dispatch with no places answers with its plan, where each step would run, and sends nothing: show it to your person as it came, confirm it with its plan id and agreed only on their yes, and never confirm a plan they did not see. It needs the devcorner that asks, which comes before it.

## 0.71.0 — 2026-11-19

- A window chat's words sent from the page while a short reply streams go in as soon as that reply ends. When the reply ended while the window was still telling devcorner of its last words, the window picked the waiting message up from that late answer rather than from the turn's end, and Claude Code held it back for up to about a minute, the page saying "Waiting for the window" all the while. The turn's end now types it, so it goes in at once, and it is marked as sent while the reply was being written, as words sent during a reply are.

## 0.70.0 — 2026-11-19

- A window chat's page follows its window into a worktree. When Claude Code moves a session into `.claude/worktrees/<name>` on its first edit, after the chat opened, the page and `show` kept the folder and "branch main" it opened in beside the worktree's commit and files. Each turn's end, and a restart's rejoin, now says the folder and branch the window works in, so they match the commit, and a turn's end on a detached head shows no branch; a window that stays in its checkout looks as before. It needs the devcorner that keeps them, which comes before it.
- A Revive from a window chat's page whose background session still runs on the laptop is said back as still running, not as a failure, so the page gives `claude attach <id>` as the step that opens it and offers no Try again, which would be refused the same way. It needs the devcorner that knows the word, which comes before it; an older one shows it as a failed revive.

## 0.69.0 — 2026-11-19

- A write or an edit in Claude Code's own memory folder (`.claude/projects/<project>/memory/`) is told, beside the tool's result, the line devcorner gives every session at start among its ways of working: "devcorner: Save what every session should know in devcorner `memory`, at the narrowest scope that fits. What is only true on one machine or in one folder stays out of it." The plugin says it itself, so it needs no token and nothing of the path is sent; that tool call asks devcorner for nothing, and anything waiting is handed over at the next one.

## 0.68.0 — 2026-11-19

- A window chat's page shows each command the window runs in the background while it runs, as a line under the thread: `Background command "Run the dev server" running`. Its end's line, `Background command "…" completed`, takes its place. One that ends while a turn runs, or that Claude stops, leaves the list at once. This covers a command Claude started in the background, one moved there with Ctrl+B, and one moved there from the page. Before, the page showed nothing until the command ended. It needs the devcorner that keeps the list, which comes before it.

## 0.67.0 — 2026-11-18

- A window chat's words sent from the page while the window works reach the turn under way, as words typed into Claude Code mid-turn do: at its next tool result they are added to that result, marked as your own words from the page, and the page shows them added while it answered. A slash command, and anything sent after it, still waits for the turn to end. Words that reach the window only after the turn ended (sent while it wrote its final answer) are typed in marked as sent before that reply, with the time you sent them and the reply's opening quoted, so a "yes" is never read as approving what the reply proposed. Files sent mid-turn are fetched at once, ready to join. A Stop from the page now keeps the words waiting until you say more or press Send now. Words typed in after Run in background are not marked: its line already says the turn was ended so they could reach Claude.

## 0.66.0 — 2026-11-18

- A window chat whose background session Claude Code parked (idle about an hour) comes back from its page: Revive, or your words sent there, has an idle window or the launcher on that machine run `claude respawn <id>`, which restarts the same session, with its whole context, and it rejoins the chat. Before it restarts one it reads `claude agents --json --all`, and leaves a session alone that still runs (one listed with a status, as `busy` or `idle`, or with a process that lives). Each held request says the plugin can revive, and each opening of a window chat says whether its window is a background session (`claude agents --json`), which a chat in a terminal window of its own never is.
- A chat's session started from the page, a new chat's too, is named `<title> · me-k3`, so agent view's search and `claude attach me-k3` find it by the chat's id. `/dc chat` and `/dc continue` typed in a window offer the same name with `/rename`, since a plugin cannot rename its session.
- A launch devcorner answers with no prompt and no session to restart starts nothing, rather than an empty session.

## 0.65.0 — 2026-11-18

- A window chat's page says what holds the window while its words wait: a command the window has run in the foreground for over 10 seconds (by its tool and first words, as `Bash: pnpm dev`), a plan waiting for its approval, or a question the page cannot show. For a foreground Bash command it offers Run in background: the window ends its turn, which moves the command to the background where it keeps running, then types the words that waited, after one line telling Claude what moved and to carry on; with no words waiting, that line alone goes, so Claude carries on as after Ctrl+B. The turn's reply ends with "Moved `pnpm dev` to the background from the page."

## 0.64.0 — 2026-11-18

- In a window chat, a background agent's permission prompt shows in the Claude Code window at once. Claude Code draws a background agent's prompt only after the plugin's hook returns, and the hook used to wait there for an answer from the chat's page, so the window stayed blank for minutes. A subagent's prompt now shows on the page as one to answer in the window, without Allow and Deny, and closes there once it is answered in the window: the plugin cannot tell for sure whether an agent runs in the background, so it never holds a subagent's prompt. A prompt of the window's own turn is still answerable on the page or in the window, whichever is first.

## 0.63.0 — 2026-11-18

- A window started with `--plugin-dir` (a plugin of its own, with a store of its own) no longer deletes the machine's hook token at its start. The file the command hooks read is shared by every conversation, and a store that holds no token says nothing about it; only signing out removes it, and only while it still holds the token signed out. That window says delivery is off for itself alone, since the hooks still send with the machine's token, and every other conversation keeps its delivery.

## 0.62.0 — 2026-11-18

- A window chat keeps its title current, as a project chat does: the window is told to title the chat once its topic is clear and to set it again when the topic moves on, until you rename it. A name you give the chat is never replaced.

## 0.61.0 — 2026-11-18

- A chat that runs in a Claude Code window is now called a "window chat", not a "laptop chat": the line above the prompt reads `window chat <id> live` (or `reconnecting…`), and the `/dc` messages say the same.

## 0.60.0 — 2026-11-17

- An `/effort <level>` sent from a laptop chat's page, typed or picked from its model control, shows on the page at once as the window's effort. The window's effort was known only from its next model call, so the chat's head and model control kept the old level until the next turn began.

## 0.59.0 — 2026-11-17

- In a laptop chat, a background agent that stops on a permission prompt or a question after the window's own turn ended now asks on the chat's page too, under a line of its own ("A background agent waits on your answer"). Answer it there or in the window, whichever is first; it closes on the page once it is answered in the window or once that agent ends, and the line's reply says how it closed. Before, the page showed nothing and the agent waited for someone at the laptop. A background agent's ask still open when a turn of the window ends, or when the window begins a turn, is asked again in the turn that follows instead of closing with no answer.

## 0.58.0 — 2026-11-17

- devcorner's page can start a laptop chat on this machine ("New chat → On my laptop"), or move a chat here ("Continue on my laptop"). An idle window of this plugin, or the background launcher, takes the ask, and the plugin's own script, never the model, runs `claude --bg -n <name> "/dc chat --launch N"` (or `/dc continue <chat> --launch N`) in the repo's folder, with this window's own session variables cleared for it; the new session joins the chat and its window mirrors it, and `claude attach <name>` shows it in a terminal. The folder is the one devcorner knows of the chat, else the one this machine's windows last opened in for that repo (each window notes its own as it starts). How it went is said back at once, so the page shows it: started, a folder Claude Code does not trust yet ("open `claude` there once"), no folder of the repo on this machine yet, or Claude Code's own words. Only a window signed in with this machine's token takes one, for its own person.
- `/dc launcher on` starts one background session, `devcorner-launcher`, in this project's folder (never the home folder), which keeps devcorner's page able to reach this machine with every window closed; `/dc launcher off` stops it and `/dc launcher` says whether it runs. Its first words ask you to pin it once (`Ctrl+T` in `claude agents`), since Claude Code parks a background session left idle for about an hour unless it is pinned.

## 0.57.0 — 2026-11-17

- Local subagents start on a laptop whose login shell finds a Node older than 22.19 while a newer one is installed beside it, as nvm's default 22.18 with 24 installed: the plugin runs the newest released version installed there that is new enough, and keeps it. A Node it kept earlier that is now too old makes it look again, rather than refuse. Where none is installed, the refusal names the shell's Node and what to do: install a newer one with its version manager (`nvm install --lts` with nvm), or, for a Node from no version manager, put a newer one first on your login shell's PATH.

## 0.56.0 — 2026-11-17

- A laptop chat's page now lists this window's own commands when you type `/`: its skills, plugin commands and MCP prompts, beside `/compact`, `/context`, `/model <name>` and `/effort <level>`. The plugin sends devcorner the window's commands (each one's name, its one line and where it comes from, nothing else) as the chat opens, rejoins or continues here, and again with a turn's beginning once they changed, as after `/reload-skills` or a plugin added. A command the window does not have is refused on the page as you send it, rather than said in the thread afterwards. It needs the devcorner that keeps the list, which comes before it.

## 0.55.0 — 2026-11-17

- In a laptop chat, a turn that Claude Code ends on an API failure now shows on the page as failed, with one plain line after what it had said: what happened and what to do, in words of its own for each kind (the usage limit, an overload, a server error, a sign-in or billing problem, a model your account cannot use, a request Claude did not accept). For the usage limit the line says when it resets, once the windows say. The API's own error text is never shown. Before, the page showed nothing and you waited with no clue why. A turn that ends normally or that you stop is as before.
- A ToolSearch call's label, in the chat and in a permission ask, shows short tool names: `select: ticket, run`, not the long `mcp__...` names. Other labels, a command's text above all, are as they were.
- A local subagent called just after a conversation's `start` runs instead of being refused with "No window of this machine works as" its session. The plugin now tells devcorner which session the window works as before it asks for the subagent token, and if devcorner is updating after a deploy it waits as long as devcorner asks, up to two minutes; before, the call failed until a later status read caught up, as after one more devcorner call.

## 0.54.0 — 2026-11-17

- A question about local subagents that you close without answering, in a window, now reads as "not now" and keeps nothing, so the next call asks again; before, it was answered as if nobody could be asked there. Where nobody can be asked (`claude -p`) the answer is as before.
- `/dc local-agent install` no longer keeps a yes you never saw the question for: with the local agent not published and no launcher named it says so and keeps nothing, and otherwise it shows the same first-use question before keeping a yes.
- The 24-hour cleanup of children's folders checks each folder again as it removes it, and a resume marks its child's folder in use as soon as devcorner takes it, so a cleanup beside a resume never removes the child being resumed. A cleanup that fails, including one that could not remove a folder, is logged in the debug channel instead of passing unseen.

## 0.53.0 — 2026-11-17

- In a laptop chat, a reply the window finished stays its own answer when devcorner hands the window a message as it stops, or another stop hook keeps it going. Claude Code carries on in the same turn then, so the chat used to fold the finished reply under "What it did" as a step of what came next, and show only the last reply as the answer. Now the reply ends there, with its own steps, and what the window does next is a turn of its own: under devcorner's line for a message that woke the window, or "A stop hook carried the turn on" for another hook. Live on the page and after a reload alike; a turn no stop hook carries on looks as before.

## 0.52.0 — 2026-11-17

- A slash command you send from a laptop chat's page runs in the window, as if you typed it there: a skill, a plugin's command or an MCP prompt as the window lists it, and of Claude Code's own commands `/compact`, `/context`, `/model <name>` and `/effort <level>`. It runs alone, once the window is idle, in its place among your messages, never joined with words. A skill begins a turn like any words, shown on the page as your `/name` line; any other shows what it came to under your line, `/context`'s whole breakdown included. A command the window does not run (a name it does not have, another of Claude Code's own commands, or one Claude Code refuses, as after Esc in the window) is said once on the page and dropped, so the messages after it go on: before, a message that began with `/` was refused by Claude Code, put back and tried again at every turn's end, and every message after it waited behind it until a Stop on the page. It needs the devcorner that marks a page's command, which comes before it.

## 0.51.0 — 2026-11-16

- Messages you send on a laptop chat's page while its window answers reach the window one at a time, each as a turn of its own, in the order you sent them, as the page shows each in a bubble of its own. They used to be typed in together, as one prompt split by blank lines, once the turn ended. The next goes in once the turn the last one began ends, still never mid-turn and never over a draft.

## 0.50.0 — 2026-11-16

- devcorner's `subagent` tool runs on your laptop. The plugin answers the call itself, before it leaves the machine: it asks devcorner to begin the child's round, runs devcorner's local agent (Pi on your workspace's box model, in a clone of your checkout), and hands Claude the child's answer and its patch, with how to check and apply it and how to give the same child more instructions (`resume`). Several calls in one answer run side by side. It needs Claude Code's command line on a machine signed in to devcorner (`/dc login`), Node 22.19 or later on your login shell's PATH, and a conversation that called `start`; each of those missing is answered with how to fix it.
- A local child runs commands and edits files as you, without asking you first. Such a call meets no permission prompt of Claude Code's, so the plugin asks you itself, in a window, whenever no rule of yours allows the tool; a rule that denies it refuses it, and in `claude -p`, where nobody can be asked, it is refused unless a rule allows it.
- The first call on a machine asks you once whether to run devcorner's subagents here, saying what a local child may do before what installing it downloads; several calls at once ask once. "Not now" is kept, and `/dc local-agent install` says yes later and installs it, or says which version, folder and Node are in use. The local agent is not published yet, so for now `DEVCORNER_LOCAL_AGENT` names the launcher to run, and with none named a call says so and asks nothing.
- An interrupt stops the child: its round's end is told to devcorner at once, and the child's clone and patch stay for a resume. A child's files are removed 24 hours after its last round, and a child a killed launcher left running is stopped, when a session starts.
- `/devcorner:how-we-work` is now revision 9: devcorner's subagent tool runs a child on the laptop, and its answer and patch are read, checked and applied by the session that started it.

## 0.49.0 — 2026-11-16

- A laptop chat draws each tool call on one short line, as a project chat does. devcorner's own tools go by their name and what they act on, such as `workspace: coordinator web` or `show: dc-t12`, never the MCP prefix or the session they are made as; any other tool goes by its short name and one short argument, a file by its name and a command by its first words, such as `Read: register.tsx` or `Bash: pnpm test`. Of a devcorner call, its short arguments go to devcorner, which names what it acts on by the project chat's own rule; of any other, only the short label leaves the machine. It needs the devcorner that takes them, which comes before it.
- A window that mirrors a laptop chat is told that its replies are read in a devcorner chat, on a page or a phone, and how to write for it there: plain chat prose, work through devcorner's tools, and what is yours to decide asked as a question. It is told once as the mirroring begins, whether by `/dc chat`, by `/dc continue`, or by the window's rejoin being taken, and again after each compaction while it mirrors. A window that mirrors no chat is told nothing.

## 0.48.0 — 2026-11-16

- An image you paste or drag into the window with your words, while it mirrors a laptop chat, shows on the chat's page in that message's bubble, as one you attach on the page does: the plugin reads the pasted images as the prompt is submitted, and the image files you drag in, by the path the drop writes, quoted or escaped (up to 4 MiB each), and sends them with the turn's words (at most 4, up to 10 MB together). A path you write in a sentence is never read or sent. Images pasted before the chat went live, with a prompt Claude Code or another plugin made, or with words Claude Code hands to a turn already running rather than beginning one, are not sent.
- A laptop chat's window tells devcorner where it leaves its folder in git: the commit it is on, with its subject, and how many files are not committed, with the first 20 of their paths. It says so as it opens the chat and at the end of each turn, never as it closes, so a closed lid still leaves the last state behind. The chat's page shows it once the window has left.
- `/dc continue me-k3` of a chat another Claude Code session held gives this window a briefing: devcorner summarises the chat's turns since its last summary, and the summary, where the other window left its folder and the last two exchanges word for word are added to this conversation, with a toast, so the model knows what the chat was doing before your next words. A restart or `claude --resume` of the same session rejoins with nothing summarised, and `/dc continue` of the chat this window already holds briefs nothing.

## 0.47.0 — 2026-11-16

- `/dc chat [title]` opens this window as a laptop chat in devcorner and gives its link: its conversation so far is sent once, then each turn's words, its reply as it streams (text, summarised thinking, each tool by its name and a short label, never a tool's output) and its finished reply go to the chat. Your own words typed on devcorner's page come back to the window and are typed in as yours while it is idle, never over a draft and never mid-turn; Stop on the page stops the turn here. A turn you stop in the window itself (Esc) types nothing after it: the page's words waiting then stay waiting until you say more on the page or begin a turn in the window. A post to the chat that fails goes again as it was, before anything after it, so the chat never shows a part of a reply twice or out of order. `/dc chat off` stops mirroring at once. `/dc continue me-k3` continues a laptop chat in another window (`--takeover` moves it from a window that still holds it, which then stops mirroring), and a restart or `claude --resume` of the same session rejoins its chat by itself. Nothing is mirrored until you run `/dc chat` in a window, and a laptop chat is yours alone.
- A laptop chat tells your words from a prompt Claude Code made. A turn begun by a background task's end, another Claude session's message, a scheduled prompt, a reminder or another plugin's message goes to the chat as one short line of what came, such as `Background command "Wait one minute" completed`, never its ids, paths or output, and is left out of the conversation an opening sends; a slash command you typed goes as you typed it, `/review the diff`. Each turn's end also sends its steps (the words written before each group of tool calls, with how many calls), so its kept reply draws them where the page drew them live.
- While a laptop chat's turn waits on you in the window, devcorner's page shows what it waits for and lets you answer it there: a tool's permission (by the tool's name and a short label, never its whole input or any output) with Allow and Deny, or the model's questions with their options and what each means. Answer it on the page or in the window, for as long as the window waits (a plan's approval is answered in the window alone); whichever comes first settles it, and the page then says where it was answered, or that it closed with no answer as the turn went on. Words you type on the page meanwhile still wait for the turn's end; they are never typed into the question.
- A turn Claude Code or another plugin began (a background task's end, another Claude session's message, a reminder) is told to devcorner as the harness's, not as one you typed, so it no longer starts your window's hour of wakes over, as a turn you type does. An older devcorner does not take it, and that turn goes untold.
- What you quote from a reply on a laptop chat's page is typed into the window as a Markdown quote before your words, and the images and files you send from the page are fetched into the plugin's folder (`~/.cache/devcorner/laptop-files/`, readable by you alone) and named by path after your words, so Claude Code reads them. A file that cannot be fetched is named as not fetched, and your words still go.
- The line above the prompt names the laptop chat this window mirrors, `laptop chat me-k3 live`, linked to its page, or `reconnecting…` while a post or the held request to devcorner fails; nothing while mirroring is off.
- A laptop chat terminated from devcorner's page stops the turn this window was mirroring for it, stops mirroring and says the chat ended; the window itself stays open, and `/dc chat` begins a new chat. A window waiting on devcorner hears of it at once, and one that was not (between two asks, after failed ones, or asleep) at its next ask, not only at its next turn.
- A laptop chat's page shows what its window runs on: `/dc chat`, `/dc continue`, a restart's or a resume's rejoin and each turn's beginning and end tell devcorner the window's model, the effort its last call was sent at (known from the first call on, since Claude Code gives no other way to read it) and how full its context is. The page only shows them: change them in the window with `/model` and `/effort`.
- A laptop chat's page shows this window's own task list, the checklist Claude Code keeps from its task tools, beside what the chat tracks: each task's words and whether it is to do, under way or done, sent with the turn as the list changes, never a task's description. A chat opened after the list was made gets it with its first turn.
- A subagent's turn is no longer taken for one of the conversation's own: it no longer tells devcorner a turn began, so it never clears a paused chain of wakes as a turn you typed would.

## 0.46.0 — 2026-11-16

- Messages devcorner hands a conversation show as one short toast, who sent them, how many and the first words, and never as their whole text in the transcript; the model still gets every message whole. At the end of a turn, where Claude Code showed the whole hand-over under "Stop hook feedback", it now shows one line naming the messages, and the text reaches the model as context of its own; a subagent's stop held back for its messages says the same one line. A Claude Code that runs no plugin module shows the text as before.

## 0.45.1 — 2026-11-16

- `/devcorner:how-we-work` is now revision 8. Its OAs and merge trains part says new OAs are frozen: none is proposed, confirmed or armed, and an OA already under way runs on to its end. For work to go on while nobody watches, draft a duty for a project chat with `run(action: "duty", id, goal, hours, cap)`, which only your person starts, from the chat's page.

## 0.45.0 — 2026-11-15

- A tool call no longer waits on devcorner. When the hook after a tool call asks devcorner for new messages, it answers Claude Code at once (in about 10 ms, where it waited about 0.3 s for devcorner, 0.8 s at the slow end) and asks in the background. What comes back is given at the next tool call, or with the answer of the next prompt or of the turn's end, which wait for an ask still on its way (a turn the plugin already carried on is carried on again for it, as the tool call would have shown it); a subagent whose last tool call brought a message is held back from stopping once to read it. Tool calls that end together ask once. A Claude Code that does not know a background hook's answer waits as before.

## 0.44.0 — 2026-11-15

- `/dc mute <id> [30m] [family]` turns a noisy sender down for this window for a while: a session (with `family`, the sessions below it too), a run's sessions, a conversation, or `all`. Its messages never wake the window and are not handed; when the mute ends, or `/dc unmute <id>` (or `/dc unmute` for every one) lifts it, one message names how many came and their ids, at the end of a turn. `/dc quiet <id> [1h]` lets them in only at the end of a turn (the Stop hook), never on your typing or between tool calls, and never wakes the window. Your own word, a dispatch, a run's end, a question's news and an answer to something this window asked always come through. The line above the prompt names what is on, `muted s12+, r3 · quiet s9`, and `/dc mutes` says it with the time left; the short id it shows is what `/dc mute` and `/dc unmute` take (`s12` is `dc-s12`), and with no time typed devcorner's own 60 minutes last. An older devcorner answers that it does not take /dc mute yet.

## 0.43.0 — 2026-11-15

- Your standing instructions come in SessionStart hooks of their own, beside the briefing, when a conversation starts and after each compaction. Claude Code keeps 10,000 characters of each hook's context on its own, so the instructions no longer give way to what is in flight, the memories or the overview, and a set longer than one hook goes on in the next, up to three: a session gets the same set at its start and after a compaction. The plugin asks devcorner once for all; the instructions' hooks wait a few seconds at most for the first, and with an older devcorner, which answers one briefing, they add nothing.

## 0.42.0 — 2026-11-15

- A wake from one of your project chats says so: `dc-h9 (chat) sent this` to you, and `a message dc-h9, a project chat, sent on its own, not on your user's word` to the agent, so it weighs the coordinator's words as a teammate's.
- The row says what waits without waking this window once its hour's wakes are spent: `3 held · hour's wakes spent · type to release`, until your next typed turn hands them. The loop cap's `held after 4 wakes` line stays only for an older devcorner, which still has it.

## 0.41.0 — 2026-11-09

- `/devcorner:how-we-work` is now revision 7. Its Questions part says a question you put to your person blocks what it decides: never build an option they have not chosen; do the work that does not depend on it, or finish partial naming its id. A coordinator answers only a question asked for it, with `for: "coordinator"`, about the run's technical details; a question that is the person's it leaves open for them, never answering it for them nor telling the run to go ahead on its recommendation. Only a question asked with `blocking: false` lets the work go past it, on the option that changes nothing of theirs, marked with `question(action: "implement")`.

## 0.40.0 — 2026-11-09

- devcorner's memories beside Claude Code's own. When an agent reads a file in Claude Code's auto-memory folder (`~/.claude/projects/<project>/memory/`), or greps or globs there, the plugin adds devcorner's memories for the repo after the result, with their ids, scopes, kinds and text, as start lists them, so a lookup in the agent's own notes meets the team's shared memory too. A context window is given the list once, and again only when it holds a memory the window was not given; reads in one turn that run in parallel share one ask and one result carries the list; a compaction or `/clear` starts over. A write or edit of a file there is told, in one line the plugin adds itself, that the note stays on this machine, and to save it in devcorner with `memory` if another session or the team should know it. Nothing of the path or the file is sent. A read runs at once beside the ask; with no token, a minute after devcorner failed to answer, or an answer that comes more than half a second after the tool ends, its result is its own. Claude Code loads `MEMORY.md` itself at a conversation's start, which no hook sees, and a folder moved by `autoMemoryDirectory` or `CLAUDE_CONFIG_DIR` is not recognised.
- `/devcorner:how-we-work` is now revision 6. Its Documents part says devcorner's memory is the one home for what another session, a later run or your team should know, and your harness's own memory, such as Claude Code's auto memory, holds private notes alone.

## 0.39.0 — 2026-11-08

- A message from another of your own sessions, sent on its own rather than on your word, wakes this window too, and its wake says so: `dc-h3 sent this` to you, and `a message dc-h3 sent on its own, not on your user's word` to the agent, so it weighs it as a teammate's word. devcorner says `wake sent` in a send's reply and in `show` until the woken turn's first hook event hands the message. When two of your windows have woken each other 4 times since you last typed in either, the next message between them is held rather than waking, and the row says so, `me-m9 from me-h4 held after 4 wakes · type to release`, until you type in either window, which releases it.
- The `devcorner:worker` agent has devcorner keep the model and effort it runs with on its run. The note it already posts after it echoes `$CLAUDE_EFFORT` and names its model passes both as `ran` too, such as `ran: { model: "claude-opus-5-5", effort: "xhigh" }`, leaving effort out when the variable is empty. devcorner keeps them as what the run ran on, beside the model and effort it asked for: `show`, the run's page and the list of runs say "ran claude-opus-5-5 at xhigh, by its worker's word", and `find` reaches the run by that model. The words are devcorner's own, the same its cloud worker's and its dispatched worker's steps give.

## 0.38.1 — 2026-11-05

- Earlier-work lines that came late for a web search or fetch are dropped when a session starts or ends, so a new session never carries the last one's.

## 0.38.0 — 2026-11-04

- `/devcorner:how-we-work` is now revision 5. Its Documents part says that work on a ticket goes by its docs in devcorner at every step: its linked docs, its initiative's designs and decisions and the project's official docs, which start lists under Built against or Judge against, read before you plan, build, fix, test, review and close, and kept in check. Its Reviews part says a review names the docs it read in its verdict, and raises a disagreement between the change and a doc as a finding naming the doc and its section.

## 0.37.0 — 2026-11-04

- Earlier work before research. Before a web search, a page fetch or a subagent's spawn, the plugin asks devcorner whether you or your team worked on this before: a ticket declined with its why, a decision, the research behind it. When devcorner's judge finds work that answers it, one line goes to the model, `devcorner: earlier work on this, read it before you go on`, with up to three entries of ids, titles, outcomes and whys, never their bodies. A search or a fetch runs at once beside the ask, and the line comes after its result when the answer came by the time it ended or half a second after; one that came later comes after the window's next search, fetch or spawn result. A spawn waits up to 2 s, and the line ends the subagent's prompt, so it reads the work before it begins. devcorner never points one context window to the same item twice once a result of that window carried it; a subagent given the line in its prompt may be pointed to the same item once more on its own first search. A compaction or `/clear` starts over. A `devcorner:worker`, a fork and the status line setup are spawned with no line. With no token, a minute after devcorner failed to answer, or while another ask of the window's is on its way, nothing is asked and the tool runs as it was made. The tool's input goes to devcorner to search by and is never stored.

## 0.36.0 — 2026-11-01

- The `devcorner:worker` agent ends its run's summary with two short lists: Checked, each claim with how it was checked (the command and its result, the page or value read, the diff), and Not checked or inferred, each claim it reasoned, expects or remembers rather than saw, with why it did not check it. A summary read as sure of a guess as of a fact, so whoever read it checked every claim again. The words are devcorner's own, the same its dispatched worker's and its cloud worker's steps give.
- `/devcorner:how-we-work` is now revision 4, with the light path for small changes. A small change still belongs to a ticket: a follow-up on an open ticket rides it as a todo (`start(ticket, todo)`), and the work you asked for in the conversation, with no ticket that fits, gets a small ticket that `start(file)` files in the same call, shown to you to object to, never for something noticed on the way. Every change lands in a train, a train of one included, and a train of only small changes forms too. No change gets a QA run of its own: its touched end-to-end specs run in its train's touched run, which leaves out a member that fails there and goes on.

## 0.35.0 — 2026-11-01

- A window whose start the plugin never saw learns its session from its own devcorner calls. A conversation begun on a plugin before 0.30.0, or resumed in a process whose new MCP connection holds no session, names the session it works as on each devcorner call, and the plugin kept nothing for it: `/dc sessions` said `here me-h12 · no session` and listed the window's own session under others. Now, once a devcorner call of the main conversation's (never a subagent's) that names a session has gone through, while the window states none and devcorner ties it to none, the plugin keeps that session as the one it runs as and says it with a status read at once; devcorner checks it as it checks a start's, ties the window to it, and the line above the prompt, `/dc` and `/dc sessions` all name it as this window's, with no new start. A session that runs in the cloud or works in another of your windows, awake or quiet, is never taken this way (devcorner refuses it too), a start's session or one kept before stands over a call's, and a session devcorner refuses for good as a call's claim is not taken from a call again. A session taken from a call is kept for the running plugin alone, never in the file a resume or a compaction states.
- The main conversation's start is said with a status read at once, so the line above the prompt names the session as soon as its start returns, not at the next refresh.
- `/dc sessions` says which of your other sessions and windows run on this machine: `builder · this machine`, `this machine`, after where each runs, as devcorner says it (`StatusOther.where`, `StatusWindow.where`). One on another machine is named as before. An older devcorner says no machine, and the lines are as they were.

## 0.34.0 — 2026-10-31

- `/devcorner:how-we-work` is devcorner's operating model revision 2, the how and the why behind revision 7 of devcorner's ways of working (dc-t615). A new Planning part says how work is kept in sets a person can follow (a project, an initiative you would say out loud, a build's steps as todos on one ticket, a true one-off left loose), how to name plainly everything you read in a list, why Next must match what is in flight, and how a coordinator kicks work off in four steps: its ticket under its initiative, placed in Next after what is in flight, its runs dispatched, the living plan updated. A new Finishing work part says what makes a change done: small, proven on the real thing and handed on, with a mistake that comes back made impossible in the project before it becomes an instruction line. Reviews add that a review is by a session that did not write the change, and that each fix round goes to a fresh run with the whole brief. Documents now says docs come in two layers: working docs on their initiative or task, and official docs on the project or the workspace, or in the repo where it keeps them. Its description adds planning, filing or kicking off work and keeping docs current to when Claude loads it. The text is devcorner's, the same that `help("ways")` gives by part.
- `/devcorner:how-we-work` is now revision 3, the how and the why behind revision 8 of devcorner's ways of working. Finishing work says that comments stand on their own (written for the next reader of the code, saying why where the reason is not obvious, never describing the change, talking to a reviewer or pointing at a tracker) and that a pull request's body holds its change, with coordination kept out of it. A new part, What goes where, gives each kind of coordination its home in devcorner and the call that puts it there: an order between tickets is a dependency, a decision for you a question, an agent's own decision a comment on the ticket, work not done yet a todo or a sub-ticket, and the plan across tickets the initiative's living plan. devcorner ids and GitHub issue or pull request numbers stay out of the repo's code, tests and docs; a file named for its item, such as a change note named for its ticket, is that item's own record. Its description adds writing a pull request to when Claude loads it. Where a project turns it on, devcorner's GitHub App flags what a pull request adds that does not stand on its own, and never blocks the merge.
- `/dc ask <to> <task>` points another session of yours at something to do, such as running the tests or verifying a change, and brings its answer back to this window (dc-t611). Your words go as yours, typed here, to one session of yours in any project or one conversation, and wake it if it is idle, as `/dc send` does; its hand-over tells it the task is your ask and to answer with `reply_to` set to it. Its answer then wakes this window, in whatever turn it is sent, within 24 h of the ask: a session handed it while it worked, or one that answers after a later turn, still brings it back, where a reply to a `/dc send` wakes back only in the turn its wake started. The toast and the wake's prompt say `me-h2 answered your ask`. A list or `mine` is refused: an ask is for one answer. An older devcorner takes it as a plain `/dc send`, and `/dc ask` says so. `/dc sessions` ends with how to ask one.
- `/dc sessions` names each of your other sessions by its title (dc-t627): a few plain words that say what it does, given at its start, else its ticket's title, else its goal cut short, after where it runs, where you saw only its id and its ticket's. Where it runs is its cloud routine for a cloud session (`cloud · Routine Ivo (Max)`), else its conversation's name. An older devcorner names neither, and the lines are as they were.

## 0.33.0 — 2026-10-31

- `/dc sessions` says whether your `/dc send` wakes each session, and lists your windows with no session (dc-t610). devcorner now lists every live session of yours, in every project, quiet ones and ones in no conversation too, and says for each whether a message on your word wakes it now, in its words: `wakes`, or why not and when it reads the message instead, as `no wake: an MCP connection's, read at its next devcorner call`. Your other windows heard from lately that work as no session follow under `windows`, each with when it was last heard from; a `/dc send` to one wakes it, and its turn starts a session. An older devcorner says neither, and the lines are as they were. `/dc`'s others line and the line above the prompt are unchanged.
- `/dc send` says why a conversation does not wake, in devcorner's words (dc-t610): a cloud session's conversation or a window gone quiet answers as `no wake: a cloud session, read at its next devcorner call`, where it said an idle conversation wakes for it.

## 0.32.0 — 2026-10-31

- Your window and its MCP connection are one conversation (dc-t610). When this conversation's own devcorner `start` runs, the plugin names this window as its harness, from devcorner's status read, in place of what the model passed or left out; a child's start (one that names a parent) and a subagent's are sent as they are. A session started with no harness worked in a second conversation devcorner opened for the connection, which no hook, held request or typed turn reaches: its mail was read only at its next devcorner call, nothing could wake it, `/dc sessions` named the other conversation, and its relays on your word counted as from a turn devcorner could not place, so each woke only once. devcorner now joins that conversation to the window once the window speaks for the session (this start, a claim or a start refused for the connection's session), so its mail and relays are the window's. An older devcorner takes the harness as before.

## 0.31.0 — 2026-10-30

- The line above the prompt names the window by its machine and place (dc-t589): `devcorner · MacBook Air 1 (Web) · s213 · waiting 2`. devcorner's status read says the machine this window runs on, the name its hook token was given at `/dc login` (on /device or by `connect_plugin`) or typed for it on the connections page, and the window's label: the conversation's `/dc name`, else the machine and the place of the repo (its project, else its workspace, else the repo's own name). The label comes first, in plain text, then the session's short id, linked as before; with no session the label shows alone. With no label, from an older devcorner or on a token that names no machine (one made with no name, or a device given none), the line is as it was. On a narrow terminal the label is cut at a word, its place first, else left out; the id is never cut. `/dc` and `/dc sessions` say the label after the session's id.
- `/dc machine <name>` renames this machine (dc-t590), as a Rename on your connections page does: the plugin posts devcorner's new `Machine` event with this machine's own token, which renames that token alone, and the line above the prompt says the new name at once. `/dc machine` alone says the machine's name. When another machine of yours is signed in under the same name, the answer says when it signed in and was last used, and to revoke it if it is this machine's old sign-in; the name is never refused. An older devcorner knows no `Machine`, and the answer says to rename the machine on the connections page.
- devcorner's operating model comes as a skill, `/devcorner:how-we-work` (dc-t531): how to work with devcorner and why, for any project, in one text. Claude loads it by itself when it coordinates work through devcorner (handing work to cloud runs, subagents or an OA, waiting on them, reviewing and landing pull requests, asking you a question, or at a natural pause), so only its one-line description sits in each session's context. Its parts: sessions, evidence, coordinating, OAs and merge trains, waiting, reviews, questions, documents, compaction, lean reads, and what your project decides for itself, which stays in its own instructions and wins. It is devcorner's own text, the same that `help("ways")` gives by part, and devcorner's ways of working at `start` are shorter for it: a coordinator's lines are the rules alone.

## 0.30.0 — 2026-10-30

- Your window states the session it runs as, and devcorner ties it back when that drifted (dc-t588). When this conversation's own devcorner `start` succeeds, the plugin keeps the session it returned, never a subagent's or a child's, until that session's finish. Each status read says it, and so does a resume or a compaction, and devcorner checks it (the session is live, yours, top-level and still its connection's) and ties the window to it when the window worked as another session or none, so the line above the prompt, your mail and your wakes reach that session again with no turn of the model's. A session devcorner can never take, as one that finished, is forgotten. While the conversation is idle, devcorner asks for it on the held request when the window's session changes, and the plugin answers with a status read. The plugin keeps it in a small file per conversation beside its markers. An older devcorner reads no claim and answers as before.

## 0.29.0 — 2026-10-30

- A wake names an OA's news its coordinator must act on (dc-t536). devcorner now wakes the idle conversation that gave an OA when its mind stops at a cap over its life, when it ends (once it has written how it went), and when a checkpoint of its plan waits on your go, as it already did for its question to you, each within the hour's limit. The toast and the wake's prompt say `dc-o3's mind stopped`, `dc-o3 ended` and `dc-o3 waits on your go` ("your user's go" to the agent), from the wake's kind and the OA's id alone. An older plugin wakes for them too, and says only that a message woke it.
- `/dc` says what of the repo's OA nobody hears (dc-t536): its local e2e run, its ask for your signature, its question or its mind's stop, when no live session of yours is told, as `nobody hears its local e2e run dc-r3` on its `oa` line. A window with no session that reads it is the one to start a session.
- A subagent's scheduled task no longer holds its stop for a wait (dc-t582). When a subagent stops, the hook counts the background tasks it started itself from Claude Code's list of tasks in flight. 0.28.0 read on past the end of that list, into the scheduled tasks, so once another's task was in flight, a scheduled task the subagent had named counted as its own work, and devcorner took its stop for a wait. The hook now reads the list to its own closing bracket, so an entry that carries a list or a bracket of its own still cannot end it early, and nothing after it counts.
- A reply wakes back, and the wake says it was a reply (dc-t585). When another of your conversations, woken by your `/dc send` or by a relay on your word, answers with `reply_to` in the turn that wake started, devcorner now wakes the conversation it answers, with no `agreed` needed, up to the same four wakes in a row a relay has. The toast and the wake's prompt say `me-h2 replied`, never "on your word", since nobody gave it. An older plugin wakes for it too, and says only that a message woke it.

## 0.28.0 — 2026-10-29

- A subagent that waits on its own background work is not taken for stopped (dc-t576). A worker that runs a long check in the background, as `pnpm check:heavy --sign`, ends its turn to wait for it, and Claude Code resumes it when the check ends; its `SubagentStop` made devcorner end its session and offer its run again, so a second worker started a second check beside the first. The hook now tells devcorner how many background tasks the subagent started itself still run, a number it counts on this machine from Claude Code's list of tasks in flight and the subagent's own transcript, neither of which leaves it; while that is more than none, devcorner leaves the session and its run alone. An older plugin, which cannot tell, has its worker's run end as before, and the worker takes it back when it resumes.
- The plugin says when delivery is off, and signs a new machine in itself (dc-t576, part 4). Signing in with `/mcp` gives the agent devcorner's tools only; the hooks, the wake and the line above the prompt need this machine's hook token, and with none the hook script exits without a word, so a window looked connected and heard nothing. Now, with no token, each session's start says in the transcript `devcorner: delivery is off in this window: this machine has no hook token, so devcorner's messages, dispatches and wakes never reach this conversation, though the agent's devcorner tools still work.`, with how to turn it on (`/dc login`, asking Claude, or `DEVCORNER_TOKEN`), and `/dc` says the same. On the plugin's first run on a machine with no token, it begins `/dc login` itself, once: the line above the prompt shows the code to approve and the transcript says where; `/dc logout` stops it, and later starts only say how. A cloud session, which is never signed in, a machine with `DEVCORNER_TOKEN`, and a plain `-p` run are told nothing. `pnpm check:heavy --sign` in devcorner's repo now signs with the token `/dc login` saved when `DEVCORNER_TOKEN` is not set, so one sign-in serves both.

## 0.27.0 — 2026-10-29

- A wake names a dispatch and an OA's question (dc-t576). devcorner now wakes an idle session for a run dispatched to it, which is your own request, even past the hour's limit, and for a question an OA it gave asks you, so a coordinator you let decide for you does not wait for you to type. The toast and the wake's prompt say `run dc-r3 was dispatched here` and `an OA asks you dc-t7-q2` ("your user" to the agent), from the wake's kind and ids alone. An older plugin wakes for them too, and says only that a message woke it.

## 0.26.0 — 2026-10-29

- The line above the prompt stays one short line in a terminal that draws no links (dc-t577). In macOS Terminal, and wherever else Claude Code does not draw links, each linked part of the line was drawn as its words followed by its whole address, so the line ran long and wrapped. The plugin now asks the environment what Claude Code asks it (`FORCE_HYPERLINK`, the terminal's name and version, tmux, colour and the rest of Claude Code's rule), since the plugin API does not say: where Claude Code draws links the parts stay linked, and elsewhere the line says the same words with no address, `devcorner · s7 reviewer · waiting 2`. The sign-in line says its address there once, whole, with the code filled in, which a terminal that draws no links still opens from its text, as macOS Terminal does. The desktop and other surfaces, which draw a link as an anchor, keep the links whatever the terminal. `FORCE_HYPERLINK=1` turns the links on, as it does for Claude Code.

## 0.25.0 — 2026-10-29

- A repo on Bitbucket, GitLab or a server of its own keeps its host (dc-t565). The line above the prompt sends devcorner the remote as git prints it, where it sent only the owner and name it cut from it, so devcorner names the repo with its host, as `bitbucket.org/acme/shop` or `gitlab.com/group/sub/repo`, and never takes it for the GitHub repo of the same owner and name. A GitHub repo is `acme/shop` as before. The hooks already sent the whole remote. Neither sends a user or token an https remote holds any more. A remote that is a folder on this machine (its absolute path or a `file:///` URL, as a clone of a local mirror has) names no repo to devcorner, so both follow it to the remote that folder's repo came from, up to three folders on, where they sent the folder and the line went quiet. `/devcorner:cloud-agent` names a repo on another host to devcorner by its remote, and sets the routine up without a repo, since a routine's repo is a GitHub one.

## 0.24.0 — 2026-10-27

- The worker agent hands its result back and never watches (dc-t528): only the session that owns the work watches it, so a worker hands its result to its coordinator and never watches its coordinator's runs or OAs, with no polling or sleep loop and no `show` or `check` only to see whether something changed. devcorner's ways of working give every subagent the same line (`hand-back`).
- The line above the prompt is one line of links, with nothing to press (dc-t533): `devcorner · s7 reviewer · waiting 2`. "devcorner" opens the project's home (else the workspace's place, or Personal's for a repo in none), `s7`, the short id of the session this conversation works as, opens that session's page, the conversation's name follows it as its label, and `waiting 2` opens the project's inbox, said only while something waits there ("2+" or "?" while a part of devcorner could not be read). With no session there is no id and no label. On a narrow terminal the label is cut at a word, else left out; nothing else is cut. Every button is gone: `[ now ]`, more and less, `[ + N more ]` and `[ fewer ]`, `[ copy ]` and `[ open ]`, `[ message ]`, Sign in and Cancel, Set it up and Not now. What the open row said, `/dc` says as text: the project's picture, the session's ticket, the paste to copy, your other live sessions, what waits by work stream, the OA, what is moving, cloud sessions, Next, the code, and a relays' pause, each with its page. `/dc now`, `/dc waits`, `/dc sessions`, `/dc paste` and `/dc send` are as they were. `/dc more` and `/dc less` are gone, so those words ask devcorner as any others do, and the row's reads ask devcorner for nothing more than the line.
  - Signed out, the line says `devcorner · not signed in · /dc login, or ask Claude to sign it in`; while a code shows, `/dc logout` stops the sign-in, as Cancel did.
  - In a repo devcorner does not know, the line says `devcorner · new project here · /dc setup sets it up · /dc hide hides this`. `/dc setup` asks Claude, as your own words, to set the repo up, as Set it up did; `/dc hide` stops the offer for the repo, remembered as Not now was. devcorner has no page that adds a repo to a workspace, so these stay commands.
  - A paste an agent of this conversation writes is said in the transcript as `devcorner: paste me-p14 "Reply to the reviewer" is ready for you to copy: /dc paste copies it, or press Copy on <its page>`.

## 0.23.0 — 2026-10-27

- The line above the prompt counts what waits on you in the project the repo is in, as that project's inbox lists it, and links that inbox (dc-t518): `devcorner · dc-s7 reviewer [ now ] · 2 waiting on you (+3 elsewhere) · 7 moving`, the "(+3 elsewhere)" counting what waits in your other projects, every workspace's and your own, as the inbox's "+3 in other projects" does; with nothing in the project and some elsewhere it says "nothing waits on you here (+3 elsewhere)". The open row's Active actions says it too ("Active actions: 2 (+3 elsewhere)"). When the line is short of room, "(+3 elsewhere)" gives way after the session id's @workspace tail and the OA's, and before what is moving. devcorner counts the project's (`waiting`) and the rest (`waitingElsewhere`) on every read; an older devcorner counts every project's in `waiting` and says nothing of the rest, and the line is as before.

## 0.22.0 — 2026-10-27

- The open row lists what waits on you by work stream, latest first (dc-t492): a `waits` block in place of `first`, each work stream on a line of its own as devcorner groups what waits on you (a task's things under its initiative, a ticket of none on its own, a session left unfinished or a run on no ticket each its own, your setup one), its id linked to its page, its title, what it asks ("Decide 4 · Yours 1"), how long ago its newest ask began, and another repo's name when it is another's. The newest four show, fewer when the row is short of rows, then `[ + 16 more ]`, the things waiting in the streams not shown, which opens the block in place: never fewer streams than it showed closed, the newest with their things on the line under them ("q4 Landed? · q3 Prose files"), each linked to its page, the lines below giving way, until `[ fewer ]`. Your setup's line says "setup" once. The count stays on the line above (Active actions), said once. Short of room, a stream's title is cut at a word first, then its repo, its age and what it asks go. `/dc waits` says every stream devcorner listed with its things, how many more the inbox holds, and the inbox's page. An older devcorner lists no streams, and the row keeps its `first` line.
- The waits block is drawn in one fit of the row (dc-t519): the row is made and fitted twice a draw, open or closed, where it was made again until the streams it kept stopped changing. `[ + N more ]` is said once the row is fitted, from the streams its rows kept, and is measured as those streams say it, so a narrow terminal keeps it where it fits; a block whose streams hold every thing that waits has none until the room leaves one of them out, and then takes its row. Opened, `[ fewer ]` is never given up before the things and streams it opened, and a row too short or too narrow for it draws the block closed, with the lines below it. Next names a ticket a stream of the block names again once the row leaves that stream out, under its label.
- The open row names your other live sessions, in every project, under `others` after `here` (dc-t491): each session by its id, linked to its page, with its conversation's name, its repo and how it stands ("waits on you", "idle 2 h", "working"), those that wait on you first, and a `[ message ]` at the line's end that puts `/dc send <id> ` in an empty prompt box, or `/dc send ` with several, never over a draft. Short of room, the later sessions go first, then the first one's facts; its id is never cut, and `[ message ]` stays. `/dc sessions` says this conversation's session and every other live one of yours as text, with the ticket each works on, and how to message one; `/dc send <id> <text>` reaches a session of yours in any project and workspace, at its next turn, or at once when it is idle. devcorner names them when the row is open or `/dc sessions` asks; an older devcorner names none, and the row has no `others` line.
- `[ now ]` after this conversation's session in the line above the prompt, and `/dc now`, say what the session is on and did lately (dc-t489): its ticket, what it is doing (its latest note, which wins over a goal that went stale; its goal while it noted nothing), its last moves before that note, the questions it asked that are still open, and the runs it has out, each linked to its page, under the row's lower-case labels (`on`, `doing`, `lately`, `asked`, `runs`). Pressed, the row shows it in place of the closed line or the open picture, fitted to the terminal's width and rows as the open row is, and asks devcorner for it at once and while it shows; `less` closes the row, and `[ now ]` again leaves the view, the open row's picture read again at once. A read for it that failed says why in the view, and a conversation whose session ended leaves the view. `/dc now` says the same as text, with the session's page. devcorner words it, by the rule `show(<session>:now)` writes too; an older devcorner says nothing of it, and the view says so. A conversation that works as no session has no `[ now ]`; when the row is short of room, `[ now ]` gives way after the conversation's name, the relays' pause and the ids' @workspace tails, and before the OA.
- Pastes in the row (dc-t490). When an agent of this conversation writes a paste for you with devcorner's paste tool, the transcript says so in one dim line the model never reads ("devcorner: paste me-p14 "Reply to the reviewer" is ready for you to copy: /dc paste, or [ copy ] in the row (more opens it)."), and the closed row says "1 paste to copy" after what waits on you, linked to its page, until you copy it here; when the row is short of room it gives way after `[ now ]`, the OA and the session id, and before what waits on you. The open row has a `paste` line under its label, right after `here`: the newest paste this conversation's sessions wrote, its id linked to its page, its title, its size, when it expires and how many more are kept, then `[ copy ]` and `[ open ]`. `[ copy ]` copies its text as written, as Claude Code's /copy does (your machine's clipboard tool, else an OSC 52 sequence to the terminal), and says so on a toast; `[ open ]` opens its page, whose Copy button copies it where the terminal takes no copy. A terminal that drops OSC 52 cannot say so, so every answer names that page.
- `/dc paste` copies the paste the row names (this conversation's newest, else your newest), `/dc paste me-p3` the one named, and answers with the paste and its page. `/dc pastes` lists your kept pastes, newest first, with their size, age, page and which this conversation wrote. Both read with this machine's token; a machine that is not signed in, a cloud session and an older devcorner copy nothing, and say so.
- The line above the prompt says what is moving with the row closed (dc-t508): `devcorner · dc-s7 reviewer [ now ] · 2 waiting on you · 7 moving · OA dc-o3`, as dc-t313's C drew it. "7 moving" is the work in flight, the open row's In flight count (the repo's live sessions, runs on their way, open tickets in review on a pull request, and its OA while armed), linked to the Work tab, and is left out when nothing moves. devcorner now says it on every read (`inFlight`), where it said it only with the open row's picture, which the plugin asks for only while the row is open; the open row says In flight and its `moving` line from every read too, so both are there before its picture's read lands. An older devcorner says it only in the open row, and the closed line is as before. When the line is short of room, "N moving" gives way after the conversation's name, the relays' pause and the ids' @workspace tails, and before `[ now ]`, the OA's "waits for room" and the OA, so an 80-column terminal still says a run held for room.

## 0.21.0 — 2026-10-27

- When you switch branches, your devcorner session follows (dc-t334). Each Status read says the branch git is on in the conversation's folder (`branch`), when it moved since devcorner last took it, so a branch that stays costs nothing more; a detached head says none. devcorner says it back once taken, and until it does each Status says it again; only one Status at a time says it, so two reads at once never leave devcorner on the branch the older one saw. devcorner moves the conversation and the session it works as to it (not onto the repo's default branch, which leaves the session on the branch its work is on), and a pull request opened from that branch by your own GitHub account goes in review on the session's ticket, one already open read from GitHub once. A branch an agent named itself (`start`, `note(branch)`), as for a worktree of its own, stays until git moves in the folder again. An older devcorner ignores it, and nothing changes.
- The line above the prompt reads `devcorner · dc-s7 reviewer · 2 waiting on you · OA dc-o3` (dc-t487): "devcorner" opens the project's home (the workspace's place for a repo in no one project, your own for a repo in no workspace), then this conversation's session by its id, linked to its page (the conversation's own id when it works as none), and its name. The OA is named by its id, linked to its page, and "waits for room" follows it while a run of its is held for room; its state and tasks are on the open row. What waits on you is the last thing the line gives up: when it is short of room the name goes first, then the session id's @workspace tail (`dc-s1797@devcorner-app` reads `dc-s1797`), then the OA's, its "waits for room", the OA and the session id.
- The open row puts each line under one short lower-case label in a column of its own: `here` (the session's ticket), `first` (what waits on you first), `oa`, `moving`, `cloud`, `next` and `code`, one cloud session or ticket a line, their ids in one column. The `oa` line says a wait for room right after the OA's state, and keeps it longer than the tasks and counts. Each fact is said once: what waits and what is in flight are counted on the second line only, `moving` leaves the OA to its own line, and `next` leaves out what `first` names.
- Every line fits the width Claude Code gives the row, closed or open, so nothing wraps under the bullet or pushes the button to a line of its own. A title or a name is cut at a word with "…", never an id or a label, and a "…" after an id stands apart from it; a fact at a line's end is dropped whole; a line whose id cannot fit is left out. Wide characters count two cells, and a title with a newline or a tab in it is drawn on one line.
- The open row takes at most 10 rows, and fewer when Claude Code has fewer: a second cloud session or ticket goes first, then `code`, then lines from the bottom, so the OA's line stays ahead of Next. `/dc` still says every line whole.

## 0.20.0 — 2026-10-27

- devcorner shows every id in the key of the store it is in (dc-t373): a workspace's as `acme-t7`, your own as `me-t7`, a conversation as `me-h3`, a question as `acme-t7-q2`. The row, a wake's words, its toast, the held request's cursors and `/dc send` read ids in that form as well as in the earlier one (`dc-t7`, `dc-t7@acme`, `dc-h3`), so a wake still names what came, a paste's id alone (`me-p4`) still sends the paste, and a message that came between two holds is still never missed. The worker agent and `/devcorner:discuss` give their examples in it.

## 0.19.0 — 2026-10-27

- `DEVCORNER_HOOK_WAIT` sets how many seconds the hook script waits for devcorner when it runs outside Claude Code, which is otherwise 2 for an ask and 3 for an event it passes on, as before. devcorner's own tests set it, for a server busy with the rest of their suite; under Claude Code the hook's own timeout still ends the script first.
- `/dc send` to a conversation devcorner opened for an MCP connection or its chat (dc-t312, part 2) says it cannot be woken: "Sent dc-m82 to dc-h5: read at its next call; it cannot be woken." Such a conversation has no hooks, and reads it at its next devcorner call or turn.
- `/dc send <to> dc-p4` sends a paste of yours (dc-t312, part 6): when the text is a paste's id alone, the plugin posts it as `Send`'s `paste`, and devcorner hands it to the conversation as a fence naming the paste, which `show` reads there. Words that only mention a paste stay words.
- An agent's message on your word wakes another conversation of yours (dc-t312, part 4), and the plugin tells devcorner who started each turn: at each turn's start it posts the hook route's `Turn` with this machine's token, `by: "person"` for a prompt you typed or `/dc <words>`, `by: "wake"` with the message id for a turn its wake started. devcorner counts a chain of such wakes from your last typed turn, and stops it after four. A wake for one toasts "dc: dc-h1 sent this on your word", and while the chain is paused the row says "dc-h1 ↔ dc-h2 paused after 4 wakes, type to continue", read again once a typed turn cleared it. A machine that is not signed in, or a cloud session, posts nothing.
- A conversation that works as no devcorner session is woken too (dc-t312). Your own message to a conversation (`message(to: "dc-h3")`) starts a turn in it while it is idle and its prompt box is empty, as your answer wakes a session, and the wake's prompt says it has no session yet, so it starts one before it replies. Its next prompt's hook hands it the mail, and the line's marker counts it, so the hooks ask only when something waits.
- Mail to the conversation that does not wake it, such as another session's, now reaches the held request at once as a notice: a toast says a message waits for this conversation, with its id only, and the next prompt hands it over. An older devcorner sends no notice, and nothing changes.
- The held request names the newest message it woke for in each store (`cursors`), since it now waits on your own store for the conversation and on a workspace's for its session, so a message that came between two holds is never missed in either.
- `/dc send <to> <text>` sends your own words, typed in this conversation, to another conversation of yours (dc-t312): `<to>` is a conversation (`dc-h3`), a session of yours (`dc-s4`, `dc-s4@acme`), `mine` (your other live conversations), or a list with commas. It posts the hook route's `Send` with this machine's token, so devcorner takes the words as yours and an idle conversation they are for wakes, and the recipient's message says it was typed here (`your user, typed in dc-h1 (/dc send)`). The command answers itself, in one line, with where each target stands ("Sent dc-m80 to dc-h2: queued, no session yet."), or why nothing was sent; the model is asked nothing. With no text it says how to use it. A machine that is not signed in, a cloud session and an older devcorner send nothing, and say so.
- The row opens with this conversation (dc-t312): its id and, once it has one, its name, `devcorner · dc-h3 reviewer · 2 waiting on you`, with a session or none; its open block's first line and `/dc` say it too. An older devcorner names none, and the row is as before.
- `/dc send`'s answer names a conversation by its name too: "Sent dc-m80 to dc-h2 (reviewer): queued, no session yet."
- `/dc name <name>` names this conversation (dc-t312), so `/dc send <name>` and an agent's `message(to: "<name>")` reach it while it is live; `/dc name` alone clears it. It posts the hook route's `Name` with this machine's token, answers in one line with the name, or why it was not named (another live conversation has it, a name devcorner refuses, an older devcorner), and reads the row again. A machine that is not signed in, and a cloud session, name nothing, and say so.

## 0.18.0 — 2026-10-27

- `/devcorner:discuss <question id>` talks a devcorner question waiting on you through with Claude in the session you are in (dc-t267). It loads the prompt devcorner gives for that question, the same text a Discuss link opens a new session or a claude.ai chat with, reads the question, its thread and its ticket, and posts or proposes nothing until you say so. Only you decide. A question decided or put to someone else is refused, saying why.

## 0.17.0 — 2026-10-27

- A machine signs itself in from Claude Code (dc-t224). With no token, the line above the prompt says "not signed in" with a Sign in button; pressing it, or running `/dc login`, shows a code and the devcorner page to approve it on, as `gh auth login` does. Once approved, the plugin keeps the hook token devcorner made for this machine in its own store, never in settings.json, and the line is devcorner's usual one. A denied or expired code, or a machine revoked on the connections page, says so and offers Sign in again.
- Or ask Claude: signed out, the line above the prompt also says "or ask Claude to sign it in". Claude approves this machine's code through its own devcorner connection, on your yes to the code the line then shows, and the plugin picks the token up within seconds, without it ever passing through the conversation. The plugin fills in its own code and refuses any other Claude names.
- No code is asked for until you sign in, and a cloud session is never signed in.
- `/dc logout` revokes this machine's token on devcorner and forgets it. `/dc` says which person and which machine this is.
- `DEVCORNER_TOKEN` in the environment still wins, for people who set it themselves.
- When devcorner could not read a part of what waits on you, such as the workspaces or the usage alerts while its registry does not answer, the row says "2+ waiting on you", or "? waiting on you" when what it read holds nothing, never a part as the whole. `/dc` says what it could not read.
- The orchestrator is the Orchestrator Agent, OA for short, which runs at any time of day (dc-t227): the row above the prompt says "OA dc-o3: Working (lands)" where it said "overnight dc-o3", and `/dc`'s work in flight says "an OA" where it said "the night".
- When a run of the repo's OA waits for room on its routines' Claude accounts, the row above the prompt says until when: "OA dc-o3: Working (sends), waits for room until 01:00 18 Oct (UTC)" (dc-t254). The OA tells whoever gave it at once, and that message wakes an idle conversation, the wake saying "run dc-r22 waits for room".
- The row above the prompt says how far the repo's OA is through its tasks and what of it waits on you (dc-t248): "OA dc-o14: Working (lands) · 2/7 landed · 1 waits on you" closed, and "OA dc-o14: Working (lands), 2/7 landed, 3 acts, 1 wait on you" open. An older devcorner, which sends no tasks, gets the row as before.
- `/dc` with words, such as `/dc board`, asks devcorner again on Claude Code 2.1.299 and later, which refused the prompt and left the command asking nothing (dc-t226). The words go as your own prompt once the command has answered.

## 0.16.0 — 2026-10-14

- In a cloud session with no `DEVCORNER_TOKEN`, the Claude account's capacity rides on the session's devcorner calls: when a reading is due, the module adds it as `capacity` to devcorner's `start`, `check`, `note`, `finish` or `usage` `run_account`, with no step of the agent's. It no longer writes `capacity.json`, whose Bash step to take it the cloud's permission check refused every time. With a token nothing changes.
- `/dc more` and `/dc less` open and close the row above the prompt, as its more and less button does, for a terminal that passes the row no click and keeps ctrl+x for itself, as VS Code's integrated terminal does. Opening reads the project's picture at once, and the answer is one line: "The row is open." or "The row is closed." Only these exact words do it; any other words after `/dc` ask devcorner as before.

## 0.15.0 — 2026-10-14

- A wake says what came, by its sender and kind, on its toast and in its prompt: "GitHub — #210 conflicts with main", "run dc-r312 finished", "your answer to dc-q110". Only a message the person wrote says "your". It still holds no message's text.
- A wake goes only while the message is unread: when the held request hears of one, devcorner is asked again first, and a message a prompt's hook already handed over wakes nothing. No second wake goes before the first one's turn has begun.
- devcorner now wakes a coordinator when a run it asked for ends, and sends a run's pull request conflict to the live session on its ticket; with this version the wake names both.

## 0.14.0 — 2026-10-14

- With no `DEVCORNER_TOKEN`, as in a cloud session, the module writes the Claude account's capacity (the 5-hour and weekly percent, each with its reset time) to `capacity.json` in its state folder when a reading is due: ten minutes after the last, or when a window moved five points, crossed 80% or 95%, or began anew. The session's agent passes it to devcorner on a call it makes anyway. With a token nothing is written, and the capacity is posted as before.

## 0.13.0 — 2026-10-14

- The row above the prompt is closed by default to one short line, and opens to the project's picture by its own more and less button at the line's end: the project, what to open, this conversation's session and ticket, and the repo's live cloud sessions.
- The row above the prompt ends with the repo's overnight run while it is armed or paused, its id linking its page.
- The worker agent says a worker is told only of the sessions that overlap its work. (This was 0.11.1 and 0.12.0, which were never installed alone.)

## 0.11.0 — 2026-10-12

- The row above the prompt links to devcorner's pages: the workspace, the project, the session, its ticket and "N waiting on you", each to the page devcorner names for it. A part devcorner names no page for stays plain text.
- The marker the prompt hooks read has one writer, the module, so a message heard while a hook's ask was on its way is never taken as handed over. Each read of devcorner keeps its own answer, and the latest read wins.
- The manifest names its author.

## 0.10.0 — 2026-10-11

- The prompt hooks ask devcorner only when something waits, going by a marker the module keeps for the conversation, and at least every five minutes.
- While devcorner is updating after a deploy, the row above the prompt says "devcorner is updating, back in a moment", and the plugin asks again after the time devcorner named, with no failure counted. (This was 0.9.0, which was never installed alone.)

## 0.8.0 — 2026-10-09

- devcorner draws its own row above the prompt, in place of a status line with a warning sign in front.
- The held request asks devcorner to hold it 25 seconds.
- The worker agent reports the model and effort it runs with.

## 0.7.0 — 2026-10-09

- `/devcorner:cloud-agent` gives a new routine a fixed bootstrap prompt, and updates a routine still on the old one; a cloud run's steps come from devcorner.
- The module reports the account's capacity: the five-hour and seven-day windows' percentages and reset times, nothing else.
- The worker agent is handed only the run's id, and reads its task from devcorner.

## 0.6.0 — 2026-10-08

- An idle conversation wakes when its person writes to its session, such as an answer from the inbox, through a request devcorner holds open.
- `/devcorner:cloud-agent` handles a connector Claude Code hides because the plugin points at the same server.

## 0.5.0 — 2026-10-07

- A module beside the command hooks: a status line of where you are, a one-line offer to set up a repo devcorner does not know, and `/dc`.

## 0.4.0 — 2026-10-07

- `/devcorner:cloud-agent` sets up a Claude Code routine for cloud runs after one yes.

## 0.3.0 — 2026-10-05

- Sign-in from `/mcp`: the MCP connection sets no header of its own, and the hooks send the hook token in `DEVCORNER_TOKEN`, doing nothing without one.

## 0.2.0 — 2026-10-04

- Subagents are registered as child sessions and closed when they stop without finishing; new messages reach a session after a tool call, at a prompt and at a turn's end.

## 0.1.0 — 2026-10-04

- The MCP connection, a hook that records and briefs a conversation as it opens, and one that closes its session when Claude Code exits.
