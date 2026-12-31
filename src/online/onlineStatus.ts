/** Where the player is on the way to a friend, for the menu. */
export type OnlineStatus = {
  /**
   * `alone`: nothing begun. `working`: a code is being made. `invited`: the invitation is
   * shown, and its reply is waited for. `answered`: the reply is shown, and the friend is
   * waited for. `together`: playing.
   */
  readonly stage: "alone" | "working" | "invited" | "answered" | "together";
  /** The code to give to the friend, or "". */
  readonly code: string;
  readonly friend: string;
  /** True in the friend's world; false in our own. */
  readonly visiting: boolean;
  /** What went wrong, or what ended it, or "". */
  readonly message: string;
};

export const ALONE: OnlineStatus = {
  stage: "alone",
  code: "",
  friend: "",
  visiting: false,
  message: "",
};
