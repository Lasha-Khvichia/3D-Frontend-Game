# src/online

Two players in one world. One invites, and the friend visits. The two browsers speak straight
to each other over UDP (WebRTC data channels); no server of ours is between them, and there is
nothing to pay for. Played alone, this folder does nothing: no connection, no timer.

## What each file knows

| File                              | Job                                                                |
| --------------------------------- | ------------------------------------------------------------------ |
| `OnlinePlay.ts`                   | the menu's commands, and every stage from an invitation to its end |
| `PeerLink.ts`                     | the connection: two channels, and finding the friend's computer    |
| `linkCodes.ts`                    | the two codes the players send each other                          |
| `SharedPlay.ts`                   | a visit while it lasts: what is sent, what is heard, who decides   |
| `friendMessages.ts`               | every message, and the checks on what arrives                      |
| `visitWorld.ts`                   | the host's world described, and the guest's game turned into it    |
| `FriendClock.ts`                  | the guest's clock kept to the host's                               |
| `SharedDeeds.ts`                  | the field, fires, doors, shutters and weather kept the same        |
| `FriendTrack.ts`                  | smooth movement from places that come unevenly                     |
| `FriendBody.ts`, `NameTag.ts`     | the friend as drawn, and the name over the head                    |
| `friendPlace.ts`                  | where the friend is, for the three maps                            |
| `onlineStatus.ts`, `cleanName.ts` | what the menu is told, and a name made fit to show                 |

## Main flows

**Joining** (Menu, Online).

1. The host presses Invite. `PeerLink.invite` asks a public STUN server how this computer is
   seen from outside, and `writeCode` packs the answer into a code of about 700 letters.
2. The host sends it by any chat. The friend pastes it and gets a reply code, which goes back.
3. The host pastes the reply. The two computers find each other, usually in under a second.
4. The host sends `enter`: the hour, held weather, fires, doors, and where they stand. The
   field follows in pieces of 400 squares.
5. The guest's own game is written into its slot, and **writing is then off for good**
   (`GameSave.stop`). `enterWorld` sets the clock, empties the field and stands the guest beside
   the host.

**While they play** (`SharedPlay`).

1. Every 3rd step each sends its place on the channel that may lose messages. A lost one is
   never sent again: the next is already newer.
2. Every 6th step `SharedDeeds.changes` compares the world with how it last knew it, and tells
   what somebody here did, on the channel that loses nothing. Nothing in the game reports to it.
3. Every real second, also behind the menu, the host tells the hour. The guest's clock eases to
   it, or jumps when a night was slept.
4. The friend is shown 0.12 s in the past, between two places that are already here.

**The end.** A goodbye, 15 seconds of silence, or a lost connection ends it. The host plays on.
The guest reads why for 5 seconds, and the page loads again into their own world.

## What is shared, and what is not

| Shared                                           | Each has their own                        |
| ------------------------------------------------ | ----------------------------------------- |
| the date, the hour, the weather, snow and ice    | the bag, health and warmth                |
| the field: broken ground, sowing, water, reaping | boars                                     |
| fires, doors, bars and shutters                  | dug and trodden snow                      |
| both bodies: walking, swimming, on the broom     | what is in the hands, sounds of the other |

The guest goes home with the bag they came with: their save is not written during a visit.

## Who can reach what

- Only somebody who holds the code, and whose reply the host has pasted, can join. A code works
  once, for one friend.
- The host alone moves the clock, the weather and the night's sleep. `SharedPlay.told` drops
  such messages from a guest, `SettingsBinder` and `goToBed` refuse a guest here.
- The two players can see each other's internet address: that is what a direct connection is.
  The STUN server sees the address of whoever makes or answers an invitation, and nothing else.

## Rules that fail silently

- **Nothing that arrives is trusted.** The other game may be changed. A new message needs its
  line in `FITS`, or it is dropped without a word.
- Raise `PROTOCOL` (`linkCodes.ts`) when a message changes its meaning. Two different builds are
  then refused in words, and do not half work.
- Send what was done here before taking over what the friend did (`SharedPlay.told`). In the
  other order it counts as already told, and never reaches them.
- A place in `VillageOpenings.left` is its number in the other game too: both must build the
  same houses in the same order.
- Anything new that is saved and is the world's, not the player's, must be added to
  `SharedDeeds`, or a guest does not see it.
- An answering browser gives up long before a person has pasted the reply. `PeerLink.knock`
  keeps it trying. Test with a minute between the codes, not with a script's speed.
- No TURN relay: two strict networks (some mobile and company ones) cannot reach each other. The
  menu says so. A relay is a server that costs money.

## Start reading

`OnlinePlay.ts`, then `SharedPlay.ts`.
